"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, RefreshCw, Upload, X, Check } from "lucide-react";
import { compressAndWatermarkSource, type WatermarkInput } from "@/lib/watermark";
import type { EvidencePhoto } from "@/types/qms";

export function CameraCaptureModal({
  open,
  onClose,
  onCapture,
  meta,
}: {
  open: boolean;
  onClose: () => void;
  onCapture: (photo: EvidencePhoto) => void;
  meta: WatermarkInput;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string>("");
  const [processing, setProcessing] = useState(false);
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  const [preview, setPreview] = useState<EvidencePhoto | null>(null);

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  const startCamera = useCallback(async (mode: "environment" | "user") => {
    stopStream();
    setError("");
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setError("Camera trực tiếp yêu cầu HTTPS hoặc localhost. Bạn vẫn có thể bấm nút màu cam \"Chọn ảnh từ máy\" để tải ảnh có sẵn từ thư viện (hoặc chụp bằng máy) & tự đóng dấu watermark!");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: mode }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch {
      setError("Không truy cập được Camera (chưa cấp quyền hoặc không có camera). Bạn có thể chọn/chụp file ảnh trực tiếp bên dưới.");
    }
  }, [stopStream]);

  useEffect(() => {
    if (!open || preview) return;
    startCamera(facing);
    const timeout = setTimeout(() => {
      if (videoRef.current && videoRef.current.readyState < 2) {
        setError("Chưa nhận được hình từ Camera (có thể chưa cấp quyền hoặc không có camera). Hãy bấm nút màu cam \"Chọn ảnh từ máy\" để chọn ảnh từ thư viện / máy!");
      }
    }, 2500);
    return () => {
      clearTimeout(timeout);
      stopStream();
    };
  }, [open, facing, preview, startCamera, stopStream]);

  if (!open) return null;

  const handleSnap = async () => {
    if (!videoRef.current) return;
    setProcessing(true);
    try {
      const photo = await compressAndWatermarkSource(videoRef.current, meta);
      stopStream();
      setPreview(photo);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Chụp ảnh thất bại");
    } finally {
      setProcessing(false);
    }
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setProcessing(true);
    setError("");
    try {
      const photo = await compressAndWatermarkSource(file, meta);
      stopStream();
      setPreview(photo);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không xử lý được ảnh");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-3 sm:p-4 backdrop-blur-sm">
      <div className="w-full max-w-[min(100vw-24px,36rem)] overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between bg-[#008744] px-5 py-3.5 text-white">
          <div>
            <h3 className="text-sm font-semibold">Chụp ảnh minh chứng (Tự động nén & đóng dấu Watermark)</h3>
            <p className="text-xs text-slate-300">
              {meta.styleCode || "Style"} · {meta.workshopName} / {meta.lineName}
              {meta.defectCodeName ? ` · [${meta.defectCodeName}]` : ""}
            </p>
          </div>
          <button
            onClick={() => {
              setPreview(null);
              stopStream();
              onClose();
            }}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-4">
          {!preview ? (
            <>
              <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-slate-900">
                <video ref={videoRef} autoPlay playsInline muted className="h-full w-full object-cover" />
                {error && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/90 p-6 text-center text-sm text-slate-200">
                    <Camera className="mb-2 h-8 w-8 text-blue-400" />
                    <p>{error}</p>
                  </div>
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setFacing((f) => (f === "environment" ? "user" : "environment"))}
                  className="touch-target inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <RefreshCw className="h-4 w-4" /> Đổi cam
                </button>

                <button
                  type="button"
                  disabled={processing || Boolean(error)}
                  onClick={handleSnap}
                  className="touch-target inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
                >
                  <Camera className="h-4 w-4" /> {processing ? "Đang xử lý..." : "Chụp & Đóng dấu"}
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="touch-target inline-flex items-center gap-2 rounded-xl bg-[#ea580c] px-4 text-xs font-bold text-white shadow-sm hover:bg-[#c2410c]"
                >
                  <Upload className="h-4 w-4" /> Chọn ảnh từ máy
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    handleFile(file);
                  }}
                />
              </div>
            </>
          ) : (
            <div>
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                <img src={preview.dataUrl} alt="Ảnh minh chứng đã đóng dấu" className="max-h-[380px] w-full object-contain" />
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Đã nén JPEG: <strong>{Math.round(preview.sizeBytes / 1024)} KB</strong> · Watermark: {preview.watermark.timestamp} · {preview.watermark.qcName}
              </p>
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPreview(null)}
                  className="touch-target rounded-xl border border-slate-200 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Chụp lại
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onCapture(preview);
                    setPreview(null);
                    onClose();
                  }}
                  className="touch-target inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                  <Check className="h-4 w-4" /> Lưu ảnh minh chứng
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
