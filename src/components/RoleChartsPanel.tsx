"use client";

import { useCallback, useEffect, useState } from "react";
import type { EChartsOption } from "echarts";
import { EChartBox } from "./EChartBox";
import { BarChart3, Filter, RefreshCw } from "lucide-react";

interface TopItem {
  name: string;
  value: number;
}

interface QaPersonStat {
  userId: string;
  fullName: string;
  taskScope: string;
  areaLabel: string;
  ticketCount: number;
  checkedQty: number;
  passedQty: number;
  defectiveQty: number;
  rftPct: number;
  topDefects: TopItem[];
}

interface LabAnalytics {
  totalLab: number;
  filterOptions: { vendors: string[]; materialTypes: string[]; brands: string[] };
  dailySubmissions: Array<{ date: string; total: number; color: number; complete: number }>;
  byVendor: TopItem[];
  byMaterialType: TopItem[];
  hieuDaily: Array<{ date: string; count: number; skuSum: number }>;
  uyen31: { total: number; pass: number; fail: number; pending: number; topDefects: TopItem[] };
  ha32Sole: { total: number; pass: number; fail: number; pending: number; topDefects: TopItem[] };
  prop65: {
    total: number;
    pass: number;
    fail: number;
    pending: number;
    daily: Array<{ date: string; pass: number; fail: number; pending: number; total: number }>;
  };
  tanCut: { records: number; totalQty: number };
}

interface ClaimsAnalytics {
  activeCount: number;
  dismissedCount: number;
  activeUsd: number;
  dismissedUsd: number;
  exchangeRateVnd: number;
  byMonth: Array<{ month: string; activeUsd: number; dismissedUsd: number; count: number }>;
  byStyleUsd: TopItem[];
  byCountry: TopItem[];
  byLine: TopItem[];
  topIssues: TopItem[];
}

interface WeeklyPerfRow {
  userId: string;
  employeeCode: string;
  fullName: string;
  role: string;
  title: string;
  taskScope: string;
  weekRecords: number;
  todayCount: number;
  kpiSummary: string;
}

interface WorkspacePayload {
  weekStart: string;
  today: string;
  qaByPerson: QaPersonStat[];
  labAnalytics: LabAnalytics | null;
  claimsAnalytics: ClaimsAnalytics | null;
  weeklyPerformance: WeeklyPerfRow[];
}

function EmptyNote({ text }: { text: string }) {
  return (
    <div className="flex h-44 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 text-center text-xs font-medium text-slate-500">
      {text}
    </div>
  );
}

function passFailPie(title: string, pass: number, fail: number, pending: number): EChartsOption {
  return {
    tooltip: { trigger: "item", formatter: "{b}: <b>{c}</b> ({d}%)" },
    legend: { bottom: 0, textStyle: { fontSize: 11 } },
    series: [
      {
        name: title,
        type: "pie",
        radius: ["45%", "72%"],
        center: ["50%", "44%"],
        label: { show: true, formatter: "{b}\n{c}", fontSize: 11 },
        data: [
          { value: pass, name: "Đạt (PASS)", itemStyle: { color: "#008744" } },
          { value: fail, name: "Không đạt (FAIL)", itemStyle: { color: "#e11d48" } },
          { value: pending, name: "Chờ KQ", itemStyle: { color: "#f59e0b" } },
        ].filter((d) => d.value > 0),
      },
    ],
  };
}

function topBarOption(items: TopItem[], color = "#ea580c"): EChartsOption {
  const rev = [...items].reverse();
  return {
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
    grid: { left: 12, right: 24, top: 12, bottom: 18, containLabel: true },
    xAxis: { type: "value", minInterval: 1 },
    yAxis: {
      type: "category",
      data: rev.map((x) => (x.name.length > 26 ? `${x.name.slice(0, 26)}…` : x.name)),
      axisLabel: { fontSize: 10 },
    },
    series: [
      {
        type: "bar",
        data: rev.map((x) => x.value),
        itemStyle: { color, borderRadius: [0, 6, 6, 0] },
        label: { show: true, position: "right", fontSize: 10 },
      },
    ],
  };
}

