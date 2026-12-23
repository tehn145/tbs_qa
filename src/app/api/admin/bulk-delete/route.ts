import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionFromCookies, isAdmin, toActorSnapshot } from "@/lib/auth";
import { appendAuditLog, persistStore, readStore, waitForCloudFlush } from "@/lib/server/store";

const BulkDeleteSchema = z.object({
  target: z.enum([
    "QA",
    "LAB_ALL",
    "LAB_FLOW",
    "PROP65",
    "RSL",
    "TAN_CUT",
    "CLAIMS",
    "CFA",
    "CAP",
    "RECYCLE",
    "ALL",
  ]),
  fromDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  toDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  dryRun: z.boolean().optional(),
});

function inRange(dateStr: string | undefined, fromDate?: string, toDate?: string): boolean {
  if (!fromDate && !toDate) return true;
  const d = (dateStr || "").slice(0, 10);
  if (!d) return false;
  if (fromDate && d < fromDate) return false;
  if (toDate && d > toDate) return false;
  return true;
}

const TARGET_LABELS: Record<z.infer<typeof BulkDeleteSchema>["target"], string> = {
  QA: "Tất cả phiếu QA",
  LAB_ALL: "Tất cả dữ liệu LAB (gồm đang test, chờ KQ, Prop 65, RSL, Tân)",
  LAB_FLOW: "LAB luồng test 3.1/3.2 (gồm đang test & chờ KQ)",
  PROP65: "Báo cáo Prop 65",
  RSL: "Báo cáo RSL",
  TAN_CUT: "Ghi nhận cắt liệu (Tân)",
  CLAIMS: "Claims khách hàng",
  CFA: "Phiếu CFA kiểm hàng",
  CAP: "Quản lý CAP",
  RECYCLE: "Tổng hợp Tái chế",
  ALL: "TOÀN BỘ dữ liệu giao dịch (QA + LAB + Claims + CFA + CAP + Tái chế + Alerts)",
};

