"use client";

import { useEffect, useId, useState } from "react";
import { QrCode, X } from "lucide-react";

export function QrScannerModal({
  open,
  onClose,
  onScan,
  title = "Quét mã QR / Barcode (SO / P/O / Mã giày)",
}: {
  open: boolean;
  onClose: () => void;
  onScan: (value: string) => void;
  title?: string;
}) {
  const regionId = `qr-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const [error, setError] = useState("");
  const [manual, setManual] = useState("");

  useEffect(() => {
    if (!open) return;
    let scanner: { stop: () => Promise<void>; clear: () => void } | null = null;
    let active = true;

    (async () => {
      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        if (!active) return;
        const instance = new Html5Qrcode(regionId);
        scanner = instance;
        await instance.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 220, height: 180 } },
          (decoded) => {
            onScan(decoded.trim());
            instance.stop().catch(() => {});
            onClose();
          },
          () => {}
        );
      } catch {
        setError("Không khởi động được camera quét mã. Bạn có thể nhập nhanh chuỗi QR/Barcode bên dưới.");
      }
    })();

    return () => {
      active = false;
      if (scanner) {
        scanner.stop().then(() => scanner?.clear()).catch(() => {});
      }
    };
  }, [open, regionId, onScan, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between bg-[#0f1e36] px-5 py-3.5 text-white">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <QrCode className="h-4 w-4 text-blue-400" /> {title}
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-300 hover:bg-white/10">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-4">
          <div id={regionId} className="min-h-[240px] w-full overflow-hidden rounded-xl bg-slate-900" />
          {error && <p className="mt-2 text-xs text-amber-700">{error}</p>}
          <div className="mt-4 flex gap-2">
            <input
              value={manual}
              onChange={(e) => setManual(e.target.value)}
              placeholder="Hoặc dán mã: SO26-1099|TBS-RUN-2601"
              className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
            />
            <button
              type="button"
              onClick={() => {
                if (manual.trim()) {
                  onScan(manual.trim());
                  setManual("");
                  onClose();
                }
              }}
              className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Áp dụng
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
