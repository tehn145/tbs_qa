export function isGDriveConfigured(): boolean {
  return Boolean(process.env.GDRIVE_WEBHOOK_URL?.trim() && process.env.GDRIVE_SECRET?.trim());
}

export async function uploadBackupToGDrive(
  fileName: string,
  jsonContent: string,
  options?: { overwrite?: boolean }
): Promise<{ ok: boolean; fileName?: string; url?: string; sizeBytes?: number; error?: string }> {
  const url = process.env.GDRIVE_WEBHOOK_URL?.trim();
  const secret = process.env.GDRIVE_SECRET?.trim();
  if (!url || !secret) {
    return { ok: false, error: "Chưa cấu hình GDRIVE_WEBHOOK_URL và GDRIVE_SECRET trên Vercel." };
  }
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "backup",
        secret,
        fileName,
        content: jsonContent,
        ...(options?.overwrite ? { overwrite: true } : {}),
      }),
      redirect: "follow",
    });
    const data = (await res.json()) as { ok?: boolean; fileName?: string; url?: string; sizeBytes?: number; error?: string };
    if (!res.ok || !data.ok) {
      return { ok: false, error: data.error || `Google Drive HTTP ${res.status}` };
    }
    return { ok: true, fileName: data.fileName, url: data.url, sizeBytes: data.sizeBytes };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Lỗi kết nối Google Drive." };
  }
}

export async function uploadPhotoToGDrive(
  fileName: string,
  dataUrl: string
): Promise<{ ok: boolean; imageUrl?: string; viewUrl?: string; error?: string }> {
  const url = process.env.GDRIVE_WEBHOOK_URL?.trim();
  const secret = process.env.GDRIVE_SECRET?.trim();
  if (!url || !secret || !dataUrl.startsWith("data:image/")) {
    return { ok: false };
  }
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "upload_photo", secret, fileName, dataUrl }),
      redirect: "follow",
    });
    const data = (await res.json()) as { ok?: boolean; imageUrl?: string; viewUrl?: string; error?: string };
    if (!res.ok || !data.ok || !data.imageUrl) {
      return { ok: false, error: data.error };
    }
    return { ok: true, imageUrl: data.imageUrl, viewUrl: data.viewUrl };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "GDrive photo upload failed" };
  }
}
