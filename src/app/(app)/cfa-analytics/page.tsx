"use client";

import { useEffect, useMemo, useState } from "react";
import { BarChart3 } from "lucide-react";
import { EChartBox } from "@/components/EChartBox";
import { formatDateVi, formatPct } from "@/lib/format";

interface CfaAnalytics {
  summary: { total: number; passCount: number; failCount: number; passRate: number };
  byCustomer: Array<{ name: string; pass: number; fail: number; totalLot: number }>;
  byStyle: Array<{ name: string; pass: number; fail: number; totalLot: number }>;
  byPo: Array<{ docNo: string; poNumber: string; styleCode: string; customerName: string; lotSize: number; sampleSize: number; majorCount: number; majorAc: number; minorCount: number; minorAc: number; result: string; inspectionDate: string }>;
  topFailDefects: Array<{ code: string; name: string; qty: number }>;
}

export default function CfaAnalyticsPage() {
  const [data, setData] = useState<CfaAnalytics | null>(null);

  useEffect(() => {
    fetch("/api/analytics/cfa").then((r) => r.json()).then(setData).catch(() => {});
  }, []);

  const customerOption = useMemo(
    () => ({
      tooltip: { trigger: "axis" as const, axisPointer: { type: "shadow" as const } },
      legend: { top: 0, textStyle: { fontSize: 11 } },
      grid: { left: 40, right: 20, top: 34, bottom: 42 },
      xAxis: { type: "category" as const, data: data?.byCustomer.map((c) => c.name) || [], axisLabel: { fontSize: 11, rotate: 12 } },
      yAxis: { type: "value" as const },
      series: [
        { name: "PASS", type: "bar" as const, stack: "tot", data: data?.byCustomer.map((c) => c.pass) || [], itemStyle: { color: "#10b981" } },
        { name: "FAIL", type: "bar" as const, stack: "tot", data: data?.byCustomer.map((c) => c.fail) || [], itemStyle: { color: "#e11d48" } },
      ],
    }),
    [data]
  );

  const styleOption = useMemo(
    () => ({
      tooltip: { trigger: "axis" as const, axisPointer: { type: "shadow" as const } },
      legend: { top: 0, textStyle: { fontSize: 11 } },
      grid: { left: 40, right: 20, top: 34, bottom: 42 },
      xAxis: { type: "category" as const, data: data?.byStyle.map((c) => c.name) || [], axisLabel: { fontSize: 11, rotate: 12 } },
      yAxis: { type: "value" as const },
      series: [
        { name: "PASS", type: "bar" as const, stack: "tot", data: data?.byStyle.map((c) => c.pass) || [], itemStyle: { color: "#2563eb" } },
        { name: "FAIL", type: "bar" as const, stack: "tot", data: data?.byStyle.map((c) => c.fail) || [], itemStyle: { color: "#f59e0b" } },
      ],
    }),
    [data]
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-slate-900">
          <BarChart3 className="h-6 w-6 text-blue-600" /> Phân tích Kiểm hàng CFA
        </h1>
        <p className="text-sm text-slate-500">Tỉ lệ PASS / FAIL theo Khách hàng, Mã giày, P/O và các lỗi chính gây rớt lô hàng</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4"><div className="text-xs text-slate-500">Tổng lô CFA</div><div className="mt-1 text-2xl font-extrabold">{data?.summary.total ?? 0}</div></div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4"><div className="text-xs text-emerald-700">Lô PASS</div><div className="mt-1 text-2xl font-extrabold text-emerald-700">{data?.summary.passCount ?? 0}</div></div>
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4"><div className="text-xs text-rose-700">Lô FAIL</div><div className="mt-1 text-2xl font-extrabold text-rose-700">{data?.summary.failCount ?? 0}</div></div>
        <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4"><div className="text-xs text-blue-700">Tỉ lệ PASS</div><div className="mt-1 text-2xl font-extrabold text-blue-900">{formatPct(data?.summary.passRate ?? 0)}</div></div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <h3 className="mb-2 text-sm font-bold text-slate-900">PASS / FAIL theo Khách hàng</h3>
          <EChartBox option={customerOption} className="h-[240px] sm:h-[260px] 2xl:h-[320px]" />
        </div>
        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <h3 className="mb-2 text-sm font-bold text-slate-900">PASS / FAIL theo Mã giày (Style)</h3>
          <EChartBox option={styleOption} className="h-[240px] sm:h-[260px] 2xl:h-[320px]" />
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-4">
          <h3 className="mb-3 text-sm font-bold text-slate-900">Top lỗi gây rớt lô CFA</h3>
          {data?.topFailDefects.length === 0 ? (
            <p className="text-xs text-slate-400">Không có lỗi gây FAIL.</p>
          ) : (
            <div className="space-y-2">
              {data?.topFailDefects.map((d) => (
                <div key={d.code} className="flex items-center justify-between rounded-xl bg-rose-50 px-3 py-2.5 text-xs">
                  <div><b className="text-rose-800">{d.code}</b> — {d.name}</div>
                  <span className="rounded-full bg-rose-600 px-2 py-0.5 font-bold text-white">{d.qty}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs lg:col-span-8">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 font-bold text-slate-600">
                <tr>
                  <th className="px-3.5 py-3">Ngày</th>
                  <th className="px-3.5 py-3">P/O</th>
                  <th className="px-3.5 py-3">Style</th>
                  <th className="px-3.5 py-3">Khách hàng</th>
                  <th className="px-3.5 py-3 text-right">Lô / Mẫu</th>
                  <th className="px-3.5 py-3 text-center">Kết quả</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data?.byPo.map((p) => (
                  <tr key={p.docNo}>
                    <td className="px-3.5 py-2.5">{formatDateVi(p.inspectionDate)}</td>
                    <td className="px-3.5 py-2.5 font-bold">{p.poNumber}</td>
                    <td className="px-3.5 py-2.5 text-blue-700 font-semibold">{p.styleCode}</td>
                    <td className="px-3.5 py-2.5">{p.customerName}</td>
                    <td className="px-3.5 py-2.5 text-right tabular-nums">{p.lotSize} / {p.sampleSize}</td>
                    <td className="px-3.5 py-2.5 text-center">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${p.result === "PASS" ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"}`}>
                        {p.result}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
