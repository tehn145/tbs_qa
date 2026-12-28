import { NextResponse } from "next/server";
import { z } from "zod";
import { calculateAqlPlan, evaluateCfaResult } from "@/lib/aql-calculator";
import { canAccessCfa, canGuestView, getSessionFromCookies, isGuestSession, toActorSnapshot } from "@/lib/auth";
import { appendAuditLog, nextDocNo, persistStore, readStore } from "@/lib/server/store";
import type { CfaInspection } from "@/types/qms";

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

const CreateCfaSchema = z.object({
  clientUuid: z.string().min(4),
  inspectionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  poNumber: z.string().min(1, "Vui lòng nhập P/O"),
  soNumber: z.string().default(""),
  styleCode: z.string().min(1, "Vui lòng nhập Mã giày"),
  customerName: z.string().default("Export Buyer"),
  workshopId: z.string().default("ws-finish"),
  lineId: z.string().default("ln-fi-2"),
  lotSize: z.number().int().min(2),
  inspectionMethod: z.enum(["AQL", "FULL_100"]).default("AQL"),
  orderType: z.enum(["NORMAL", "SPECIAL_DOUBLE"]).default("NORMAL"),
  aqlMajor: z.number().default(2.5),
  notes: z.string().default(""),
  defects: z.array(DefectSchema).default([]),
  photos: z.array(PhotoSchema).default([]),
});

export async function GET(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (!canAccessCfa(session)) {
    return NextResponse.json({ error: "Chỉ nhân sự phụ trách CFA (Trần Thị Kim Thoa), PGĐ QLCL hoặc Admin mới được xem phiếu CFA." }, { status: 403 });
  }

  const url = new URL(req.url);
  const fromDate = url.searchParams.get("fromDate");
  const toDate = url.searchParams.get("toDate");
  const poNumber = url.searchParams.get("poNumber");
  const styleCode = url.searchParams.get("styleCode");
  const resultFilter = url.searchParams.get("result");

  if (isGuestSession(session) && !canGuestView(session, "RECORDS_CFA") && !canGuestView(session, "CFA_ANALYTICS")) {
    return NextResponse.json({ error: "Tài khoản Khách chưa được cấp quyền xem phiếu kiểm hàng CFA." }, { status: 403 });
  }
  const state = readStore();
  let list = state.cfaInspections.filter((c) => !c.isDeleted);
  if (fromDate) list = list.filter((c) => c.inspectionDate >= fromDate);
  if (toDate) list = list.filter((c) => c.inspectionDate <= toDate);
  if (poNumber) list = list.filter((c) => c.poNumber.toLowerCase().includes(poNumber.toLowerCase()));
  if (styleCode) list = list.filter((c) => c.styleCode.toLowerCase().includes(styleCode.toLowerCase()));
  if (resultFilter === "PASS" || resultFilter === "FAIL") list = list.filter((c) => c.result === resultFilter);

  list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return NextResponse.json({ records: list });
}

export async function POST(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (isGuestSession(session) || session.role === "DIRECTOR" || !canAccessCfa(session)) {
    return NextResponse.json({ error: "Chỉ nhân sự phụ trách CFA (Trần Kim Thoa) hoặc Admin mới được lập phiếu CFA." }, { status: 403 });
  }

  const body = await req.json();
  const parsed = CreateCfaSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Dữ liệu CFA không hợp lệ." }, { status: 400 });
  }

  const state = readStore();
  const d = parsed.data;
  const existing = state.cfaInspections.find((c) => c.clientUuid === d.clientUuid);
  if (existing) return NextResponse.json({ record: existing, deduplicated: true });

  const plan = calculateAqlPlan({
    lotSize: d.lotSize,
    method: d.inspectionMethod,
    orderType: d.orderType,
    aqlMajor: d.aqlMajor,
  });

  const criticalCount = d.defects.filter((x) => x.severity === "CRITICAL").reduce((s, x) => s + x.qty, 0);
  const majorCount = d.defects.filter((x) => x.severity === "MAJOR").reduce((s, x) => s + x.qty, 0);
  const minorCount = d.defects.filter((x) => x.severity === "MINOR").reduce((s, x) => s + x.qty, 0);

  const verdict = evaluateCfaResult({
    criticalCount,
    majorCount,
    minorCount,
    criticalAc: plan.criticalAc,
    majorAc: plan.majorAc,
    minorAc: plan.minorAc,
  });

  // Business rule: require evidence photo if Critical > 0, Major > 0, or FAIL
  if ((criticalCount > 0 || majorCount > 0 || verdict.result === "FAIL") && d.photos.length === 0) {
    return NextResponse.json(
      { error: "Bắt buộc chụp ít nhất 1 ảnh minh chứng khi có lỗi Nặng/Nghiêm trọng hoặc kết quả FAIL." },
      { status: 400 }
    );
  }

  const actor = toActorSnapshot(session);
  const nowIso = new Date().toISOString();

  const record: CfaInspection = {
    id: `cfa_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    docNo: nextDocNo("CFA", d.inspectionDate, state.cfaInspections),
    clientUuid: d.clientUuid,
    inspectionDate: d.inspectionDate,
    poNumber: d.poNumber.trim().toUpperCase(),
    soNumber: d.soNumber.trim().toUpperCase(),
    styleCode: d.styleCode.trim().toUpperCase(),
    customerName: d.customerName.trim(),
    workshopId: d.workshopId,
    lineId: d.lineId,
    lotSize: plan.lotSize,
    inspectionMethod: plan.method,
    orderType: plan.orderType,
    aqlMajor: plan.aqlMajor,
    aqlMinor: plan.aqlMinor,
    codeLetter: plan.codeLetter,
    sampleSize: plan.sampleSize,
    criticalAc: plan.criticalAc,
    criticalRe: plan.criticalRe,
    majorAc: plan.majorAc,
    majorRe: plan.majorRe,
    minorAc: plan.minorAc,
    minorRe: plan.minorRe,
    actualCheckedQty: plan.sampleSize,
    criticalCount,
    majorCount,
    minorCount,
    result: verdict.result,
    notes: [d.notes, ...verdict.reasons].filter(Boolean).join(" · "),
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

  state.cfaInspections.unshift(record);
  if (d.photos.length > 0) {
    appendAuditLog(state, {
      entityType: "CFA",
      entityId: record.id,
      action: "UPLOAD_PHOTO",
      actorId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      afterData: { docNo: record.docNo, photoCount: d.photos.length, poNumber: record.poNumber },
      reason: `Tải lên ${d.photos.length} ảnh minh chứng CFA ${record.docNo}`,
    });
  }
  if (verdict.result === "FAIL") {
    state.smartAlerts.unshift({
      id: `al_${Date.now()}_cfa`,
      alertType: "CFA_FAIL",
      severity: "CRITICAL",
      workshopId: record.workshopId,
      lineId: record.lineId,
      message: `Lô CFA FAIL: ${record.docNo} | P/O ${record.poNumber} (${record.styleCode}) — Critical:${criticalCount}, Major:${majorCount}/${plan.majorAc}, Minor:${minorCount}/${plan.minorAc}.`,
      isResolved: false,
      createdAt: nowIso,
    });
  }

  appendAuditLog(state, {
    entityType: "CFA",
    entityId: record.id,
    action: "CREATE",
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    afterData: { docNo: record.docNo, poNumber: record.poNumber, result: record.result, sampleSize: record.sampleSize },
    reason: `Tạo phiếu CFA (${verdict.result})`,
  });
  persistStore(state);

  return NextResponse.json({ record, verdict }, { status: 201 });
}
