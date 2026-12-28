"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { isGuestAccount } from "@/lib/guest-access";
import {
  Download,
  FileSpreadsheet,
  FlaskConical,
  Plus,
  RefreshCw,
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
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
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

  const isGuest = isGuestAccount(me);
  const isTanOnlyUser = !isGuest && (me?.taskScope === "LAB_TAN_CUT" || me?.role === "CLAIMS_MANAGER");
  const canWriteProp65 = !isGuest && (me?.role === "ADMIN" || me?.role === "LAB_MANAGER" || me?.taskScope === "LAB_LONG_PROP65");
  const canWriteTan = !isGuest && (me?.role === "ADMIN" || me?.role === "LAB_MANAGER" || me?.taskScope === "LAB_TAN_CUT");
  const canWrite = tab === "TAN_CUT" ? canWriteTan : canWriteProp65;

  const load = useCallback(async (roleOverride?: string) => {
    setLoading(true);
    try {
      const useTanOnly = (roleOverride || me?.role) === "CLAIMS_MANAGER";
      const res = await fetch(useTanOnly ? "/api/lab?tanOnly=1" : "/api/lab");
      if (res.ok) {
        const json = await res.json();
        const all: LabTestRecord[] = json.items || [];
        setItems(
          all.filter(
            (t) =>
              t.poNumber === "PROP65" ||
              t.poNumber === "RSL" ||
              t.poNumber === "TAN_CUT" ||
              t.taskCategory === "CUT_MATERIAL" ||
              t.taskCategory === "PROP65_32"
          )
        );
      }
    } finally {
      setLoading(false);
    }
  }, [me?.role]);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        const u = d.user || null;
        setMe(u);
        const params = new URLSearchParams(window.location.search);
        if (u?.taskScope === "LAB_TAN_CUT" || u?.role === "CLAIMS_MANAGER" || params.get("tab") === "TAN_CUT") {
          setTab("TAN_CUT");
        }
        load(u?.role);
      })
      .catch(() => {
        load();
      });
  }, [load]);

  const showNotice = (ok: boolean, text: string) => {
    setNotice({ ok, text });
    setTimeout(() => setNotice(null), 5000);
  };

  const deleteRecord = async (id: string, reportNo: string) => {
    if (!window.confirm(`Bạn chắc chắn muốn XÓA báo cáo ${reportNo}?`)) return;
    const res = await fetch(`/api/lab?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    const json = await res.json();
    if (!res.ok) {
      showNotice(false, json.error || "Không thể xóa báo cáo.");
      return;
    }
    showNotice(true, `Đã xóa báo cáo ${reportNo}.`);
    load();
  };

  const today = todayYmd();

  const isTanRow = (t: LabTestRecord) => t.poNumber === "TAN_CUT" || t.taskCategory === "CUT_MATERIAL";

  const filtered = useMemo(() => {
    const kw = q.trim().toUpperCase();
    return items.filter((t) => {
      const rsl = t.poNumber === "RSL";
      const tan = isTanRow(t);
      if (tab === "PROP65" && (rsl || tan)) return false;
      if (tab === "RSL" && !rsl) return false;
      if (tab === "TAN_CUT" && !tan) return false;
      if (isTanOnlyUser && !tan) return false;
      const d = (t.cutDate || t.finishedDate || t.testDate).slice(0, 10);
      if (fromDate && d < fromDate) return false;
      if (toDate && d > toDate) return false;
      if (kw) {
        const hay = `${t.reportNo} ${t.styleCode} ${t.collectionName || ""} ${t.materialName || ""} ${t.vendor || ""} ${t.colorway || ""} ${t.conditionSummary || ""}`.toUpperCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }, [items, tab, q, fromDate, toDate, isTanOnlyUser]);

  const stats = useMemo(() => {
    const p65 = filtered.filter((t) => t.poNumber !== "RSL" && !isTanRow(t)).length;
    const rsl = filtered.filter((t) => t.poNumber === "RSL").length;
    const tan = filtered.filter((t) => isTanRow(t)).length;
    const pass = filtered.filter((t) => t.result === "PASS").length;
    const fail = filtered.filter((t) => t.result === "FAIL").length;
    const pending = filtered.filter((t) => t.result === "PENDING").length;
    const todayCount = filtered.filter((t) => (t.cutDate || t.finishedDate || t.testDate) === today).length;

    const dailyMap = new Map<string, { date: string; prop65: number; rsl: number; tan: number }>();
    for (const t of filtered) {
      const d = (t.cutDate || t.finishedDate || t.testDate).slice(0, 10);
      const cur = dailyMap.get(d) || { date: d, prop65: 0, rsl: 0, tan: 0 };
      if (isTanRow(t)) cur.tan += 1;
      else if (t.poNumber === "RSL") cur.rsl += 1;
      else cur.prop65 += 1;
      dailyMap.set(d, cur);
    }
    const daily = Array.from(dailyMap.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-30);

    return { total: filtered.length, p65, rsl, tan, pass, fail, pending, todayCount, daily };
  }, [filtered, today]);

  const handleSubmit = async (e: React.FormEvent) => {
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

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display flex items-center gap-2 text-2xl font-bold text-[#0f172a]">
            <ShieldCheck className="h-6 w-6 text-indigo-700" />
            Prop 65 · RSL · Cắt liệu (Tân)
          </h1>
          <p className="text-sm text-[#475569]">
            Theo dõi số lượng theo ngày cho báo cáo Prop 65, RSL (Long) và Cắt liệu (Tân) — tách riêng khỏi luồng test 3 bước LAB.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!isTanOnlyUser && (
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
            </>
          )}
          <a
            href="/api/export/tracking-template?type=lab-tan&mode=template"
            className="touch-target inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 text-xs font-bold text-amber-800 hover:bg-amber-100"
          >
            <FileSpreadsheet className="h-4 w-4 text-amber-700" /> Mẫu Cắt liệu (Tân)
          </a>
          {canWriteProp65 && (
            <>
              <TrackingUploadButton module="PROP65" label="Upload Prop 65" onImported={() => load()} />
              <TrackingUploadButton module="RSL" label="Upload RSL" onImported={() => load()} />
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="touch-target inline-flex items-center gap-1.5 rounded-xl bg-[#008744] px-4 text-xs font-bold text-white shadow-sm hover:bg-[#15803d]"
              >
                <Plus className="h-4 w-4" /> Nhập báo cáo
              </button>
            </>
          )}
          {canWriteTan && (
            <TrackingUploadButton module="LAB" label="Upload Cắt liệu" onImported={() => load()} />
          )}
          <a
            href={`/api/export/tracking-template?type=${tab === "RSL" ? "lab-rsl" : tab === "TAN_CUT" ? "lab-tan" : "lab-prop65"}&mode=report`}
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

      {/* KPI Strip */}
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
        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-3.5 shadow-sm">
          <div className="text-[11px] font-semibold text-amber-700">Cắt liệu (Tân)</div>
          <div className="mt-0.5 text-2xl font-extrabold text-amber-800">{stats.tan}</div>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3.5 shadow-sm">
          <div className="text-[11px] font-semibold text-emerald-700">PASS / Complete</div>
          <div className="mt-0.5 text-2xl font-extrabold text-[#008744]">{stats.pass}</div>
        </div>
      </div>

      {/* Daily Chart */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FlaskConical className="h-4 w-4 text-indigo-700" />
            <h2 className="text-sm font-bold text-slate-900">
              Số lượng theo ngày — Prop 65 · RSL · Cắt liệu (Tân)
            </h2>
          </div>
          <button
            type="button"
            onClick={() => load()}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Làm mới
          </button>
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
                { name: "RSL", type: "bar", stack: "total", data: stats.daily.map((d) => d.rsl), itemStyle: { color: "#0d9488" } },
                {
                  name: "Cắt liệu (Tân)",
                  type: "bar",
                  stack: "total",
                  data: stats.daily.map((d) => d.tan),
                  itemStyle: { color: "#d97706", borderRadius: [6, 6, 0, 0] },
                  label: {
                    show: true,
                    position: "top",
                    fontSize: 10,
                    formatter: (p: { dataIndex: number }) => {
                      const d = stats.daily[p.dataIndex];
                      return d ? String(d.prop65 + d.rsl + d.tan) : "";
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

      {/* Tabs + Date Filters + Search + Table */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-100 p-1 text-xs font-bold">
            {(isTanOnlyUser
              ? (["TAN_CUT"] as const)
              : (["ALL", "PROP65", "RSL", "TAN_CUT"] as const)
            ).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`rounded-lg px-3 py-1.5 transition ${
                  tab === t ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {t === "ALL"
                  ? "Tất cả"
                  : t === "PROP65"
                  ? "Prop 65"
                  : t === "RSL"
                  ? "RSL"
                  : "Cắt liệu (Tân)"}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px]">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Tìm Stock / Collection / Status..."
                className="w-full rounded-xl border border-slate-200 py-1.5 pl-9 pr-3 text-xs"
              />
            </div>
            <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs" title="Từ ngày" />
            <span className="text-xs text-slate-400">→</span>
            <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs" title="Đến ngày" />
            {(q || fromDate || toDate) && (
              <button
                type="button"
                onClick={() => {
                  setQ("");
                  setFromDate("");
                  setToDate("");
                }}
                className="rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-200"
              >
                Xóa lọc
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="px-3 py-2 font-bold">Mã phiếu</th>
                <th className="px-3 py-2 font-bold">Loại</th>
                <th className="px-3 py-2 font-bold">Ngày</th>
                <th className="px-3 py-2 font-bold">SKU / Stock</th>
                <th className="px-3 py-2 font-bold">Collection Name</th>
                <th className="px-3 py-2 font-bold">Cd / Pb</th>
                <th className="px-3 py-2 font-bold">Kết quả</th>
                <th className="px-3 py-2 font-bold">Chi tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    Không có dữ liệu phù hợp.
                  </td>
                </tr>
              ) : (
                filtered.map((t) => {
                  const rsl = t.poNumber === "RSL";
                  const tan = isTanRow(t);
                  return (
                    <tr key={t.id} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-3 py-2 font-mono text-[11px] text-slate-600">{t.reportNo}</td>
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
                      <td className="whitespace-nowrap px-3 py-2 text-slate-600">{formatDateVi(t.cutDate || t.finishedDate || t.testDate)}</td>
                      <td className="whitespace-nowrap px-3 py-2 font-bold text-slate-900">{t.styleCode}</td>
                      <td className="px-3 py-2 text-slate-700">{t.collectionName || t.materialName || "—"}</td>
                      <td className="whitespace-nowrap px-3 py-2 text-[11px] text-slate-600">
                        {t.cdResult || t.pbResult ? `Cd:${t.cdResult || "—"} · Pb:${t.pbResult || "—"}` : "—"}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              t.result === "PASS"
                                ? "bg-emerald-100 text-[#008744]"
                                : t.result === "FAIL"
                                ? "bg-rose-100 text-rose-700"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {t.result === "PENDING" ? "CHỜ" : t.result}
                          </span>
                          {me?.role === "ADMIN" && (
                            <button
                              type="button"
                              onClick={() => deleteRecord(t.id, t.reportNo)}
                              title={`Admin xóa báo cáo ${t.reportNo}`}
                              className="rounded p-1 text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="max-w-[260px] truncate px-3 py-2 text-slate-600" title={t.conditionSummary}>{t.conditionSummary}</td>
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
          <form onSubmit={handleSubmit} className="w-full max-w-lg space-y-3 rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900">Nhập báo cáo Prop 65 / RSL mới</h3>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="mb-1 block font-bold text-slate-600">Loại báo cáo</label>
                <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as "PROP65" | "RSL" })} className="w-full rounded-xl border border-slate-200 px-3 py-2 font-bold">
                  <option value="PROP65">Prop 65</option>
                  <option value="RSL">RSL</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-600">Ngày báo cáo</label>
                <input type="date" value={form.testDate} onChange={(e) => setForm({ ...form, testDate: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
              </div>
              <input required placeholder="SKU / Stock (IN HOA)" value={form.styleCode} onChange={(e) => setForm({ ...form, styleCode: e.target.value.toUpperCase() })} className="rounded-xl border border-slate-200 px-3 py-2 uppercase" />
              <input placeholder="Collection Name" value={form.collectionName} onChange={(e) => setForm({ ...form, collectionName: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2" />
              <div>
                <label className="mb-1 block font-bold text-slate-600">Status</label>
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as "COMPLETE" | "WAITING" | "PASS" | "FAIL" })} className="w-full rounded-xl border border-slate-200 px-3 py-2 font-bold">
                  <option value="COMPLETE">COMPLETE (Đạt)</option>
                  <option value="PASS">PASS</option>
                  <option value="FAIL">FAIL</option>
                  <option value="WAITING">WAITING (Chờ)</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block font-bold text-slate-600">Cd</label>
                  <select value={form.cdResult} onChange={(e) => setForm({ ...form, cdResult: e.target.value as "PASS" | "FAIL" | "N/A" })} className="w-full rounded-xl border border-slate-200 px-2 py-2">
                    <option value="N/A">N/A</option>
                    <option value="PASS">PASS</option>
                    <option value="FAIL">FAIL</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-600">Pb</label>
                  <select value={form.pbResult} onChange={(e) => setForm({ ...form, pbResult: e.target.value as "PASS" | "FAIL" | "N/A" })} className="w-full rounded-xl border border-slate-200 px-2 py-2">
                    <option value="N/A">N/A</option>
                    <option value="PASS">PASS</option>
                    <option value="FAIL">FAIL</option>
                  </select>
                </div>
              </div>
            </div>
            <input placeholder="Ghi chú thêm (nếu có)" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold">Hủy</button>
              <button type="submit" className="rounded-xl bg-[#008744] px-5 py-2 text-xs font-bold text-white hover:bg-[#15803d]">Lưu báo cáo</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
