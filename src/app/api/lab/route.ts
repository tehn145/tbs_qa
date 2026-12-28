import { NextResponse } from "next/server";
import { z } from "zod";
import { canAccessLab, canGuestView, getSessionFromCookies, isGuestSession, toActorSnapshot } from "@/lib/auth";
import { appendAuditLog, nextDocNo, persistStore, readStore, waitForCloudFlush } from "@/lib/server/store";
import {
  LAB_FACILITY_LABELS,
  LAB_SPEC_TEST_LABELS,
  type LabBrand,
  type LabFacilityCode,
  type LabResultValue,
  type LabSpecTestType,
  type LabTaskCategory,
  type LabTestRecord,
  type LabTestStage,
  type LabTestType,
  type LabWorkflowStage,
} from "@/types/qms";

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

const RESULT_SCOPES = new Set(["LAB_LONG_PROP65", "LAB_UYEN_31_SLIP", "LAB_HA_COMPOUND_34"]);

const CreateLabSchema = z.object({
  testDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  receivedDate: z.string().optional(),
  facility: z.enum(["LAB_31", "LAB_32"]).default("LAB_31"),
  testType: z.enum(["BONDING", "PHYSICAL", "SAFETY", "COLOR_FASTNESS", "ABRASION"]).default("PHYSICAL"),
  taskCategory: z
    .enum(["STANDARD_TEST", "CUT_MATERIAL", "SPEC_REVIEW", "PROP65_32", "LAB31_SLIP", "TEST_EXECUTION", "COMPOUND_34"])
    .default("STANDARD_TEST"),
  specTestType: z.enum(["COLOR", "COMPLETE", "REUSE"]).nullable().optional(),
  testStage: z.enum(["FIRST_TEST", "RETEST"]).default("FIRST_TEST"),
  retestRound: z.number().int().min(1).max(20).optional(),
  brand: z.enum(["CAT", "MERRELL", "SAUCONY", "OTHER"]).default("MERRELL"),
  developmentTeam: z.string().optional(),
  requestedLevel: z.string().optional(),
  materialName: z.string().default(""),
  pdName: z.string().optional(),
  vendor: z.string().optional(),
  application: z.string().optional(),
  materialType: z.string().optional(),
  submissionNo: z.string().optional(),
  season: z.string().optional(),
  outsoleCode: z.string().optional(),
  moldCode: z.string().optional(),
  soleType: z.string().optional(),
  lotDate: z.string().optional(),
  hardnessSpec: z.string().optional(),
  reinforcement: z.string().optional(),
  actualValue: z.string().optional(),
  failureCode: z.string().optional(),
  specDecision: z.enum(["NEED_TEST", "REUSE"]).nullable().optional(),
  parentTestId: z.string().nullable().optional(),
  // Long Prop 65 (Cd/Pb) & 3.2 columns
  collectionName: z.string().optional(),
  groupName: z.string().optional(),
  rangeName: z.string().optional(),
  waitingReleaseDate: z.string().optional(),
  finishedDate: z.string().optional(),
  resendDate: z.string().optional(),
  cdResult: z.enum(["PASS", "FAIL", "N/A"]).optional(),
  pbResult: z.enum(["PASS", "FAIL", "N/A"]).optional(),
  slipResult: z.enum(["PASS", "FAIL", "N/A"]).optional(),
  bondingResult: z.string().optional(),
  flexingResult: z.string().optional(),
  wpFlexingResult: z.string().optional(),
  washingResult: z.string().optional(),
  centrifugeResult: z.string().optional(),
  uvResult: z.string().optional(),
  borrowSampleNote: z.string().optional(),
  // Counts & actors
  skuCount: z.number().int().min(0).optional(),
  cutQty: z.number().int().min(0).optional(),
  testedByName: z.string().optional(),
  attachmentName: z.string().nullable().optional(),
  styleCode: z.string().default("GENERAL"),
  colorway: z.string().default("STD"),
  poNumber: z.string().default("N/A"),
  samplesTested: z.number().int().min(1).default(1),
  samplesFailed: z.number().int().min(0).default(0),
  resultOverride: z.enum(["PASS", "FAIL", "PENDING"]).optional(),
  conditionSummary: z.string().default(""),
  photoUrl: z.string().nullable().optional(),
});

