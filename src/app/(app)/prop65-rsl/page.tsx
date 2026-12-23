"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Download,
  FileSpreadsheet,
  FlaskConical,
  Plus,
  RefreshCw,
  Scissors,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { EChartBox } from "@/components/EChartBox";
import { TrackingUploadButton } from "@/components/TrackingUploadButton";
import { formatDateVi, todayYmd } from "@/lib/format";
import type { LabTestRecord, SafeUser } from "@/types/qms";

export default function Prop65RslPage() {
  const [me, setMe] = useState<SafeUser | null>(null);
  const [items, setItems] = useState<LabTestRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<"ALL" | "PROP65" | "RSL" | "TAN_CUT">("ALL");
  const [q, setQ] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const [form, setForm] = useState({
    kind: "PROP65" as "PROP65" | "RSL",
    testDate: todayYmd(),
    styleCode: "",
    collectionName: "",
    status: "COMPLETE" as "COMPLETE" | "WAITING" | "PASS" | "FAIL",
    cdResult: "N/A" as "PASS" | "FAIL" | "N/A",
    pbResult: "N/A" as "PASS" | "FAIL" | "N/A",
    note: "",
  });

  const [tanForm, setTanForm] = useState({
    cutDate: todayYmd(),
    materialName: "",
    colorway: "",
    vendor: "",
    application: "",
    materialType: "",
    cutQty: 1,
  });

  const isTanOnly = me?.taskScope === "LAB_TAN_CUT";
  const isLongOnly = me?.taskScope === "LAB_LONG_PROP65";
  const canWriteProp65Rsl = me?.role === "ADMIN" || isLongOnly;
  const canWriteTan = me?.role === "ADMIN" || isTanOnly;
  const canWrite = isTanOnly ? canWriteTan : canWriteProp65Rsl || (tab === "TAN_CUT" && canWriteTan);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/lab");
      if (res.ok) {
        const json = await res.json();
        const all: LabTestRecord[] = json.items || [];
        setItems(
          all.filter(
            (t) =>
              t.poNumber === "PROP65" ||
              t.poNumber === "RSL" ||
              t.poNumber === "TAN_CUT" ||
              t.taskCategory === "PROP65_32" ||
              t.taskCategory === "CUT_MATERIAL"
          )
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        const u = d.user as SafeUser | null;
        setMe(u);
        if (u?.taskScope === "LAB_TAN_CUT") setTab("TAN_CUT");
        else if (u?.taskScope === "LAB_LONG_PROP65") setTab("PROP65");
      })
      .catch(() => {});
    load();
  }, [load]);

  const showNotice = (ok: boolean, text: string) => {
    setNotice({ ok, text });
    setTimeout(() => setNotice(null), 5000);
  };

  const deleteRecord = async (id: string, reportNo: string) => {
    if (!window.confirm(`Bạn chắc chắn muốn XÓA phiếu ${reportNo}?`)) return;
    const res = await fetch(`/api/lab?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    const json = await res.json();
    if (!res.ok) {
      showNotice(false, json.error || "Không thể xóa phiếu.");
      return;
    }
    showNotice(true, `Đã xóa phiếu ${reportNo}.`);
    load();
  };

  const today = todayYmd();
  const isTanRow = (t: LabTestRecord) => t.poNumber === "TAN_CUT" || t.taskCategory === "CUT_MATERIAL";

  const visibleTabs = useMemo(() => {
    if (isTanOnly) return [{ k: "TAN_CUT" as const, l: "Cắt liệu (Tân)" }];
    if (isLongOnly)
      return [
        { k: "ALL" as const, l: "Tất cả (Prop 65 & RSL)" },
        { k: "PROP65" as const, l: "Prop 65" },
        { k: "RSL" as const, l: "RSL" },
      ];
    return [
      { k: "ALL" as const, l: "Tất cả" },
      { k: "PROP65" as const, l: "Prop 65" },
      { k: "RSL" as const, l: "RSL" },
      { k: "TAN_CUT" as const, l: "Cắt liệu (Tân)" },
    ];
  }, [isTanOnly, isLongOnly]);

  const filtered = useMemo(() => {
    const kw = q.trim().toUpperCase();
    return items.filter((t) => {
      const tan = isTanRow(t);
      const rsl = t.poNumber === "RSL";
      if (isTanOnly && !tan) return false;
      if (isLongOnly && tan) return false;
      if (tab === "TAN_CUT" && !tan) return false;
      if (tab === "PROP65" && (rsl || tan)) return false;
      if (tab === "RSL" && !rsl) return false;
      if (kw) {
        const hay = `${t.styleCode} ${t.collectionName || ""} ${t.materialName || ""} ${t.vendor || ""} ${t.colorway || ""} ${t.conditionSummary || ""}`.toUpperCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }, [items, tab, q, isTanOnly, isLongOnly]);

  const stats = useMemo(() => {
    const tanAll = items.filter(isTanRow);
    const tanToday = tanAll.filter((t) => (t.cutDate || t.testDate) === today).length;
    const tanQtyTotal = tanAll.reduce((s, t) => s + (t.cutQty || 1), 0);

    const tanDailyMap = new Map<string, { date: string; count: number; qty: number }>();
    for (const t of tanAll) {
      const d = t.cutDate || t.testDate;
      const cur = tanDailyMap.get(d) || { date: d, count: 0, qty: 0 };
      cur.count += 1;
      cur.qty += t.cutQty || 1;
      tanDailyMap.set(d, cur);
    }
    const tanDaily = Array.from(tanDailyMap.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-30);

    const chemDocs = filtered.filter((t) => !isTanRow(t));
    const p65 = chemDocs.filter((t) => t.poNumber !== "RSL").length;
    const rsl = chemDocs.filter((t) => t.poNumber === "RSL").length;
    const pass = chemDocs.filter((t) => t.result === "PASS").length;
    const fail = chemDocs.filter((t) => t.result === "FAIL").length;
    const pending = chemDocs.filter((t) => t.result === "PENDING").length;
    const todayCount = chemDocs.filter((t) => (t.finishedDate || t.testDate) === today).length;

    const dailyMap = new Map<string, { date: string; prop65: number; rsl: number }>();
    for (const t of chemDocs) {
      const d = t.finishedDate || t.testDate;
      const cur = dailyMap.get(d) || { date: d, prop65: 0, rsl: 0 };
      if (t.poNumber === "RSL") cur.rsl += 1;
      else cur.prop65 += 1;
      dailyMap.set(d, cur);
    }
    const daily = Array.from(dailyMap.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-30);

    return {
      total: chemDocs.length,
      p65,
      rsl,
      pass,
      fail,
      pending,
      todayCount,
      daily,
      tanCount: tanAll.length,
      tanToday,
      tanQtyTotal,
      tanDaily,
    };
  }, [items, filtered, today]);

  const handleSubmitChem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.styleCode.trim()) {
      showNotice(false, "Vui lòng nhập SKU / Stock.");
      return;
    }
    const resultOverride =
      form.status === "FAIL" ? "FAIL" : form.status === "WAITING" ? "PENDING" : "PASS";
    const summaryParts = [
      form.kind === "RSL" ? "RSL" : "Prop 65",
      `Collection: ${form.collectionName || "—"}`,
      `Status: ${form.status}`,
    ];
    if (form.cdResult !== "N/A" || form.pbResult !== "N/A") {
      summaryParts.push(`Cd:${form.cdResult} Pb:${form.pbResult}`);
    }
    if (form.note.trim()) summaryParts.push(form.note.trim());

    const res = await fetch("/api/lab", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        testDate: form.testDate,
        receivedDate: form.testDate,
        finishedDate: resultOverride !== "PENDING" ? form.testDate : undefined,
        facility: "LAB_32",
        testType: "SAFETY",
        taskCategory: "PROP65_32",
        brand: form.styleCode.toUpperCase().startsWith("S")
          ? "SAUCONY"
          : form.styleCode.toUpperCase().startsWith("J")
          ? "MERRELL"
          : "CAT",
        styleCode: form.styleCode.trim().toUpperCase(),
        collectionName: form.collectionName.trim() || undefined,
        materialName: form.collectionName.trim() || form.styleCode.trim().toUpperCase(),
        poNumber: form.kind,
        cdResult: form.cdResult,
        pbResult: form.pbResult,
        resultOverride,
        conditionSummary: summaryParts.join(" | "),
        samplesTested: 1,
        samplesFailed: resultOverride === "FAIL" ? 1 : 0,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      showNotice(false, json.error || "Không lưu được báo cáo.");
      return;
    }
    setModalOpen(false);
    setForm({
      kind: form.kind,
      testDate: todayYmd(),
      styleCode: "",
      collectionName: "",
      status: "COMPLETE",
      cdResult: "N/A",
      pbResult: "N/A",
      note: "",
    });
    showNotice(true, `Đã lưu báo cáo ${json.item?.reportNo || ""} thành công!`);
    load();
  };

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
            {tab === "TAN_CUT" ? (
              <Scissors className="h-6 w-6 text-amber-600" />
            ) : (
              <ShieldCheck className="h-6 w-6 text-indigo-700" />
            )}
            {isTanOnly
              ? "Cắt liệu — Thái Thị Tân (Ghi nhận & Biểu đồ riêng)"
              : "Prop 65 · RSL · Cắt liệu (Tân)"}
          </h1>
          <p className="text-sm text-[#475569]">
            {isTanOnly
              ? "Chỉ ghi nhận số lượng cắt liệu hằng ngày (không đẩy qua hàng đợi LAB Test) · Mẫu 6 cột gọn nhẹ."
              : "Khu báo cáo tách riêng khỏi luồng LAB 3.1/3.2: Prop 65, RSL (anh Long) & Cắt liệu (chị Tân)."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!isTanOnly && (
            <>
              <a
                href="/api/export/tracking-template?type=lab-prop65&mode=template"
                className="touch-target inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 text-xs font-bold text-indigo-800 hover:bg-indigo-100"
              >
                <FileSpreadsheet className="h-4 w-4 text-indigo-700" /> Mẫu Prop 65
              </a>
              <a
                href="/api/export/tracking-template?type=lab-rsl&mode=template"
                className="touch-target inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 text-xs font-bold text-teal-800 hover:bg-teal-100"
              >
                <FileSpreadsheet className="h-4 w-4 text-teal-700" /> Mẫu RSL
              </a>
              {canWriteProp65Rsl && (
                <>
                  <TrackingUploadButton module="PROP65" label="Upload Prop 65" onImported={load} />
                  <TrackingUploadButton module="RSL" label="Upload RSL" onImported={load} />
                </>
              )}
            </>
          )}
          {(isTanOnly || tab === "TAN_CUT" || me?.role === "ADMIN") && (
            <>
              <a
                href="/api/export/tracking-template?type=lab-tan&mode=template"
                className="touch-target inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 text-xs font-bold text-amber-800 hover:bg-amber-100"
              >
                <FileSpreadsheet className="h-4 w-4 text-amber-700" /> Mẫu Cắt liệu (6 cột)
              </a>
              {canWriteTan && (
                <TrackingUploadButton module="LAB" label="Upload Cắt liệu" onImported={load} />
              )}
            </>
          )}
          {canWrite && (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="touch-target inline-flex items-center gap-1.5 rounded-xl bg-[#008744] px-4 text-xs font-bold text-white shadow-sm hover:bg-[#15803d]"
            >
              <Plus className="h-4 w-4" /> {tab === "TAN_CUT" || isTanOnly ? "Ghi cắt liệu" : "Nhập báo cáo"}
            </button>
          )}
          <a
            href={`/api/export/tracking-template?type=${
              tab === "TAN_CUT" || isTanOnly ? "lab-tan" : tab === "RSL" ? "lab-rsl" : "lab-prop65"
            }&mode=report`}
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

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-100 p-1 text-xs font-bold">
          {visibleTabs.map((t) => (
            <button
              key={t.k}
              type="button"
              onClick={() => setTab(t.k)}
              className={`rounded-lg px-3 py-1.5 transition ${
                tab === t.k ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {t.l}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Làm mới
        </button>
      </div>

      {/* KPI Strip + Chart based on active view */}
      {tab === "TAN_CUT" ? (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 shadow-sm">
              <div className="text-[11px] font-semibold text-amber-800">Tổng số phiếu cắt liệu</div>
              <div className="mt-0.5 text-3xl font-extrabold text-amber-900">{stats.tanCount}</div>
            </div>
            <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4 shadow-sm">
              <div className="text-[11px] font-semibold text-blue-700">Cắt hôm nay ({today.slice(5)})</div>
              <div className="mt-0.5 text-3xl font-extrabold text-blue-800">{stats.tanToday}</div>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 shadow-sm">
              <div className="text-[11px] font-semibold text-emerald-700">Tổng số lượng dòng / mẫu</div>
              <div className="mt-0.5 text-3xl font-extrabold text-[#008744]">{stats.tanQtyTotal}</div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="mb-2 flex items-center gap-2">
              <Scissors className="h-4 w-4 text-amber-600" />
              <h2 className="text-sm font-bold text-slate-900">
                Biểu đồ Cắt liệu theo ngày — Chị Tân (30 ngày gần nhất)
              </h2>
            </div>
            {stats.tanDaily.length > 0 ? (
              <EChartBox
                className="h-64 w-full"
                option={{
                  tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
                  grid: { left: 12, right: 16, top: 20, bottom: 26, containLabel: true },
                  xAxis: { type: "category", data: stats.tanDaily.map((d) => d.date.slice(5)) },
                  yAxis: { type: "value", minInterval: 1 },
                  series: [
                    {
                      name: "Số phiếu cắt",
                      type: "bar",
                      data: stats.tanDaily.map((d) => d.count),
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
        </>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
              <div className="text-[11px] font-semibold text-slate-500">Tổng báo cáo</div>
              <div className="mt-0.5 text-2xl font-extrabold text-slate-900">{stats.total}</div>
            </div>
            <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-3.5 shadow-sm">
              <div className="text-[11px] font-semibold text-blue-700">Hôm nay ({today.slice(5)})</div>
              <div className="mt-0.5 text-2xl font-extrabold text-blue-800">{stats.todayCount}</div>
            </div>
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-3.5 shadow-sm">
              <div className="text-[11px] font-semibold text-indigo-700">Prop 65</div>
              <div className="mt-0.5 text-2xl font-extrabold text-indigo-800">{stats.p65}</div>
            </div>
            <div className="rounded-2xl border border-teal-200 bg-teal-50/60 p-3.5 shadow-sm">
              <div className="text-[11px] font-semibold text-teal-700">RSL</div>
              <div className="mt-0.5 text-2xl font-extrabold text-teal-800">{stats.rsl}</div>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3.5 shadow-sm">
              <div className="text-[11px] font-semibold text-emerald-700">PASS / Complete</div>
              <div className="mt-0.5 text-2xl font-extrabold text-[#008744]">{stats.pass}</div>
            </div>
            <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-3.5 shadow-sm">
              <div className="text-[11px] font-semibold text-amber-800">Cắt liệu (Tân)</div>
              <div className="mt-0.5 text-2xl font-extrabold text-amber-700">{stats.tanCount}</div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="mb-2 flex items-center gap-2">
              <FlaskConical className="h-4 w-4 text-indigo-700" />
              <h2 className="text-sm font-bold text-slate-900">
                Số lượng báo cáo Prop 65 &amp; RSL theo ngày (30 ngày gần nhất)
              </h2>
            </div>
            {stats.daily.length > 0 ? (
              <EChartBox
                className="h-64 w-full"
                option={{
                  tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
                  legend: { bottom: 0, textStyle: { fontSize: 11 } },
                  grid: { left: 12, right: 16, top: 16, bottom: 34, containLabel: true },
                  xAxis: { type: "category", data: stats.daily.map((d) => d.date.slice(5)) },
                  yAxis: { type: "value", minInterval: 1 },
                  series: [
                    { name: "Prop 65", type: "bar", stack: "total", data: stats.daily.map((d) => d.prop65), itemStyle: { color: "#4f46e5" } },
                    {
                      name: "RSL",
                      type: "bar",
                      stack: "total",
                      data: stats.daily.map((d) => d.rsl),
                      itemStyle: { color: "#0d9488", borderRadius: [6, 6, 0, 0] },
                      label: {
                        show: true,
                        position: "top",
                        fontSize: 10,
                        formatter: (p: { dataIndex: number }) => {
                          const d = stats.daily[p.dataIndex];
                          return d ? String(d.prop65 + d.rsl) : "";
                        },
                      },
                    },
                  ],
                }}
              />
            ) : (
              <div className="flex h-44 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-xs text-slate-500">
                Chưa có báo cáo Prop 65 / RSL nào. Bấm <b>Upload Prop 65</b> hoặc <b>Upload RSL</b> để import Excel lên.
              </div>
            )}
          </div>
        </>
      )}

      {/* Search + Table */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={tab === "TAN_CUT" ? "Tìm Material / Màu / NCC..." : "Tìm Stock / Collection / Status..."}
            className="w-full rounded-xl border border-slate-200 py-1.5 pl-9 pr-3 text-xs"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="px-3 py-2 font-bold">Mã phiếu</th>
                <th className="px-3 py-2 font-bold">Loại</th>
                <th className="px-3 py-2 font-bold">Ngày</th>
                {tab === "TAN_CUT" ? (
                  <>
                    <th className="px-3 py-2 font-bold">Material</th>
                    <th className="px-3 py-2 font-bold">Colors</th>
                    <th className="px-3 py-2 font-bold">Vendor</th>
                    <th className="px-3 py-2 font-bold">Application</th>
                    <th className="px-3 py-2 font-bold">Material Type</th>
                  </>
                ) : (
                  <>
                    <th className="px-3 py-2 font-bold">SKU / Stock / Material</th>
                    <th className="px-3 py-2 font-bold">Collection / NCC</th>
                    <th className="px-3 py-2 font-bold">Kết quả</th>
                    <th className="px-3 py-2 font-bold">Chi tiết</th>
                  </>
                )}
                {me?.role === "ADMIN" && <th className="px-3 py-2 text-center font-bold">Xóa</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400">
                    Không có dữ liệu phù hợp.
                  </td>
                </tr>
              ) : (
                filtered.map((t) => {
                  const tan = isTanRow(t);
                  const rsl = t.poNumber === "RSL";
                  return (
                    <tr key={t.id} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-3 py-2 font-mono text-[11px] text-slate-600">
                        {t.reportNo}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            tan
                              ? "bg-amber-100 text-amber-800"
                              : rsl
                              ? "bg-teal-100 text-teal-800"
                              : "bg-indigo-100 text-indigo-800"
                          }`}
                        >
                          {tan ? "Cắt liệu" : rsl ? "RSL" : "Prop 65"}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-slate-600">
                        {formatDateVi(tan ? t.cutDate || t.testDate : t.finishedDate || t.testDate)}
                      </td>
                      {tab === "TAN_CUT" ? (
                        <>
                          <td className="px-3 py-2 font-bold text-slate-900">{t.materialName || t.styleCode}</td>
                          <td className="px-3 py-2 text-slate-700">{t.colorway || "—"}</td>
                          <td className="px-3 py-2 text-slate-700">{t.vendor || "—"}</td>
                          <td className="px-3 py-2 text-slate-700">{t.application || "—"}</td>
                          <td className="px-3 py-2 text-slate-700">{t.materialType || "—"}</td>
                        </>
                      ) : (
                        <>
                          <td className="whitespace-nowrap px-3 py-2 font-bold text-slate-900">
                            {tan ? t.materialName || t.styleCode : t.styleCode}
                          </td>
                          <td className="px-3 py-2 text-slate-700">
                            {tan ? t.vendor || t.colorway || "—" : t.collectionName || t.materialName || "—"}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                t.result === "PASS"
                                  ? "bg-emerald-100 text-[#008744]"
                                  : t.result === "FAIL"
                                  ? "bg-rose-100 text-rose-700"
                                  : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              {tan ? "ĐÃ CẮT" : t.result === "PENDING" ? "CHỜ" : t.result}
                            </span>
                          </td>
                          <td className="max-w-[260px] truncate px-3 py-2 text-slate-600" title={t.conditionSummary}>
                            {t.conditionSummary}
                          </td>
                        </>
                      )}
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
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          {tab === "TAN_CUT" || isTanOnly ? (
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
          ) : (
            <form onSubmit={handleSubmitChem} className="w-full max-w-lg space-y-3 rounded-2xl bg-white p-6 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-slate-900">Nhập báo cáo Prop 65 / RSL mới</h3>
                <button type="button" onClick={() => setModalOpen(false)}>
                  <X className="h-5 w-5 text-slate-400" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="mb-1 block font-bold text-slate-600">Loại báo cáo</label>
                  <select
                    value={form.kind}
                    onChange={(e) => setForm({ ...form, kind: e.target.value as "PROP65" | "RSL" })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-bold"
                  >
                    <option value="PROP65">Prop 65</option>
                    <option value="RSL">RSL</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-600">Ngày báo cáo</label>
                  <input
                    type="date"
                    value={form.testDate}
                    onChange={(e) => setForm({ ...form, testDate: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                  />
                </div>
                <input
                  required
                  placeholder="SKU / Stock (IN HOA)"
                  value={form.styleCode}
                  onChange={(e) => setForm({ ...form, styleCode: e.target.value.toUpperCase() })}
                  className="rounded-xl border border-slate-200 px-3 py-2 uppercase"
                />
                <input
                  placeholder="Collection Name"
                  value={form.collectionName}
                  onChange={(e) => setForm({ ...form, collectionName: e.target.value })}
                  className="rounded-xl border border-slate-200 px-3 py-2"
                />
                <div>
                  <label className="mb-1 block font-bold text-slate-600">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as "COMPLETE" | "WAITING" | "PASS" | "FAIL" })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-bold"
                  >
                    <option value="COMPLETE">COMPLETE (Đạt)</option>
                    <option value="PASS">PASS</option>
                    <option value="FAIL">FAIL</option>
                    <option value="WAITING">WAITING (Chờ)</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block font-bold text-slate-600">Cd</label>
                    <select
                      value={form.cdResult}
                      onChange={(e) => setForm({ ...form, cdResult: e.target.value as "PASS" | "FAIL" | "N/A" })}
                      className="w-full rounded-xl border border-slate-200 px-2 py-2"
                    >
                      <option value="N/A">N/A</option>
                      <option value="PASS">PASS</option>
                      <option value="FAIL">FAIL</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-slate-600">Pb</label>
                    <select
                      value={form.pbResult}
                      onChange={(e) => setForm({ ...form, pbResult: e.target.value as "PASS" | "FAIL" | "N/A" })}
                      className="w-full rounded-xl border border-slate-200 px-2 py-2"
                    >
                      <option value="N/A">N/A</option>
                      <option value="PASS">PASS</option>
                      <option value="FAIL">FAIL</option>
                    </select>
                  </div>
                </div>
              </div>
              <input
                placeholder="Ghi chú thêm (nếu có)"
                value={form.note}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold">
                  Hủy
                </button>
                <button type="submit" className="rounded-xl bg-[#008744] px-5 py-2 text-xs font-bold text-white hover:bg-[#15803d]">
                  Lưu báo cáo
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
