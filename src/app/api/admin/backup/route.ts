import { NextResponse } from "next/server";
import { getSessionFromCookies, isAdmin, toActorSnapshot } from "@/lib/auth";
import { isGDriveConfigured, uploadBackupToGDrive, uploadPhotoToGDrive } from "@/lib/server/gdrive";
import { appendAuditLog, ensureCloudStoreLoaded, persistStore, readStore, waitForCloudFlush } from "@/lib/server/store";
import type { QmsDatabaseState } from "@/lib/server/seed-data";

export async function GET() {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (!isAdmin(session)) {
    return NextResponse.json({ error: "Chỉ Admin mới có quyền tải sao lưu toàn hệ thống." }, { status: 403 });
  }

  await ensureCloudStoreLoaded();
  const state = readStore();
  const dateStamp = new Date().toISOString().slice(0, 10);
  const fileName = `TBS_QMS_backup_${dateStamp}.json`;
  const json = JSON.stringify(state, null, 2);

  return new NextResponse(json, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "X-GDrive-Configured": isGDriveConfigured() ? "1" : "0",
    },
  });
}

export async function POST(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (!isAdmin(session)) {
    return NextResponse.json({ error: "Chỉ Admin mới có quyền sao lưu / khôi phục dữ liệu." }, { status: 403 });
  }

  const body = (await req.json()) as { action?: "gdrive_backup" | "restore" | "offload_photos"; backupJson?: unknown };
  const actor = toActorSnapshot(session);

  if (body.action === "offload_photos") {
    if (!isGDriveConfigured()) {
      return NextResponse.json(
        { error: "Chưa cấu hình GDRIVE_WEBHOOK_URL và GDRIVE_SECRET trên Vercel." },
        { status: 400 }
      );
    }
    await ensureCloudStoreLoaded();
    const state = readStore();
    const beforeKB = Math.round(JSON.stringify(state).length / 1024);
    let moved = 0;
    let failed = 0;

    for (const qc of state.qcInspections) {
      if (!Array.isArray(qc.photos)) continue;
      for (const ph of qc.photos) {
        if (ph.dataUrl && ph.dataUrl.startsWith("data:image/")) {
          const up = await uploadPhotoToGDrive(`${qc.docNo}_${qc.styleCode}_${ph.id}.jpg`, ph.dataUrl);
          if (up.ok && up.imageUrl) {
            ph.dataUrl = up.imageUrl;
            moved++;
          } else {
            failed++;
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
            moved++;
          } else {
            failed++;
          }
        }
      }
    }

    if (moved > 0) {
      appendAuditLog(state, {
        entityType: "SETTING",
        entityId: "gdrive_offload",
        action: "UPDATE",
        actorId: actor.id,
        actorName: actor.fullName,
        actorRole: actor.role,
        reason: `Chuyển ${moved} ảnh base64 cũ từ Supabase sang Google Drive (lỗi: ${failed})`,
      });
      persistStore(state);
      await waitForCloudFlush();
    }

    const afterKB = Math.round(JSON.stringify(state).length / 1024);
    return NextResponse.json({
      ok: true,
      moved,
      failed,
      beforeKB,
      afterKB,
    });
  }

  if (body.action === "gdrive_backup") {
    await ensureCloudStoreLoaded();
    const state = readStore();
    const nowStamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    const fileName = `TBS_QMS_backup_${nowStamp}.json`;
    const result = await uploadBackupToGDrive(fileName, JSON.stringify(state));
    if (!result.ok) {
      return NextResponse.json({ error: result.error || "Sao lưu lên Google Drive thất bại." }, { status: 400 });
    }
    appendAuditLog(state, {
      entityType: "SETTING",
      entityId: "gdrive_backup",
      action: "EXPORT",
      actorId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      reason: `Sao lưu lên Google Drive: ${result.fileName || fileName}`,
    });
    persistStore(state);
    await waitForCloudFlush();
    return NextResponse.json({
      ok: true,
      fileName: result.fileName || fileName,
      url: result.url,
      sizeBytes: result.sizeBytes,
      counts: {
        users: state.users.length,
        qc: state.qcInspections.length,
        lab: state.labTests.length,
        claims: state.claims.length,
      },
    });
  }

  if (body.action === "restore") {
    const incoming = body.backupJson as Partial<QmsDatabaseState> | undefined;
    if (
      !incoming ||
      incoming.version !== 2 ||
      !Array.isArray(incoming.users) ||
      !Array.isArray(incoming.qcInspections) ||
      !Array.isArray(incoming.labTests) ||
      !Array.isArray(incoming.claims)
    ) {
      return NextResponse.json(
        { error: "File backup không hợp lệ (cần đúng file JSON version 2 xuất từ TBS QMS)." },
        { status: 400 }
      );
    }

    const current = readStore();
    const nextState: QmsDatabaseState = {
      ...current,
      ...incoming,
      users: incoming.users.length > 0 ? incoming.users : current.users,
      version: 2,
    };

    appendAuditLog(nextState, {
      entityType: "SETTING",
      entityId: "restore_backup",
      action: "UPDATE",
      actorId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      reason: `Khôi phục dữ liệu từ file Backup (${nextState.qcInspections.length} QA, ${nextState.labTests.length} LAB, ${nextState.claims.length} Claims)`,
    });
    persistStore(nextState);
    await waitForCloudFlush();

    return NextResponse.json({
      ok: true,
      counts: {
        users: nextState.users.length,
        qc: nextState.qcInspections.length,
        lab: nextState.labTests.length,
        claims: nextState.claims.length,
      },
    });
  }

  return NextResponse.json({ error: "action không hợp lệ." }, { status: 400 });
}
