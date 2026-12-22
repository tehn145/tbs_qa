"use client";

import { useEffect, useState } from "react";
import { Download, FileSpreadsheet, Printer } from "lucide-react";
import { formatNumber, formatPct, todayYmd } from "@/lib/format";

function daysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  const offset = d.getTimezoneOffset();
  return new Date(d.getTime() - offset * 60000).toISOString().slice(0, 10);
}

interface ReportData {
  kpis: { checkedQty: number; passedQty: number; totalDefects: number; defectRatePct: number; rftPct: number; ticketCount: number; cfaPassCount: number; cfaFailCount: number };
  workshopBreakdown: Array<{ id: string; name: string; code: string; checkedQty: number; totalDefects: number; rftPct: number; defectRatePct: number; ticketCount: number }>;
  pareto: Array<{ code: string; name: string; severity: string; qty: number; pct: number; cumulativePct: number }>;
}

export default function ReportsPage() {
  const [period, setPeriod] = useState<"DAY" | "WEEK" | "MONTH">("MONTH");
  const [data, setData] = useState<ReportData | null>(null);

  const fromDate = period === "DAY" ? todayYmd() : period === "WEEK" ? daysAgo(6) : daysAgo(29);
  const toDate = todayYmd();

  useEffect(() => {
    fetch(`/api/analytics/dashboard?fromDate=${fromDate}&toDate=${toDate}`)
      .then((r) => r.json())
      .then(setData)
      .catch(() => {});
  }, [fromDate, toDate]);

  const exportExcel = () => {
    window.location.href = `/api/export/excel?fromDate=${fromDate}&toDate=${toDate}`;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-slate-900">
            <FileSpreadsheet className="h-6 w-6 text-emerald-600" /> Báo cáo Tổng hợp Quản trị
          </h1>
          <p className="text-sm text-slate-500">Mẫu báo cáo chuẩn nhà máy giày — Ngày / Tuần / Tháng · Xuất Excel hoặc In PDF A4</p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl bg-white p-1 ring-1 ring-slate-200">
            {[
              { k: "DAY", l: "Ngày" },
              { k: "WEEK", l: "Tuần" },
              { k: "MONTH", l: "Tháng" },
            ].map((p) => (
              <button
                key={p.k}
                onClick={() => setPeriod(p.k as "DAY" | "WEEK" | "MONTH")}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-bold ${period === p.k ? "bg-[#0f1e36] text-white" : "text-slate-600"}`}
              >
                {p.l}
              </button>
            ))}
          </div>
          <button onClick={exportExcel} className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700">
            <Download className="h-4 w-4" /> Xuất Excel
          </button>
          <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700">
            <Printer className="h-4 w-4" /> In PDF A4
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="border-b border-slate-200 pb-4">
          <div className="text-xs font-bold tracking-wider text-[#008744] uppercase">TBS Group — Trung tâm Giày Mẫu (5A Đường Đỗ Mười, Phường Dĩ An, TP.HCM)</div>
          <h2 className="mt-1 text-xl font-extrabold text-slate-900">
            Báo cáo Chất lượng {period === "DAY" ? "Trong ngày" : period === "WEEK" ? "Tuần (7 ngày)" : "Tháng (30 ngày)"}
          </h2>
          <p className="text-xs text-slate-500">Kỳ dữ liệu: {fromDate} → {toDate}</p>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-4">
          <div className="rounded-xl bg-slate-50 p-3.5"><div className="text-[11px] text-slate-500">Tổng đôi kiểm</div><div className="text-2xl font-extrabold">{formatNumber(data?.kpis.checkedQty ?? 0)}</div></div>
          <div className="rounded-xl bg-emerald-50 p-3.5"><div className="text-[11px] text-emerald-700">RFT trung bình</div><div className="text-2xl font-extrabold text-emerald-700">{formatPct(data?.kpis.rftPct ?? 100)}</div></div>
          <div className="rounded-xl bg-rose-50 p-3.5"><div className="text-[11px] text-rose-700">Tổng điểm lỗi</div><div className="text-2xl font-extrabold text-rose-700">{formatNumber(data?.kpis.totalDefects ?? 0)}</div></div>
          <div className="rounded-xl bg-blue-50 p-3.5"><div className="text-[11px] text-blue-700">CFA PASS / FAIL</div><div className="text-2xl font-extrabold text-blue-900">{data?.kpis.cfaPassCount ?? 0} / {data?.kpis.cfaFailCount ?? 0}</div></div>
        </div>

        <h3 className="mt-6 mb-2 text-sm font-bold text-slate-900">I. Tổng hợp theo Phân xưởng</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 font-bold text-slate-700">
              <tr>
                <th className="px-3 py-2.5">Khu vực</th>
                <th className="px-3 py-2.5 text-right">Số phiếu</th>
                <th className="px-3 py-2.5 text-right">Tổng kiểm</th>
                <th className="px-3 py-2.5 text-right">Tổng lỗi</th>
                <th className="px-3 py-2.5 text-right">Tỉ lệ lỗi</th>
                <th className="px-3 py-2.5 text-right">% RFT</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data?.workshopBreakdown.map((w) => (
                <tr key={w.id}>
                  <td className="px-3 py-2.5 font-semibold">{w.name}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{w.ticketCount}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{formatNumber(w.checkedQty)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-rose-600 font-bold">{formatNumber(w.totalDefects)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{formatPct(w.defectRatePct)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums font-extrabold">{formatPct(w.rftPct)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h3 className="mt-6 mb-2 text-sm font-bold text-slate-900">II. Top Mã lỗi Pareto (80/20)</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 font-bold text-slate-700">
              <tr>
                <th className="px-3 py-2.5">Mã lỗi</th>
                <th className="px-3 py-2.5">Tên lỗi</th>
                <th className="px-3 py-2.5">Mức độ</th>
                <th className="px-3 py-2.5 text-right">Số lượng</th>
                <th className="px-3 py-2.5 text-right">Tỉ trọng</th>
                <th className="px-3 py-2.5 text-right">Tích lũy</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data?.pareto.map((p) => (
                <tr key={p.code}>
                  <td className="px-3 py-2 font-bold">{p.code}</td>
                  <td className="px-3 py-2">{p.name}</td>
                  <td className="px-3 py-2">{p.severity}</td>
                  <td className="px-3 py-2 text-right font-bold tabular-nums">{p.qty}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{p.pct}%</td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums">{p.cumulativePct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
