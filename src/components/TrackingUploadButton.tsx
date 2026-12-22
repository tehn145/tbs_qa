"use client";

import { useRef, useState } from "react";
import { CheckCircle2, FileUp, Loader2, X } from "lucide-react";

interface ImportResult {
  filename: string;
  sheets?: string[];
  importedCount: number;
  dupCount?: number;
  skippedCount: number;
  errors: string[];
}

export function TrackingUploadButton({
  module,
  label = "Upload Excel (.xlsx)",
  onImported,
}: {
  module: "QA" | "LAB" | "PROP65" | "CLAIMS";
  label?: string;
  onImported?: () => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    setUploading(true);
    setErrMsg(null);
    setResult(null);

    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("module", module);
      const res = await fetch("/api/import/tracking", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        setErrMsg(json.error || "Không thể upload file Excel.");
        return;
      }
      setResult(json as ImportResult);
      onImported?.();
    } catch {
      setErrMsg("Lỗi kết nối khi upload file.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx"
        onChange={handleFile}
        className="hidden"
      />
      <button
        type="button"
        disabled={uploading}
        onClick={() => inputRef.current?.click()}
        title="Bỏ thẳng file Excel tracking gốc của anh/chị lên — tự nhận diện sheet & lọc trùng"
        className="touch-target inline-flex items-center gap-2 rounded-xl border border-blue-300 bg-blue-50 px-3.5 text-xs font-bold text-blue-800 hover:bg-blue-100 disabled:opacity-50"
      >
        {uploading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <FileUp className="h-4 w-4 text-blue-700" />
        )}
        {uploading ? "Đang đọc Excel gốc..." : label}
      </button>

      {(result || errMsg) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className={`h-5 w-5 ${errMsg ? "text-rose-600" : "text-[#008744]"}`} />
                <h3 className="font-display text-base font-bold text-[#0f172a]">
                  {errMsg ? "Lỗi upload Excel" : "Upload Tracking thành công"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setResult(null);
                  setErrMsg(null);
                }}
              >
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>

            {errMsg ? (
              <p className="rounded-xl bg-rose-50 px-3.5 py-3 text-xs font-medium text-rose-800">
                {errMsg}
              </p>
            ) : result ? (
              <div className="space-y-2.5 text-xs">
                <div className="space-y-1 rounded-xl bg-slate-50 px-3 py-2 text-slate-600">
                  <div>
                    File: <b className="text-slate-900">{result.filename}</b>
                  </div>
                  {result.sheets && result.sheets.length > 0 && (
                    <div>
                      Sheet đã đọc:{" "}
                      <b className="text-blue-700">{result.sheets.join(", ")}</b>
                    </div>
                  )}
                  <div className="text-[11px] text-slate-500">
                    Bỏ thẳng file Excel tracking gốc của anh/chị — hệ thống tự tìm sheet dữ liệu mới nhất &amp; tự bỏ qua dòng trùng.
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-center">
                  <div className="rounded-xl bg-[#ecfdf5] p-3">
                    <div className="text-[11px] font-semibold text-[#065f46]">Đã nhập mới</div>
                    <div className="mt-0.5 text-2xl font-extrabold text-[#008744]">{result.importedCount}</div>
                  </div>
                  <div className="rounded-xl bg-amber-50 p-3">
                    <div className="text-[11px] font-semibold text-amber-800">
                      {result.dupCount && result.dupCount > 0 ? "Bỏ qua / trùng" : "Bỏ qua"}
                    </div>
                    <div className="mt-0.5 text-2xl font-extrabold text-amber-700">{result.skippedCount}</div>
                  </div>
                </div>
                {result.errors.length > 0 && (
                  <div className="max-h-36 overflow-y-auto rounded-xl border border-amber-200 bg-amber-50/60 p-2.5 text-[11px] text-amber-900">
                    {result.errors.map((er, idx) => (
                      <div key={idx}>• {er}</div>
                    ))}
                  </div>
                )}
              </div>
            ) : null}

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => {
                  setResult(null);
                  setErrMsg(null);
                }}
                className="rounded-xl bg-[#008744] px-5 py-2 text-xs font-bold text-white"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