const WorkflowPatchSchema = z.object({
  id: z.string().min(1),
  action: z.enum(["MARK_CUT", "START_TEST", "FINISH_TEST_PENDING_RESULT", "ENTER_RESULT", "MANAGER_EDIT"]),
  cutQty: z.number().int().min(1).optional(),
  note: z.string().optional(),
  // Fields for ENTER_RESULT (Long / Uyên / Hà / Vũ / Admin)
  result: z.enum(["PASS", "FAIL", "PENDING"]).optional(),
  testStage: z.enum(["FIRST_TEST", "RETEST"]).optional(),
  retestRound: z.number().int().min(1).max(20).optional(),
  failureCode: z.string().optional(),
  actualValue: z.string().optional(),
  facility: z.enum(["LAB_31", "LAB_32"]).optional(),
  cdResult: z.enum(["PASS", "FAIL", "N/A"]).optional(),
  pbResult: z.enum(["PASS", "FAIL", "N/A"]).optional(),
  slipResult: z.enum(["PASS", "FAIL", "N/A"]).optional(),
  finishedDate: z.string().optional(),
  bondingResult: z.string().optional(),
  flexingResult: z.string().optional(),
  attachmentName: z.string().optional(),
  // Extra fields for MANAGER_EDIT (Vũ / Admin rollback & full edit)
  workflowStage: z.enum(["WAITING_CUT", "READY_FOR_TEST", "TESTING", "TESTED_PENDING_RESULT", "FAIL_WAIT_RETEST", "COMPLETED"]).optional(),
  styleCode: z.string().optional(),
  submissionNo: z.string().optional(),
  materialName: z.string().optional(),
  colorway: z.string().optional(),
  vendor: z.string().optional(),
  brand: z.enum(["CAT", "MERRELL", "SAUCONY", "OTHER"]).optional(),
  testDate: z.string().optional(),
  conditionSummary: z.string().optional(),
});