export function LabRoleChartsPanel({
  taskScope,
  refreshKey = 0,
}: {
  taskScope?: string;
  refreshKey?: number;
}) {
  const [data, setData] = useState<LabAnalytics | null>(null);
  const [vendor, setVendor] = useState("");
  const [materialType, setMaterialType] = useState("");
  const [brand, setBrand] = useState("");
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (taskScope === "LAB_TAN_CUT") return;
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (vendor) sp.set("vendor", vendor);
      if (materialType) sp.set("materialType", materialType);
      if (brand) sp.set("brand", brand);
      const res = await fetch(`/api/analytics/workspace?${sp.toString()}`);
      if (res.ok) {
        const json = (await res.json()) as WorkspacePayload;
        setData(json.labAnalytics);
      }
    } finally {
      setLoading(false);
    }
  }, [vendor, materialType, brand, taskScope]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  // Chị Tân does NOT need a dashboard — just a clean recording note!
  if (taskScope === "LAB_TAN_CUT") {
    return null;
  }
  if (!data) return null;

  const isManagerOrExec =
    !taskScope || taskScope === "LAB_MANAGER" || taskScope === "ADMIN_ALL" || taskScope === "DIRECTOR_VIEW";
  const showSpecCharts =
    isManagerOrExec || taskScope === "LAB_HAI_MERRELL" || taskScope === "LAB_HANG_CAT_SAUCONY";
  const showHieuChart = isManagerOrExec || taskScope === "LAB_HIEU_SKU";
  const showUyenChart = isManagerOrExec || taskScope === "LAB_UYEN_31_SLIP";
  const showHaChart = isManagerOrExec || taskScope === "LAB_HA_COMPOUND_34";
  const showProp65Chart = isManagerOrExec || taskScope === "LAB_LONG_PROP65";

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-[#008744]" />
          <h2 className="font-display text-base font-bold text-[#0f172a]">
            {isManagerOrExec ? "Tổng hợp Biểu đồ Phòng LAB (3.1 & 3.2)" : "Biểu đồ Công việc Cá nhân"}
          </h2>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Làm mới
        </button>
      </div>

      {/* Hằng / Hải / Quản lý: Daily Submissions + Filter by Vendor / Material / Brand */}
      {showSpecCharts && (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-bold text-slate-900">
              Số liệu gửi Test hằng ngày (Hằng / Hải) &amp; Bộ lọc NCC / Loại liệu
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Filter className="h-3.5 w-3.5 text-slate-400" />
              <select
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
              >
                <option value="">Tất cả hãng</option>
                {data.filterOptions.brands.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
              <select
                value={vendor}
                onChange={(e) => setVendor(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
              >
                <option value="">Tất cả NCC</option>
                {data.filterOptions.vendors.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
              <select
                value={materialType}
                onChange={(e) => setMaterialType(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
              >
                <option value="">Tất cả loại liệu</option>
                {data.filterOptions.materialTypes.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div>
              <div className="mb-1 text-xs font-semibold text-slate-600">Số mẫu gửi theo ngày</div>
              {data.dailySubmissions.length > 0 ? (
                <EChartBox
                  className="h-56 w-full"
                  option={{
                    tooltip: { trigger: "axis" },
                    grid: { left: 10, right: 16, top: 16, bottom: 24, containLabel: true },
                    xAxis: { type: "category", data: data.dailySubmissions.map((d) => d.date.slice(5)) },
                    yAxis: { type: "value", minInterval: 1 },
                    series: [
                      {
                        name: "Tổng mẫu",
                        type: "bar",
                        data: data.dailySubmissions.map((d) => d.total),
                        itemStyle: { color: "#008744", borderRadius: [6, 6, 0, 0] },
                      },
                    ],
                  }}
                />
              ) : (
                <EmptyNote text="Chưa có dữ liệu gửi test. Hãy thả file tracking Excel để biểu đồ tự cập nhật." />
              )}
            </div>
            <div>
              <div className="mb-1 text-xs font-semibold text-slate-600">Top Nhà cung cấp (NCC)</div>
              {data.byVendor.length > 0 ? (
                <EChartBox className="h-56 w-full" option={topBarOption(data.byVendor, "#0284c7")} />
              ) : (
                <EmptyNote text="Chưa có dữ liệu Nhà cung cấp." />
              )}
            </div>
            <div>
              <div className="mb-1 text-xs font-semibold text-slate-600">Theo Loại liệu / Ứng dụng</div>
              {data.byMaterialType.length > 0 ? (
                <EChartBox className="h-56 w-full" option={topBarOption(data.byMaterialType, "#ea580c")} />
              ) : (
                <EmptyNote text="Chưa có dữ liệu Loại liệu." />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Hiệu: Daily confirmed test samples */}
      {showHieuChart && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-2 text-sm font-bold text-slate-900">
            Số mẫu anh Hiệu đã xác nhận / test hằng ngày
          </div>
          {data.hieuDaily.length > 0 ? (
            <EChartBox
              className="h-56 w-full"
              option={{
                tooltip: { trigger: "axis" },
                grid: { left: 12, right: 18, top: 18, bottom: 24, containLabel: true },
                xAxis: { type: "category", data: data.hieuDaily.map((d) => d.date.slice(5)) },
                yAxis: { type: "value", minInterval: 1 },
                series: [
                  {
                    name: "Số mẫu test",
                    type: "bar",
                    data: data.hieuDaily.map((d) => d.count),
                    itemStyle: { color: "#008744", borderRadius: [6, 6, 0, 0] },
                    label: { show: true, position: "top", fontSize: 10 },
                  },
                ],
              }}
            />
          ) : (
            <EmptyNote text="Chưa có mẫu nào được xác nhận test." />
          )}
        </div>
      )}

      {/* Uyên 3.1: OK vs NG + Top Defects */}
      {showUyenChart && (
        <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:grid-cols-2">
          <div>
            <div className="mb-1 text-sm font-bold text-slate-900">
              Test 3.1 (Chị Uyên) — Đạt / Không đạt ({data.uyen31.total} mẫu)
            </div>
            {data.uyen31.total > 0 ? (
              <EChartBox
                className="h-60 w-full"
                option={passFailPie("3.1", data.uyen31.pass, data.uyen31.fail, data.uyen31.pending)}
              />
            ) : (
              <EmptyNote text="Chưa có kết quả Test 3.1." />
            )}
          </div>
          <div>
            <div className="mb-1 text-sm font-bold text-slate-900">Top lỗi Test 3.1 nhiều nhất</div>
            {data.uyen31.topDefects.length > 0 ? (
              <EChartBox className="h-60 w-full" option={topBarOption(data.uyen31.topDefects, "#e11d48")} />
            ) : (
              <EmptyNote text="Chưa ghi nhận lỗi FAIL ở Test 3.1." />
            )}
          </div>
        </div>
      )}

      {/* Hà 3.2 & Test Đế: OK vs NG + Top Defects */}
      {showHaChart && (
        <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:grid-cols-2">
          <div>
            <div className="mb-1 text-sm font-bold text-slate-900">
              Test 3.2 &amp; Test Đế (Chị Hà) — Đạt / Không đạt ({data.ha32Sole.total} mẫu)
            </div>
            {data.ha32Sole.total > 0 ? (
              <EChartBox
                className="h-60 w-full"
                option={passFailPie("3.2 & Đế", data.ha32Sole.pass, data.ha32Sole.fail, data.ha32Sole.pending)}
              />
            ) : (
              <EmptyNote text="Chưa có kết quả Test 3.2 / Đế." />
            )}
          </div>
          <div>
            <div className="mb-1 text-sm font-bold text-slate-900">Top lỗi Test 3.2 &amp; Đế nhiều nhất</div>
            {data.ha32Sole.topDefects.length > 0 ? (
              <EChartBox className="h-60 w-full" option={topBarOption(data.ha32Sole.topDefects, "#e11d48")} />
            ) : (
              <EmptyNote text="Chưa ghi nhận lỗi FAIL ở Test 3.2 / Đế." />
            )}
          </div>
        </div>
      )}

      {/* Long Prop 65: Daily chart */}
      {showProp65Chart && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-bold text-slate-900">
              Báo cáo Prop 65 (Anh Long) theo ngày — Tổng: {data.prop65.total} (PASS {data.prop65.pass} · FAIL {data.prop65.fail} · Chờ {data.prop65.pending})
            </div>
          </div>
          {data.prop65.daily.length > 0 ? (
            <EChartBox
              className="h-60 w-full"
              option={{
                tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
                legend: { bottom: 0, textStyle: { fontSize: 11 } },
                grid: { left: 12, right: 16, top: 14, bottom: 34, containLabel: true },
                xAxis: { type: "category", data: data.prop65.daily.map((d) => d.date.slice(5)) },
                yAxis: { type: "value", minInterval: 1 },
                series: [
                  { name: "PASS", type: "bar", stack: "p65", data: data.prop65.daily.map((d) => d.pass), itemStyle: { color: "#008744" } },
                  { name: "FAIL", type: "bar", stack: "p65", data: data.prop65.daily.map((d) => d.fail), itemStyle: { color: "#e11d48" } },
                  { name: "Chờ", type: "bar", stack: "p65", data: data.prop65.daily.map((d) => d.pending), itemStyle: { color: "#f59e0b" } },
                ],
              }}
            />
          ) : (
            <EmptyNote text="Chưa có dữ liệu Prop 65. Hãy thả file Excel tracking Prop 65 để vẽ biểu đồ theo ngày." />
          )}
        </div>
      )}
    </section>
  );
}

export function ClaimsRoleChartsPanel({ refreshKey = 0 }: { refreshKey?: number }) {
  const [data, setData] = useState<ClaimsAnalytics | null>(null);
  const [qaList, setQaList] = useState<QaPersonStat[]>([]);

  useEffect(() => {
    fetch("/api/analytics/workspace")
      .then((r) => (r.ok ? r.json() : null))
      .then((j: WorkspacePayload | null) => {
        if (!j) return;
        setData(j.claimsAnalytics);
        setQaList(j.qaByPerson || []);
      })
      .catch(() => {});
  }, [refreshKey]);

  if (!data) return null;

  return (
    <section className="space-y-4">
      <div className="flex items-center gap-2">
        <BarChart3 className="h-5 w-5 text-[#ea580c]" />
        <h2 className="font-display text-base font-bold text-[#0f172a]">
          Biểu đồ Claims (Theo mẫu Excel của anh Bảo)
        </h2>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-1 text-sm font-bold text-slate-900">Charge back (USD) theo tháng</div>
          {data.byMonth.length > 0 ? (
            <EChartBox
              className="h-60 w-full"
              option={{
                tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
                legend: { bottom: 0, textStyle: { fontSize: 11 } },
                grid: { left: 12, right: 16, top: 14, bottom: 32, containLabel: true },
                xAxis: { type: "category", data: data.byMonth.map((m) => m.month) },
                yAxis: { type: "value" },
                series: [
                  { name: "Active (USD)", type: "bar", data: data.byMonth.map((m) => Number(m.activeUsd.toFixed(2))), itemStyle: { color: "#e11d48" } },
                  { name: "Miễn phạt (USD)", type: "bar", data: data.byMonth.map((m) => Number(m.dismissedUsd.toFixed(2))), itemStyle: { color: "#94a3b8" } },
                ],
              }}
            />
          ) : (
            <EmptyNote text="Chưa có dữ liệu Claims. Hãy thêm Claim hoặc thả file Excel Claims." />
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-1 text-sm font-bold text-slate-900">Top Style bị Claim cao nhất (USD)</div>
          {data.byStyleUsd.length > 0 ? (
            <EChartBox className="h-60 w-full" option={topBarOption(data.byStyleUsd, "#ea580c")} />
          ) : (
            <EmptyNote text="Chưa có Style bị Claim Active." />
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-1 text-sm font-bold text-slate-900">Phân bố theo Thị trường / Quốc gia</div>
          {data.byCountry.length > 0 ? (
            <EChartBox className="h-56 w-full" option={topBarOption(data.byCountry, "#0284c7")} />
          ) : (
            <EmptyNote text="Chưa có dữ liệu quốc gia." />
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-1 text-sm font-bold text-slate-900">Top lỗi Claims</div>
          {data.topIssues.length > 0 ? (
            <EChartBox className="h-56 w-full" option={topBarOption(data.topIssues, "#e11d48")} />
          ) : (
            <EmptyNote text="Chưa có lỗi Claims." />
          )}
        </div>
      </div>

      {/* QA Charts accessible to Bảo too! */}
      {qaList.length > 0 && <QaPersonChartsGrid items={qaList} />}
    </section>
  );
}

export function QaPersonChartsGrid({ items }: { items: QaPersonStat[] }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <BarChart3 className="h-5 w-5 text-[#008744]" />
        <h2 className="font-display text-base font-bold text-[#0f172a]">
          Biểu đồ Kiểm tra QA theo Nhân sự (Đạt / Không đạt &amp; Top lỗi)
        </h2>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {items.map((p) => (
          <div key={p.userId} className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-sm font-bold text-slate-900">{p.fullName}</div>
                <div className="text-[11px] text-slate-500">{p.areaLabel}</div>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="rounded-lg bg-emerald-50 px-2 py-0.5 font-bold text-[#008744]">
                  Đạt: {p.passedQty}
                </span>
                <span className="rounded-lg bg-rose-50 px-2 py-0.5 font-bold text-rose-700">
                  Không đạt: {p.defectiveQty}
                </span>
                <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-bold text-slate-700">
                  {p.ticketCount} phiếu
                </span>
              </div>
            </div>
            {p.checkedQty > 0 ? (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <EChartBox
                  className="h-48 w-full"
                  option={passFailPie(p.fullName, p.passedQty, p.defectiveQty, 0)}
                />
                {p.topDefects.length > 0 ? (
                  <EChartBox className="h-48 w-full" option={topBarOption(p.topDefects, "#e11d48")} />
                ) : (
                  <EmptyNote text="Không có lỗi nào." />
                )}
              </div>
            ) : (
              <EmptyNote text="Chưa có phiếu kiểm thật nào cho khu vực này." />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function ExecutiveWorkspaceCharts() {
  const [payload, setPayload] = useState<WorkspacePayload | null>(null);

  useEffect(() => {
    fetch("/api/analytics/workspace")
      .then((r) => (r.ok ? r.json() : null))
      .then((j: WorkspacePayload | null) => {
        if (j) setPayload(j);
      })
      .catch(() => {});
  }, []);

  if (!payload) return null;

  return (
    <div className="space-y-6">
      {/* Weekly Performance of ALL 15 staff */}
      {payload.weeklyPerformance.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-[#0f172a]">
                Hiệu suất làm việc trong tuần (từ {payload.weekStart})
              </h2>
              <p className="text-xs text-slate-500">
                Tổng hợp tự động trên dữ liệu thật cho toàn bộ 15 nhân sự (Admin &amp; Cô Tâm theo dõi).
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="px-3 py-2 font-bold">MSNV</th>
                  <th className="px-3 py-2 font-bold">Họ tên</th>
                  <th className="px-3 py-2 font-bold">Vai trò / Nhiệm vụ</th>
                  <th className="px-3 py-2 text-center font-bold">Trong tuần</th>
                  <th className="px-3 py-2 text-center font-bold">Hôm nay</th>
                  <th className="px-3 py-2 font-bold">Tóm tắt KPI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payload.weeklyPerformance.map((row) => (
                  <tr key={row.userId} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-3 py-2 font-mono text-[11px] text-slate-500">
                      {row.employeeCode}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 font-bold text-slate-900">
                      {row.fullName}
                    </td>
                    <td className="px-3 py-2 text-slate-600">{row.title}</td>
                    <td className="px-3 py-2 text-center">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          row.weekRecords > 0
                            ? "bg-emerald-100 text-[#008744]"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {row.weekRecords}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-center font-semibold text-slate-700">
                      {row.todayCount}
                    </td>
                    <td className="px-3 py-2 text-slate-600">{row.kpiSummary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* QA Charts per Person */}
      {payload.qaByPerson.length > 0 && <QaPersonChartsGrid items={payload.qaByPerson} />}

      {/* All LAB Charts */}
      <LabRoleChartsPanel taskScope="ADMIN_ALL" />

      {/* Claims Charts */}
      <ClaimsRoleChartsPanel />
    </div>
  );
}