export async function POST(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  if (!isAdmin(session)) {
    return NextResponse.json(
      { error: "Chỉ Quản trị viên (Admin) mới có quyền xóa dữ liệu hàng loạt." },
      { status: 403 }
    );
  }

  const body = await req.json();
  const parsed = BulkDeleteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Tham số không hợp lệ." }, { status: 400 });
  }

  const { target, dryRun } = parsed.data;
  const fromDate = parsed.data.fromDate || undefined;
  const toDate = parsed.data.toDate || undefined;

  if (fromDate && toDate && fromDate > toDate) {
    return NextResponse.json({ error: "Ngày bắt đầu không được lớn hơn ngày kết thúc." }, { status: 400 });
  }

  const state = readStore();
  const matchLab = (t: (typeof state.labTests)[number]) => {
    const d = t.finishedDate || t.testedDate || t.cutDate || t.testDate;
    if (!inRange(d, fromDate, toDate)) return false;
    if (target === "LAB_ALL" || target === "ALL") return true;
    if (target === "PROP65") return t.poNumber === "PROP65" || (t.taskCategory === "PROP65_32" && t.poNumber !== "RSL");
    if (target === "RSL") return t.poNumber === "RSL";
    if (target === "TAN_CUT") return t.taskCategory === "CUT_MATERIAL" || t.poNumber === "TAN_CUT";
    if (target === "LAB_FLOW") {
      return (
        t.taskCategory !== "CUT_MATERIAL" &&
        t.poNumber !== "TAN_CUT" &&
        t.poNumber !== "PROP65" &&
        t.poNumber !== "RSL"
      );
    }
    return false;
  };

  let deletedCount = 0;
  const breakdown: Record<string, number> = {};

  const qaTargets =
    target === "QA" || target === "ALL"
      ? state.qcInspections.filter((q) => !q.isDeleted && inRange(q.inspectionDate, fromDate, toDate))
      : [];
  const labTargets = ["LAB_ALL", "LAB_FLOW", "PROP65", "RSL", "TAN_CUT", "ALL"].includes(target)
    ? state.labTests.filter(matchLab)
    : [];
  const claimTargets =
    target === "CLAIMS" || target === "ALL"
      ? state.claims.filter((c) => inRange(c.claimDate || c.createdAt, fromDate, toDate))
      : [];
  const cfaTargets =
    target === "CFA" || target === "ALL"
      ? state.cfaInspections.filter((c) => !c.isDeleted && inRange(c.inspectionDate, fromDate, toDate))
      : [];
  const capTargets =
    target === "CAP" || target === "ALL"
      ? state.capItems.filter((c) => inRange(c.targetDate || c.createdAt, fromDate, toDate))
      : [];
  const recycleTargets =
    target === "RECYCLE" || target === "ALL"
      ? state.recycleRecords.filter((r) => inRange(r.recordDate, fromDate, toDate))
      : [];

  if (qaTargets.length) breakdown.QA = qaTargets.length;
  if (labTargets.length) breakdown.LAB = labTargets.length;
  if (claimTargets.length) breakdown.CLAIMS = claimTargets.length;
  if (cfaTargets.length) breakdown.CFA = cfaTargets.length;
  if (capTargets.length) breakdown.CAP = capTargets.length;
  if (recycleTargets.length) breakdown.RECYCLE = recycleTargets.length;

  deletedCount =
    qaTargets.length +
    labTargets.length +
    claimTargets.length +
    cfaTargets.length +
    capTargets.length +
    recycleTargets.length;

  if (dryRun) {
    return NextResponse.json({
      ok: true,
      dryRun: true,
      target,
      label: TARGET_LABELS[target],
      fromDate: fromDate || null,
      toDate: toDate || null,
      matchedCount: deletedCount,
      breakdown,
    });
  }

  // Execute deletion (including in-progress / pending LAB items!)
  if (qaTargets.length > 0) {
    const ids = new Set(qaTargets.map((q) => q.id));
    state.qcInspections = state.qcInspections.filter((q) => !ids.has(q.id));
  }
  if (labTargets.length > 0) {
    const ids = new Set(labTargets.map((t) => t.id));
    state.labTests = state.labTests.filter((t) => !ids.has(t.id));
  }
  if (claimTargets.length > 0) {
    const ids = new Set(claimTargets.map((c) => c.id));
    state.claims = state.claims.filter((c) => !ids.has(c.id));
  }
  if (cfaTargets.length > 0) {
    const ids = new Set(cfaTargets.map((c) => c.id));
    state.cfaInspections = state.cfaInspections.filter((c) => !ids.has(c.id));
  }
  if (capTargets.length > 0) {
    const ids = new Set(capTargets.map((c) => c.id));
    state.capItems = state.capItems.filter((c) => !ids.has(c.id));
  }
  if (recycleTargets.length > 0) {
    const ids = new Set(recycleTargets.map((r) => r.id));
    state.recycleRecords = state.recycleRecords.filter((r) => !ids.has(r.id));
  }
  if (target === "ALL" && !fromDate && !toDate) {
    state.smartAlerts = [];
  }

  const actor = toActorSnapshot(session);
  const rangeText = fromDate || toDate ? `${fromDate || "đầu"} → ${toDate || "nay"}` : "TẤT CẢ NGÀY";
  appendAuditLog(state, {
    entityType: target === "CLAIMS" ? "CLAIM" : target === "QA" || target === "CFA" ? "QC" : "LAB",
    entityId: `bulk_delete_${target}_${Date.now()}`,
    action: "SOFT_DELETE",
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    beforeData: { target, fromDate: fromDate || null, toDate: toDate || null, breakdown },
    reason: `Admin xóa hàng loạt [${TARGET_LABELS[target]}] (${rangeText}): ${deletedCount} bản ghi`,
  });

  persistStore(state);
  await waitForCloudFlush();

  return NextResponse.json({
    ok: true,
    target,
    label: TARGET_LABELS[target],
    fromDate: fromDate || null,
    toDate: toDate || null,
    deletedCount,
    breakdown,
  });
}
