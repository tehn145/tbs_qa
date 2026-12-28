import { NextResponse } from "next/server";
import { z } from "zod";
import { canGuestView, getSessionFromCookies, isGuestSession, toActorSnapshot } from "@/lib/auth";
import { appendAuditLog, persistStore, readStore, recordEditDiff, waitForCloudFlush } from "@/lib/server/store";
import { uploadPhotoToGDrive } from "@/lib/server/gdrive";

const AddPhotoSchema = z.object({
  id: z.string(),
  defectCodeId: z.string().optional(),
  dataUrl: z.string().min(20),
  watermarkText: z.string().default(""),
  capturedAt: z.string().default(() => new Date().toISOString()),
});

const PatchQcSchema = z.object({
  passedQty: z.number().int().min(0).optional(),
  defectiveQty: z.number().int().min(0).optional(),
  notes: z.string().optional(),
  addPhotos: z.array(AddPhotoSchema).optional(),
  replacePhotos: z.boolean().optional(),
  removePhotoId: z.string().optional(),
  reason: z.string().optional(),
});

const INPUT_TEAM_IDS = new Set(["u-diep", "u-hien", "u-oai", "u-thoa"]);

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (!isGuestSession(session) && (session.role === "LAB_MANAGER" || session.role === "QA_LAB")) {
    return NextResponse.json({ error: "Nhân sự LAB không thuộc phạm vi xem phiếu kiểm QA." }, { status: 403 });
  }
  const { id } = await context.params;
  const state = readStore();
  const record = state.qcInspections.find((r) => r.id === id && !r.isDeleted);
  if (!record) return NextResponse.json({ error: "Không tìm thấy phiếu QC" }, { status: 404 });
  if (isGuestSession(session)) {
    if (canGuestView(session, "RECORDS_ALL")) {
      // Allowed to view all QA records (read-only)
    } else if (canGuestView(session, "RECORDS_OAI") && record.createdBy === "u-oai") {
      // Allowed to view Anh Oai's material inspections (read-only)
    } else {
      return NextResponse.json({ error: "Tài khoản Khách không được cấp quyền xem phiếu kiểm này." }, { status: 403 });
    }
  } else if (session.role === "QA" && record.createdBy !== session.userId) {
    return NextResponse.json({ error: "Nhân viên QA chỉ được xem phiếu do chính mình lập." }, { status: 403 });
  } else if (session.role === "CLAIMS_MANAGER" && !INPUT_TEAM_IDS.has(record.createdBy)) {
    return NextResponse.json({ error: "Chỉ được xem các phiếu của anh Oai, chị Điệp, chị Hiền và chị Thoa." }, { status: 403 });
  }
  return NextResponse.json({ record });
}

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (isGuestSession(session) || (session.role !== "ADMIN" && session.role !== "QA")) {
    return NextResponse.json({ error: "Không có quyền chỉnh sửa báo cáo QA." }, { status: 403 });
  }

  const { id } = await context.params;
  const body = await req.json();
  const parsed = PatchQcSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Dữ liệu sửa không hợp lệ." }, { status: 400 });
  }

  const state = readStore();
  const record = state.qcInspections.find((r) => r.id === id && !r.isDeleted);
  if (!record) return NextResponse.json({ error: "Không tìm thấy phiếu QC" }, { status: 404 });

  if (session.role === "QA" && record.createdBy !== session.userId) {
    return NextResponse.json({ error: "Nhân viên QA chỉ được sửa báo cáo do chính mình tạo." }, { status: 403 });
  }

  // Hard 24-hour (1-day) edit window rule — strictly enforced for QA; ADMIN may override anytime
  const ageHours = (Date.now() - new Date(record.createdAt).getTime()) / 3600000;
  if (session.role !== "ADMIN" && ageHours > 24) {
    return NextResponse.json(
      { error: "Phiếu kiểm đã quá thời hạn chỉnh sửa (chỉ được sửa trong vòng 1 ngày / 24 giờ kể từ lúc tạo)." },
      { status: 403 }
    );
  }

  const hasNewPhotos = Array.isArray(parsed.data.addPhotos) && parsed.data.addPhotos.length > 0;
  const hasRemovePhoto = Boolean(parsed.data.removePhotoId);
  const effectiveReason =
    (parsed.data.reason || "").trim() ||
    (hasRemovePhoto
      ? "Xóa ảnh minh chứng lỗi"
      : hasNewPhotos
      ? "Cập nhật ảnh minh chứng lỗi"
      : "");
  if (effectiveReason.length < 3) {
    return NextResponse.json({ error: "Bắt buộc nhập lý do chỉnh sửa (tối thiểu 3 ký tự)." }, { status: 400 });
  }

  // Photo-only update/remove flow: do NOT mutate defect counts or flag as suspicious edit!
  if (
    (hasNewPhotos || hasRemovePhoto) &&
    parsed.data.passedQty === undefined &&
    parsed.data.defectiveQty === undefined &&
    parsed.data.notes === undefined
  ) {
    const actor = toActorSnapshot(session);
    if (hasRemovePhoto) {
      record.photos = record.photos.filter((p) => p.id !== parsed.data.removePhotoId);
    }
    if (hasNewPhotos) {
      const nowPhotoIso = new Date().toISOString();
      const wsName = state.workshops.find((w) => w.id === record.workshopId)?.name || record.zoneName || "QA";
      const lnName = state.lines.find((l) => l.id === record.lineId)?.name || "";
      const incoming = await Promise.all(
        parsed.data.addPhotos!.map(async (p) => {
          const driveRes = await uploadPhotoToGDrive(`${record.docNo}_${record.styleCode}_${p.id}.jpg`, p.dataUrl);
          const storedUrl = driveRes.ok && driveRes.imageUrl ? driveRes.imageUrl : p.dataUrl;
          return {
            id: p.id,
            defectCodeId: p.defectCodeId,
            dataUrl: storedUrl,
            watermark: {
              timestamp: p.capturedAt || nowPhotoIso,
              styleCode: record.styleCode,
              refCode: record.docNo,
              workshopName: wsName,
              lineName: lnName,
              qcName: actor.fullName,
            },
            sizeBytes: Math.round((p.dataUrl.length * 3) / 4),
            uploadedAt: p.capturedAt || nowPhotoIso,
          };
        })
      );
      record.photos = parsed.data.replacePhotos ? incoming.slice(0, 1) : [...record.photos, ...incoming];
    }
    record.updatedBy = session.userId;
    record.updatedAt = new Date().toISOString();

    appendAuditLog(state, {
      entityType: "QC",
      entityId: record.id,
      action: "UPLOAD_PHOTO",
      actorId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      afterData: { totalPhotos: record.photos.length },
      reason: hasRemovePhoto
        ? `Xóa 1 ảnh minh chứng lỗi của phiếu ${record.docNo}`
        : parsed.data.replacePhotos
        ? `Thay ảnh minh chứng lỗi (1 hình) cho phiếu ${record.docNo}`
        : `Bổ sung ảnh minh chứng lỗi cho phiếu ${record.docNo}`,
    });

    persistStore(state);
    await waitForCloudFlush();
    return NextResponse.json({ record });
  }

  const before = {
    passedQty: record.passedQty,
    defectiveQty: record.defectiveQty,
    rftPct: record.rftPct,
    notes: record.notes,
  };

  const nextPassed = parsed.data.passedQty ?? record.passedQty;
  const nextDef = parsed.data.defectiveQty ?? record.defectiveQty;
  const nextChecked = Math.max(1, nextPassed + nextDef);
  const nextRft = Number(((nextPassed / nextChecked) * 100).toFixed(1));
  const nextNotes = parsed.data.notes ?? record.notes;

  const actor = toActorSnapshot(session);
  const diff = recordEditDiff(
    before,
    { passedQty: nextPassed, defectiveQty: nextDef, rftPct: nextRft, notes: nextNotes },
    actor,
    effectiveReason
  );

  // Flag suspicious edit if edited > 2h after creation OR defectiveQty reduced OR edited >= 2 times
  const reducedDefects = nextDef < record.defectiveQty;
  const isSuspicious = record.isSuspiciousEdit || ageHours > 2 || reducedDefects || record.editHistory.length >= 1;

  record.passedQty = nextPassed;
  record.defectiveQty = nextDef;
  record.checkedQty = nextChecked;
  record.rftPct = nextRft;
  record.notes = nextNotes;
  if (hasNewPhotos) {
    const nowPhotoIso = new Date().toISOString();
    const wsName = state.workshops.find((w) => w.id === record.workshopId)?.name || record.zoneName || "QA";
    const lnName = state.lines.find((l) => l.id === record.lineId)?.name || "";
    record.photos = [
      ...record.photos,
      ...parsed.data.addPhotos!.map((p) => ({
        id: p.id,
        defectCodeId: p.defectCodeId,
        dataUrl: p.dataUrl,
        watermark: {
          timestamp: p.capturedAt || nowPhotoIso,
          styleCode: record.styleCode,
          refCode: record.docNo,
          workshopName: wsName,
          lineName: lnName,
          qcName: actor.fullName,
        },
        sizeBytes: Math.round((p.dataUrl.length * 3) / 4),
        uploadedAt: p.capturedAt || nowPhotoIso,
      })),
    ];
  }
  record.updatedBy = session.userId;
  record.updatedAt = new Date().toISOString();
  record.editHistory.push(diff);
  record.isSuspiciousEdit = isSuspicious;

  if (isSuspicious && reducedDefects) {
    state.smartAlerts.unshift({
      id: `al_${Date.now()}_sus`,
      alertType: "SUSPICIOUS_EDIT",
      severity: "WARNING",
      workshopId: record.workshopId,
      lineId: record.lineId,
      message: `Cảnh báo chỉnh sửa: ${actor.fullName} vừa giảm số đôi lỗi phiếu ${record.docNo} (${before.defectiveQty} → ${nextDef}). Lý do: ${effectiveReason}`,
      isResolved: false,
      createdAt: new Date().toISOString(),
    });
  }

  appendAuditLog(state, {
    entityType: "QC",
    entityId: record.id,
    action: "UPDATE",
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    beforeData: before,
    afterData: { passedQty: nextPassed, defectiveQty: nextDef, rftPct: nextRft, notes: nextNotes },
    reason: effectiveReason,
  });

  persistStore(state);
  await waitForCloudFlush();
  return NextResponse.json({ record });
}

export async function DELETE(_req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (session.role !== "ADMIN") {
    return NextResponse.json({ error: "Chỉ Quản trị viên (Admin) mới có quyền xóa phiếu QA." }, { status: 403 });
  }

  const { id } = await context.params;
  const state = readStore();
  const record = state.qcInspections.find((r) => r.id === id && !r.isDeleted);
  if (!record) return NextResponse.json({ error: "Không tìm thấy phiếu QA." }, { status: 404 });

  record.isDeleted = true;
  record.updatedBy = session.userId;
  record.updatedAt = new Date().toISOString();

  const actor = toActorSnapshot(session);
  appendAuditLog(state, {
    entityType: "QC",
    entityId: record.id,
    action: "SOFT_DELETE",
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    beforeData: { docNo: record.docNo, styleCode: record.styleCode, checkedQty: record.checkedQty, defectiveQty: record.defectiveQty },
    reason: `Admin xóa phiếu QA ${record.docNo}`,
  });

  persistStore(state);
  await waitForCloudFlush();
  return NextResponse.json({ ok: true, deletedId: record.id, docNo: record.docNo });
}
