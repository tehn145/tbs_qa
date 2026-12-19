import type { EvidencePhoto } from "@/types/qms";

export interface WatermarkInput {
  styleCode: string;
  refCode: string;
  workshopName: string;
  lineName: string;
  qcName: string;
  defectCodeId?: string;
  defectCodeName?: string;
}

function formatStampTime(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export async function compressAndWatermarkSource(
  source: HTMLVideoElement | HTMLImageElement | Blob,
  meta: WatermarkInput
): Promise<EvidencePhoto> {
  let imgEl: HTMLVideoElement | HTMLImageElement;
  let natW = 0;
  let natH = 0;
  let objectUrl: string | null = null;

  if (source instanceof Blob) {
    objectUrl = URL.createObjectURL(source);
    const img = new Image();
    img.crossOrigin = "anonymous";
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("Không đọc được ảnh tải lên"));
      img.src = objectUrl!;
    });
    imgEl = img;
    natW = img.naturalWidth || 1024;
    natH = img.naturalHeight || 768;
  } else if (source instanceof HTMLVideoElement) {
    imgEl = source;
    natW = source.videoWidth || 1280;
    natH = source.videoHeight || 720;
  } else {
    imgEl = source;
    natW = source.naturalWidth || 1024;
    natH = source.naturalHeight || 768;
  }

  const MAX_SIDE = 1080;
  const scale = Math.min(1, MAX_SIDE / Math.max(natW, natH));
  const width = Math.max(320, Math.round(natW * scale));
  const height = Math.max(240, Math.round(natH * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D không khả dụng");

  ctx.drawImage(imgEl, 0, 0, width, height);

  if (objectUrl) URL.revokeObjectURL(objectUrl);

  const now = new Date();
  const timestamp = formatStampTime(now);
  const stripH = Math.max(76, Math.round(height * 0.135));
  const fontSize = Math.max(13, Math.round(width * 0.021));

  // Translucent dark navy watermark footer strip
  const grad = ctx.createLinearGradient(0, height - stripH - 18, 0, height);
  grad.addColorStop(0, "rgba(15, 30, 54, 0)");
  grad.addColorStop(0.28, "rgba(15, 30, 54, 0.78)");
  grad.addColorStop(1, "rgba(15, 30, 54, 0.92)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, height - stripH - 18, width, stripH + 18);

  // Accent bar
  ctx.fillStyle = "#2563EB";
  ctx.fillRect(14, height - stripH + 10, 4, stripH - 22);

  ctx.fillStyle = "#F8FAFC";
  ctx.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
  ctx.fillText(`TBS GROUP QMS · ${timestamp}`, 28, height - stripH + 10 + fontSize);

  ctx.fillStyle = "#CBD5E1";
  ctx.font = `600 ${Math.round(fontSize * 0.9)}px system-ui, -apple-system, sans-serif`;
  ctx.fillText(
    `Mã giày: ${meta.styleCode || "N/A"} · ${meta.refCode || "—"}`,
    28,
    height - stripH + 14 + fontSize * 2.05
  );
  ctx.fillText(
    `${meta.workshopName || "Xưởng"} / ${meta.lineName || "Tổ"} · QC: ${meta.qcName || "N/A"}${meta.defectCodeName ? ` · [${meta.defectCodeName}]` : ""}`,
    28,
    height - stripH + 18 + fontSize * 3.05
  );

  // Compress JPEG target ~150-350KB
  const dataUrl = canvas.toDataURL("image/jpeg", 0.7);
  const approxBytes = Math.round((dataUrl.length * 3) / 4);

  return {
    id: `photo_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    defectCodeId: meta.defectCodeId,
    defectCodeName: meta.defectCodeName,
    dataUrl,
    watermark: {
      timestamp,
      styleCode: meta.styleCode,
      refCode: meta.refCode,
      workshopName: meta.workshopName,
      lineName: meta.lineName,
      qcName: meta.qcName,
    },
    sizeBytes: approxBytes,
    uploadedAt: now.toISOString(),
  };
}
