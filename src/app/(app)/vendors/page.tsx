"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  Search,
  Upload,
  X,
} from "lucide-react";
import { EChartBox } from "@/components/EChartBox";
import { formatDateTimeVi, formatNumber } from "@/lib/format";
import { isGuestAccount } from "@/lib/guest-access";
import { analyzeVendorQualityWorkbook } from "@/lib/vendor-analysis";
import type { SafeUser, VendorGrade, VendorQualityReport, VendorQualityStat } from "@/types/qms";

interface PreviewPayload {
  preview: true;
  fileName: string;
  formatDetected: "MULTI_SHEET_2026" | "STANDARD_TEMPLATE";
  year: number;
  summary: VendorQualityReport["summary"];
  topFailCodes: Array<{ code: string; count: number }>;
  sampleVendors: VendorQualityStat[];
  sizeKB: number;
}

const GRADE_STYLE: Record<VendorGrade, { badge: string; label: string; color: string }> = {
  A: { badge: "bg-emerald-100 text-[#065f46] ring-emerald-200", label: "A · Xuất sắc", color: "#008744" },
  B: { badge: "bg-blue-100 text-blue-800 ring-blue-200", label: "B · Đạt chuẩn", color: "#2563eb" },
  C: { badge: "bg-amber-100 text-amber-800 ring-amber-200", label: "C · Cần cải thiện", color: "#d97706" },
  D: { badge: "bg-rose-100 text-rose-800 ring-rose-200", label: "D · Rủi ro cao", color: "#dc2626" },
};

