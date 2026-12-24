"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Download,
  FileSpreadsheet,
  Plus,
  RefreshCw,
  Scissors,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { EChartBox } from "@/components/EChartBox";
import { TrackingUploadButton } from "@/components/TrackingUploadButton";
import { formatDateVi, todayYmd } from "@/lib/format";
import type { LabTestRecord, SafeUser } from "@/types/qms";

export default function TanCutPage() {
  const [me, setMe] = useState<SafeUser | null>(null);
  const [items, setItems] = useState<LabTestRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [q, setQ] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const [tanForm, setTanForm] = useState({
    cutDate: todayYmd(),
    materialName: "",
    colorway: "",
    vendor: "",
    application: "",
    materialType: "",
    cutQty: 1,
  });

  const canWrite = me?.role === "ADMIN" || me?.taskScope === "LAB_TAN_CUT";

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/lab?tanOnly=1");
      if (res.ok) {
        const json = await res.json();
        const all: LabTestRecord[] = json.items || [];
        setItems(
          all.filter((t) => t.poNumber === "TAN_CUT" || t.taskCategory === "CUT_MATERIAL")
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => setMe(d.user || null))
      .catch(() => {});
    load();
  }, [load]);

  const showNotice = (ok: boolean, text: string) => {
    setNotice({ ok, text });
    setTimeout(() => setNotice(null), 5000);
  };

  const deleteRecord = async (id: string, reportNo: string) => {
    if (!window.confirm(`Bạn chắc chắn muốn XÓA phiếu cắt liệu ${reportNo}?`)) return;
    const res = await fetch(`/api/lab?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    const json = await res.json();
    if (!res.ok) {
      showNotice(false, json.error || "Không thể xóa phiếu.");
      return;
    }
    showNotice(true, `Đã xóa phiếu cắt liệu ${reportNo}.`);
    load();
  };

  const today = todayYmd();

  const filtered = useMemo(() => {
    const kw = q.trim().toUpperCase();
    return items.filter((t) => {
      const d = (t.cutDate || t.testDate).slice(0, 10);
      if (fromDate && d < fromDate) return false;
      if (toDate && d > toDate) return false;
      if (kw) {
        const hay = `${t.reportNo} ${t.materialName || ""} ${t.styleCode} ${t.colorway || ""} ${t.vendor || ""} ${t.application || ""} ${t.materialType || ""}`.toUpperCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }, [items, q, fromDate, toDate]);

  const stats = useMemo(() => {
    const todayCount = filtered.filter((t) => (t.cutDate || t.testDate) === today).length;
    const qtyTotal = filtered.reduce((s, t) => s + (t.cutQty || 1), 0);
    const dailyMap = new Map<string, { date: string; count: number; qty: number }>();
    for (const t of filtered) {
      const d = (t.cutDate || t.testDate).slice(0, 10);
      const cur = dailyMap.get(d) || { date: d, count: 0, qty: 0 };
      cur.count += 1;
      cur.qty += t.cutQty || 1;
      dailyMap.set(d, cur);
    }
    const daily = Array.from(dailyMap.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-30);
    return { total: filtered.length, todayCount, qtyTotal, daily };
  }, [filtered, today]);

  const handleSubmitTan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tanForm.materialName.trim()) {
      showNotice(false, "Vui lòng nhập tên vật tư (Material).");
      return;
    }
    const res = await fetch("/api/lab", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        testDate: tanForm.cutDate,
        facility: "LAB_31",
        testType: "PHYSICAL",
        taskCategory: "CUT_MATERIAL",
        brand: "OTHER",
        styleCode: tanForm.materialName.trim().toUpperCase().slice(0, 32),
        materialName: tanForm.materialName.trim(),
        colorway: tanForm.colorway.trim().toUpperCase() || "STD",
        vendor: tanForm.vendor.trim() || undefined,
        application: tanForm.application.trim() || undefined,
        materialType: tanForm.materialType.trim() || undefined,
        poNumber: "TAN_CUT",
        cutQty: Math.max(1, tanForm.cutQty || 1),
        samplesTested: Math.max(1, tanForm.cutQty || 1),
        samplesFailed: 0,
        resultOverride: "PASS",
        conditionSummary: `Cắt liệu (Tân) | ${tanForm.materialName.trim()} | ${tanForm.colorway.trim() || "—"} | NCC: ${tanForm.vendor.trim() || "—"}`,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      showNotice(false, json.error || "Không lưu được phiếu cắt liệu.");
      return;
    }
    setModalOpen(false);
    setTanForm({
      cutDate: todayYmd(),
      materialName: "",
      colorway: "",
      vendor: "",
      application: "",
      materialType: "",
      cutQty: 1,
    });
    showNotice(true, `Đã lưu phiếu cắt liệu ${json.item?.reportNo || ""} thành công!`);
    load();
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display flex items-center gap-2 text-2xl font-bold text-[#0f172a]">
            <Scissors className="h-6 w-6 text-amber-600" />
            Cắt liệu — Thái Thị Tân
          </h1>
          <p className="text-sm text-[#475569]">
            Ghi nhận &amp; theo dõi cắt liệu độc lập (không chuyển qua hàng đợi LAB Test). Mẫu gọn 6 cột, tự lọc trùng.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href="/api/export/tracking-template?type=lab-tan&mode=template"
            className="touch-target inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 text-xs font-bold text-amber-800 hover:bg-amber-100"
          >
            <FileSpreadsheet className="h-4 w-4 text-amber-700" /> Mẫu Cắt liệu (6 cột)
          </a>
          {canWrite && (
            <>
              <TrackingUploadButton module="LAB" label="Upload Cắt liệu" onImported={load} />
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="touch-target inline-flex items-center gap-1.5 rounded-xl bg-[#008744] px-4 text-xs font-bold text-white shadow-sm hover:bg-[#15803d]"
              >
                <Plus className="h-4 w-4" /> Ghi cắt liệu
              </button>
            </>
          )}
          <a
            href="/api/export/tracking-template?type=lab-tan&mode=report"
            className="touch-target inline-flex items-center gap-1.5 rounded-xl border border-orange-200 bg-orange-50 px-3 text-xs font-bold text-[#c2410c] hover:bg-orange-100"
          >
            <Download className="h-4 w-4 text-[#ea580c]" /> Xuất Excel
          </a>
        </div>
      </div>

      {notice && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            notice.ok
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 shadow-sm">
          <div className="text-[11px] font-semibold text-amber-800">Tổng số phiếu cắt liệu</div>
          <div className="mt-0.5 text-3xl font-extrabold text-amber-900">{stats.total}</div>
        </div>
        <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4 shadow-sm">
          <div className="text-[11px] font-semibold text-blue-700">Cắt hôm nay ({today.slice(5)})</div>
          <div className="mt-0.5 text-3xl font-extrabold text-blue-800">{stats.todayCount}</div>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 shadow-sm">
          <div className="text-[11px] font-semibold text-emerald-700">Tổng số lượng dòng / mẫu</div>
          <div className="mt-0.5 text-3xl font-extrabold text-[#008744]">{stats.qtyTotal}</div>
        </div>
      </div>

      {/* Dedicated Chart */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Scissors className="h-4 w-4 text-amber-600" />
            <h2 className="text-sm font-bold text-slate-900">
              Biểu đồ Cắt liệu theo ngày — Chị Tân
            </h2>
          </div>
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Làm mới
          </button>
        </div>
        {stats.daily.length > 0 ? (
          <EChartBox
            className="h-64 w-full"
            option={{
              tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
              grid: { left: 12, right: 16, top: 20, bottom: 26, containLabel: true },
              xAxis: { type: "category", data: stats.daily.map((d) => d.date.slice(5)) },
              yAxis: { type: "value", minInterval: 1 },
              series: [
                {
                  name: "Số phiếu cắt",
                  type: "bar",
                  data: stats.daily.map((d) => d.count),
                  itemStyle: { color: "#d97706", borderRadius: [6, 6, 0, 0] },
                  label: { show: true, position: "top", fontSize: 10 },
                },
              ],
            }}
          />
        ) : (
          <div className="flex h-44 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-xs text-slate-500">
            Chưa có dữ liệu cắt liệu. Chị Tân tải <b>Mẫu Cắt liệu (6 cột)</b> rồi <b>Upload Cắt liệu</b> lên mỗi ngày.
          </div>
        )}
      </div>

      {/* Filters + Table */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Tìm Material / Màu / NCC..."
              className="w-full rounded-xl border border-slate-200 py-1.5 pl-9 pr-3 text-xs"
            />
          </div>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs"
            title="Từ ngày"
          />
          <span className="text-xs text-slate-400">→</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs"
            title="Đến ngày"
          />
          {(q || fromDate || toDate) && (
            <button
              type="button"
              onClick={() => {
                setQ("");
                setFromDate("");
                setToDate("");
              }}
              className="rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-200"
            >
              Xóa lọc
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="px-3 py-2 font-bold">Mã phiếu</th>
                <th className="px-3 py-2 font-bold">Ngày cắt</th>
                <th className="px-3 py-2 font-bold">Material</th>
                <th className="px-3 py-2 font-bold">Colors</th>
                <th className="px-3 py-2 font-bold">Vendor</th>
                <th className="px-3 py-2 font-bold">Application</th>
                <th className="px-3 py-2 font-bold">Material Type</th>
                {me?.role === "ADMIN" && <th className="px-3 py-2 text-center font-bold">Xóa</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    Không có dữ liệu phù hợp.
                  </td>
                </tr>
              ) : (
                filtered.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-3 py-2 font-mono text-[11px] text-slate-600">{t.reportNo}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-slate-600">{formatDateVi(t.cutDate || t.testDate)}</td>
                    <td className="px-3 py-2 font-bold text-slate-900">{t.materialName || t.styleCode}</td>
                    <td className="px-3 py-2 text-slate-700">{t.colorway || "—"}</td>
                    <td className="px-3 py-2 text-slate-700">{t.vendor || "—"}</td>
                    <td className="px-3 py-2 text-slate-700">{t.application || "—"}</td>
                    <td className="px-3 py-2 text-slate-700">{t.materialType || "—"}</td>
                    {me?.role === "ADMIN" && (
                      <td className="px-3 py-2 text-center">
                        <button
                          type="button"
                          onClick={() => deleteRecord(t.id, t.reportNo)}
                          title={`Admin xóa phiếu ${t.reportNo}`}
                          className="rounded p-1 text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <form onSubmit={handleSubmitTan} className="w-full max-w-lg space-y-3 rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900">Ghi nhận cắt liệu mới (Tân)</h3>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="col-span-2">
                <label className="mb-1 block font-bold text-slate-600">Material *</label>
                <input
                  required
                  placeholder="Tên vật tư"
                  value={tanForm.materialName}
                  onChange={(e) => setTanForm({ ...tanForm, materialName: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <input
                placeholder="COLORS (Màu)"
                value={tanForm.colorway}
                onChange={(e) => setTanForm({ ...tanForm, colorway: e.target.value })}
                className="rounded-xl border border-slate-200 px-3 py-2"
              />
              <input
                placeholder="VENDOR (NCC)"
                value={tanForm.vendor}
                onChange={(e) => setTanForm({ ...tanForm, vendor: e.target.value })}
                className="rounded-xl border border-slate-200 px-3 py-2"
              />
              <input
                placeholder="APPLICATION"
                value={tanForm.application}
                onChange={(e) => setTanForm({ ...tanForm, application: e.target.value })}
                className="rounded-xl border border-slate-200 px-3 py-2"
              />
              <input
                placeholder="Material Type"
                value={tanForm.materialType}
                onChange={(e) => setTanForm({ ...tanForm, materialType: e.target.value })}
                className="rounded-xl border border-slate-200 px-3 py-2"
              />
              <div>
                <label className="mb-1 block font-bold text-slate-600">NGÀY CẮT</label>
                <input
                  type="date"
                  value={tanForm.cutDate}
                  onChange={(e) => setTanForm({ ...tanForm, cutDate: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-600">Số lượng</label>
                <input
                  type="number"
                  min={1}
                  value={tanForm.cutQty}
                  onChange={(e) => setTanForm({ ...tanForm, cutQty: Number(e.target.value) })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold">
                Hủy
              </button>
              <button type="submit" className="rounded-xl bg-[#008744] px-5 py-2 text-xs font-bold text-white hover:bg-[#15803d]">
                Lưu ghi nhận cắt
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
