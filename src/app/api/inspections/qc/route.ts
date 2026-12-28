import { NextResponse } from "next/server";
import { z } from "zod";
import { canAccessWorkshop, canGuestView, getSessionFromCookies, isGuestSession, toActorSnapshot } from "@/lib/auth";
import {
  appendAuditLog,
  evaluateSmartAlertsForQc,
  nextDocNo,
  persistStore,
  readStore,
  waitForCloudFlush,
} from "@/lib/server/store";
import { uploadPhotoToGDrive } from "@/lib/server/gdrive";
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
  soNumber: z.string().default("INTERNAL"),
  styleCode: z.string().min(1, "Vui lòng nhập Mã Stock (Mã giày)"),
  patternName: z.string().optional(),
  zoneName: z.string().optional(),
  processStageText: z.string().optional(),
  sampleRound: z.enum(["PROTO", "SMS", "FIT", "CONFIRM", "PP", "OTHER"]).default("CONFIRM"),
  workHourSlot: z.string().min(1),
  unit: z.enum(["DOI", "CHIEC", "CHI_TIET", "TAM", "MET"]).default("DOI"),
  processMode: z.string().optional(),
  subTask: z.string().optional(),
  materialType: z.string().optional(),
  materialGrade: z.string().optional(),
  usablePct: z.number().min(0).max(100).nullable().optional(),
  colorMatchOk: z.boolean().nullable().optional(),
  passedQty: z.number().int().min(0),
  defectiveQty: z.number().int().min(0).optional(),
  notes: z.string().default(""),
  defects: z.array(DefectSchema).default([]),
  photos: z.array(PhotoSchema).default([]),
});

const INPUT_TEAM_IDS = new Set(["u-diep", "u-hien", "u-oai", "u-thoa"]);

export async function GET(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (!isGuestSession(session) && (session.role === "LAB_MANAGER" || session.role === "QA_LAB")) {
    return NextResponse.json({ error: "Nhân sự LAB chỉ quản lý nghiệp vụ phòng LAB." }, { status: 403 });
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
  if (isGuestSession(session)) {
    if (canGuestView(session, "RECORDS_ALL")) {
      // Guest allowed to view all QA tickets (read-only)
    } else if (canGuestView(session, "RECORDS_OAI")) {
      // Guest allowed to view Anh Oai's material inspections only (read-only)
      list = list.filter((r) => r.createdBy === "u-oai");
    } else {
      return NextResponse.json({ error: "Tài khoản Khách chưa được cấp quyền xem phiếu kiểm QA." }, { status: 403 });
    }
  } else if (session.role === "CLAIMS_MANAGER") {
    // Trần Hoài Bảo can view tickets from anh Oai, chị Điệp, chị Hiền, chị Thoa
    list = list.filter((r) => INPUT_TEAM_IDS.has(r.createdBy));
  } else if (session.role === "QA") {
    // Each QA only sees their OWN tickets (strict personal workspace)
    list = list.filter((r) => r.createdBy === session.userId);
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
    return NextResponse.json({ error: "Tài khoản PGĐ QLCL ở chế độ toàn quyền xem (Read-only)." }, { status: 403 });
  }
  if (isGuestSession(session) || session.role === "CLAIMS_MANAGER" || session.role === "LAB_MANAGER" || session.role === "QA_LAB") {
    return NextResponse.json({ error: "Tài khoản này không được phép lập phiếu kiểm QA." }, { status: 403 });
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
  const docNo = nextDocNo("QA", d.inspectionDate, state.qcInspections);

  // Offload new photos straight to Google Drive 5 TB so Supabase only stores tiny URLs
  const storedPhotos = await Promise.all(
    d.photos.map(async (p) => {
      if (p.dataUrl.startsWith("data:image/")) {
        const up = await uploadPhotoToGDrive(`${docNo}_${d.styleCode.trim().toUpperCase()}_${p.id}.jpg`, p.dataUrl);
        if (up.ok && up.imageUrl) {
          return { ...p, dataUrl: up.imageUrl };
        }
      }
      return p;
    })
  );

  const record: QcInspection = {
    id: `qa_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    docNo,
    clientUuid: d.clientUuid,
    inspectionDate: d.inspectionDate,
    inspectionType: d.inspectionType,
    workshopId: d.workshopId,
    lineId: d.lineId,
    stageId: d.stageId,
    soNumber: (d.soNumber || "INTERNAL").trim().toUpperCase(),
    styleCode: d.styleCode.trim().toUpperCase(),
    patternName: (d.patternName?.trim() || d.styleCode.trim()).toUpperCase(),
    zoneName: d.zoneName?.trim() || undefined,
    processStageText: d.processStageText?.trim() || undefined,
    sampleRound: d.sampleRound,
    workHourSlot: d.workHourSlot,
    unit: d.unit,
    processMode: d.processMode,
    subTask: d.subTask,
    materialType: d.materialType,
    materialGrade: d.materialGrade,
    usablePct: d.usablePct ?? null,
    colorMatchOk: d.colorMatchOk ?? null,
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
    photos: storedPhotos,
    reminders: [],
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
  if (d.photos.length > 0) {
    appendAuditLog(state, {
      entityType: "QC",
      entityId: record.id,
      action: "UPLOAD_PHOTO",
      actorId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      afterData: { docNo: record.docNo, photoCount: d.photos.length, styleCode: record.styleCode },
      reason: `Tải lên ${d.photos.length} ảnh minh chứng cho phiếu ${record.docNo}`,
    });
  }
  appendAuditLog(state, {
    entityType: "QC",
    entityId: record.id,
    action: "CREATE",
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    afterData: {
      docNo: record.docNo,
      styleCode: record.styleCode,
      subTask: record.subTask,
      unit: record.unit,
      checkedQty,
      totalDefects,
      rftPct,
    },
    reason: `Gửi báo cáo QA (${record.subTask || record.inspectionType})`,
  });
  persistStore(state);
  await waitForCloudFlush();

  return NextResponse.json({ record }, { status: 201 });
}
