import { NextResponse } from "next/server";
import { getSessionFromCookies, isAdmin } from "@/lib/auth";
import { isGDriveConfigured, uploadBackupToGDrive, uploadPhotoToGDrive } from "@/lib/server/gdrive";
import { appendAuditLog, ensureCloudStoreLoaded, persistStore, readStore, waitForCloudFlush } from "@/lib/server/store";

export const dynamic = "force-dynamic";

function vnTodayYmd(): string {
  return new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
}

export async function GET(req: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = req.headers.get("authorization") || "";
  const isVercelCronHeader = Boolean(req.headers.get("x-vercel-cron"));

  let authorized = false;
  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    authorized = true;
  } else if (!cronSecret && isVercelCronHeader) {
    authorized = true;
  } else {
    const session = await getSessionFromCookies();
    if (session && isAdmin(session)) {
      authorized = true;
    }
  }

  if (!authorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await ensureCloudStoreLoaded(true);
  const state = readStore();

  if (!isGDriveConfigured()) {
    return NextResponse.json({
      ok: false,
      skipped: true,
      error: "Chưa cấu hình GDRIVE_WEBHOOK_URL và GDRIVE_SECRET trên Vercel.",
      dbSizeKB: Math.round(JSON.stringify(state).length / 1024),
    });
  }

  let offloadedPhotos = 0;
  let offloadFailed = 0;

  for (const qc of state.qcInspections) {
    if (!Array.isArray(qc.photos)) continue;
    for (const ph of qc.photos) {
      if (ph.dataUrl && ph.dataUrl.startsWith("data:image/")) {
        const up = await uploadPhotoToGDrive(`${qc.docNo}_${qc.styleCode}_${ph.id}.jpg`, ph.dataUrl);
        if (up.ok && up.imageUrl) {
          ph.dataUrl = up.imageUrl;
          offloadedPhotos++;
        } else {
          offloadFailed++;
        }
      }
    }
  }

  for (const cfa of state.cfaInspections) {
    if (!Array.isArray(cfa.photos)) continue;
    for (const ph of cfa.photos) {
      if (ph.dataUrl && ph.dataUrl.startsWith("data:image/")) {
        const up = await uploadPhotoToGDrive(`${cfa.docNo}_${cfa.styleCode}_${ph.id}.jpg`, ph.dataUrl);
        if (up.ok && up.imageUrl) {
          ph.dataUrl = up.imageUrl;
          offloadedPhotos++;
        } else {
          offloadFailed++;
        }
      }
    }
  }

  const today = vnTodayYmd();
  const fileName = `TBS_QMS_auto_backup_${today}.json`;
  const jsonContent = JSON.stringify(state);
  const backupRes = await uploadBackupToGDrive(fileName, jsonContent);

  if (offloadedPhotos > 0 || backupRes.ok) {
    appendAuditLog(state, {
      entityType: "SETTING",
      entityId: "auto_backup_cron",
      action: "EXPORT",
      actorId: "system",
      actorName: "Auto Backup (Cron)",
      actorRole: "ADMIN",
      reason: backupRes.ok
        ? `Tự động sao lưu Google Drive: ${backupRes.fileName || fileName} (chuyển ${offloadedPhotos} ảnh mới, lỗi ${offloadFailed})`
        : `Tự động chuyển ${offloadedPhotos} ảnh lên Google Drive (backup lỗi: ${backupRes.error || "unknown"})`,
    });
    persistStore(state);
    await waitForCloudFlush();
  }

  return NextResponse.json({
    ok: backupRes.ok,
    fileName: backupRes.fileName || fileName,
    url: backupRes.url,
    offloadedPhotos,
    offloadFailed,
    dbSizeKB: Math.round(jsonContent.length / 1024),
    error: backupRes.error,
  });
}