export default function VendorQualityPage() {
  const [me, setMe] = useState<SafeUser | null>(null);
  const [report, setReport] = useState<VendorQualityReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ ok: boolean; msg: string } | null>(null);

  // Filters
  const [q, setQ] = useState("");
  const [gradeFilter, setGradeFilter] = useState<"ALL" | VendorGrade>("ALL");
  const [sourceFilter, setSourceFilter] = useState<"ALL" | "DEV" | "PROD" | "PLM">("ALL");
  const [minTested, setMinTested] = useState(0);
  const [showInternal, setShowInternal] = useState(false);
  const [sortBy, setSortBy] = useState<"SCORE_ASC" | "SCORE_DESC" | "TOTAL_DESC" | "FAIL_DESC" | "DEV_DESC" | "LEAD_DESC">("SCORE_ASC");

  // Upload preview modal (parsed client-side so 6MB+ Excel files never hit Vercel's 4.5MB limit)
  const [pendingReport, setPendingReport] = useState<VendorQualityReport | null>(null);
  const [preview, setPreview] = useState<PreviewPayload | null>(null);
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/vendor-quality");
      if (res.ok) {
        const json = await res.json();
        setReport(json.report || null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setMe(d.user || null)).catch(() => {});
    load();
  }, [load]);

  const canUpload = Boolean(
    me && !isGuestAccount(me) && me.role !== "DIRECTOR" && ["ADMIN", "LAB_MANAGER", "CLAIMS_MANAGER", "QA_LAB", "QA"].includes(me.role)
  );

  const notify = (ok: boolean, msg: string) => {
    setToast({ ok, msg });
    setTimeout(() => setToast(null), 6000);
  };

  const handleSelectFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".xlsx")) {
      notify(false, "Chỉ hỗ trợ định dạng file Excel .xlsx.");
      return;
    }
    setUploading(true);
    try {
      const ab = await file.arrayBuffer();
      const parsed = await analyzeVendorQualityWorkbook(ab, file.name, me?.fullName || "User");
      if (parsed.summary.totalRows === 0) {
        notify(false, "File không có dòng dữ liệu hợp lệ nào để đánh giá nhà cung ứng.");
        return;
      }
      setPendingReport(parsed);
      setPreview({
        preview: true,
        fileName: file.name,
        formatDetected: parsed.formatDetected,
        year: parsed.year,
        summary: parsed.summary,
        topFailCodes: parsed.topFailCodes.slice(0, 8),
        sampleVendors: parsed.vendors.filter((v) => !v.isInternal).slice(0, 12),
        sizeKB: Number((JSON.stringify(parsed).length / 1024).toFixed(1)),
      });
    } catch (err) {
      notify(false, err instanceof Error ? err.message : "Không đọc được file Excel.");
    } finally {
      setUploading(false);
    }
  };

  const confirmUpload = async () => {
    if (!pendingReport) return;
    setUploading(true);
    try {
      const res = await fetch("/api/vendor-quality", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ report: pendingReport }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(false, json.error || "Lưu dữ liệu đánh giá NCU thất bại.");
        return;
      }
      setReport(json.report);
      setPendingReport(null);
      setPreview(null);
      notify(
        true,
        `Đã cập nhật Đánh giá NCU từ "${json.report.sourceFileName}" (${formatNumber(json.report.summary.totalRows)} dòng · ${json.report.summary.externalVendors} NCU)!`
      );
    } catch {
      notify(false, "Lỗi kết nối khi lưu báo cáo đánh giá NCU.");
    } finally {
      setUploading(false);
    }
  };

  const filteredVendors = useMemo(() => {
    const all = report?.vendors || [];
    const term = q.trim().toLowerCase();
    const list = all.filter((v) => {
      if (!showInternal && v.isInternal) return false;
      if (gradeFilter !== "ALL" && v.grade !== gradeFilter) return false;
      if (sourceFilter === "DEV" && v.devFails === 0) return false;
      if (sourceFilter === "PROD" && v.prodTotal === 0) return false;
      if (sourceFilter === "PLM" && v.plmTotal === 0) return false;
      if (minTested > 0 && v.testedCount < minTested) return false;
      if (term) {
        const hitName = v.name.toLowerCase().includes(term);
        const hitCode = v.topCodes.some((c) => c.code.toLowerCase().includes(term));
        const hitMat = v.materialTypes.some((m) => m.toLowerCase().includes(term));
        if (!hitName && !hitCode && !hitMat) return false;
      }
      return true;
    });
    return list.sort((a, b) => {
      if (sortBy === "SCORE_ASC") return a.score - b.score || b.finalFail + b.devFails - (a.finalFail + a.devFails);
      if (sortBy === "SCORE_DESC") return b.score - a.score || b.total - a.total;
      if (sortBy === "TOTAL_DESC") return b.total - a.total;
      if (sortBy === "FAIL_DESC") return b.finalFail + b.fail1 + b.reject1 - (a.finalFail + a.fail1 + a.reject1);
      if (sortBy === "DEV_DESC") return b.devFails - a.devFails;
      return (b.avgLeadDays ?? -1) - (a.avgLeadDays ?? -1);
    });
  }, [report, q, gradeFilter, sourceFilter, minTested, showInternal, sortBy]);

  const gradePieOption: EChartsOption = useMemo(() => {
    const gc = report?.summary.gradeCounts || { A: 0, B: 0, C: 0, D: 0 };
    return {
      tooltip: { trigger: "item", formatter: "{b}: <b>{c} NCU</b> ({d}%)" },
      legend: { bottom: 0, textStyle: { fontSize: 11 } },
      series: [
        {
          type: "pie",
          radius: ["45%", "72%"],
          center: ["50%", "44%"],
          label: { show: true, formatter: "{b}\n{c}", fontSize: 11 },
          data: (["A", "B", "C", "D"] as VendorGrade[])
            .map((g) => ({ value: gc[g], name: GRADE_STYLE[g].label, itemStyle: { color: GRADE_STYLE[g].color } }))
            .filter((d) => d.value > 0),
        },
      ],
    };
  }, [report]);

  const riskVendorsOption: EChartsOption = useMemo(() => {
    const pool = (report?.vendors || [])
      .filter((v) => !v.isInternal && (v.testedCount >= 20 || v.devFails >= 5))
      .sort((a, b) => a.score - b.score)
      .slice(0, 12)
      .reverse();
    return {
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        formatter: (params: unknown) => {
          const arr = Array.isArray(params) ? params : [params];
          const p = arr[0] as { dataIndex?: number };
          const v = pool[p?.dataIndex ?? 0];
          if (!v) return "";
          return `<b>${v.name}</b><br/>Điểm: <b>${v.score}/100 (${v.grade})</b><br/>FPY Lần 1: <b>${v.fpyPct}%</b><br/>FAIL cuối: ${v.finalFail} · Dev Fail: ${v.devFails}`;
        },
      },
      grid: { left: 12, right: 28, top: 12, bottom: 18, containLabel: true },
      xAxis: { type: "value", min: 0, max: 100 },
      yAxis: {
        type: "category",
        data: pool.map((v) => (v.name.length > 20 ? `${v.name.slice(0, 20)}…` : v.name)),
        axisLabel: { fontSize: 10 },
      },
      series: [
        {
          type: "bar",
          data: pool.map((v) => ({
            value: v.score,
            itemStyle: { color: GRADE_STYLE[v.grade].color, borderRadius: [0, 4, 4, 0] },
          })),
          label: { show: true, position: "right", fontSize: 10, formatter: "{c}đ" },
        },
      ],
    };
  }, [report]);

  const monthlyOption: EChartsOption = useMemo(() => {
    const rows = report?.monthlyTrend || [];
    return {
      tooltip: { trigger: "axis" },
      legend: { bottom: 0, textStyle: { fontSize: 11 } },
      grid: { left: 16, right: 16, top: 18, bottom: 32, containLabel: true },
      xAxis: { type: "category", data: rows.map((r) => r.label) },
      yAxis: { type: "value", minInterval: 1 },
      series: [
        { name: "Dev Fail", type: "bar", stack: "f", data: rows.map((r) => r.devFail), itemStyle: { color: "#f59e0b" } },
        { name: "SX Fail/Reject", type: "bar", stack: "f", data: rows.map((r) => r.prodFail + r.prodReject), itemStyle: { color: "#ea580c" } },
        { name: "PLM Fail/Reject", type: "bar", stack: "f", data: rows.map((r) => r.plmFail + r.plmReject), itemStyle: { color: "#dc2626" } },
      ],
    };
  }, [report]);

  const topCodesOption: EChartsOption = useMemo(() => {
    const codes = (report?.topFailCodes || []).slice(0, 12).reverse();
    return {
      tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
      grid: { left: 12, right: 28, top: 12, bottom: 18, containLabel: true },
      xAxis: { type: "value", minInterval: 1 },
      yAxis: { type: "category", data: codes.map((c) => c.code), axisLabel: { fontSize: 10 } },
      series: [
        {
          type: "bar",
          data: codes.map((c) => c.count),
          itemStyle: { color: "#0f172a", borderRadius: [0, 4, 4, 0] },
          label: { show: true, position: "right", fontSize: 10 },
        },
      ],
    };
  }, [report]);

  const sum = report?.summary;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display flex items-center gap-2 text-2xl font-bold text-[#0f172a]">
            <Award className="h-6 w-6 text-[#ea580c]" />
            Đánh giá Chất lượng Nhà cung ứng (NCU)
          </h1>
          <p className="text-sm text-[#475569]">
            Phân tích tự động Phát triển Fail · Sản xuất · PLM — chấm điểm A/B/C/D (thang 100), FPY%, Retest &amp; Lead Time.
            {report && (
              <span className="ml-1.5 font-semibold text-[#065f46]">
                Nguồn hiện tại: {report.sourceFileName} · cập nhật {formatDateTimeVi(report.updatedAt)}
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/api/export/tracking-template?type=vendor-eval"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5 text-[#008744]" /> Tải Mẫu Tracking NCU
          </a>
          {report && (
            <a
              href="/api/vendor-quality?export=1"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#ea580c]/30 bg-orange-50 px-3.5 py-2 text-xs font-bold text-[#c2410c] hover:bg-orange-100"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" /> Xuất Báo cáo NCU (.xlsx)
            </a>
          )}
          {canUpload && (
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#008744] px-4 py-2 text-xs font-bold text-white hover:bg-[#15803d]">
              <Upload className="h-3.5 w-3.5" />
              {uploading ? "Đang đọc file..." : "Upload file Đánh giá (.xlsx)"}
              <input type="file" accept=".xlsx" disabled={uploading} onChange={handleSelectFile} className="sr-only" />
            </label>
          )}
        </div>
      </div>

      {toast && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            toast.ok
              ? "border-[#008744]/25 bg-[#ecfdf5] text-[#065f46]"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          <span>{toast.msg}</span>
          <button type="button" onClick={() => setToast(null)}>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-10 text-center text-sm text-slate-500">
          Đang tải dữ liệu đánh giá nhà cung ứng...
        </div>
      ) : !report || !sum ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <FileSpreadsheet className="mx-auto h-10 w-10 text-slate-300" />
          <div className="mt-2 text-sm font-bold text-slate-800">Chưa có dữ liệu Đánh giá Nhà cung ứng</div>
          <p className="mt-1 text-xs text-slate-500">
            Tải mẫu <b>Mau_Tracking_DanhGia_NCU_TBS.xlsx</b> hoặc thả trực tiếp file tổng hợp 3 sheet <b>TỔNG HỢP LAB TEST năm 2026 DaTa.xlsx</b> lên để hệ thống tự chấm điểm.
          </p>
        </div>
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
            <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4">
              <div className="text-[11px] font-semibold text-slate-500">Tổng dòng dữ liệu</div>
              <div className="mt-1 text-2xl font-extrabold text-[#0f172a] tabular-nums">{formatNumber(sum.totalRows)}</div>
              <div className="text-[10px] text-slate-400">SX: {formatNumber(sum.prodRows)} · PLM: {formatNumber(sum.plmRows)}</div>
            </div>
            <div className="rounded-2xl border border-[#008744]/25 bg-[#ecfdf5]/70 p-4">
              <div className="text-[11px] font-semibold text-[#065f46]">FPY Lần đầu (TB)</div>
              <div className="mt-1 text-2xl font-extrabold text-[#008744] tabular-nums">{sum.overallFpyPct}%</div>
              <div className="text-[10px] text-[#065f46]">PASS₁: {formatNumber(sum.pass1)} / Override: {formatNumber(sum.override1)}</div>
            </div>
            <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4">
              <div className="text-[11px] font-semibold text-slate-500">Tổng NCU ngoài</div>
              <div className="mt-1 text-2xl font-extrabold text-[#0f172a] tabular-nums">{sum.externalVendors}</div>
              <div className="text-[10px] text-slate-400">A: {sum.gradeCounts.A} · B: {sum.gradeCounts.B} · C: {sum.gradeCounts.C}</div>
            </div>
            <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4">
              <div className="flex items-center justify-between text-[11px] font-semibold text-rose-800">
                <span>NCU Rủi ro (Hạng D)</span>
                <AlertTriangle className="h-3.5 w-3.5" />
              </div>
              <div className="mt-1 text-2xl font-extrabold text-rose-700 tabular-nums">{sum.gradeCounts.D}</div>
              <div className="text-[10px] text-rose-700">FAIL cuối: {formatNumber(sum.finalFail)}</div>
            </div>
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
              <div className="text-[11px] font-semibold text-amber-800">Dev Fail (Sheet 1)</div>
              <div className="mt-1 text-2xl font-extrabold text-amber-700 tabular-nums">{formatNumber(sum.devFailRows)}</div>
              <div className="text-[10px] text-amber-800">Đang xử lý: <b>{formatNumber(sum.openDevFails)}</b></div>
            </div>
            <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-4">
              <div className="text-[11px] font-semibold text-blue-800">Lead Time LAB TB</div>
              <div className="mt-1 text-2xl font-extrabold text-blue-700 tabular-nums">
                {sum.avgLeadDays !== null ? `${sum.avgLeadDays} ngày` : "—"}
              </div>
              <div className="text-[10px] text-blue-700">Retest: {formatNumber(sum.retestCount)} lượt</div>
            </div>
          </div>

          {/* Charts */}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="min-w-0 rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-xs">
              <h3 className="text-sm font-bold text-[#0f172a]">Top 12 NCU Điểm Thấp / Cần ưu tiên cải thiện</h3>
              <p className="text-xs text-[#64748b]">Chỉ tính NCU ngoài có ≥20 mẫu test hoặc ≥5 Dev Fail</p>
              <EChartBox option={riskVendorsOption} className="h-[290px]" />
            </div>
            <div className="min-w-0 rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-xs">
              <h3 className="text-sm font-bold text-[#0f172a]">Xu hướng Lỗi / Reject theo Tháng (Năm {report.year})</h3>
              <p className="text-xs text-[#64748b]">Phân tách Phát triển Fail · Sản xuất Fail/Reject · PLM Fail</p>
              <EChartBox option={monthlyOption} className="h-[290px]" />
            </div>
            <div className="min-w-0 rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-xs">
              <h3 className="text-sm font-bold text-[#0f172a]">Phân bố Xếp hạng NCU (A / B / C / D)</h3>
              <p className="text-xs text-[#64748b]">Không tính các mục nội bộ như Hàng tồn kho / Khai thác mẫu</p>
              <EChartBox option={gradePieOption} className="h-[260px]" />
            </div>
            <div className="min-w-0 rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-xs">
              <h3 className="text-sm font-bold text-[#0f172a]">Top 12 Mã lỗi LAB lặp nhiều nhất</h3>
              <p className="text-xs text-[#64748b]">Tổng hợp trên cả 3 sheet dữ liệu</p>
              <EChartBox option={topCodesOption} className="h-[260px]" />
            </div>
          </div>

          {/* Ranking Table */}
          <section className="rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-xs">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-[#0f172a]">
                Bảng Xếp hạng Chất lượng Nhà cung ứng ({filteredVendors.length} NCU)
              </h2>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Tìm tên NCU / mã WTM..."
                    className="rounded-xl border border-slate-200 py-1.5 pr-3 pl-8 text-xs outline-none focus:border-[#008744]"
                  />
                </div>
                <select value={gradeFilter} onChange={(e) => setGradeFilter(e.target.value as "ALL" | VendorGrade)} className="rounded-xl border border-slate-200 px-2.5 py-1.5 font-semibold">
                  <option value="ALL">Tất cả Hạng</option>
                  <option value="D">Hạng D (Rủi ro cao)</option>
                  <option value="C">Hạng C (Cần cải thiện)</option>
                  <option value="B">Hạng B (Đạt chuẩn)</option>
                  <option value="A">Hạng A (Xuất sắc)</option>
                </select>
                <select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value as "ALL" | "DEV" | "PROD" | "PLM")} className="rounded-xl border border-slate-200 px-2.5 py-1.5 font-semibold">
                  <option value="ALL">Tất cả nguồn</option>
                  <option value="DEV">Có Dev Fail</option>
                  <option value="PROD">Sản xuất</option>
                  <option value="PLM">PLM</option>
                </select>
                <select value={minTested} onChange={(e) => setMinTested(Number(e.target.value))} className="rounded-xl border border-slate-200 px-2.5 py-1.5 font-semibold">
                  <option value={0}>Mọi số lượng mẫu</option>
                  <option value={20}>≥ 20 mẫu test</option>
                  <option value={100}>≥ 100 mẫu test</option>
                </select>
                <select value={sortBy} onChange={(e) => setSortBy(e.target.value as typeof sortBy)} className="rounded-xl border border-slate-200 px-2.5 py-1.5 font-semibold">
                  <option value="SCORE_ASC">Điểm thấp → cao</option>
                  <option value="SCORE_DESC">Điểm cao → thấp</option>
                  <option value="FAIL_DESC">FAIL/Reject nhiều nhất</option>
                  <option value="DEV_DESC">Dev Fail nhiều nhất</option>
                  <option value="TOTAL_DESC">Số mẫu nhiều nhất</option>
                  <option value="LEAD_DESC">Lead Time lâu nhất</option>
                </select>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 px-2.5 py-1.5 font-semibold text-slate-600">
                  <input type="checkbox" checked={showInternal} onChange={(e) => setShowInternal(e.target.checked)} />
                  Hiện nội bộ
                </label>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[1040px] text-left text-xs">
                <thead className="bg-[#f8fafc] text-[10px] font-bold text-[#475569] uppercase">
                  <tr>
                    <th className="px-3 py-2.5">Hạng / Điểm</th>
                    <th className="px-3 py-2.5">Nhà cung ứng</th>
                    <th className="px-3 py-2.5 text-right">SX / PLM</th>
                    <th className="px-3 py-2.5 text-right">PASS₁</th>
                    <th className="px-3 py-2.5 text-right">OVERRIDE</th>
                    <th className="px-3 py-2.5 text-right">FAIL₁ / REJ₁</th>
                    <th className="px-3 py-2.5 text-right">FAIL cuối</th>
                    <th className="px-3 py-2.5 text-right">FPY%</th>
                    <th className="px-3 py-2.5 text-right">Retest</th>
                    <th className="px-3 py-2.5 text-right">Dev Fail</th>
                    <th className="px-3 py-2.5 text-right">Lead Time</th>
                    <th className="px-3 py-2.5">Top mã lỗi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredVendors.map((v) => (
                    <tr key={v.key} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ring-1 ${GRADE_STYLE[v.grade].badge}`}>
                          {v.grade} · {v.score}đ
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-1.5 font-bold text-[#0f172a]">
                          <span>{v.name}</span>
                          {v.isInternal && (
                            <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[9px] font-bold text-slate-600">Nội bộ</span>
                          )}
                        </div>
                        {v.materialTypes.length > 0 && (
                          <div className="text-[10px] text-slate-400">{v.materialTypes.join(" · ")}</div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-slate-600">
                        {formatNumber(v.prodTotal)} / {formatNumber(v.plmTotal)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-bold text-[#008744] tabular-nums">{formatNumber(v.pass1)}</td>
                      <td className="px-3 py-2.5 text-right text-slate-500 tabular-nums">{formatNumber(v.override1)}</td>
                      <td className="px-3 py-2.5 text-right font-semibold text-[#ea580c] tabular-nums">
                        {formatNumber(v.fail1)} / {formatNumber(v.reject1)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-extrabold text-rose-600 tabular-nums">{formatNumber(v.finalFail)}</td>
                      <td className="px-3 py-2.5 text-right font-bold tabular-nums">{v.fpyPct}%</td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-slate-600">
                        {formatNumber(v.retest)} ({v.retestRatePct}%)
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">
                        <span className={v.openDevFails > 0 ? "font-bold text-amber-700" : "text-slate-500"}>
                          {v.devFails}
                        </span>
                        {v.openDevFails > 0 && (
                          <span className="ml-1 text-[10px] text-rose-600">({v.openDevFails} mở)</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-slate-600">
                        {v.avgLeadDays !== null ? `${v.avgLeadDays}d` : "—"}
                      </td>
                      <td className="max-w-[220px] px-3 py-2.5">
                        <div className="flex flex-wrap gap-1">
                          {v.topCodes.map((tc) => (
                            <span key={tc.code} className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                              {tc.code} ({tc.count})
                            </span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-3 rounded-xl bg-slate-50 px-3.5 py-2.5 text-[11px] text-slate-600">
              <b>Thang chấm điểm tự động (100đ):</b> FPY% lần đầu (<b>45đ</b>) + Tỉ lệ FAIL/REJECT cuối (<b>25đ</b>) + Tỉ lệ Retest (<b>10đ</b>) + Lỗi Phát triển &amp; lỗi đang mở (<b>10đ</b>) + Lead Time SLA ≤3 ngày (<b>10đ</b>).{" "}
              <b>Xếp hạng:</b> A (≥90đ) · B (78–89.9đ) · C (65–77.9đ, yêu cầu CAPA) · D (&lt;65đ, rủi ro cao). Dữ liệu lưu dạng <b>tổng hợp siêu nhẹ (~30–80 KB)</b> nên không làm tốn dung lượng Supabase.
            </div>
          </section>
        </>
      )}

      {/* Upload Preview Modal (Mandatory confirm before updating Supabase) */}
      {preview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-3xl space-y-4 overflow-y-auto rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-display flex items-center gap-2 text-base font-bold text-[#0f172a]">
                  <Eye className="h-5 w-5 text-[#008744]" />
                  Xem trước kết quả phân tích Đánh giá NCU
                </h3>
                <p className="text-xs text-slate-500">
                  File: <b>{preview.fileName}</b> · Định dạng:{" "}
                  <b>{preview.formatDetected === "MULTI_SHEET_2026" ? "File tổng hợp 3 sheet (Dev/SX/PLM)" : "Mẫu chuẩn Tracking Đánh giá NCU"}</b> · Dung lượng lưu Supabase: <b>{preview.sizeKB} KB</b>
                </p>
              </div>
              <button type="button" onClick={() => { setPreview(null); setPendingReport(null); }} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 text-xs">
              <div className="rounded-xl bg-slate-50 p-3">Tổng dòng<div className="text-xl font-extrabold">{formatNumber(preview.summary.totalRows)}</div></div>
              <div className="rounded-xl bg-emerald-50 p-3 text-[#065f46]">FPY Lần đầu<div className="text-xl font-extrabold">{preview.summary.overallFpyPct}%</div></div>
              <div className="rounded-xl bg-blue-50 p-3 text-blue-800">Số NCU ngoài<div className="text-xl font-extrabold">{preview.summary.externalVendors}</div></div>
              <div className="rounded-xl bg-rose-50 p-3 text-rose-700">Hạng D rủi ro<div className="text-xl font-extrabold">{preview.summary.gradeCounts.D}</div></div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[10px] font-bold text-slate-600 uppercase">
                  <tr>
                    <th className="px-3 py-2">NCU</th>
                    <th className="px-3 py-2">Hạng</th>
                    <th className="px-3 py-2 text-right">Tổng</th>
                    <th className="px-3 py-2 text-right">FPY%</th>
                    <th className="px-3 py-2 text-right">FAIL cuối</th>
                    <th className="px-3 py-2 text-right">Dev Fail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {preview.sampleVendors.map((v) => (
                    <tr key={v.key}>
                      <td className="px-3 py-1.5 font-bold">{v.name}</td>
                      <td className="px-3 py-1.5"><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ${GRADE_STYLE[v.grade].badge}`}>{v.grade} · {v.score}đ</span></td>
                      <td className="px-3 py-1.5 text-right tabular-nums">{formatNumber(v.total)}</td>
                      <td className="px-3 py-1.5 text-right tabular-nums">{v.fpyPct}%</td>
                      <td className="px-3 py-1.5 text-right tabular-nums text-rose-600">{formatNumber(v.finalFail)}</td>
                      <td className="px-3 py-1.5 text-right tabular-nums text-amber-700">{formatNumber(v.devFails)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                disabled={uploading}
                onClick={() => { setPreview(null); setPendingReport(null); }}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                disabled={uploading}
                onClick={confirmUpload}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#008744] px-4 py-2 text-xs font-bold text-white hover:bg-[#15803d] disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                {uploading ? "Đang lưu..." : "Xác nhận cập nhật Đánh giá NCU"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
