import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionFromCookies, toActorSnapshot } from "@/lib/auth";
import { appendAuditLog, nextDocNo, persistStore, readStore } from "@/lib/server/store";
import { LAB_FACILITY_LABELS, type LabTestRecord } from "@/types/qms";

function isoWeek(dateStr: string): number {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

const CreateLabSchema = z.object({
  testDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  facility: z.enum(["LAB_31", "LAB_32", "LAB_T2_TECH", "LAB_T34_PROD"]),
  testType: z.enum(["BONDING", "PHYSICAL", "SAFETY", "COLOR_FASTNESS", "ABRASION"]),
  styleCode: z.string().min(1),
  colorway: z.string().default("BLK"),
  poNumber: z.string().min(1),
  samplesTested: z.number().int().min(1),
  samplesFailed: z.number().int().min(0),
  conditionSummary: z.string().min(3),
  photoUrl: z.string().nullable().optional(),
});

export async function GET(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (session.role === "CLAIMS_MANAGER") return NextResponse.json({ error: "Tài khoản chỉ có quyền phân hệ Claim." }, { status: 403 });

  const url = new URL(req.url);
  const facility = url.searchParams.get("facility");
  const state = readStore();

  let items = [...state.labTests];
  if (facility && facility !== "ALL") items = items.filter((t) => t.facility === facility);
  items.sort((a, b) => b.testDate.localeCompare(a.testDate));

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

  return NextResponse.json({ items, facilities });
}

export async function POST(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (session.role === "CLAIMS_MANAGER") return NextResponse.json({ error: "Không đủ quyền." }, { status: 403 });

  const body = await req.json();
  const parsed = CreateLabSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Dữ liệu báo cáo LAB không hợp lệ" }, { status: 400 });
  }

  const state = readStore();
  const actor = toActorSnapshot(session);
  const d = parsed.data;
  const result = d.samplesFailed > 0 ? "FAIL" : "PASS";

  const item: LabTestRecord = {
    id: `lab_${Date.now()}`,
    reportNo: nextDocNo("LAB", d.testDate, state.labTests),
    testDate: d.testDate,
    weekNo: isoWeek(d.testDate),
    monthNo: Number(d.testDate.slice(5, 7)),
    yearNo: Number(d.testDate.slice(0, 4)),
    facility: d.facility,
    testType: d.testType,
    styleCode: d.styleCode.trim().toUpperCase(),
    colorway: d.colorway.trim().toUpperCase(),
    poNumber: d.poNumber.trim().toUpperCase(),
    samplesTested: d.samplesTested,
    samplesFailed: d.samplesFailed,
    result,
    conditionSummary: d.conditionSummary.trim(),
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
      message: `${LAB_FACILITY_LABELS[d.facility]} FAIL (${d.testType}): ${item.styleCode} P/O ${item.poNumber} — ${d.samplesFailed}/${d.samplesTested} mẫu lỗi (${d.conditionSummary}).`,
      isResolved: false,
      createdAt: new Date().toISOString(),
    });
  }

  appendAuditLog(state, {
    entityType: "LAB",
    entityId: item.id,
    action: "CREATE",
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    afterData: { reportNo: item.reportNo, facility: item.facility, result },
    reason: `Báo cáo kiểm nghiệm ${LAB_FACILITY_LABELS[d.facility]}`,
  });
  persistStore(state);
  return NextResponse.json({ item }, { status: 201 });
}
