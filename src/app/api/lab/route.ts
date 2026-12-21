import { NextResponse } from "next/server";
import { z } from "zod";
import { canAccessLab, getSessionFromCookies, toActorSnapshot } from "@/lib/auth";
import { appendAuditLog, nextDocNo, persistStore, readStore } from "@/lib/server/store";
import { LAB_FACILITY_LABELS, type LabBrand, type LabFacilityCode, type LabTaskCategory, type LabTestRecord, type LabTestType } from "@/types/qms";

function isoWeek(dateStr: string): number {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

const SCOPE_TO_CATEGORY: Record<string, LabTaskCategory> = {
  LAB_TAN_CUT: "CUT_MATERIAL",
  LAB_HAI_MERRELL: "SPEC_REVIEW",
  LAB_HANG_CAT_SAUCONY: "SPEC_REVIEW",
  LAB_LONG_PROP65: "PROP65_32",
  LAB_UYEN_31_SLIP: "LAB31_SLIP",
  LAB_HIEU_SKU: "TEST_EXECUTION",
  LAB_HA_COMPOUND_34: "COMPOUND_34",
};

const CreateLabSchema = z.object({
  testDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  facility: z.enum(["LAB_31", "LAB_32", "LAB_T2_TECH", "LAB_T34_PROD"]).default("LAB_31"),
  testType: z.enum(["BONDING", "PHYSICAL", "SAFETY", "COLOR_FASTNESS", "ABRASION"]).default("PHYSICAL"),
  taskCategory: z.enum(["STANDARD_TEST", "CUT_MATERIAL", "SPEC_REVIEW", "PROP65_32", "LAB31_SLIP", "TEST_EXECUTION", "COMPOUND_34"]).default("STANDARD_TEST"),
  brand: z.enum(["CAT", "MERRELL", "SAUCONY", "OTHER"]).default("MERRELL"),
  materialName: z.string().default(""),
  specDecision: z.enum(["NEED_TEST", "REUSE"]).nullable().optional(),
  parentTestId: z.string().nullable().optional(),
  cdResult: z.enum(["PASS", "FAIL", "N/A"]).optional(),
  pbResult: z.enum(["PASS", "FAIL", "N/A"]).optional(),
  slipResult: z.enum(["PASS", "FAIL", "N/A"]).optional(),
  skuCount: z.number().int().min(0).optional(),
  cutQty: z.number().int().min(0).optional(),
  testedByName: z.string().optional(),
  attachmentName: z.string().nullable().optional(),
  styleCode: z.string().default("GENERAL"),
  colorway: z.string().default("STD"),
  poNumber: z.string().default("N/A"),
  samplesTested: z.number().int().min(1).default(1),
  samplesFailed: z.number().int().min(0).default(0),
  resultOverride: z.enum(["PASS", "FAIL"]).optional(),
  conditionSummary: z.string().default(""),
  photoUrl: z.string().nullable().optional(),
});

export async function GET(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (!canAccessLab(session)) {
    return NextResponse.json({ error: "Chỉ nhân sự phòng LAB, Trưởng phòng LAB, PGĐ QLCL hoặc Admin mới được truy cập." }, { status: 403 });
  }

  const url = new URL(req.url);
  const facility = url.searchParams.get("facility");
  const mineOnly = url.searchParams.get("mine") === "1";
  const state = readStore();

  const canSeeAllLab =
    session.role === "ADMIN" || session.role === "DIRECTOR" || session.role === "LAB_MANAGER";

  let items = [...state.labTests];
  // Individual LAB staff see strictly their own assigned records (or cross-linked tests credited to Hiệu)
  if (!canSeeAllLab || mineOnly) {
    items = items.filter((t) => {
      if (t.createdBy === session.userId) return true;
      if (session.taskScope === "LAB_HIEU_SKU" && t.testedByName === session.fullName) return true;
      return false;
    });
  }
  if (facility && facility !== "ALL") items = items.filter((t) => t.facility === facility);
  items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const facilities = (["LAB_31", "LAB_32", "LAB_T2_TECH", "LAB_T34_PROD"] as const).map((fac) => {
    const recs = state.labTests.filter((t) => t.facility === fac);
    const total = recs.length;
    const pass = recs.filter((t) => t.result === "PASS").length;
    const fail = recs.filter((t) => t.result === "FAIL").length;
    return {
      facility: fac,
      label: LAB_FACILITY_LABELS[fac],
      total,
      pass,
      fail,
      passRate: total > 0 ? Number(((pass / total) * 100).toFixed(1)) : 100,
    };
  });

  // Compute pending Retest items (latest record in a chain that is still FAIL)
  const failedRecords = state.labTests.filter(
    (t) =>
      t.result === "FAIL" &&
      !t.isFinalPass &&
      ["PROP65_32", "LAB31_SLIP", "COMPOUND_34"].includes(t.taskCategory || "")
  );

  // Automatic Daily/Total KPI per LAB employee (minimal duplicate typing!)
  const labUsers = state.users.filter((u) => u.role === "QA_LAB" || u.role === "LAB_MANAGER");
  const todayStr = new Date().toISOString().slice(0, 10);
  const staffKpis = labUsers.map((u) => {
    const own = state.labTests.filter((t) => t.createdBy === u.id);
    const crossCredited = state.labTests.filter((t) => t.testedByName === u.fullName && t.createdBy !== u.id);
    const todayOwn = own.filter((t) => t.testDate === todayStr);
    const totalCut = own.reduce((s, t) => s + (t.cutQty || 0), 0);
    const totalSku = own.reduce((s, t) => s + (t.skuCount || 0), 0) + crossCredited.reduce((s, t) => s + (t.skuCount || 1), 0);
    const reuseCount = own.filter((t) => t.specDecision === "REUSE").length;
    const needTestCount = own.filter((t) => t.specDecision === "NEED_TEST").length;
    const retestCount = own.filter((t) => (t.retestRound || 1) > 1).length;
    return {
      userId: u.id,
      fullName: u.fullName,
      taskScope: u.taskScope,
      title: u.title || "",
      totalRecords: own.length,
      todayRecords: todayOwn.length,
      passCount: own.filter((t) => t.result === "PASS").length,
      failCount: own.filter((t) => t.result === "FAIL").length,
      totalCut,
      totalSku,
      reuseCount,
      needTestCount,
      retestCount,
    };
  });

  return NextResponse.json({
    items,
    facilities,
    staffKpis: canSeeAllLab ? staffKpis : staffKpis.filter((k) => k.userId === session.userId),
    pendingRetests: canSeeAllLab
      ? failedRecords
      : failedRecords.filter((r) => r.createdBy === session.userId),
    canSeeAllLab,
  });
}

export async function POST(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (session.role === "DIRECTOR") {
    return NextResponse.json({ error: "Tài khoản PGĐ QLCL ở chế độ toàn quyền xem (Read-only)." }, { status: 403 });
  }
  if (!canAccessLab(session)) {
    return NextResponse.json({ error: "Chỉ nhân sự phòng LAB, TP LAB hoặc Admin được gửi báo cáo LAB." }, { status: 403 });
  }

  const body = await req.json();
  const parsed = CreateLabSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Dữ liệu báo cáo LAB không hợp lệ" }, { status: 400 });
  }

  const d = parsed.data;

  // Enforce strict per-person LAB assignment
  const expectedCat = session.taskScope ? SCOPE_TO_CATEGORY[session.taskScope] : undefined;
  if (session.role === "QA_LAB" && expectedCat && d.taskCategory !== expectedCat) {
    return NextResponse.json(
      { error: "Bạn chỉ được nhập đúng hạng mục công việc LAB đã phân công cho mình." },
      { status: 403 }
    );
  }
  if (session.taskScope === "LAB_HAI_MERRELL" && d.brand !== "MERRELL") {
    return NextResponse.json({ error: "Chị Hải chỉ phụ trách Spec hãng Merrell." }, { status: 403 });
  }
  if (session.taskScope === "LAB_HANG_CAT_SAUCONY" && d.brand !== "CAT" && d.brand !== "SAUCONY") {
    return NextResponse.json({ error: "Chị Hằng chỉ phụ trách Spec hãng CAT và Saucony." }, { status: 403 });
  }

  const state = readStore();
  const actor = toActorSnapshot(session);

  // Determine result & retest round
  let result: "PASS" | "FAIL" = d.samplesFailed > 0 ? "FAIL" : "PASS";
  if (d.resultOverride) result = d.resultOverride;
  if (d.taskCategory === "PROP65_32" && (d.cdResult === "FAIL" || d.pbResult === "FAIL")) result = "FAIL";
  if (d.taskCategory === "LAB31_SLIP" && d.slipResult === "FAIL") result = "FAIL";
  if (d.taskCategory === "CUT_MATERIAL" || d.taskCategory === "TEST_EXECUTION" || d.taskCategory === "SPEC_REVIEW") {
    result = "PASS";
  }

  let retestRound = 1;
  if (d.parentTestId) {
    const parent = state.labTests.find((t) => t.id === d.parentTestId);
    if (parent) {
      retestRound = (parent.retestRound || 1) + 1;
      if (result === "PASS") {
        // Mark the entire chain as finally passed!
        parent.isFinalPass = true;
        state.labTests.forEach((t) => {
          if (t.parentTestId === parent.id || t.id === parent.parentTestId) {
            t.isFinalPass = true;
          }
        });
      }
    }
  }

  const autoSummary =
    d.conditionSummary.trim() ||
    (d.taskCategory === "CUT_MATERIAL"
      ? `Cắt ${d.cutQty || d.samplesTested} liệu (${d.brand}): ${d.materialName}`
      : d.taskCategory === "SPEC_REVIEW"
      ? `Spec ${d.brand} — ${d.materialName}: ${d.specDecision === "REUSE" ? "Dùng lại (đã test)" : "Cần test mới"}`
      : d.taskCategory === "TEST_EXECUTION"
      ? `Đã test ${d.skuCount || 1} SKU (${d.brand}) — ${d.materialName}`
      : d.taskCategory === "PROP65_32"
      ? `Prop 65 (3.2): Cd=${d.cdResult || "PASS"}, Pb=${d.pbResult || "PASS"} (Lần ${retestRound})`
      : d.taskCategory === "LAB31_SLIP"
      ? `3.1 & Slip Test: Slip=${d.slipResult || result} (Lần ${retestRound})`
      : d.taskCategory === "COMPOUND_34"
      ? `Compounds 3.1 / Đế nhập kho 3.4 (Lần ${retestRound})${d.attachmentName ? ` — File: ${d.attachmentName}` : ""}`
      : `${LAB_FACILITY_LABELS[d.facility]} — ${result}`);

  const item: LabTestRecord = {
    id: `lab_${Date.now()}`,
    reportNo: nextDocNo("LAB", d.testDate, state.labTests),
    testDate: d.testDate,
    weekNo: isoWeek(d.testDate),
    monthNo: Number(d.testDate.slice(5, 7)),
    yearNo: Number(d.testDate.slice(0, 4)),
    facility: d.facility as LabFacilityCode,
    testType: d.testType as LabTestType,
    taskCategory: d.taskCategory as LabTaskCategory,
    brand: d.brand as LabBrand,
    materialName: d.materialName.trim(),
    specDecision: d.specDecision ?? null,
    retestRound,
    parentTestId: d.parentTestId ?? null,
    isFinalPass: result === "PASS",
    cdResult: d.cdResult,
    pbResult: d.pbResult,
    slipResult: d.slipResult,
    skuCount: d.skuCount ?? 0,
    cutQty: d.cutQty ?? 0,
    testedByName: d.testedByName?.trim() || undefined,
    attachmentName: d.attachmentName ?? null,
    styleCode: d.styleCode.trim().toUpperCase(),
    colorway: d.colorway.trim().toUpperCase(),
    poNumber: d.poNumber.trim().toUpperCase(),
    samplesTested: d.samplesTested,
    samplesFailed: result === "FAIL" ? Math.max(1, d.samplesFailed) : 0,
    result,
    conditionSummary: autoSummary,
    testerName: actor.fullName,
    photoUrl: d.photoUrl || null,
    createdBy: actor.id,
    createdBySnap: actor,
    createdAt: new Date().toISOString(),
  };

  state.labTests.unshift(item);
  if (result === "FAIL") {
    state.smartAlerts.unshift({
      id: `al_${Date.now()}_lab`,
      alertType: "LAB_FAIL",
      severity: "CRITICAL",
      message: `${LAB_FACILITY_LABELS[d.facility]} FAIL (Lần ${retestRound}): ${item.styleCode} — ${autoSummary} (Cần Retest đến khi Đạt).`,
      isResolved: false,
      createdAt: new Date().toISOString(),
    });
  }

  appendAuditLog(state, {
    entityType: "LAB",
    entityId: item.id,
    action: retestRound > 1 ? "RETEST" : "CREATE",
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    afterData: { reportNo: item.reportNo, taskCategory: item.taskCategory, brand: item.brand, retestRound, result },
    reason: retestRound > 1 ? `Retest lần ${retestRound} cho ${item.styleCode} (${result})` : `Ghi nhận công việc LAB: ${autoSummary}`,
  });
  persistStore(state);
  return NextResponse.json({ item }, { status: 201 });
}