export async function GET(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  const url = new URL(req.url);
  const tanOnly = url.searchParams.get("tanOnly") === "1";
  const canViewTanAsClaims = session.role === "CLAIMS_MANAGER" && tanOnly;
  if (!canAccessLab(session) && !canViewTanAsClaims) {
    return NextResponse.json(
      { error: "Chỉ nhân sự phòng LAB, Trưởng phòng LAB, PGĐ QLCL hoặc Admin mới được truy cập." },
      { status: 403 }
    );
  }

  const facility = url.searchParams.get("facility");
  const mineOnly = url.searchParams.get("mine") === "1";
  const state = readStore();

  if (tanOnly) {
    const tanItems = [...state.labTests]
      .filter((t) => t.poNumber === "TAN_CUT" || t.taskCategory === "CUT_MATERIAL")
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return NextResponse.json({
      items: tanItems,
      facilities: [],
      staffKpis: [],
      queues: { waitingCut: [], readyForTest: [], testing: [], pendingResult: [] },
      pendingRetests: [],
      canSeeAllLab: false,
    });
  }

  const guest = isGuestSession(session);
  const guestCanLabFlow = canGuestView(session, "LAB_FLOW");
  const guestCanProp65Rsl = canGuestView(session, "PROP65_RSL");
  const canSeeAllLab =
    session.role === "ADMIN" || session.role === "DIRECTOR" || session.role === "LAB_MANAGER" || (guest && guestCanLabFlow);

  const allTests = [...state.labTests].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  if (guest && !guestCanLabFlow && guestCanProp65Rsl) {
    const propItems = allTests.filter(
      (t) =>
        t.poNumber === "PROP65" ||
        t.poNumber === "RSL" ||
        t.poNumber === "TAN_CUT" ||
        t.taskCategory === "CUT_MATERIAL" ||
        t.taskCategory === "PROP65_32"
    );
    return NextResponse.json({
      items: propItems,
      facilities: [],
      staffKpis: [],
      queues: { waitingCut: [], readyForTest: [], testing: [], pendingResult: [] },
      pendingRetests: [],
      canSeeAllLab: false,
    });
  }

  // Pipeline queues (strictly exclude Tân cutting, Prop 65, and RSL standalone logs!)
  const flowTests = allTests.filter(
    (t) =>
      t.taskCategory !== "CUT_MATERIAL" &&
      t.poNumber !== "TAN_CUT" &&
      t.poNumber !== "PROP65" &&
      t.poNumber !== "RSL"
  );
  const readyForTest = flowTests.filter((t) => t.workflowStage === "READY_FOR_TEST" || t.workflowStage === "WAITING_CUT");
  const testing = flowTests.filter((t) => t.workflowStage === "TESTING");
  const pendingResult = flowTests.filter((t) => t.workflowStage === "TESTED_PENDING_RESULT" || t.workflowStage === "TESTING");
  const pendingRetests = flowTests.filter(
    (t) =>
      (t.workflowStage === "FAIL_WAIT_RETEST" || (t.result === "FAIL" && !t.isFinalPass)) &&
      t.result === "FAIL" &&
      !t.isFinalPass
  );

  // Scoped personal history list
  let items = allTests;
  if (!canSeeAllLab || mineOnly) {
    items = allTests.filter((t) => {
      if (t.createdBy === session.userId || (!t.createdBy && t.testerName === session.fullName)) return true;
      if (session.taskScope === "LAB_TAN_CUT" && t.cutByName === session.fullName) return true;
      if (session.taskScope === "LAB_HIEU_SKU" && t.testedByName === session.fullName) return true;
      if (RESULT_SCOPES.has(session.taskScope || "") && t.resultByName === session.fullName) return true;
      return false;
    });
  }
  if (facility && facility !== "ALL") items = items.filter((t) => t.facility === facility);

  const facilities = (["LAB_31", "LAB_32"] as const).map((fac) => {
    const recs = state.labTests.filter((t) => t.facility === fac);
    const total = recs.length;
    const pass = recs.filter((t) => t.result === "PASS").length;
    const fail = recs.filter((t) => t.result === "FAIL").length;
    const pending = recs.filter((t) => t.result === "PENDING").length;
    const decided = pass + fail;
    return {
      facility: fac,
      label: LAB_FACILITY_LABELS[fac],
      total,
      pass,
      fail,
      pending,
      passRate: decided > 0 ? Number(((pass / decided) * 100).toFixed(1)) : 100,
    };
  });

  // Auto-calculated Daily/Total KPI per LAB employee (zero duplicate typing!)
  const labUsers = state.users.filter((u) => u.role === "QA_LAB" || u.role === "LAB_MANAGER");
  const todayStr = new Date().toISOString().slice(0, 10);
  const staffKpis = labUsers.map((u) => {
    const own = state.labTests.filter(
      (t) =>
        t.createdBy === u.id ||
        (!t.createdBy && t.testerName === u.fullName) ||
        t.cutByName === u.fullName ||
        t.testedByName === u.fullName ||
        t.resultByName === u.fullName
    );
    const todayOwn = own.filter(
      (t) => t.testDate === todayStr || t.cutDate === todayStr || t.testedDate === todayStr || t.finishedDate === todayStr
    );
    const totalCut = state.labTests
      .filter((t) => t.createdBy === u.id || t.cutByName === u.fullName)
      .reduce((s, t) => s + (t.cutQty || 0), 0);
    const totalSku = state.labTests
      .filter((t) => t.createdBy === u.id || t.testedByName === u.fullName)
      .reduce((s, t) => s + (t.skuCount || 0), 0);
    const colorCount = own.filter((t) => t.specTestType === "COLOR").length;
    const completeCount = own.filter((t) => t.specTestType === "COMPLETE").length;
    const reuseCount = own.filter((t) => t.specTestType === "REUSE" || t.specDecision === "REUSE").length;
    const retestCount = own.filter((t) => t.testStage === "RETEST" || (t.retestRound || 1) > 1).length;
    return {
      userId: u.id,
      fullName: u.fullName,
      taskScope: u.taskScope,
      title: u.title || "",
      totalRecords: own.length,
      todayRecords: todayOwn.length,
      passCount: own.filter((t) => t.result === "PASS").length,
      failCount: own.filter((t) => t.result === "FAIL").length,
      pendingCount: own.filter((t) => t.result === "PENDING").length,
      totalCut,
      totalSku,
      colorCount,
      completeCount,
      reuseCount,
      retestCount,
    };
  });

  return NextResponse.json({
    items,
    facilities,
    staffKpis: canSeeAllLab ? staffKpis : staffKpis.filter((k) => k.userId === session.userId),
    queues: {
      waitingCut: [],
      readyForTest:
        canSeeAllLab ||
        session.taskScope === "LAB_HIEU_SKU" ||
        session.taskScope === "LAB_HAI_MERRELL" ||
        session.taskScope === "LAB_HANG_CAT_SAUCONY" ||
        RESULT_SCOPES.has(session.taskScope || "")
          ? readyForTest
          : [],
      testing: canSeeAllLab || session.taskScope === "LAB_HIEU_SKU" || RESULT_SCOPES.has(session.taskScope || "") ? testing : [],
      pendingResult: canSeeAllLab || RESULT_SCOPES.has(session.taskScope || "") || session.taskScope === "LAB_HIEU_SKU" ? pendingResult : [],
    },
    pendingRetests:
      canSeeAllLab || RESULT_SCOPES.has(session.taskScope || "")
        ? pendingRetests
        : pendingRetests.filter((r) => r.createdBy === session.userId || r.resultByName === session.fullName),
    canSeeAllLab,
  });
}

