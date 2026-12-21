"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, DollarSign, Plus, Search, X } from "lucide-react";
import { formatUsd, formatVnd } from "@/lib/format";
import type { ClaimStatus, MasterDataBundle, QualityClaim, SafeUser } from "@/types/qms";

const STATUS_BADGE: Record<ClaimStatus, { label: string; cls: string }> = {
  OPEN: { label: "Mới mở", cls: "bg-rose-50 text-rose-700 ring-rose-200" },
  INVESTIGATING: { label: "Đang điều tra", cls: "bg-amber-50 text-amber-700 ring-amber-200" },
  CAPA_PENDING: { label: "Chờ đóng CAPA", cls: "bg-blue-50 text-blue-700 ring-blue-200" },
  CLOSED: { label: "Đã đóng", cls: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
};

export default function ClaimsPage() {
  const [user, setUser] = useState<SafeUser | null>(null);
  const [master, setMaster] = useState<MasterDataBundle | null>(null);
  const [items, setItems] = useState<QualityClaim[]>([]);
  const [years, setYears] = useState<number[]>([2026, 2025]);
  const [year, setYear] = useState("ALL");
  const [query, setQuery] = useState("");
  const [exchangeRate, setExchangeRate] = useState(25450);
  const [rateInput, setRateInput] = useState("25450");
  const [totals, setTotals] = useState({ count: 0, totalUsd: 0, totalVndAtCurrentRate: 0 });
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    claimNo: `CLM-2026-00${Math.floor(Math.random() * 50) + 10}`,
    claimYear: 2026,
    poNumber: "",
    styleCode: "",
    customerName: "",
    responsibleWorkshopId: "ws-last",
    defectSummary: "",
    amountUsd: 0,
    rootCause4m1e: "",
    capaAction: "",
  });

  const load = useCallback(async () => {
    const res = await fetch(`/api/claims?year=${year}&q=${encodeURIComponent(query)}`);
    if (res.ok) {
      const json = await res.json();
      setItems(json.items || []);
      if (json.years?.length) setYears(json.years);
      setExchangeRate(json.exchangeRateVnd || 25450);
      setRateInput(String(json.exchangeRateVnd || 25450));
      setTotals(json.totals || { count: 0, totalUsd: 0, totalVndAtCurrentRate: 0 });
    }
  }, [year, query]);

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setUser(d.user)).catch(() => {});
    fetch("/api/master").then((r) => r.json()).then(setMaster).catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const canManage = user?.role === "ADMIN" || user?.role === "DIRECTOR" || user?.role === "CLAIMS_MANAGER";

  const saveRate = async () => {
    const val = Number(rateInput);
    if (!Number.isFinite(val) || val < 1000) return;
    const res = await fetch("/api/claims", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ exchangeRateVnd: val }),
    });
    if (res.ok) load();
  };

  const updateStatus = async (id: string, status: ClaimStatus) => {
    const res = await fetch("/api/claims", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) load();
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/claims", {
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
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-slate-900">
            <AlertTriangle className="h-6 w-6 text-rose-600" /> Claim Chất lượng (USD / VND)
          </h1>
          <p className="text-sm text-slate-500">Quản lý khiếu nại khách hàng, quy đổi thiệt hại theo tỷ giá động & theo dõi CAPA</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href="/api/export/tracking-template?type=claims"
            className="touch-target inline-flex items-center gap-2 rounded-xl border border-[#008744]/30 bg-[#ecfdf5] px-4 text-xs font-bold text-[#065f46] hover:bg-[#d1fae5]"
          >
            Tải mẫu Excel Claims
          </a>
          {canManage && (
            <button onClick={() => setModalOpen(true)} className="touch-target inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-bold text-white hover:bg-blue-700">
              <Plus className="h-4 w-4" /> Ghi nhận Claim mới
            </button>
          )}
        </div>
      </div>

      {/* Filters & Exchange Rate */}
      <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:grid-cols-12">
        <div className="relative lg:col-span-5">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm Claim No, P/O, Style, Khách hàng, Bộ phận..."
            className="w-full rounded-xl border border-slate-200 py-2.5 pr-3 pl-10 text-xs outline-none focus:border-blue-500"
          />
        </div>
        <div className="lg:col-span-2">
          <select value={year} onChange={(e) => setYear(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-semibold">
            <option value="ALL">Tất cả năm</option>
            {years.map((y) => <option key={y} value={y}>Năm {y}</option>)}
          </select>
        </div>
        <div className="flex items-center gap-2 lg:col-span-5">
          <div className="flex flex-1 items-center gap-2 rounded-xl border border-blue-200 bg-blue-50/60 px-3 py-1.5">
            <DollarSign className="h-4 w-4 text-blue-600" />
            <span className="whitespace-nowrap text-[11px] font-bold text-blue-900">Tỷ giá (VND / 1 USD):</span>
            <input
              type="number"
              disabled={!canManage}
              value={rateInput}
              onChange={(e) => setRateInput(e.target.value)}
              className="w-full rounded-lg border border-blue-200 bg-white px-2 py-1 text-xs font-bold outline-none disabled:bg-slate-100"
            />
          </div>
          {canManage && (
            <button onClick={saveRate} className="rounded-xl bg-[#0f1e36] px-3.5 py-2.5 text-xs font-bold text-white hover:bg-blue-900">
              Áp dụng
            </button>
          )}
        </div>
      </div>

      {/* Summary Totals */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold text-slate-500">Tổng số hồ sơ Claim</div>
          <div className="mt-1 text-2xl font-extrabold text-slate-900">{totals.count}</div>
        </div>
        <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-4">
          <div className="text-xs font-semibold text-rose-700">Tổng thiệt hại (USD)</div>
          <div className="mt-1 text-2xl font-extrabold text-rose-700">{formatUsd(totals.totalUsd)}</div>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
          <div className="text-xs font-semibold text-amber-800">Quy đổi VND (tỷ giá {exchangeRate.toLocaleString("vi-VN")})</div>
          <div className="mt-1 text-2xl font-extrabold text-amber-800">{formatVnd(totals.totalVndAtCurrentRate)}</div>
        </div>
      </div>

      {/* Claim Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-left text-xs">
            <thead className="bg-slate-50 font-bold tracking-wide text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3">Claim No</th>
                <th className="px-4 py-3">P/O & Style</th>
                <th className="px-4 py-3">Bộ phận chịu TN</th>
                <th className="px-4 py-3">Nội dung lỗi & Nguyên nhân 4M1E</th>
                <th className="px-4 py-3 text-right">Thiệt hại USD</th>
                <th className="px-4 py-3 text-right">Quy đổi VND</th>
                <th className="px-4 py-3 text-center">Trạng thái CAPA</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((c) => {
                const wsName = master?.workshops.find((w) => w.id === c.responsibleWorkshopId)?.name || c.responsibleWorkshopId;
                const badge = STATUS_BADGE[c.status];
                return (
                  <tr key={c.id} className="align-top hover:bg-slate-50/70">
                    <td className="px-4 py-3.5">
                      <div className="font-bold text-slate-900">{c.claimNo}</div>
                      <div className="text-[11px] text-slate-500">Năm {c.claimYear} · {c.customerName}</div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-800">{c.poNumber}</div>
                      <div className="text-[11px] font-bold text-blue-700">{c.styleCode}</div>
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-slate-700">{wsName}</td>
                    <td className="max-w-sm px-4 py-3.5">
                      <div className="font-medium text-slate-800">{c.defectSummary}</div>
                      {c.rootCause4m1e && <div className="mt-1 text-[11px] text-slate-500"><b>Gốc:</b> {c.rootCause4m1e}</div>}
                      {c.capaAction && <div className="mt-0.5 text-[11px] text-emerald-700"><b>CAPA:</b> {c.capaAction}</div>}
                    </td>
                    <td className="px-4 py-3.5 text-right font-extrabold text-rose-600 tabular-nums">{formatUsd(c.amountUsd)}</td>
                    <td className="px-4 py-3.5 text-right font-bold text-slate-900 tabular-nums">{formatVnd(c.amountUsd * exchangeRate)}</td>
                    <td className="px-4 py-3.5 text-center">
                      {canManage ? (
                        <select
                          value={c.status}
                          onChange={(e) => updateStatus(c.id, e.target.value as ClaimStatus)}
                          className={`rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 outline-none ${badge.cls}`}
                        >
                          {Object.entries(STATUS_BADGE).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                        </select>
                      ) : (
                        <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ${badge.cls}`}>{badge.label}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <form onSubmit={handleCreate} className="w-full max-w-lg space-y-3.5 rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Ghi nhận Claim Chất lượng mới</h3>
              <button type="button" onClick={() => setModalOpen(false)}><X className="h-5 w-5 text-slate-400" /></button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input required placeholder="Claim No" value={form.claimNo} onChange={(e) => setForm({ ...form, claimNo: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm uppercase" />
              <input required type="number" placeholder="Năm" value={form.claimYear} onChange={(e) => setForm({ ...form, claimYear: Number(e.target.value) })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              <input required placeholder="P/O" value={form.poNumber} onChange={(e) => setForm({ ...form, poNumber: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm uppercase" />
              <input required placeholder="Mã giày (Style)" value={form.styleCode} onChange={(e) => setForm({ ...form, styleCode: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm uppercase" />
              <input required placeholder="Khách hàng" value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              <select value={form.responsibleWorkshopId} onChange={(e) => setForm({ ...form, responsibleWorkshopId: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm">
                {master?.workshops.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
            </div>
            <input required type="number" step="0.01" placeholder="Số tiền thiệt hại (USD)" value={form.amountUsd || ""} onChange={(e) => setForm({ ...form, amountUsd: Number(e.target.value) })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold" />
            <textarea required rows={2} placeholder="Tóm tắt lỗi Claim..." value={form.defectSummary} onChange={(e) => setForm({ ...form, defectSummary: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            <input placeholder="Nguyên nhân 4M1E" value={form.rootCause4m1e} onChange={(e) => setForm({ ...form, rootCause4m1e: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            <input placeholder="Hành động khắc phục (CAPA)" value={form.capaAction} onChange={(e) => setForm({ ...form, capaAction: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold">Hủy</button>
              <button type="submit" className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white">Tạo Claim</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
