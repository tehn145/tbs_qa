"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Recycle, X } from "lucide-react";
import { formatDateVi, formatNumber, formatPct, todayYmd } from "@/lib/format";
import type { MasterDataBundle, RecycleCause, RecycleRecord, RecycleSource, SafeUser } from "@/types/qms";

export default function RecyclingPage() {
  const [user, setUser] = useState<SafeUser | null>(null);
  const [master, setMaster] = useState<MasterDataBundle | null>(null);
  const [items, setItems] = useState<RecycleRecord[]>([]);
  const [summary, setSummary] = useState({ totalInspected: 0, totalRework: 0, blockRatePct: 0, targetPct: 2, subjectiveQty: 0, objectiveQty: 0, customerAuditQty: 0, inspectionRoomQty: 0 });
  const [month, setMonth] = useState("ALL");
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    recordDate: todayYmd(),
    workshopId: "ws-last",
    styleCode: "TBS-RUN-2601",
    poNumber: "",
    issueSummary: "",
    inspectedQty: 400,
    reworkQty: 6,
    causeType: "SUBJECTIVE" as RecycleCause,
    source: "INSPECTION_ROOM" as RecycleSource,
    handleMethod: "Sửa lại & tái kiểm đạt",
  });

  const load = useCallback(async () => {
    const res = await fetch(`/api/recycling?month=${month}`);
    if (res.ok) {
      const json = await res.json();
      setItems(json.items || []);
      setSummary(json.summary);
    }
  }, [month]);

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setUser(d.user)).catch(() => {});
    fetch("/api/master").then((r) => r.json()).then(setMaster).catch(() => {});
  }, []);

  const canWrite = !user?.isGuest && (user?.role === "ADMIN" || user?.taskScope === "QA_THOA_SAMPLE");

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/recycling", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      setModalOpen(false);
      load();
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display flex items-center gap-2 text-2xl font-bold text-[#0f172a]">
            <Recycle className="h-6 w-6 text-[#ea580c]" /> Tổng hợp Lỗi Tái chế (Rework / Block Rate)
          </h1>
          <p className="text-sm text-[#475569]">
            Theo dõi tỷ lệ tái chế <strong>B/R KPI ≤ {summary.targetPct}%</strong> (Phòng kiểm hàng) — phân loại Chủ quan / Khách quan & Khách kiểm
          </p>
        </div>
        <div className="flex gap-2">
          <select value={month} onChange={(e) => setMonth(e.target.value)} className="rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-xs font-bold">
            <option value="ALL">Tất cả tháng</option>
            {[12, 11, 10, 9, 8].map((m) => <option key={m} value={m}>Tháng {m}/2026</option>)}
          </select>
          {canWrite && (
            <button onClick={() => setModalOpen(true)} className="touch-target inline-flex items-center gap-2 rounded-xl bg-[#008744] px-4 text-xs font-bold text-white hover:bg-[#15803d]">
              <Plus className="h-4 w-4" /> Ghi nhận tái chế
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4">
          <div className="text-xs text-[#475569]">Tỷ lệ Tái chế (B/R)</div>
          <div className={`mt-1 text-2xl font-extrabold tabular-nums ${summary.blockRatePct <= summary.targetPct ? "text-[#008744]" : "text-[#dc2626]"}`}>
            {formatPct(summary.blockRatePct, 2)}
          </div>
          <div className="text-[11px] text-[#64748b]">KPI chuỗi: ≤ {summary.targetPct}%</div>
        </div>
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4">
          <div className="text-xs text-[#475569]">Tổng SL Tái chế / Kiểm</div>
          <div className="mt-1 text-2xl font-extrabold tabular-nums">{formatNumber(summary.totalRework)} <span className="text-sm font-medium text-[#64748b]">/ {formatNumber(summary.totalInspected)}</span></div>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
          <div className="text-xs text-amber-800">Chủ quan / Khách quan</div>
          <div className="mt-1 text-2xl font-extrabold text-amber-900 tabular-nums">{summary.subjectiveQty} / {summary.objectiveQty}</div>
        </div>
        <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4">
          <div className="text-xs text-blue-800">P. Kiểm hàng / Khách kiểm</div>
          <div className="mt-1 text-2xl font-extrabold text-blue-900 tabular-nums">{summary.inspectionRoomQty} / {summary.customerAuditQty}</div>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-xs">
            <thead className="bg-[#f8fafc] font-bold text-[#475569] uppercase">
              <tr>
                <th className="px-4 py-3">Ngày / Tuần</th>
                <th className="px-4 py-3">Phân xưởng</th>
                <th className="px-4 py-3">Mã giày / P/O</th>
                <th className="px-4 py-3">Vấn đề phát sinh & Xử lý</th>
                <th className="px-4 py-3 text-right">Kiểm / Tái chế</th>
                <th className="px-4 py-3 text-center">Nguyên nhân</th>
                <th className="px-4 py-3 text-center">Nguồn phát hiện</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 whitespace-nowrap">{formatDateVi(r.recordDate)}<div className="text-[10px] text-slate-400">Tuần {r.weekNo}</div></td>
                  <td className="px-4 py-3 font-semibold">{master?.workshops.find((w) => w.id === r.workshopId)?.name || r.workshopId}</td>
                  <td className="px-4 py-3"><b className="text-[#0f172a]">{r.styleCode}</b><div className="text-[11px] text-[#008744]">{r.poNumber}</div></td>
                  <td className="px-4 py-3"><div>{r.issueSummary}</div><div className="text-[11px] text-slate-500">Xử lý: {r.handleMethod}</div></td>
                  <td className="px-4 py-3 text-right tabular-nums">{r.inspectedQty} / <b className="text-[#ea580c]">{r.reworkQty}</b></td>
                  <td className="px-4 py-3 text-center">
                    <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${r.causeType === "SUBJECTIVE" ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-800"}`}>
                      {r.causeType === "SUBJECTIVE" ? "Chủ quan" : "Khách quan"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center font-semibold text-[#475569]">
                    {r.source === "CUSTOMER_AUDIT" ? "Khách kiểm" : r.source === "INSPECTION_ROOM" ? "P. Kiểm hàng" : "QA Đầu vào"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <form onSubmit={handleCreate} className="w-full max-w-lg space-y-3 rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">Ghi nhận Lỗi Tái chế</h3>
              <button type="button" onClick={() => setModalOpen(false)}><X className="h-5 w-5 text-slate-400" /></button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input type="date" required value={form.recordDate} onChange={(e) => setForm({ ...form, recordDate: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              <select value={form.workshopId} onChange={(e) => setForm({ ...form, workshopId: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm">
                {master?.workshops.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
              <input required placeholder="Mã giày" value={form.styleCode} onChange={(e) => setForm({ ...form, styleCode: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm uppercase" />
              <input required placeholder="Số P/O" value={form.poNumber} onChange={(e) => setForm({ ...form, poNumber: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm uppercase" />
              <input required type="number" min={1} placeholder="SL kiểm" value={form.inspectedQty} onChange={(e) => setForm({ ...form, inspectedQty: Number(e.target.value) })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              <input required type="number" min={1} placeholder="SL tái chế" value={form.reworkQty} onChange={(e) => setForm({ ...form, reworkQty: Number(e.target.value) })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              <select value={form.causeType} onChange={(e) => setForm({ ...form, causeType: e.target.value as RecycleCause })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm">
                <option value="SUBJECTIVE">Chủ quan (Nội bộ)</option>
                <option value="OBJECTIVE">Khách quan (NCC / Vật tư)</option>
              </select>
              <select value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value as RecycleSource })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm">
                <option value="INSPECTION_ROOM">Phòng kiểm hàng</option>
                <option value="CUSTOMER_AUDIT">Khách hàng kiểm</option>
                <option value="INPUT_QA">QA Đầu vào</option>
              </select>
            </div>
            <input required placeholder="Mô tả vấn đề lỗi" value={form.issueSummary} onChange={(e) => setForm({ ...form, issueSummary: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            <input required placeholder="Phương pháp xử lý" value={form.handleMethod} onChange={(e) => setForm({ ...form, handleMethod: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold">Hủy</button>
              <button type="submit" className="rounded-xl bg-[#008744] px-5 py-2 text-xs font-bold text-white">Lưu báo cáo</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
