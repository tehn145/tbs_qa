"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, RefreshCw } from "lucide-react";
import { formatDateTimeVi, formatNumber, formatPct, getRftStatus, todayYmd } from "@/lib/format";

interface RftRow {
  date: string;
  workshopId: string;
  workshopName: string;
  workshopCode: string;
  lineId: string;
  lineName: string;
  lineCode: string;
  ticketCount: number;
  checkedQty: number;
  totalDefects: number;
  majorCriticalCount: number;
  minorCount: number;
  rftPct: number;
  rftTargetPct: number;
  rftWarningPct: number;
  lastUpdated: string | null;
}

export default function RftRealtimePage() {
  const [date, setDate] = useState(todayYmd());
  const [autoSync, setAutoSync] = useState(true);
  const [syncedAt, setSyncedAt] = useState("");
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState({ checkedQty: 0, totalDefects: 0, ticketCount: 0, overallRft: 100 });
  const [rows, setRows] = useState<RftRow[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/analytics/rft-realtime?date=${date}`);
      if (res.ok) {
        const json = await res.json();
        setSummary(json.summary);
        setRows(json.rows || []);
        setSyncedAt(json.syncedAt);
      }
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => {
    load();
    if (!autoSync) return;
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, [load, autoSync]);

  const overallStatus = getRftStatus(summary.overallRft);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-slate-900">
            <Activity className="h-6 w-6 text-emerald-600" /> RFT Phân xưởng Realtime
          </h1>
          <p className="text-sm text-slate-500">
            Tự động đồng bộ mỗi 15 giây · Theo dõi tinh gọn 11 tổ thuộc 5 khu Trung tâm Giày Mẫu
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-blue-500"
          />
          <button
            onClick={() => setAutoSync((a) => !a)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold ring-1 ${
              autoSync
                ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                : "bg-slate-100 text-slate-600 ring-slate-200"
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${autoSync ? "animate-pulse bg-emerald-500" : "bg-slate-400"}`} />
            {autoSync ? "Auto-sync: BẬT" : "Auto-sync: TẮT"}
          </button>
          <button
            onClick={load}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-700"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Làm mới
          </button>
        </div>
      </div>

      {/* Summary strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold text-slate-500">RFT Toàn trung tâm</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-900">{formatPct(summary.overallRft)}</span>
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 ${overallStatus.badgeClass}`}>
              {overallStatus.label}
            </span>
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold text-slate-500">Tổng kiểm trong ngày</div>
          <div className="mt-1 text-3xl font-extrabold text-slate-900">{formatNumber(summary.checkedQty)}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold text-slate-500">Tổng điểm lỗi</div>
          <div className="mt-1 text-3xl font-extrabold text-rose-600">{formatNumber(summary.totalDefects)}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold text-slate-500">Số phiếu / Cập nhật lúc</div>
          <div className="mt-1 text-3xl font-extrabold text-slate-900">{summary.ticketCount}</div>
          <div className="text-[11px] text-slate-400">Sync: {syncedAt ? formatDateTimeVi(syncedAt) : "—"}</div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="bg-slate-50 text-xs font-bold tracking-wide text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3.5">Phân xưởng / Khu</th>
                <th className="px-4 py-3.5">Tổ mẫu</th>
                <th className="px-4 py-3.5 text-right">Phiếu</th>
                <th className="px-4 py-3.5 text-right">Tổng kiểm</th>
                <th className="px-4 py-3.5 text-right">Tổng lỗi</th>
                <th className="px-4 py-3.5 text-right">Nặng / Nghiêm trọng</th>
                <th className="px-4 py-3.5 text-right">Nhẹ (Minor)</th>
                <th className="px-4 py-3.5 text-right">% RFT</th>
                <th className="px-4 py-3.5 text-center">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => {
                const st = r.checkedQty === 0 ? { label: "Chưa kiểm", badgeClass: "bg-slate-100 text-slate-500 ring-slate-200" } : getRftStatus(r.rftPct, r.rftTargetPct, r.rftWarningPct);
                return (
                  <tr key={r.lineId} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      <span className="mr-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">{r.workshopCode}</span>
                      {r.workshopName}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{r.lineName}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-600">{r.ticketCount}</td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">{formatNumber(r.checkedQty)}</td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-rose-600">{formatNumber(r.totalDefects)}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-rose-700">{r.majorCriticalCount}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-amber-700">{r.minorCount}</td>
                    <td className="px-4 py-3 text-right text-base font-extrabold tabular-nums">
                      {r.checkedQty === 0 ? "—" : formatPct(r.rftPct)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ring-1 ${st.badgeClass}`}>
                        {st.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