export async function POST(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (isGuestSession(session) || session.role === "DIRECTOR" || session.role === "LAB_MANAGER") {
    return NextResponse.json(
      { error: "Tài khoản quản lý/PGĐ/Khách ở chế độ xem giám sát (Read-only)." },
      { status: 403 }
    );
  }
  if (!canAccessLab(session)) {
    return NextResponse.json({ error: "Chỉ nhân sự phòng LAB hoặc Admin được gửi báo cáo LAB." }, { status: 403 });
  }

  const body = await req.json();
  const parsed = CreateLabSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Dữ liệu báo cáo LAB không hợp lệ" }, { status: 400 });
  }

  const d = parsed.data;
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
  if (session.taskScope === "LAB_HANG_CAT_SAUCONY" && !["CAT", "MERRELL", "SAUCONY"].includes(d.brand)) {
    return NextResponse.json({ error: "Chị Hằng chỉ phụ trách Spec hãng CAT, Merrell và Saucony." }, { status: 403 });
  }

  const state = readStore();
  const actor = toActorSnapshot(session);
  const nowIso = new Date().toISOString();

  // Compute specTestType & initial workflowStage / result strictly by business pipeline
  let specTestType: LabSpecTestType | null = d.specTestType ?? null;
  let workflowStage: LabWorkflowStage = "COMPLETED";
  let result: LabResultValue = "PENDING";
  let testStage: LabTestStage = d.testStage || "FIRST_TEST";
  let retestRound = d.retestRound || 1;

  if (d.taskCategory === "SPEC_REVIEW") {
    if (!specTestType) {
      if (d.specDecision === "REUSE") specTestType = "REUSE";
      else if (d.materialType === "new color") specTestType = "COLOR";
      else specTestType = "COMPLETE";
    }
    if (specTestType === "REUSE") {
      workflowStage = "COMPLETED";
      result = "PASS";
    } else {
      workflowStage = "READY_FOR_TEST"; // Direct handoff Hằng/Hải -> Hiệu (no cutting queue!)
      result = "PENDING";
    }
  } else if (d.taskCategory === "CUT_MATERIAL") {
    // Tân cutting is stored standalone like Prop 65 / RSL — NEVER pushed into LAB test queue!
    workflowStage = "COMPLETED";
    result = "PASS";
  } else if (d.taskCategory === "TEST_EXECUTION") {
    workflowStage = "TESTED_PENDING_RESULT"; // Hiệu NEVER enters PASS/FAIL!
    result = "PENDING";
  } else {
    // Result entry roles: Long / Uyên / Hà
    result = d.resultOverride === "FAIL" || d.samplesFailed > 0 ? "FAIL" : "PASS";
    if (d.taskCategory === "PROP65_32" && (d.cdResult === "FAIL" || d.pbResult === "FAIL")) result = "FAIL";
    if (d.taskCategory === "LAB31_SLIP" && d.slipResult === "FAIL") result = "FAIL";

    if (d.parentTestId) {
      testStage = "RETEST";
      const parent = state.labTests.find((t) => t.id === d.parentTestId);
      if (parent) {
        retestRound = d.retestRound || (parent.retestRound || 1) + 1;
        if (result === "PASS") {
          parent.isFinalPass = true;
          parent.workflowStage = "COMPLETED";
          state.labTests.forEach((t) => {
            if (t.parentTestId === parent.id || t.id === parent.parentTestId) {
              t.isFinalPass = true;
              t.workflowStage = "COMPLETED";
            }
          });
        }
      }
    } else if (testStage === "RETEST" && retestRound < 2) {
      retestRound = 2;
    }
    workflowStage = result === "FAIL" ? "FAIL_WAIT_RETEST" : "COMPLETED";
  }

  const autoSummary =
    d.conditionSummary.trim() ||
    (d.taskCategory === "SPEC_REVIEW"
      ? `${specTestType ? LAB_SPEC_TEST_LABELS[specTestType] : "Spec"} (${d.brand}) — ${d.materialName}`
      : d.taskCategory === "CUT_MATERIAL"
      ? `Cắt ${d.cutQty || d.samplesTested} liệu (${d.brand}): ${d.materialName} → Chờ Hiệu test`
      : d.taskCategory === "TEST_EXECUTION"
      ? `Đã tiến hành test ${d.skuCount || 1} SKU (${d.brand}) — Chưa có kết quả (chờ Long/Uyên/Hà)`
      : d.taskCategory === "PROP65_32"
      ? `Prop 65 (3.2) [${testStage === "RETEST" ? `Retest lần ${retestRound}` : "Test lần đầu"}]: Cd=${d.cdResult || "PASS"}, Pb=${d.pbResult || "PASS"} → ${result}`
      : d.taskCategory === "LAB31_SLIP"
      ? `3.1 & Slip Test [${testStage === "RETEST" ? `Retest lần ${retestRound}` : "Test lần đầu"}]: Slip=${d.slipResult || result} → ${result}`
      : d.taskCategory === "COMPOUND_34"
      ? `Compounds 3.1 / Đế 3.4 / In Ép [${testStage === "RETEST" ? `Retest lần ${retestRound}` : "Test lần đầu"}] → ${result}`
      : `${LAB_FACILITY_LABELS[d.facility]} — ${result}`);

  const item: LabTestRecord = {
    id: `lab_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    reportNo: nextDocNo("LAB", d.testDate, state.labTests),
    testDate: d.testDate,
    receivedDate: d.receivedDate || d.testDate,
    weekNo: isoWeek(d.testDate),
    monthNo: Number(d.testDate.slice(5, 7)),
    yearNo: Number(d.testDate.slice(0, 4)),
    facility: d.facility as LabFacilityCode,
    testType: d.testType as LabTestType,
    taskCategory: d.taskCategory as LabTaskCategory,
    specTestType,
    workflowStage,
    testStage,
    brand: d.brand as LabBrand,
    developmentTeam: d.developmentTeam?.trim() || undefined,
    requestedLevel: d.requestedLevel?.trim() || undefined,
    materialName: d.materialName.trim(),
    pdName: d.pdName?.trim() || undefined,
    vendor: d.vendor?.trim() || undefined,
    application: d.application?.trim() || undefined,
    materialType:
      d.materialType?.trim() ||
      (specTestType === "COLOR" ? "new color" : specTestType === "COMPLETE" ? "new material" : specTestType === "REUSE" ? "existing" : undefined),
    submissionNo: d.submissionNo?.trim() || undefined,
    season: d.season?.trim() || undefined,
    outsoleCode: d.outsoleCode?.trim() || undefined,
    moldCode: d.moldCode?.trim() || undefined,
    soleType: d.soleType?.trim() || undefined,
    lotDate: d.lotDate?.trim() || undefined,
    hardnessSpec: d.hardnessSpec?.trim() || undefined,
    reinforcement: d.reinforcement?.trim() || undefined,
    actualValue: d.actualValue?.trim() || undefined,
    failureCode: result === "FAIL" ? d.failureCode?.trim() || undefined : undefined,
    specDecision: specTestType === "REUSE" ? "REUSE" : specTestType ? "NEED_TEST" : d.specDecision ?? null,
    retestRound,
    parentTestId: d.parentTestId ?? null,
    isFinalPass: result === "PASS",
    collectionName: d.collectionName?.trim() || undefined,
    groupName: d.groupName?.trim() || undefined,
    rangeName: d.rangeName?.trim() || undefined,
    waitingReleaseDate: d.waitingReleaseDate?.trim() || undefined,
    finishedDate: result !== "PENDING" ? d.finishedDate || d.testDate : undefined,
    resendDate: d.resendDate?.trim() || undefined,
    cdResult: d.cdResult,
    pbResult: d.pbResult,
    slipResult: d.slipResult,
    bondingResult: d.bondingResult?.trim() || undefined,
    flexingResult: d.flexingResult?.trim() || undefined,
    wpFlexingResult: d.wpFlexingResult?.trim() || undefined,
    washingResult: d.washingResult?.trim() || undefined,
    centrifugeResult: d.centrifugeResult?.trim() || undefined,
    uvResult: d.uvResult?.trim() || undefined,
    borrowSampleNote: d.borrowSampleNote?.trim() || undefined,
    skuCount: d.skuCount ?? (d.taskCategory === "TEST_EXECUTION" ? 1 : 0),
    cutQty: d.cutQty ?? (d.taskCategory === "CUT_MATERIAL" ? d.samplesTested : 0),
    cutByName: d.taskCategory === "CUT_MATERIAL" ? actor.fullName : undefined,
    cutDate: d.taskCategory === "CUT_MATERIAL" ? d.testDate : undefined,
    testedByName:
      d.taskCategory === "TEST_EXECUTION"
        ? actor.fullName
        : d.testedByName?.trim() || undefined,
    testedDate: d.taskCategory === "TEST_EXECUTION" ? d.testDate : undefined,
    resultByName: RESULT_SCOPES.has(session.taskScope || "") || (session.role === "ADMIN" && result !== "PENDING") ? actor.fullName : undefined,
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
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  state.labTests.unshift(item);
  if (result === "FAIL") {
    state.smartAlerts.unshift({
      id: `al_${Date.now()}_lab`,
      alertType: "LAB_FAIL",
      severity: "CRITICAL",
      message: `${LAB_FACILITY_LABELS[d.facility]} FAIL (${testStage === "RETEST" ? `Retest lần ${retestRound}` : "Lần đầu"}): ${item.styleCode}${item.failureCode ? ` [${item.failureCode}]` : ""} — ${autoSummary}.`,
      isResolved: false,
      createdAt: nowIso,
    });
  }

  appendAuditLog(state, {
    entityType: "LAB",
    entityId: item.id,
    action: testStage === "RETEST" ? "RETEST" : "CREATE",
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    afterData: {
      reportNo: item.reportNo,
      taskCategory: item.taskCategory,
      specTestType,
      workflowStage,
      testStage,
      retestRound,
      result,
    },
    reason: autoSummary,
  });
  persistStore(state);
  await waitForCloudFlush();
  return NextResponse.json({ item }, { status: 201 });
}

export async function PATCH(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (isGuestSession(session) || session.role === "DIRECTOR") {
    return NextResponse.json({ error: "Tài khoản PGĐ QLCL / Khách ở chế độ xem giám sát (Read-only)." }, { status: 403 });
  }
  if (!canAccessLab(session)) {
    return NextResponse.json({ error: "Không có quyền cập nhật quy trình LAB." }, { status: 403 });
  }

  const body = await req.json();
  const parsed = WorkflowPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Dữ liệu cập nhật không hợp lệ." }, { status: 400 });
  }

  const d = parsed.data;
  const state = readStore();
  const record = state.labTests.find((t) => t.id === d.id);
  if (!record) return NextResponse.json({ error: "Không tìm thấy phiếu LAB." }, { status: 404 });

  const actor = toActorSnapshot(session);
  const today = new Date().toISOString().slice(0, 10);
  const nowIso = new Date().toISOString();
  const prevStage = record.workflowStage;
  const prevResult = record.result;

  const isLabAdmin = session.role === "ADMIN" || session.role === "LAB_MANAGER";

  if (d.action === "MARK_CUT") {
    if (!isLabAdmin && session.taskScope !== "LAB_TAN_CUT") {
      return NextResponse.json({ error: "Chỉ chị Thái Thị Tân, anh Vũ hoặc Admin được xác nhận đã cắt liệu." }, { status: 403 });
    }
    record.workflowStage = "READY_FOR_TEST";
    record.cutByName = actor.fullName;
    record.cutDate = today;
    record.cutQty = d.cutQty ?? Math.max(1, record.cutQty || record.samplesTested || 1);
    record.samplesTested = record.cutQty;
    record.result = "PENDING";
    record.conditionSummary = `Đã cắt ${record.cutQty} liệu bởi ${actor.fullName}${d.note ? ` (${d.note})` : ""} — Chờ Hiệu test`;
  } else if (d.action === "START_TEST") {
    if (!isLabAdmin && session.taskScope !== "LAB_HIEU_SKU") {
      return NextResponse.json({ error: "Chỉ anh Bùi Văn Hiệu, anh Vũ hoặc Admin được nhấn Bắt đầu test." }, { status: 403 });
    }
    // Single-click flow: Hiệu clicks "Bắt đầu test" once -> immediately ready for Long/Uyên/Hà to enter results
    record.workflowStage = "TESTED_PENDING_RESULT";
    record.testedByName = actor.fullName;
    record.testedDate = today;
    record.skuCount = Math.max(1, record.skuCount || 1);
    record.result = "PENDING";
    const commentPart = record.conditionSummary ? ` | Comment: ${record.conditionSummary.replace(/^.*Comment:\s*/i, "")}` : "";
    record.conditionSummary = `${actor.fullName} đã bắt đầu test — Chờ nhập kết quả${commentPart}${d.note ? ` · ${d.note}` : ""}`;
  } else if (d.action === "FINISH_TEST_PENDING_RESULT") {
    if (!isLabAdmin && session.taskScope !== "LAB_HIEU_SKU") {
      return NextResponse.json({ error: "Chỉ anh Bùi Văn Hiệu, anh Vũ hoặc Admin được chuyển mẫu sang chờ kết quả." }, { status: 403 });
    }
    record.workflowStage = "TESTED_PENDING_RESULT";
    record.testedByName = actor.fullName;
    record.testedDate = today;
    record.skuCount = Math.max(1, record.skuCount || 1);
    record.result = "PENDING"; // Explicitly NO pass/fail result yet!
    record.conditionSummary = `Đã test xong bởi ${actor.fullName} — Chờ Long / Uyên / Hà nhập kết quả PASS/FAIL${d.note ? ` · ${d.note}` : ""}`;
  } else if (d.action === "ENTER_RESULT") {
    if (!isLabAdmin && !RESULT_SCOPES.has(session.taskScope || "")) {
      return NextResponse.json(
        { error: "Chỉ Long, Uyên, Hà, anh Vũ (hoặc Admin) được nhập kết quả PASS/FAIL." },
        { status: 403 }
      );
    }
    if (!d.result || d.result === "PENDING") {
      return NextResponse.json({ error: "Vui lòng chọn kết quả PASS hoặc FAIL." }, { status: 400 });
    }
    let nextResult: "PASS" | "FAIL" = d.result;
    if (d.cdResult === "FAIL" || d.pbResult === "FAIL" || d.slipResult === "FAIL") {
      nextResult = "FAIL";
    }
    const nextStage: LabTestStage = d.testStage || (record.result === "FAIL" ? "RETEST" : "FIRST_TEST");
    const nextRound =
      nextStage === "RETEST"
        ? Math.max(2, d.retestRound || (record.retestRound || 1) + 1)
        : d.retestRound || 1;

    record.result = nextResult;
    record.testStage = nextStage;
    record.retestRound = nextRound;
    record.workflowStage = nextResult === "FAIL" ? "FAIL_WAIT_RETEST" : "COMPLETED";
    record.isFinalPass = nextResult === "PASS";
    record.resultByName = actor.fullName;
    record.finishedDate = d.finishedDate || today;
    if (d.facility) record.facility = d.facility;
    if (d.actualValue !== undefined) record.actualValue = d.actualValue.trim() || undefined;
    if (d.cdResult) record.cdResult = d.cdResult;
    if (d.pbResult) record.pbResult = d.pbResult;
    if (d.slipResult) record.slipResult = d.slipResult;
    if (d.bondingResult !== undefined) record.bondingResult = d.bondingResult.trim() || undefined;
    if (d.flexingResult !== undefined) record.flexingResult = d.flexingResult.trim() || undefined;
    if (d.attachmentName !== undefined) record.attachmentName = d.attachmentName.trim() || null;

    if (nextResult === "FAIL") {
      record.failureCode = d.failureCode?.trim() || undefined;
      record.samplesFailed = Math.max(1, record.samplesFailed || 1);
    } else {
      record.failureCode = undefined;
      record.samplesFailed = 0;
    }

    const stageLabel = nextStage === "RETEST" ? `Retest lần ${nextRound}` : "Test lần đầu";
    record.conditionSummary = `${stageLabel}: ${nextResult}${record.failureCode ? ` [${record.failureCode}]` : ""}${
      record.actualValue ? ` · Đo: ${record.actualValue}` : ""
    }${d.note ? ` · ${d.note}` : ""} (Nhập KQ: ${actor.fullName})`;

    if (nextResult === "FAIL") {
      state.smartAlerts.unshift({
        id: `al_${Date.now()}_lab_fail`,
        alertType: "LAB_FAIL",
        severity: "CRITICAL",
        message: `${LAB_FACILITY_LABELS[record.facility]} FAIL (${stageLabel}): ${record.styleCode}${
          record.failureCode ? ` [${record.failureCode}]` : ""
        } — cần Retest đến khi Đạt.`,
        isResolved: false,
        createdAt: nowIso,
      });
    }
  } else if (d.action === "MANAGER_EDIT") {
    if (!isLabAdmin) {
      return NextResponse.json(
        { error: "Chỉ Trưởng phòng LAB (Lê Trường Vũ) hoặc Admin được chỉnh sửa / lùi bước phiếu LAB." },
        { status: 403 }
      );
    }
    if (d.workflowStage) record.workflowStage = d.workflowStage;
    if (d.result) record.result = d.result;
    if (d.facility) record.facility = d.facility;
    if (d.styleCode !== undefined && d.styleCode.trim()) record.styleCode = d.styleCode.trim().toUpperCase();
    if (d.submissionNo !== undefined) record.submissionNo = d.submissionNo.trim() || undefined;
    if (d.materialName !== undefined) record.materialName = d.materialName.trim();
    if (d.colorway !== undefined) record.colorway = d.colorway.trim();
    if (d.vendor !== undefined) record.vendor = d.vendor.trim() || undefined;
    if (d.brand) record.brand = d.brand;
    if (d.testDate && /^\d{4}-\d{2}-\d{2}$/.test(d.testDate)) record.testDate = d.testDate;
    if (d.testStage) record.testStage = d.testStage;
    if (d.retestRound !== undefined) record.retestRound = d.retestRound;
    if (d.actualValue !== undefined) record.actualValue = d.actualValue.trim() || undefined;
    if (d.conditionSummary !== undefined) record.conditionSummary = d.conditionSummary.trim();

    // Keep state consistent when rolling back or forcing status
    if (d.workflowStage === "READY_FOR_TEST" || d.workflowStage === "WAITING_CUT") {
      record.result = d.result || "PENDING";
      if (record.result === "PENDING") {
        record.isFinalPass = false;
        record.failureCode = undefined;
        record.resultByName = undefined;
        record.testedByName = undefined;
        record.samplesFailed = 0;
      }
    } else if (d.workflowStage === "TESTING" || d.workflowStage === "TESTED_PENDING_RESULT") {
      record.result = d.result || "PENDING";
      if (record.result === "PENDING") {
        record.isFinalPass = false;
        record.failureCode = undefined;
        record.resultByName = undefined;
        record.samplesFailed = 0;
      }
    } else if (record.result === "PASS") {
      record.isFinalPass = true;
      record.failureCode = undefined;
      record.samplesFailed = 0;
      if (!d.workflowStage) record.workflowStage = "COMPLETED";
    } else if (record.result === "FAIL") {
      record.isFinalPass = false;
      record.failureCode = d.failureCode?.trim() || record.failureCode || undefined;
      record.samplesFailed = Math.max(1, record.samplesFailed || 1);
      if (!d.workflowStage) record.workflowStage = "FAIL_WAIT_RETEST";
    } else if (d.failureCode !== undefined) {
      record.failureCode = d.failureCode.trim() || undefined;
    }

    if (d.note?.trim()) {
      record.conditionSummary = `${record.conditionSummary ? `${record.conditionSummary} · ` : ""}[${actor.fullName}: ${d.note.trim()}]`;
    }
  }

  record.updatedAt = nowIso;
  appendAuditLog(state, {
    entityType: "LAB",
    entityId: record.id,
    action: d.action === "ENTER_RESULT" && record.testStage === "RETEST" ? "RETEST" : "UPDATE",
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    beforeData: { workflowStage: prevStage, result: prevResult },
    afterData: {
      action: d.action,
      workflowStage: record.workflowStage,
      result: record.result,
      testStage: record.testStage,
      retestRound: record.retestRound,
      failureCode: record.failureCode,
    },
    reason: `Cập nhật LAB ${record.reportNo}: ${d.action} → ${record.workflowStage}`,
  });

  persistStore(state);
  await waitForCloudFlush();
  return NextResponse.json({ item: record });
}

export async function DELETE(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (isGuestSession(session) || (session.role !== "ADMIN" && session.role !== "LAB_MANAGER")) {
    return NextResponse.json({ error: "Chỉ Trưởng phòng LAB (Lê Trường Vũ) hoặc Admin mới có quyền xóa phiếu LAB." }, { status: 403 });
  }

  const url = new URL(req.url);
  let id = url.searchParams.get("id") || "";
  if (!id) {
    try {
      const body = (await req.json()) as { id?: string };
      id = body.id || "";
    } catch {
      id = "";
    }
  }
  if (!id) return NextResponse.json({ error: "Thiếu mã phiếu LAB cần xóa." }, { status: 400 });

  const state = readStore();
  const idx = state.labTests.findIndex((t) => t.id === id);
  if (idx === -1) return NextResponse.json({ error: "Không tìm thấy phiếu LAB." }, { status: 404 });

  const removed = state.labTests[idx];
  state.labTests.splice(idx, 1);

  const actor = toActorSnapshot(session);
  appendAuditLog(state, {
    entityType: "LAB",
    entityId: removed.id,
    action: "SOFT_DELETE",
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    beforeData: {
      reportNo: removed.reportNo,
      styleCode: removed.styleCode,
      materialName: removed.materialName,
      result: removed.result,
    },
    reason: `Admin xóa phiếu LAB ${removed.reportNo}`,
  });

  persistStore(state);
  await waitForCloudFlush();
  return NextResponse.json({ ok: true, deletedId: removed.id, reportNo: removed.reportNo });
}
