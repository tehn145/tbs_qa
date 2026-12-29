"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Download,
  FileSpreadsheet,
  FlaskConical,
  Gauge,
  Printer,
  Recycle,
  Sparkles,
  TrendingDown,
} from "lucide-react";
import { EChartBox } from "@/components/EChartBox";
import { ExecutiveWorkspaceCharts } from "@/components/RoleChartsPanel";
import { formatNumber, formatPct, getVietnameseGreeting, todayYmd } from "@/lib/format";
import { canGuestView, isGuestAccount } from "@/lib/guest-access";
import type { Ai4m1eAnalysis, ChainAuditRating, MasterDataBundle, SafeUser, WeeklyLabRecurringDefect, WeeklyRecurringDefect } from "@/types/qms";

interface DashboardData {
  kpis: {
    checkedQty: number;
    passedQty: number;
    defectiveQty: number;
    totalDefects: number;
    ticketCount: number;
    defectRatePct: number;
    rftPct: number;
    cfaPassCount: number;
    cfaFailCount: number;
    mom: {
      defectRateDiffPts: number;
      rftDiffPts: number;
      totalDefectsPctChange: number;
      checkedQtyPctChange: number;
      ticketCountPctChange: number;
    };
  };
  chainKpis: {
    blockRateSewingInputTarget: number;
    blockRateLastingTarget: number;
    ovCustomerScore: number;
    ovTarget: number;
    nqcCount: number;
    auditRatings: ChainAuditRating[];
  };
  recycleSummary: {
    totalRework: number;
    totalReworkInspected: number;
    blockRatePct: number;
    subjectiveQty: number;
    objectiveQty: number;
    targetPct: number;
  };
  capSummary: { total: number; open: number; inProgress: number; closed: number };
  labSummary: Array<{ facility: string; label: string; total: number; pass: number; fail: number; passRate: number }>;
  qaStaffBreakdown?: Array<{ userId: string; name: string; checkedQty: number; passedQty: number; defectiveQty: number; rftPct: number; ticketCount: number }>;
  weeklyRecurring?: {
    selectedWeek: { key: string; label: string; startDate: string; endDate: string; ticketCount?: number };
    availableWeeks: Array<{ key: string; label: string; startDate: string; endDate: string; ticketCount: number }>;
    summary: {
      repeatCodeCount: number;
      criticalRepeatCount: number;
      singleCodeCount: number;
      totalRepeatQty: number;
      labRepeatCodeCount: number;
    };
    qaRecurring: WeeklyRecurringDefect[];
    labRecurring: WeeklyLabRecurringDefect[];
  };
  sixSigma: { dpmo: number; sigmaLevel: number; dpu: number; ftyPct: number; grade: string };
  monthlyCumulative: Array<{ month: string; checkedQty: number; totalDefects: number; defectRatePct: number; rftPct: number }>;
  trend: Array<{ date: string; defectRatePct: number; rftPct: number; totalDefects: number; checkedQty: number }>;
  workshopBreakdown: Array<{ id: string; name: string; code: string; totalDefects: number; defectRatePct: number; defectTargetPct: number; rftPct: number; kpiPassed: boolean; checkedQty: number; sigmaLevel: number }>;
  stageBreakdown: Array<{ id: string; name: string; totalDefects: number; defectRatePct: number }>;
  pareto: Array<{ code: string; name: string; severity: string; qty: number; pct: number; cumulativePct: number }>;
  hourly: Array<{ slot: string; defectRatePct: number; totalDefects: number; checkedQty: number }>;
  heatmap: { xLabels: string[]; yLabels: string[]; points: Array<[number, number, number]>; max: number };
  availableStyles: string[];
}

function daysAgoYmd(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  const offset = d.getTimezoneOffset();
  return new Date(d.getTime() - offset * 60000).toISOString().slice(0, 10);
}

