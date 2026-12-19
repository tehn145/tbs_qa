import { NextResponse } from "next/server";
import { z } from "zod";
import { canAccessWorkshop, getSessionFromCookies, toActorSnapshot } from "@/lib/auth";
import {
  appendAuditLog,
  evaluateSmartAlertsForQc,
  nextDocNo,
  persistStore,
  readStore,
} from "@/lib/server/store";
import type { QcInspection } from "@/types/qms";

const DefectSchema = z.object({
  defectCodeId: z.string(),
  code: z.string(),
  name: z.string(),
  severity: z.enum(["MINOR", "MAJOR", "CRITICAL"]),
  qty: z.number().int().min(1),
  note: z.string().optional(),
});

const PhotoSchema = z.object({
  id: z.string(),
  defectCodeId: z.string().optional(),
  defectCodeName: z.string().optional(),
  dataUrl: z.string(),
  watermark: z.object({
    timestamp: z.string(),
    styleCode: z.string(),
    refCode: z.string(),
    workshopName: z.string(),
    lineName: z.string(),
    qcName: z.string(),
  }),
  sizeBytes: z.number(),
  uploadedAt: z.string(),
});

const CreateQcSchema = z.object({
  clientUuid: z.string().min(4),
  inspectionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  inspectionType: z.enum(["INLINE", "ENDLINE", "INPUT_AUDIT", "PROCESS_AUDIT"]).default("PROCESS_AUDIT"),
  workshopId: z.string().min(1),
  lineId: z.string().min(1),
  stageId: z.string().min(1),
  soNumber: z.string().min(1, "Vui lòng nhập số SO / P/O"),
  styleCode: z.string().min(1, "Vui lòng nhập Mã giày"),
  sampleRound: z.enum(["PROTO", "SMS", "FIT", "CONFIRM", "PP", "OTHER"]).default("SMS"),
  workHourSlot: z.string().min(1),
  passedQty: z.number().int().min(0),
  defectiveQty: z.number().int().min(0).optional(),
  notes: z.string().default(""),
  defects: z.array(DefectSchema).default([]),
  photos: z.array(PhotoSchema).default([]),
});

export async function GET(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (session.role === "CLAIMS_MANAGER") {
    return NextResponse.json({ error: "Tài khoản chỉ được cấp quyền Claim khách hàng." }, { status: 403 });
  }

  const url = new URL(req.url);
  const fromDate = url.searchParams.get("fromDate");
  const toDate = url.searchParams.get("toDate");
  const workshopId = url.searchParams.get("workshopId");
  const lineId = url.searchParams.get("lineId");
  const styleCode = url.searchParams.get("styleCode");
  const soNumber = url.searchParams.get("soNumber");
  const inspectorId = url.searchParams.get("inspectorId");

  const state = readStore();
  let list = state.qcInspections.filter((r) => !r.isDeleted);
  if (session.role === "QA" && session.workshopIds.length > 0) {
    list = list.filter((r) => session.workshopIds.includes(r.workshopId) || r.createdBy === session.userId);
  }
  if (fromDate) list = list.filter((r) => r.inspectionDate >= fromDate);
  if (toDate) list = list.filter((r) => r.inspectionDate <= toDate);
  if (workshopId) list = list.filter((r) => r.workshopId === workshopId);
  if (lineId) list = list.filter((r) => r.lineId === lineId);
  if (styleCode) list = list.filter((r) => r.styleCode.toLowerCase().includes(styleCode.toLowerCase()));
  if (soNumber) list = list.filter((r) => r.soNumber.toLowerCase().includes(soNumber.toLowerCase()));
  if (inspectorId) list = list.filter((r) => r.createdBy === inspectorId);

  list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return NextResponse.json({ records: list.slice(0, 200), total: list.length });
}

export async function POST(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (session.role === "DIRECTOR") {
    return NextResponse.json({ error: "Tài khoản PGĐ QLCL ở chế độ xem điều hành (Read-only)." }, { status: 403 });
  }
  if (session.role === "CLAIMS_MANAGER") {
    return NextResponse.json({ error: "Tài khoản chỉ được cấp quyền Claim khách hàng." }, { status: 403 });
  }

  const body = await req.json();
  const parsed = CreateQcSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Dữ liệu báo cáo QA không hợp lệ." }, { status: 400 });
  }

  const d = parsed.data;
  if (!canAccessWorkshop(session, d.workshopId)) {
    return NextResponse.json({ error: "Bạn không được phân công gửi báo cáo cho phân xưởng này." }, { status: 403 });
  }

  const state = readStore();
  const existing = state.qcInspections.find((q) => q.clientUuid === d.clientUuid);
  if (existing) return NextResponse.json({ record: existing, deduplicated: true });

  const totalDefects = d.defects.reduce((s, x) => s + x.qty, 0);
  const criticalCount = d.defects.filter((x) => x.severity === "CRITICAL").reduce((s, x) => s + x.qty, 0);
  const majorCount = d.defects.filter((x) => x.severity === "MAJOR").reduce((s, x) => s + x.qty, 0);
  const minorCount = d.defects.filter((x) => x.severity === "MINOR").reduce((s, x) => s + x.qty, 0);
  const defectiveQty = d.defectiveQty !== undefined ? Math.max(d.defectiveQty, 0) : totalDefects;
  const checkedQty = Math.max(1, d.passedQty + defectiveQty);
  const rftPct = Number(((d.passedQty / checkedQty) * 100).toFixed(1));
  const actor = toActorSnapshot(session);
  const nowIso = new Date().toISOString();

  const record: QcInspection = {
    id: `qa_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    docNo: nextDocNo("QA", d.inspectionDate, state.qcInspections),
    clientUuid: d.clientUuid,
    inspectionDate: d.inspectionDate,
    inspectionType: d.inspectionType,
    workshopId: d.workshopId,
    lineId: d.lineId,
    stageId: d.stageId,
    soNumber: d.soNumber.trim().toUpperCase(),
    styleCode: d.styleCode.trim().toUpperCase(),
    sampleRound: d.sampleRound,
    workHourSlot: d.workHourSlot,
    checkedQty,
    passedQty: d.passedQty,
    defectiveQty,
    totalDefects,
    criticalCount,
    majorCount,
    minorCount,
    rftPct,
    notes: d.notes,
    defects: d.defects,
    photos: d.photos,
    createdBy: session.userId,
    createdBySnap: actor,
    createdAt: nowIso,
    updatedAt: nowIso,
    editHistory: [],
    isSuspiciousEdit: false,
    isDeleted: false,
  };

  state.qcInspections.unshift(record);
  evaluateSmartAlertsForQc(state, record);
  appendAuditLog(state, {
    entityType: "QC",
    entityId: record.id,
    action: "CREATE",
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    afterData: { docNo: record.docNo, styleCode: record.styleCode, checkedQty, totalDefects, rftPct },
    reason: "Gửi báo cáo kiểm soát chất lượng QA",
  });
  persistStore(state);

  return NextResponse.json({ record }, { status: 201 });
}
