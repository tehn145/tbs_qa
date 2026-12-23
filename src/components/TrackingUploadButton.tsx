"use client";

import { useRef, useState } from "react";
import { CheckCircle2, Eye, FileUp, Loader2, UploadCloud, X } from "lucide-react";

interface PreviewColumn {
  key: string;
  label: string;
}

interface PreviewRow {
  rowNo: number;
  sheet: string;
  status: "NEW" | "DUP" | "SKIP";
  reason?: string;
  cells: Record<string, string>;
}

interface PreviewResult {
  filename: string;
  sheets?: string[];
  mappedColumns?: string[];
  columns: PreviewColumn[];
  readyCount: number;
  dupCount: number;
  skippedCount: number;
  sampleRows: PreviewRow[];
  errors: string[];
}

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
  module: "QA" | "LAB" | "PROP65" | "RSL" | "CLAIMS";
  label?: string;
  onImported?: () => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const resetAll = () => {
    setPendingFile(null);
    setPreview(null);
    setResult(null);
    setErrMsg(null);
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    setPendingFile(file);
    setLoadingPreview(true);
    setErrMsg(null);
    setResult(null);
    setPreview(null);

    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("module", module);
      fd.append("preview", "1");
      const res = await fetch("/api/import/tracking", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        setErrMsg(json.error || "Không thể đọc trước file Excel.");
        setPendingFile(null);
        return;
      }
      setPreview(json as PreviewResult);
    } catch {
      setErrMsg("Lỗi kết nối khi đọc xem trước file Excel.");
      setPendingFile(null);
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleConfirmUpload = async () => {
    if (!pendingFile || confirming) return;
    setConfirming(true);
    setErrMsg(null);
    try {
      const fd = new FormData();
      fd.append("file", pendingFile);
      fd.append("module", module);
      const res = await fetch("/api/import/tracking", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        setErrMsg(json.error || "Không thể upload file Excel.");
        return;
      }
      setPreview(null);
      setPendingFile(null);
      setResult(json as ImportResult);
      onImported?.();
    } catch {
      setErrMsg("Lỗi kết nối khi xác nhận upload file.");
    } finally {
      setConfirming(false);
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
        disabled={loadingPreview || confirming}
        onClick={() => inputRef.current?.click()}
        title="Chọn file Excel gốc để xem trước dữ liệu rồi mới xác nhận upload"
        className="touch-target inline-flex items-center gap-2 rounded-xl border border-blue-300 bg-blue-50 px-3.5 text-xs font-bold text-blue-800 hover:bg-blue-100 disabled:opacity-50"
      >
        {loadingPreview ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <FileUp className="h-4 w-4 text-blue-700" />
        )}
        {loadingPreview ? "Đang đọc xem trước..." : label}
      </button>

      {/* STEP 1: PREVIEW MODAL (user verifies before saving!) */}
      {preview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 backdrop-blur-xs sm:p-5">
          <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                  <Eye className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-[#0f172a]">
                    Xem trước dữ liệu trước khi upload
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Chưa ghi vào hệ thống. Anh/chị kiểm tra đúng dữ liệu bên dưới rồi bấm <b>Xác nhận upload</b>.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={confirming}
                onClick={resetAll}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-slate-600">
                <div>
                  File: <b className="text-slate-900">{preview.filename}</b>
                  {preview.sheets && preview.sheets.length > 0 && (
                    <span className="ml-2">
                      · Sheet đã chọn: <b className="text-blue-700">{preview.sheets.join(", ")}</b>
                    </span>
                  )}
                </div>
                <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-[10px] font-bold text-blue-800">
                  Chế độ xem thử (0 thay đổi)
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="rounded-xl border border-emerald-200 bg-[#ecfdf5] p-3">
                  <div className="text-[11px] font-semibold text-[#065f46]">Sẽ nhập mới</div>
                  <div className="mt-0.5 text-2xl font-extrabold text-[#008744]">{preview.readyCount}</div>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                  <div className="text-[11px] font-semibold text-amber-800">Trùng (tự bỏ qua)</div>
                  <div className="mt-0.5 text-2xl font-extrabold text-amber-700">{preview.dupCount}</div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="text-[11px] font-semibold text-slate-600">Bỏ qua khác</div>
                  <div className="mt-0.5 text-2xl font-extrabold text-slate-700">
                    {Math.max(0, preview.skippedCount - preview.dupCount)}
                  </div>
                </div>
              </div>

              {preview.mappedColumns && preview.mappedColumns.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-slate-500">Ánh xạ cột:</span>
                  {preview.mappedColumns.map((m, idx) => (
                    <span
                      key={idx}
                      className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-700"
                    >
                      {m}
                    </span>
                  ))}
                </div>
              )}

              {preview.sampleRows.length > 0 && preview.sampleRows.some((r) => r.status === "SKIP" && r.reason) && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-[11px] font-medium text-amber-900">
                  <b>Lý do bỏ qua:</b>{" "}
                  {Array.from(
                    new Set(
                      preview.sampleRows
                        .filter((r) => r.status === "SKIP" && r.reason)
                        .map((r) => r.reason!)
                    )
                  ).join(" · ")}
                </div>
              )}

              {preview.sampleRows.length > 0 ? (
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="min-w-full border-collapse text-left text-[11px]">
                    <thead className="sticky top-0 bg-slate-100 text-slate-700">
                      <tr>
                        <th className="whitespace-nowrap border-b border-slate-200 px-2.5 py-2 font-bold">Dòng</th>
                        <th className="whitespace-nowrap border-b border-slate-200 px-2.5 py-2 font-bold">Sheet</th>
                        <th className="whitespace-nowrap border-b border-slate-200 px-2.5 py-2 font-bold">Trạng thái</th>
                        {preview.columns.map((col) => (
                          <th
                            key={col.key}
                            className="whitespace-nowrap border-b border-slate-200 px-2.5 py-2 font-bold"
                          >
                            {col.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {preview.sampleRows.map((row, i) => (
                        <tr
                          key={`${row.sheet}-${row.rowNo}-${i}`}
                          className={
                            row.status === "NEW"
                              ? "hover:bg-emerald-50/40"
                              : row.status === "DUP"
                              ? "bg-amber-50/35 text-slate-500"
                              : "bg-slate-50/60 text-slate-400"
                          }
                        >
                          <td className="whitespace-nowrap px-2.5 py-1.5 font-mono text-[10px] text-slate-500">
                            {row.rowNo}
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-1.5 text-[10px] text-slate-600">
                            {row.sheet}
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-1.5">
                            {row.status === "NEW" ? (
                              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-[#008744]">
                                Mới
                              </span>
                            ) : row.status === "DUP" ? (
                              <span
                                title={row.reason}
                                className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800"
                              >
                                Trùng
                              </span>
                            ) : (
                              <span
                                title={row.reason}
                                className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-600"
                              >
                                Bỏ qua
                              </span>
                            )}
                          </td>
                          {preview.columns.map((col) => (
                            <td
                              key={col.key}
                              className="max-w-[220px] truncate px-2.5 py-1.5 text-slate-800"
                              title={row.cells[col.key] || ""}
                            >
                              {row.cells[col.key] || "—"}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-center text-amber-900">
                  Không có dòng dữ liệu nào khớp để hiển thị xem trước.
                </div>
              )}

              <p className="text-[11px] text-slate-500">
                * Đang hiển thị tối đa <b>20 dòng mới đầu tiên</b> (kèm tối đa 8 dòng trùng/bỏ qua nếu có) để kiểm tra nhanh trước khi lưu chính thức.
              </p>

              {errMsg && (
                <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                  {errMsg}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50 px-5 py-3.5">
              <button
                type="button"
                disabled={confirming}
                onClick={resetAll}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                disabled={confirming || preview.readyCount === 0}
                onClick={handleConfirmUpload}
                className="inline-flex items-center gap-2 rounded-xl bg-[#008744] px-5 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#007038] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {confirming ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <UploadCloud className="h-4 w-4" />
                )}
                {confirming
                  ? "Đang lưu dữ liệu..."
                  : preview.readyCount > 0
                  ? `Xác nhận upload (${preview.readyCount} dòng mới)`
                  : "Không có dòng mới để upload"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STEP 2: FINAL RESULT OR ERROR MODAL */}
      {!preview && (result || errMsg) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className={`h-5 w-5 ${errMsg ? "text-rose-600" : "text-[#008744]"}`} />
                <h3 className="font-display text-base font-bold text-[#0f172a]">
                  {errMsg ? "Lỗi upload Excel" : "Upload Tracking thành công"}
                </h3>
              </div>
              <button type="button" onClick={resetAll}>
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
                      Sheet đã đọc: <b className="text-blue-700">{result.sheets.join(", ")}</b>
                    </div>
                  )}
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
                onClick={resetAll}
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