export default function DashboardPage() {
  const [me, setMe] = useState<SafeUser | null>(null);
  const [master, setMaster] = useState<MasterDataBundle | null>(null);
  const [period, setPeriod] = useState<"WEEK" | "MONTH" | "YEAR">("MONTH");
  const [fromDate, setFromDate] = useState(daysAgoYmd(29));
  const [toDate, setToDate] = useState(todayYmd());
  const [workshopId, setWorkshopId] = useState("");
  const [styleCode, setStyleCode] = useState("");
  const [selectedWeekKey, setSelectedWeekKey] = useState("");
  const [showAllWeeklyCodes, setShowAllWeeklyCodes] = useState(false);

  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [exportOpen, setExportOpen] = useState(false);

  const [aiReport, setAiReport] = useState<Ai4m1eAnalysis | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setMe(d.user)).catch(() => {});
    fetch("/api/master").then((r) => r.json()).then(setMaster).catch(() => {});
  }, []);

  const selectPeriod = (p: "WEEK" | "MONTH" | "YEAR") => {
    setPeriod(p);
    setToDate(todayYmd());
    if (p === "WEEK") setFromDate(daysAgoYmd(6));
    else if (p === "MONTH") setFromDate(daysAgoYmd(29));
    else setFromDate(daysAgoYmd(364));
  };

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      sp.set("period", period);
      if (fromDate) sp.set("fromDate", fromDate);
      if (toDate) sp.set("toDate", toDate);
      if (workshopId) sp.set("workshopId", workshopId);
      if (styleCode) sp.set("styleCode", styleCode);
      if (selectedWeekKey) sp.set("week", selectedWeekKey);
      const res = await fetch(`/api/analytics/dashboard?${sp.toString()}`);
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, [period, fromDate, toDate, workshopId, styleCode, selectedWeekKey]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleAiAnalyze = async () => {
    setAiLoading(true);
    try {
      const res = await fetch("/api/ai/analyze-dashboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fromDate, toDate, workshopId, styleCode }),
      });
      if (res.ok) {
        const json = await res.json();
        setAiReport(json.analysis);
      }
    } finally {
      setAiLoading(false);
    }
  };

  const trendOption = useMemo(
    () => ({
      tooltip: { trigger: "axis" as const },
      grid: { left: 16, right: 20, top: 28, bottom: 28, containLabel: true },
      xAxis: { type: "category" as const, data: data?.trend.map((t) => (period === "YEAR" ? t.date : t.date.slice(5))) || [], axisLabel: { color: "#64748b", fontSize: 11 } },
      yAxis: { type: "value" as const, axisLabel: { formatter: "{value}%", color: "#64748b", fontSize: 11 }, splitLine: { lineStyle: { color: "#e2e8f0", type: "dashed" as const } } },
      series: [{ name: "Tỉ lệ lỗi (%)", type: "line" as const, smooth: true, data: data?.trend.map((t) => t.defectRatePct) || [], lineStyle: { color: "#e11d48", width: 2.5 }, itemStyle: { color: "#e11d48" }, areaStyle: { color: "rgba(225,29,72,0.1)" } }],
    }),
    [data, period]
  );

  const workshopOption = useMemo(
    () => ({
      tooltip: { trigger: "axis" as const },
      legend: { top: 0, textStyle: { fontSize: 11 } },
      grid: { left: 16, right: 16, top: 34, bottom: 44, containLabel: true },
      xAxis: { type: "category" as const, data: data?.workshopBreakdown.map((w) => w.name) || [], axisLabel: { color: "#475569", fontSize: 10, interval: 0, rotate: 14 } },
      yAxis: { type: "value" as const, axisLabel: { formatter: "{value}%", color: "#64748b", fontSize: 11 } },
      series: [
        { name: "Thực tế (%)", type: "bar" as const, barMaxWidth: 30, data: data?.workshopBreakdown.map((w) => ({ value: w.defectRatePct, itemStyle: { color: w.kpiPassed ? "#008744" : "#dc2626", borderRadius: [6, 6, 0, 0] } })) || [] },
        { name: "KPI Target (%)", type: "line" as const, data: data?.workshopBreakdown.map((w) => w.defectTargetPct) || [], lineStyle: { color: "#ea580c", width: 2, type: "dashed" as const }, itemStyle: { color: "#ea580c" } },
      ],
    }),
    [data]
  );

  const paretoOption = useMemo(
    () => ({
      tooltip: { trigger: "axis" as const },
      legend: { top: 0, textStyle: { fontSize: 11, color: "#475569" } },
      grid: { left: 16, right: 42, top: 34, bottom: 38, containLabel: true },
      xAxis: { type: "category" as const, data: data?.pareto.map((p) => p.code) || [], axisLabel: { color: "#475569", fontSize: 11, interval: 0 } },
      yAxis: [{ type: "value" as const, name: "SL" }, { type: "value" as const, min: 0, max: 100, axisLabel: { formatter: "{value}%" } }],
      series: [
        { name: "Số lượng lỗi", type: "bar" as const, barMaxWidth: 32, data: data?.pareto.map((p) => p.qty) || [], itemStyle: { color: "#f59e0b", borderRadius: [6, 6, 0, 0] } },
        { name: "% Tích lũy", type: "line" as const, yAxisIndex: 1, smooth: true, data: data?.pareto.map((p) => p.cumulativePct) || [], lineStyle: { color: "#008744", width: 2.5 }, itemStyle: { color: "#008744" } },
      ],
    }),
    [data]
  );

  const heatmapOption = useMemo(
    () => ({
      tooltip: {
        position: "top" as const,
        formatter: (params: unknown) => {
          const val = (params as { value?: [number, number, number] })?.value;
          if (!Array.isArray(val)) return "";
          return `${data?.heatmap.yLabels[val[1]] ?? ""}<br/>Khung giờ: ${data?.heatmap.xLabels[val[0]] ?? ""}<br/>Tỉ lệ lỗi: <b>${val[2]}%</b>`;
        },
      },
      grid: { left: 12, right: 18, top: 14, bottom: 52, containLabel: true },
      xAxis: { type: "category" as const, data: data?.heatmap.xLabels || [], axisLabel: { color: "#475569", fontSize: 10, rotate: 18 }, splitArea: { show: true } },
      yAxis: { type: "category" as const, data: data?.heatmap.yLabels || [], axisLabel: { color: "#334155", fontSize: 11 }, splitArea: { show: true } },
      visualMap: { min: 0, max: data?.heatmap.max || 10, orient: "horizontal" as const, left: "center", bottom: 0, inRange: { color: ["#ecfdf5", "#a7f3d0", "#fde68a", "#fb923c", "#dc2626"] }, textStyle: { fontSize: 10 } },
      series: [{ type: "heatmap" as const, data: data?.heatmap.points || [], label: { show: true, fontSize: 10, color: "#0f172a", formatter: (params: unknown) => { const v = (params as { value?: [number, number, number] })?.value; return Array.isArray(v) && v[2] > 0 ? `${v[2]}` : ""; } } }],
    }),
    [data]
  );

  const qaStaffOption = useMemo(
    () => ({
      tooltip: { trigger: "axis" as const },
      legend: { top: 0, textStyle: { fontSize: 11 } },
      grid: { left: 16, right: 16, top: 34, bottom: 28, containLabel: true },
      xAxis: { type: "category" as const, data: data?.qaStaffBreakdown?.map((q) => q.name) || [], axisLabel: { color: "#334155", fontSize: 11 } },
      yAxis: { type: "value" as const, axisLabel: { color: "#64748b", fontSize: 11 } },
      series: [
        { name: "Số lượng Đạt", type: "bar" as const, stack: "qa", barMaxWidth: 42, data: data?.qaStaffBreakdown?.map((q) => q.passedQty) || [], itemStyle: { color: "#008744", borderRadius: [0, 0, 0, 0] } },
        { name: "Không đạt (Lỗi)", type: "bar" as const, stack: "qa", barMaxWidth: 42, data: data?.qaStaffBreakdown?.map((q) => q.defectiveQty) || [], itemStyle: { color: "#ea580c", borderRadius: [6, 6, 0, 0] } },
      ],
    }),
    [data]
  );

  const k = data?.kpis;
  const greetingAvatar = me?.avatarUrl || "/images/deputy-director-white.jpg";
  const greeting = getVietnameseGreeting();

  return (
    <div className="space-y-5">
      {/* Executive Greeting Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-xs sm:p-5">
        <div className="flex items-center gap-3.5">
          <div className="shrink-0 rounded-full bg-gradient-to-br from-[#008744] via-[#f59e0b] to-[#ea580c] p-[2px]">
            <img src={greetingAvatar} alt={me?.fullName || "Lãnh đạo"} className="h-14 w-14 rounded-full border-2 border-white bg-white object-cover object-top" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-xl font-bold text-[#0f172a] sm:text-2xl">Dashboard QA &amp; LAB Điều hành</h1>
              <span className="rounded-full bg-[#ecfdf5] px-2.5 py-0.5 text-[10px] font-bold text-[#065f46] ring-1 ring-[#008744]/20">
                TRỤ SỞ CHÍNH · GIÀY MẪU
              </span>
            </div>
            <p className="font-greeting mt-1 text-lg font-bold tracking-wide text-[#008744] sm:text-xl">
              {greeting.emoji} Kính chào <span className="text-[#ea580c]">{me?.fullName || "Ban Giám đốc"}</span>, {greeting.wish}
            </p>
          </div>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          {/* Week / Month / Year Tabs */}
          <div className="flex rounded-xl bg-[#f1f5f9] p-1">
            {([
              { k: "WEEK", l: "Tuần" },
              { k: "MONTH", l: "Tháng" },
              { k: "YEAR", l: "Năm" },
            ] as const).map((p) => (
              <button
                key={p.k}
                onClick={() => selectPeriod(p.k)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                  period === p.k ? "bg-[#008744] text-white shadow-xs" : "text-[#475569] hover:text-[#0f172a]"
                }`}
              >
                {p.l}
              </button>
            ))}
          </div>

          {!isGuestAccount(me) && (
            <button onClick={handleAiAnalyze} disabled={aiLoading} className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#008744] via-[#15803d] to-[#ea580c] px-4 py-2 text-xs font-bold text-white shadow-sm disabled:opacity-60">
              <Sparkles className="h-4 w-4 text-[#fef3c7]" /> {aiLoading ? "Đang phân tích..." : "AI 4M1E"}
            </button>
          )}

          <div className="relative">
            <button onClick={() => setExportOpen((o) => !o)} className="inline-flex items-center gap-1.5 rounded-xl border border-[#cbd5e1] bg-white px-3.5 py-2 text-xs font-bold text-[#0f172a]">
              <Download className="h-4 w-4 text-[#008744]" /> Xuất
            </button>
            {exportOpen && (
              <div className="absolute right-0 z-30 mt-2 w-48 overflow-hidden rounded-xl border border-[#e2e8f0] bg-white shadow-xl">
                {(!isGuestAccount(me) || canGuestView(me, "REPORTS")) && (
                  <button onClick={() => { window.location.href = `/api/export/excel?fromDate=${fromDate}&toDate=${toDate}&workshopId=${workshopId}&styleCode=${styleCode}`; setExportOpen(false); }} className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-xs font-semibold hover:bg-[#ecfdf5]">
                    <FileSpreadsheet className="h-4 w-4 text-[#008744]" /> Excel (.xlsx)
                  </button>
                )}
                <button onClick={() => { setExportOpen(false); setTimeout(() => window.print(), 150); }} className="flex w-full items-center gap-2 border-t border-slate-100 px-4 py-2.5 text-left text-xs font-semibold hover:bg-[#ecfdf5]">
                  <Printer className="h-4 w-4 text-slate-600" /> In / PDF A4
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="no-print grid gap-3 rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-4">
        <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="rounded-xl border border-[#e2e8f0] px-3 py-2 text-xs outline-none focus:border-[#008744]" />
        <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="rounded-xl border border-[#e2e8f0] px-3 py-2 text-xs outline-none focus:border-[#008744]" />
        <select value={workshopId} onChange={(e) => setWorkshopId(e.target.value)} className="rounded-xl border border-[#e2e8f0] px-3 py-2 text-xs font-semibold outline-none focus:border-[#008744]">
          <option value="">Tất cả khu vực QA</option>
          {master?.workshops.map((w) => <option key={w.id} value={w.id}>{w.name} (KPI ≤ {w.defectTargetPct}%)</option>)}
        </select>
        <select value={styleCode} onChange={(e) => setStyleCode(e.target.value)} className="rounded-xl border border-[#e2e8f0] px-3 py-2 text-xs font-semibold outline-none focus:border-[#008744]">
          <option value="">Tất cả Mã giày (Style)</option>
          {data?.availableStyles.map((st) => <option key={st} value={st}>{st}</option>)}
        </select>
      </div>

      {/* Executive KPI Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-[#475569]"><span>Tỉ lệ lỗi chung</span><AlertCircle className="h-4 w-4 text-[#dc2626]" /></div>
          <div className="mt-2 text-2xl font-extrabold text-[#0f172a] tabular-nums">{loading ? "—" : formatPct(k?.defectRatePct ?? 0, 2)}</div>
          <div className="mt-1 text-[11px] font-bold text-[#008744]">MoM: {(k?.mom.defectRateDiffPts ?? 0) > 0 ? "+" : ""}{k?.mom.defectRateDiffPts ?? 0} pts</div>
        </div>
        <div className="rounded-2xl border border-[#008744]/25 bg-[#ecfdf5]/70 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-[#065f46]"><span>RFT Trung bình</span><CheckCircle2 className="h-4 w-4 text-[#008744]" /></div>
          <div className="mt-2 text-2xl font-extrabold text-[#008744] tabular-nums">{loading ? "—" : formatPct(k?.rftPct ?? 100, 1)}</div>
          <div className="mt-1 text-[11px] text-[#065f46]">KPI: ≥98% (ĐV/Cắt/In) · ≥95% (May/Gò)</div>
        </div>
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-[#475569]"><span>Tái chế (Block Rate)</span><Recycle className="h-4 w-4 text-[#ea580c]" /></div>
          <div className={`mt-2 text-2xl font-extrabold tabular-nums ${(data?.recycleSummary.blockRatePct ?? 0) <= 2 ? "text-[#008744]" : "text-[#dc2626]"}`}>
            {formatPct(data?.recycleSummary.blockRatePct ?? 0, 2)}
          </div>
          <div className="mt-1 text-[11px] text-[#475569]">KPI ≤ 2% · {data?.recycleSummary.totalRework ?? 0} đôi tái chế</div>
        </div>
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-[#475569]"><span>6 Sigma Level</span><Gauge className="h-4 w-4 text-[#008744]" /></div>
          <div className="mt-2 text-2xl font-extrabold text-[#0f172a] tabular-nums">{data?.sixSigma.sigmaLevel ?? "—"}σ</div>
          <div className="mt-1 text-[11px] text-[#475569]">DPMO: {formatNumber(data?.sixSigma.dpmo ?? 0)}</div>
        </div>
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-[#475569]"><span>Hồ sơ CAP / OV</span><ClipboardList className="h-4 w-4 text-[#f59e0b]" /></div>
          <div className="mt-2 text-2xl font-extrabold text-[#0f172a] tabular-nums">{data?.capSummary.closed ?? 0}/{data?.capSummary.total ?? 0} đóng</div>
          <div className="mt-1 text-[11px] text-[#065f46]">OV: <b>{data?.chainKpis.ovCustomerScore ?? 4.52}★</b> · NQC: <b>{data?.chainKpis.nqcCount ?? 0}</b></div>
        </div>
      </div>

      {/* Active LAB Facilities Row (3.1 & 3.2 Testing) */}
      {(!isGuestAccount(me) || canGuestView(me, "LAB_FLOW")) && (
      <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-xs">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display flex items-center gap-2 text-sm font-bold text-[#0f172a]">
            <FlaskConical className="h-4 w-4 text-[#008744]" /> Tổng quan Phòng LAB Testing (3.1 &amp; 3.2)
          </h2>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/vendors" className="text-xs font-bold text-[#ea580c] hover:underline">Đánh giá NCU →</Link>
            <Link href="/lab" className="text-xs font-bold text-[#008744] hover:underline">Xem chi tiết LAB →</Link>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {data?.labSummary.map((l) => (
            <div key={l.facility} className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#0f172a]">{l.label}</span>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${l.fail === 0 ? "bg-[#ecfdf5] text-[#065f46]" : "bg-[#fef2f2] text-[#991b1b]"}`}>
                  {l.passRate}%
                </span>
              </div>
              <div className="mt-1.5 flex gap-3 text-[11px] text-[#475569]">
                <span>BC: <b>{l.total}</b></span>
                <span className="text-[#008744]">PASS: <b>{l.pass}</b></span>
                <span className="text-[#dc2626]">FAIL: <b>{l.fail}</b></span>
              </div>
            </div>
          ))}
        </div>
      </div>
      )}

      {/* AI 4M1E Report */}
      {aiReport && (
        <div className="print-break-avoid rounded-2xl bg-gradient-to-br from-[#008744] via-[#f59e0b] to-[#ea580c] p-[1.5px] shadow-sm">
          <div className="rounded-[15px] bg-gradient-to-br from-[#ecfdf5]/70 via-white to-[#fef3c7]/40 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#008744]/15 pb-3">
              <h2 className="font-display flex items-center gap-2 text-base font-bold text-[#0f172a]">
                <Sparkles className="h-5 w-5 text-[#ea580c]" /> Báo cáo AI 4M1E ({aiReport.model})
              </h2>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ${
                  aiReport.source === "groq"
                    ? "bg-emerald-50 text-[#008744] ring-emerald-200"
                    : aiReport.source === "gemini"
                    ? "bg-blue-50 text-blue-700 ring-blue-200"
                    : "bg-amber-50 text-amber-800 ring-amber-200"
                }`}
              >
                {aiReport.source === "groq"
                  ? "Groq AI Live"
                  : aiReport.source === "gemini"
                  ? "Gemini AI Live"
                  : "Engine nội bộ"}
              </span>
            </div>
            <p className="mt-3 text-sm text-[#0f172a]">{aiReport.executiveSummary}</p>
            <div className="mt-3 grid gap-3 md:grid-cols-5">
              {[
                { k: "Man", v: aiReport.rootCause4M1E.man },
                { k: "Machine", v: aiReport.rootCause4M1E.machine },
                { k: "Material", v: aiReport.rootCause4M1E.material },
                { k: "Method", v: aiReport.rootCause4M1E.method },
                { k: "Environment", v: aiReport.rootCause4M1E.environment },
              ].map((i) => (
                <div key={i.k} className="rounded-xl border border-[#e2e8f0] bg-white p-3 text-xs">
                  <b className="text-[#008744]">{i.k}</b>
                  <p className="mt-1 text-[#475569]">{i.v}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Charts */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-xs">
          <h3 className="text-sm font-bold text-[#0f172a]">Tỉ lệ lỗi các Khu vực vs KPI Chuỗi (≤2% / ≤5%)</h3>
          <p className="text-xs text-[#64748b]">Cột xanh: đạt KPI · Cột đỏ: vượt KPI · Đường cam nét đứt: mục tiêu</p>
          <EChartBox option={workshopOption} className="h-[270px] 2xl:h-[330px]" />
        </div>
        <div className="min-w-0 rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-xs">
          <h3 className="text-sm font-bold text-[#0f172a]">Pareto (80/20) — Top Mã lỗi thực tế</h3>
          <p className="text-xs text-[#64748b]">Theo mã lỗi chuẩn Excel V / C / I / M / D / G</p>
          <EChartBox option={paretoOption} className="h-[270px] 2xl:h-[330px]" />
        </div>
        <div className="min-w-0 rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-xs">
          <h3 className="text-sm font-bold text-[#0f172a]">Xu hướng Tỉ lệ lỗi ({period === "WEEK" ? "Tuần" : period === "MONTH" ? "Tháng" : "Năm"})</h3>
          <EChartBox option={trendOption} className="h-[260px] 2xl:h-[320px]" />
        </div>
        <div className="min-w-0 rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-xs">
          <h3 className="text-sm font-bold text-[#0f172a]">Heatmap: Công đoạn × 6 Khung giờ Excel</h3>
          <EChartBox option={heatmapOption} className="h-[260px] 2xl:h-[320px]" />
        </div>
        <div className="min-w-0 rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-xs lg:col-span-2">
          <h3 className="text-sm font-bold text-[#0f172a]">Kết quả Kiểm tra Theo Nhân sự QA (Điệp · Hiền · Oai · Thoa) — Đạt vs Không đạt</h3>
          <p className="text-xs text-[#64748b]">Theo dõi trực quan số lượng Đạt (Xanh) và Không đạt (Cam) của từng nhân sự phụ trách</p>
          <EChartBox option={qaStaffOption} className="h-[250px] 2xl:h-[300px]" />
        </div>
      </div>

      {/* Cumulative Monthly Table + Audit Ratings */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-xs lg:col-span-7">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#0f172a]">
            <TrendingDown className="h-4 w-4 text-[#008744]" /> Lũy kế Chất lượng Theo Tháng
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#f8fafc] font-bold text-[#475569]">
                <tr>
                  <th className="px-3 py-2">Tháng</th>
                  <th className="px-3 py-2 text-right">Tổng kiểm</th>
                  <th className="px-3 py-2 text-right">Tổng lỗi</th>
                  <th className="px-3 py-2 text-right">% Lỗi</th>
                  <th className="px-3 py-2 text-right">% RFT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data?.monthlyCumulative.map((m) => (
                  <tr key={m.month}>
                    <td className="px-3 py-2 font-bold">{m.month}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{formatNumber(m.checkedQty)}</td>
                    <td className="px-3 py-2 text-right font-bold text-rose-600 tabular-nums">{formatNumber(m.totalDefects)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{m.defectRatePct}%</td>
                    <td className="px-3 py-2 text-right font-extrabold text-[#008744] tabular-nums">{m.rftPct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-xs lg:col-span-5">
          <h3 className="mb-3 text-sm font-bold text-[#0f172a]">Điểm Audit Chuỗi (KPI Excel)</h3>
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            {data?.chainKpis.auditRatings.map((a) => (
              <div key={a.code} className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#0f172a]">{a.name}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${a.level === "A" ? "bg-[#ecfdf5] text-[#065f46]" : a.level === "B" ? "bg-blue-50 text-blue-700" : a.level === "C" ? "bg-[#fef3c7] text-[#92400e]" : "bg-slate-200 text-slate-600"}`}>
                    {a.result}
                  </span>
                </div>
                <div className="mt-1 text-[10px] text-[#64748b]">Target: <b>{a.target}</b></div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Weekly Recurring Defects Tracker (for weekly improvement & CAPA) */}
      {data?.weeklyRecurring && (() => {
        const wr = data.weeklyRecurring;
        const repeatRows = showAllWeeklyCodes
          ? wr.qaRecurring
          : wr.qaRecurring.filter((d) => d.status !== "SINGLE");
        const chartSource = wr.qaRecurring.slice(0, 10).reverse();
        const weeklyChartOption = {
          tooltip: { trigger: "axis" as const, axisPointer: { type: "shadow" as const } },
          grid: { left: 10, right: 24, top: 14, bottom: 20, containLabel: true },
          xAxis: { type: "value" as const, minInterval: 1 },
          yAxis: {
            type: "category" as const,
            data: chartSource.map((x) => `${x.code} (${x.dayCount}d)`),
            axisLabel: { fontSize: 10 },
          },
          series: [
            {
              name: "Số phiếu gặp lỗi",
              type: "bar" as const,
              data: chartSource.map((x) => ({
                value: x.ticketCount,
                itemStyle: {
                  color:
                    x.status === "CRITICAL_REPEAT"
                      ? "#dc2626"
                      : x.status === "WARNING_REPEAT"
                      ? "#ea580c"
                      : "#64748b",
                  borderRadius: [0, 4, 4, 0],
                },
              })),
              label: { show: true, position: "right" as const, fontSize: 10, formatter: "{c} phiếu" },
            },
          ],
        };
        return (
          <section className="rounded-2xl border border-rose-200/80 bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display flex items-center gap-2 text-base font-bold text-[#0f172a]">
                  <AlertCircle className="h-5 w-5 text-rose-600" />
                  Theo dõi Lỗi lặp lại trong tuần (Ưu tiên cải thiện / CAPA)
                </h2>
                <p className="text-xs text-[#64748b]">
                  Tự gom các mã lỗi xuất hiện nhiều lần hoặc nhiều ngày trong cùng 1 tuần để tiến hành cải thiện kịp thời · <b className="text-[#dc2626]">Đỏ:</b> ≥3 phiếu/ngày · <b className="text-[#ea580c]">Cam:</b> lặp 2 phiếu/ngày
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedWeekKey || wr.selectedWeek.key}
                  onChange={(e) => setSelectedWeekKey(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-[#0f172a] outline-none focus:border-[#008744]"
                >
                  {wr.availableWeeks.map((w) => (
                    <option key={w.key} value={w.key}>
                      {w.label} ({w.ticketCount} phiếu)
                    </option>
                  ))}
                </select>
                {(!isGuestAccount(me) || canGuestView(me, "CAP")) && (
                  <Link
                    href="/cap"
                    className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-2 text-xs font-bold text-white hover:bg-rose-700"
                  >
                    <ClipboardList className="h-3.5 w-3.5" /> Lập CAPA
                  </Link>
                )}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3">
                <div className="text-[11px] font-semibold text-rose-800">Mã lỗi lặp nặng (≥3 phiếu/ngày)</div>
                <div className="mt-1 text-2xl font-extrabold text-rose-700 tabular-nums">{wr.summary.criticalRepeatCount}</div>
              </div>
              <div className="rounded-xl border border-orange-200 bg-orange-50/70 p-3">
                <div className="text-[11px] font-semibold text-orange-800">Tổng mã lỗi QA lặp (≥2)</div>
                <div className="mt-1 text-2xl font-extrabold text-[#c2410c] tabular-nums">{wr.summary.repeatCodeCount}</div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="text-[11px] font-semibold text-slate-600">Tổng SL lỗi từ mã lặp</div>
                <div className="mt-1 text-2xl font-extrabold text-[#0f172a] tabular-nums">{formatNumber(wr.summary.totalRepeatQty)}</div>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
                <div className="text-[11px] font-semibold text-emerald-800">Mã lỗi LAB lặp (≥2 FAIL)</div>
                <div className="mt-1 text-2xl font-extrabold text-[#065f46] tabular-nums">{wr.summary.labRepeatCodeCount}</div>
              </div>
            </div>

            <div className="mt-4 grid gap-4 lg:grid-cols-12">
              <div className="min-w-0 rounded-xl border border-slate-100 bg-slate-50/50 p-3 lg:col-span-5">
                <div className="mb-1 text-xs font-bold text-[#0f172a]">Tần suất lặp mã lỗi QA — {wr.selectedWeek.label}</div>
                {chartSource.length > 0 ? (
                  <EChartBox option={weeklyChartOption} className="h-[260px]" />
                ) : (
                  <div className="flex h-[220px] items-center justify-center text-xs text-slate-500">
                    Chưa có mã lỗi QA phát sinh trong tuần này.
                  </div>
                )}
              </div>

              <div className="min-w-0 lg:col-span-7">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-[#0f172a]">
                    Danh sách lỗi lặp &amp; Đề xuất hành động cải thiện
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAllWeeklyCodes((v) => !v)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                  >
                    {showAllWeeklyCodes
                      ? `Chỉ hiện lỗi lặp (${wr.summary.repeatCodeCount})`
                      : `Hiện cả lỗi phát sinh 1 lần (${wr.qaRecurring.length})`}
                  </button>
                </div>

                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full min-w-[580px] text-left text-xs">
                    <thead className="bg-[#f8fafc] text-[10px] font-bold text-[#475569] uppercase">
                      <tr>
                        <th className="px-3 py-2">Mã lỗi</th>
                        <th className="px-3 py-2 text-center">Mức lặp</th>
                        <th className="px-3 py-2 text-center">Phiếu / Ngày</th>
                        <th className="px-3 py-2 text-right">Tổng SL</th>
                        <th className="px-3 py-2">Khu vực / Mã giày</th>
                        <th className="px-3 py-2">Hướng cải thiện</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {repeatRows.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-3 py-6 text-center text-xs text-slate-500">
                            Tuyệt vời! Chưa có mã lỗi nào lặp lại ≥2 lần trong tuần này.
                          </td>
                        </tr>
                      ) : (
                        repeatRows.map((row) => (
                          <tr key={row.key} className="hover:bg-slate-50/70">
                            <td className="px-3 py-2">
                              <div className="font-extrabold text-[#0f172a]">{row.code}</div>
                              <div className="max-w-[160px] truncate text-[10px] text-slate-500" title={row.name}>
                                {row.name}
                              </div>
                            </td>
                            <td className="px-3 py-2 text-center">
                              <span
                                className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${
                                  row.status === "CRITICAL_REPEAT"
                                    ? "bg-rose-100 text-rose-800"
                                    : row.status === "WARNING_REPEAT"
                                    ? "bg-orange-100 text-orange-800"
                                    : "bg-slate-100 text-slate-600"
                                }`}
                              >
                                {row.status === "CRITICAL_REPEAT"
                                  ? "Lặp nặng"
                                  : row.status === "WARNING_REPEAT"
                                  ? "Cảnh báo lặp"
                                  : "1 lần"}
                              </span>
                            </td>
                            <td className="px-3 py-2 text-center font-bold tabular-nums">
                              {row.ticketCount}p / {row.dayCount}d
                            </td>
                            <td className="px-3 py-2 text-right font-extrabold text-rose-600 tabular-nums">
                              {formatNumber(row.totalQty)}
                            </td>
                            <td className="px-3 py-2 text-[10px] text-slate-600">
                              <div className="font-semibold">{row.workshops.join(", ") || "—"}</div>
                              <div className="max-w-[160px] truncate text-slate-400" title={row.styles.join(", ")}>
                                {row.styles.join(", ") || "—"}
                              </div>
                            </td>
                            <td className="max-w-[190px] px-3 py-2 text-[10px] text-slate-700">
                              {row.recommendation}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {wr.labRecurring.length > 0 && (!isGuestAccount(me) || canGuestView(me, "LAB_FLOW")) && (
                  <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/50 p-3">
                    <div className="mb-1.5 text-[11px] font-extrabold text-amber-900">
                      Mã lỗi LAB FAIL lặp lại trong tuần ({wr.selectedWeek.label})
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {wr.labRecurring.map((lc) => (
                        <div
                          key={lc.code}
                          className={`rounded-lg border px-2.5 py-1.5 text-[11px] ${
                            lc.count >= 2
                              ? "border-rose-200 bg-white text-rose-800"
                              : "border-slate-200 bg-white text-slate-700"
                          }`}
                        >
                          <b>{lc.code}</b>: {lc.count} mẫu ({lc.dayCount} ngày)
                          {lc.vendors.length > 0 && (
                            <span className="ml-1 text-[10px] text-slate-500">· NCU: {lc.vendors.join(", ")}</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>
        );
      })()}

      {/* Real-Data Executive Charts: Weekly Performance (15 staff) + QA per Person + Full LAB + Claims */}
      <ExecutiveWorkspaceCharts />
    </div>
  );
}
