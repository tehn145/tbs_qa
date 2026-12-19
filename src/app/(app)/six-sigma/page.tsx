"use client";

import { useEffect, useMemo, useState } from "react";
import { Gauge } from "lucide-react";
import { EChartBox } from "@/components/EChartBox";
import { formatNumber, formatPct } from "@/lib/format";

interface SixSigmaResponse {
  sixSigma: { checkedQty: number; defects: number; dpu: number; dpmo: number; sigmaLevel: number; ftyPct: number; grade: string };
  pChart: { clPct: number; points: Array<{ label: string; ratePct: number; uclPct: number; lclPct: number; outOfControl: boolean }> };
  workshopBreakdown: Array<{ id: string; name: string; checkedQty: number; totalDefects: number; defectRatePct: number; defectTargetPct: number; kpiPassed: boolean; sigmaLevel: number; dpmo: number }>;
  pareto: Array<{ code: string; name: string; qty: number; pct: number; cumulativePct: number }>;
}

export default function SixSigmaPage() {
  const [data, setData] = useState<SixSigmaResponse | null>(null);

  useEffect(() => {
    fetch("/api/analytics/dashboard?period=MONTH").then((r) => r.json()).then(setData).catch(() => {});
  }, []);

  const pChartOption = useMemo(
    () => ({
      tooltip: { trigger: "axis" as const },
      legend: { top: 0, textStyle: { fontSize: 11 } },
      grid: { left: 16, right: 20, top: 36, bottom: 28, containLabel: true },
      xAxis: { type: "category" as const, data: data?.pChart.points.map((p) => p.label) || [], axisLabel: { fontSize: 10 } },
      yAxis: { type: "value" as const, axisLabel: { formatter: "{value}%", fontSize: 11 } },
      series: [
        { name: "Tỉ lệ lỗi thực tế (%)", type: "line" as const, smooth: false, data: data?.pChart.points.map((p) => p.ratePct) || [], lineStyle: { color: "#008744", width: 2.5 }, itemStyle: { color: "#008744" } },
        { name: "UCL (+3σ)", type: "line" as const, step: "middle" as const, data: data?.pChart.points.map((p) => p.uclPct) || [], lineStyle: { color: "#dc2626", type: "dashed" as const, width: 1.5 }, showSymbol: false },
        { name: `CL (TB ${data?.pChart.clPct ?? 0}%)`, type: "line" as const, data: data?.pChart.points.map(() => data?.pChart.clPct ?? 0) || [], lineStyle: { color: "#f59e0b", type: "dotted" as const, width: 1.5 }, showSymbol: false },
        { name: "LCL (-3σ)", type: "line" as const, step: "middle" as const, data: data?.pChart.points.map((p) => p.lclPct) || [], lineStyle: { color: "#64748b", type: "dashed" as const, width: 1.2 }, showSymbol: false },
      ],
    }),
    [data]
  );

  const s = data?.sixSigma;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display flex items-center gap-2 text-2xl font-bold text-[#0f172a]">
          <Gauge className="h-6 w-6 text-[#008744]" /> Phân tích 6 Sigma & Kiểm soát Quá trình (SPC)
        </h1>
        <p className="text-sm text-[#475569]">
          DPMO, Sigma Level (σ), DPU, First Time Yield (FTY) và biểu đồ kiểm soát <strong>p-Chart (UCL / CL / LCL ±3σ)</strong> theo chu trình DMAIC
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#008744]/25 bg-[#ecfdf5] p-4">
          <div className="text-xs font-semibold text-[#065f46]">Mức Sigma (σ)</div>
          <div className="mt-1 text-3xl font-extrabold text-[#008744] tabular-nums">{s?.sigmaLevel ?? "—"}σ</div>
          <div className="text-[11px] font-bold text-[#065f46]">{s?.grade ?? ""}</div>
        </div>
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4">
          <div className="text-xs text-[#475569]">DPMO (Lỗi / 1 triệu cơ hội)</div>
          <div className="mt-1 text-3xl font-extrabold text-[#0f172a] tabular-nums">{formatNumber(s?.dpmo ?? 0)}</div>
          <div className="text-[11px] text-[#64748b]">5 cơ hội lỗi / đôi mẫu</div>
        </div>
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4">
          <div className="text-xs text-[#475569]">DPU (Lỗi / Đôi kiểm)</div>
          <div className="mt-1 text-3xl font-extrabold text-[#ea580c] tabular-nums">{s?.dpu ?? 0}</div>
          <div className="text-[11px] text-[#64748b]">{formatNumber(s?.defects ?? 0)} lỗi / {formatNumber(s?.checkedQty ?? 0)} đôi</div>
        </div>
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4">
          <div className="text-xs text-[#475569]">FTY (First Time Yield)</div>
          <div className="mt-1 text-3xl font-extrabold text-[#15803d] tabular-nums">{formatPct(s?.ftyPct ?? 100, 2)}</div>
          <div className="text-[11px] text-[#64748b]">e^(-DPU) chuẩn Six Sigma</div>
        </div>
      </div>

      <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs">
        <h3 className="text-sm font-bold text-[#0f172a]">Biểu đồ Kiểm soát p-Chart (Giới hạn 3 Sigma: UCL / CL / LCL)</h3>
        <p className="mb-2 text-xs text-[#64748b]">Các điểm vượt đường đỏ UCL (+3σ) là biến động bất thường cần mở CAP / DMAIC ngay</p>
        <EChartBox option={pChartOption} className="h-[300px] 2xl:h-[360px]" />
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="bg-[#f8fafc] font-bold text-[#475569] uppercase">
              <tr>
                <th className="px-4 py-3">Phân xưởng Trung tâm Mẫu</th>
                <th className="px-4 py-3 text-right">Tổng kiểm</th>
                <th className="px-4 py-3 text-right">Tổng lỗi</th>
                <th className="px-4 py-3 text-right">Tỉ lệ lỗi / KPI</th>
                <th className="px-4 py-3 text-right">DPMO</th>
                <th className="px-4 py-3 text-right">Sigma Level</th>
                <th className="px-4 py-3 text-center">Đánh giá KPI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data?.workshopBreakdown.map((w) => (
                <tr key={w.id}>
                  <td className="px-4 py-3 font-bold text-[#0f172a]">{w.name}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatNumber(w.checkedQty)}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-rose-600 font-bold">{formatNumber(w.totalDefects)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{w.defectRatePct}% <span className="text-slate-400">(≤{w.defectTargetPct}%)</span></td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatNumber(w.dpmo)}</td>
                  <td className="px-4 py-3 text-right font-extrabold text-[#008744] tabular-nums">{w.sigmaLevel}σ</td>
                  <td className="px-4 py-3 text-center">
                    <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${w.kpiPassed ? "bg-[#ecfdf5] text-[#065f46]" : "bg-[#fef2f2] text-[#991b1b]"}`}>
                      {w.kpiPassed ? "Đạt KPI" : "Vượt KPI"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* DMAIC Guidance */}
      <div className="grid gap-3 md:grid-cols-5">
        {[
          { step: "D — Define", desc: "Chốt mã giày / KPI vượt ngưỡng (≤2% hoặc ≤5%)." },
          { step: "M — Measure", desc: "Thu thập báo cáo QA + ảnh watermark & kết quả LAB." },
          { step: "A — Analyze", desc: "Pareto 80/20 + Heatmap ca/giờ + p-Chart 3σ + AI 4M1E." },
          { step: "I — Improve", desc: "Mở phiếu CAP, cải thiện SOP / khuôn / nhiệt độ." },
          { step: "C — Control", desc: "Cập nhật Trọng điểm mã giày & giám sát lũy kế." },
        ].map((d) => (
          <div key={d.step} className="rounded-xl border border-[#e2e8f0] bg-white p-3.5">
            <div className="text-xs font-extrabold text-[#008744]">{d.step}</div>
            <p className="mt-1 text-xs text-[#475569]">{d.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
