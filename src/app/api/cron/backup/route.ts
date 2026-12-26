import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSessionFromCookies, isAdmin } from "@/lib/auth";
import { isGDriveConfigured, uploadBackupToGDrive, uploadPhotoToGDrive } from "@/lib/server/gdrive";
import {
  appendAuditLog,
  ensureCloudStoreLoaded,
  fetchCloudUpdatedAt,
  getCloudUpdatedAt,
  getVnBackupSlot,
  markAutoBackupSlot,
  persistStore,
  readStore,
  waitForCloudFlush,
} from "@/lib/server/store";

export const dynamic = "force-dynamic";

function secretMatches(provided: string, expected: string): boolean {
  if (!provided || !expected) return false;
  const a = crypto.createHash("sha256").update(provided).digest();
  const b = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

export async function GET(req: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim() || "";
  const gdriveSecret = process.env.GDRIVE_SECRET?.trim() || "";
  const authHeader = req.headers.get("authorization") || "";
  const bearerToken = authHeader.toLowerCase().startsWith("bearer ") ? authHeader.slice(7).trim() : "";
  const isVercelCronHeader = Boolean(req.headers.get("x-vercel-cron"));

  let authorized = false;
  if (bearerToken && (secretMatches(bearerToken, cronSecret) || secretMatches(bearerToken, gdriveSecret))) {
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

  if (!isGDriveConfigured()) {
    return NextResponse.json({
      ok: false,
      skipped: true,
      error: "Chưa cấu hình GDRIVE_WEBHOOK_URL và GDRIVE_SECRET trên Vercel.",
    });
  }

  // Change-aware fast path for 30-min Apps Script trigger (~40 bytes egress when no edits occurred)
  const reqUrl = new URL(req.url);
  const since = (reqUrl.searchParams.get("since") || "").trim();
  const force = reqUrl.searchParams.get("force") === "1";

  const currentCloudUpdatedAt = await fetchCloudUpdatedAt();
  if (!force && since && currentCloudUpdatedAt && currentCloudUpdatedAt === since) {
    return NextResponse.json({
      ok: true,
      skipped: true,
      reason: "no_changes",
      cloudUpdatedAt: currentCloudUpdatedAt,
    });
  }

  await ensureCloudStoreLoaded(true);
  const state = readStore();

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

  const slot = getVnBackupSlot();
  const fileName = slot.fileName;
  const jsonContent = JSON.stringify(state);
  const backupRes = await uploadBackupToGDrive(fileName, jsonContent, { overwrite: true });

  if (backupRes.ok) {
    markAutoBackupSlot(slot.slotKey);
  }

  // Only write back to Supabase when photos were actually offloaded so unchanged
  // 30-minute checks do NOT mutate `updated_at` and trigger an infinite backup loop.
  if (offloadedPhotos > 0) {
    appendAuditLog(state, {
      entityType: "SETTING",
      entityId: "auto_backup_cron",
      action: "EXPORT",
      actorId: "system",
      actorName: "Auto Backup (30m)",
      actorRole: "ADMIN",
      reason: backupRes.ok
        ? `Tự động sao lưu Google Drive: ${backupRes.fileName || fileName} (chuyển ${offloadedPhotos} ảnh mới, lỗi ${offloadFailed})`
        : `Tự động chuyển ${offloadedPhotos} ảnh lên Google Drive (backup lỗi: ${backupRes.error || "unknown"})`,
    });
    persistStore(state);
    await waitForCloudFlush();
  }

  const finalCloudUpdatedAt = getCloudUpdatedAt() || currentCloudUpdatedAt;

  return NextResponse.json({
    ok: backupRes.ok,
    skipped: false,
    slotKey: slot.slotKey,
    fileName: backupRes.fileName || fileName,
    url: backupRes.url,
    offloadedPhotos,
    offloadFailed,
    dbSizeKB: Math.round(jsonContent.length / 1024),
    cloudUpdatedAt: finalCloudUpdatedAt,
    error: backupRes.error,
  });
}
