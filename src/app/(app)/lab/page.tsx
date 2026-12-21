"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, FileSpreadsheet, FlaskConical, Plus, RotateCcw, Users, X } from "lucide-react";
import { formatDateVi, todayYmd } from "@/lib/format";
import {
  LAB_BRAND_LABELS,
  LAB_FACILITY_LABELS,
  LAB_FAILURE_CODES,
  LAB_TEST_TYPE_LABELS,
  TASK_SCOPE_LABELS,
  type LabBrand,
  type LabFacilityCode,
  type LabTaskCategory,
  type LabTestRecord,
  type LabTestType,
  type SafeUser,
} from "@/types/qms";

interface FacilitySummary {
  facility: LabFacilityCode;
  label: string;
  total: number;
  pass: number;
  fail: number;
  passRate: number;
}

interface StaffKpi {
  userId: string;
  fullName: string;
  taskScope?: string;
  title: string;
  totalRecords: number;
  todayRecords: number;
  passCount: number;
  failCount: number;
  totalCut: number;
  totalSku: number;
  reuseCount: number;
  needTestCount: number;
  retestCount: number;
}

function getTemplateKeyForScope(scope?: string): string {
  if (scope === "LAB_TAN_CUT") return "lab-tan";
  if (scope === "LAB_HAI_MERRELL" || scope === "LAB_HANG_CAT_SAUCONY") return "lab-spec";
  if (scope === "LAB_LONG_PROP65") return "lab-long";
  if (scope === "LAB_UYEN_31_SLIP") return "lab-uyen";
  if (scope === "LAB_HIEU_SKU") return "lab-hieu";
  if (scope === "LAB_HA_COMPOUND_34") return "lab-ha";
  return "lab-all";
}

function getCategoryForScope(scope?: string): LabTaskCategory {
  if (scope === "LAB_TAN_CUT") return "CUT_MATERIAL";
  if (scope === "LAB_HAI_MERRELL" || scope === "LAB_HANG_CAT_SAUCONY") return "SPEC_REVIEW";
  if (scope === "LAB_LONG_PROP65") return "PROP65_32";
  if (scope === "LAB_UYEN_31_SLIP") return "LAB31_SLIP";
  if (scope === "LAB_HIEU_SKU") return "TEST_EXECUTION";
  if (scope === "LAB_HA_COMPOUND_34") return "COMPOUND_34";
  return "STANDARD_TEST";
}

export default function LabPage() {
  const [me, setMe] = useState<SafeUser | null>(null);
  const [items, setItems] = useState<LabTestRecord[]>([]);
  const [facilities, setFacilities] = useState<FacilitySummary[]>([]);
  const [staffKpis, setStaffKpis] = useState<StaffKpi[]>([]);
  const [pendingRetests, setPendingRetests] = useState<LabTestRecord[]>([]);
  const [canSeeAllLab, setCanSeeAllLab] = useState(false);
  const [selectedFac, setSelectedFac] = useState("ALL");
  const [modalOpen, setModalOpen] = useState(false);
  const [retestTarget, setRetestTarget] = useState<LabTestRecord | null>(null);
  const [msg, setMsg] = useState("");

  const [form, setForm] = useState({
    testDate: todayYmd(),
    facility: "LAB_31" as LabFacilityCode,
    testType: "PHYSICAL" as LabTestType,
    taskCategory: "STANDARD_TEST" as LabTaskCategory,
    brand: "MERRELL" as LabBrand,
    materialName: "",
    specDecision: "NEED_TEST" as "NEED_TEST" | "REUSE",
    cdResult: "PASS" as "PASS" | "FAIL",
    pbResult: "PASS" as "PASS" | "FAIL",
    slipResult: "PASS" as "PASS" | "FAIL",
    resultOverride: "PASS" as "PASS" | "FAIL",
    skuCount: 1,
    cutQty: 1,
    testedByName: "Bùi Văn Hiệu",
    attachmentName: "",
    styleCode: "",
    colorway: "STD",
    poNumber: "",
    samplesTested: 1,
    samplesFailed: 0,
    conditionSummary: "",
  });

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        const u = d.user as SafeUser | null;
        setMe(u);
        if (u?.taskScope) {
          const cat = getCategoryForScope(u.taskScope);
          setForm((prev) => ({
            ...prev,
            taskCategory: cat,
            facility:
              u.taskScope === "LAB_LONG_PROP65"
                ? "LAB_32"
                : u.taskScope === "LAB_UYEN_31_SLIP" || u.taskScope === "LAB_HA_COMPOUND_34"
                ? "LAB_31"
                : "LAB_T2_TECH",
            testType:
              u.taskScope === "LAB_LONG_PROP65"
                ? "SAFETY"
                : u.taskScope === "LAB_HA_COMPOUND_34"
                ? "BONDING"
                : "PHYSICAL",
            brand: u.taskScope === "LAB_HANG_CAT_SAUCONY" ? "CAT" : "MERRELL",
          }));
        }
      })
      .catch(() => {});
  }, []);

  const load = useCallback(async () => {
    const res = await fetch(`/api/lab?facility=${selectedFac}`);
    if (res.ok) {
      const json = await res.json();
      setItems(json.items || []);
      setFacilities(json.facilities || []);
      setStaffKpis(json.staffKpis || []);
      setPendingRetests(json.pendingRetests || []);
      setCanSeeAllLab(Boolean(json.canSeeAllLab));
    }
  }, [selectedFac]);

  useEffect(() => {
    load();
  }, [load]);

  const openRetest = (rec: LabTestRecord) => {
    setRetestTarget(rec);
    setForm((prev) => ({
      ...prev,
      testDate: todayYmd(),
      facility: rec.facility,
      testType: rec.testType,
      taskCategory: rec.taskCategory || getCategoryForScope(me?.taskScope),
      brand: rec.brand || "MERRELL",
      materialName: rec.materialName || "",
      styleCode: rec.styleCode,
      colorway: rec.colorway,
      poNumber: rec.poNumber,
      cdResult: "PASS",
      pbResult: "PASS",
      slipResult: "PASS",
      resultOverride: "PASS",
      samplesTested: rec.samplesTested,
      samplesFailed: 0,
      conditionSummary: `Retest lần ${(rec.retestRound || 1) + 1} cho phiếu ${rec.reportNo}`,
    }));
    setModalOpen(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    const res = await fetch("/api/lab", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        parentTestId: retestTarget?.id || null,
        styleCode: form.styleCode.trim() || `${form.brand}-MAT`,
        poNumber: form.poNumber.trim() || "INTERNAL",
        attachmentName: form.attachmentName.trim() || null,
        specDecision: form.taskCategory === "SPEC_REVIEW" ? form.specDecision : null,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setMsg(json.error || "Không thể lưu báo cáo LAB.");
      return;
    }
    setModalOpen(false);
    setRetestTarget(null);
    setMsg(`Đã lưu báo cáo ${json.item.reportNo} (${json.item.result}) — Tự động cộng KPI hằng ngày!`);
    load();
  };

  const scope = me?.taskScope;
  const isDirector = me?.role === "DIRECTOR";
  const isCut = form.taskCategory === "CUT_MATERIAL";
  const isSpec = form.taskCategory === "SPEC_REVIEW";
  const isProp65 = form.taskCategory === "PROP65_32";
  const isSlip = form.taskCategory === "LAB31_SLIP";
  const isSku = form.taskCategory === "TEST_EXECUTION";
  const isCompound = form.taskCategory === "COMPOUND_34";
  const templateKey = getTemplateKeyForScope(scope);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display flex items-center gap-2 text-2xl font-bold text-[#0f172a]">
            <FlaskConical className="h-6 w-6 text-[#008744]" />
            {canSeeAllLab ? "Quản lý Hệ thống LAB Testing (4 Phòng LAB)" : "Không gian Làm việc LAB Cá nhân"}
          </h1>
          <p className="text-sm text-[#475569]">
            {scope ? TASK_SCOPE_LABELS[scope] : "Lab Mẫu 3.1 Testing · Lab Mẫu 3.2 Testing · Lab T2 Công nghệ · Lab T3–T4 Sản xuất"}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href={`/api/export/tracking-template?type=${templateKey}`}
            className="touch-target inline-flex items-center gap-2 rounded-xl border border-[#008744]/30 bg-[#ecfdf5] px-4 text-xs font-bold text-[#065f46] hover:bg-[#d1fae5]"
          >
            <FileSpreadsheet className="h-4 w-4 text-[#008744]" /> Tải mẫu Excel Tracking
          </a>
          {!isDirector && (
            <button
              onClick={() => {
                setRetestTarget(null);
                setModalOpen(true);
              }}
              className="touch-target inline-flex items-center gap-2 rounded-xl bg-[#008744] px-4 text-xs font-bold text-white hover:bg-[#15803d]"
            >
              <Plus className="h-4 w-4" /> Nhập Tracking hôm nay
            </button>
          )}
        </div>
      </div>

      {msg && (
        <div className="flex items-center gap-2 rounded-xl border border-[#008744]/25 bg-[#ecfdf5] px-4 py-2.5 text-xs font-semibold text-[#065f46]">
          <CheckCircle2 className="h-4 w-4 text-[#008744]" /> {msg}
        </div>
      )}

      {/* 4 Facility Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {facilities.map((f) => (
          <button
            key={f.facility}
            onClick={() => setSelectedFac((cur) => (cur === f.facility ? "ALL" : f.facility))}
            className={`rounded-2xl border p-4 text-left transition ${
              selectedFac === f.facility
                ? "border-[#008744] bg-[#ecfdf5] ring-2 ring-[#008744]/20"
                : "border-[#e2e8f0] bg-white hover:border-[#008744]/40"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#0f172a]">{f.label}</span>
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${f.fail === 0 ? "bg-[#ecfdf5] text-[#065f46]" : "bg-[#fef2f2] text-[#991b1b]"}`}>
                {f.passRate}% PASS
              </span>
            </div>
            <div className="mt-2.5 flex items-baseline gap-3 text-xs text-[#475569]">
              <span>Tổng: <b className="text-base text-[#0f172a]">{f.total}</b></span>
              <span className="text-[#008744]">PASS: <b>{f.pass}</b></span>
              <span className="text-[#dc2626]">FAIL: <b>{f.fail}</b></span>
            </div>
          </button>
        ))}
      </div>

      {/* Pending Retest Queue */}
      {pendingRetests.length > 0 && (
        <div className="rounded-2xl border border-rose-200 bg-[#fef2f2]/80 p-4">
          <div className="mb-2 flex items-center gap-2 text-xs font-extrabold text-[#991b1b] uppercase">
            <RotateCcw className="h-4 w-4" /> Danh sách cần RETEST đến khi ĐẠT ({pendingRetests.length})
          </div>
          <div className="flex flex-wrap gap-2">
            {pendingRetests.map((r) => (
              <div key={r.id} className="flex items-center gap-3 rounded-xl bg-white px-3.5 py-2 text-xs shadow-xs ring-1 ring-rose-200">
                <div>
                  <b className="text-[#0f172a]">{r.reportNo}</b> · {r.styleCode} ({r.brand || "LAB"})
                  <div className="text-[10px] text-slate-500">Lần {r.retestRound || 1} FAIL — {r.conditionSummary}</div>
                </div>
                {!isDirector && (r.createdBy === me?.id || me?.role === "ADMIN" || me?.role === "LAB_MANAGER") && (
                  <button
                    onClick={() => openRetest(r)}
                    className="rounded-lg bg-[#ea580c] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#c2410c]"
                  >
                    Retest ngay
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Daily LAB Staff KPI Summary (auto-counted with cross-credit for Hiệu!) */}
      <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-xs">
        <h2 className="font-display mb-3 flex items-center gap-2 text-sm font-bold text-[#0f172a]">
          <Users className="h-4 w-4 text-[#008744]" /> KPI Công việc Hàng ngày — Phòng LAB (Tự động cộng liên phòng)
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="bg-[#f8fafc] font-bold text-[#475569]">
              <tr>
                <th className="px-3 py-2">Nhân sự</th>
                <th className="px-3 py-2">Phạm vi công việc</th>
                <th className="px-3 py-2 text-right">Hôm nay</th>
                <th className="px-3 py-2 text-right">Tổng phiếu</th>
                <th className="px-3 py-2 text-right">SL cắt / SKU</th>
                <th className="px-3 py-2 text-right">Spec (Test/Dùng lại)</th>
                <th className="px-3 py-2 text-right">PASS / FAIL / Retest</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {staffKpis.map((k) => (
                <tr key={k.userId}>
                  <td className="px-3 py-2 font-bold text-[#0f172a]">{k.fullName}</td>
                  <td className="px-3 py-2 text-[#475569]">{k.title}</td>
                  <td className="px-3 py-2 text-right font-extrabold text-[#008744] tabular-nums">{k.todayRecords}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{k.totalRecords}</td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {k.totalCut > 0 ? `${k.totalCut} liệu` : k.totalSku > 0 ? `${k.totalSku} SKU` : "—"}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {k.needTestCount + k.reuseCount > 0 ? `${k.needTestCount} / ${k.reuseCount}` : "—"}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    <span className="text-[#008744] font-bold">{k.passCount}</span> /{" "}
                    <span className="text-[#dc2626] font-bold">{k.failCount}</span> /{" "}
                    <span className="text-[#ea580c] font-bold">{k.retestCount}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Records Table */}
      <div className="overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-left text-xs">
            <thead className="bg-[#f8fafc] font-bold text-[#475569] uppercase">
              <tr>
                <th className="px-4 py-3">Mã BC / Lần</th>
                <th className="px-4 py-3">Ngày</th>
                <th className="px-4 py-3">Phòng LAB / Hãng</th>
                <th className="px-4 py-3">Mã giày / Vật tư</th>
                <th className="px-4 py-3">Kết quả &amp; Chi tiết</th>
                <th className="px-4 py-3 text-center">Kết luận</th>
                <th className="px-4 py-3">Người thực hiện</th>
                <th className="px-4 py-3 text-center">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <b className="text-[#0f172a]">{t.reportNo}</b>
                    {(t.retestRound || 1) > 1 && (
                      <div className="text-[10px] font-bold text-[#ea580c]">Retest lần {t.retestRound}</div>
                    )}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">{formatDateVi(t.testDate)}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-[#008744]">{LAB_FACILITY_LABELS[t.facility]}</div>
                    <div className="text-[10px] font-bold text-[#475569]">{t.brand || "TBS"} · {LAB_TEST_TYPE_LABELS[t.testType]}</div>
                  </td>
                  <td className="px-4 py-3">
                    <b>{t.styleCode}</b>
                    {t.materialName && <div className="text-[11px] text-[#475569]">{t.materialName}</div>}
                    {t.attachmentName && <div className="text-[10px] font-semibold text-blue-700">📎 {t.attachmentName}</div>}
                  </td>
                  <td className="max-w-xs px-4 py-3">
                    {t.conditionSummary}
                    {t.testedByName && (
                      <div className="text-[10px] font-semibold text-[#065f46]">Người test SKU: {t.testedByName}</div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${t.result === "PASS" ? "bg-[#ecfdf5] text-[#065f46]" : "bg-[#fef2f2] text-[#991b1b]"}`}>
                      {t.specDecision === "REUSE" ? "DÙNG LẠI" : t.result}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-medium text-[#475569]">{t.testerName}</td>
                  <td className="px-4 py-3 text-center">
                    {t.result === "FAIL" && !t.isFinalPass && !isDirector && (t.createdBy === me?.id || me?.role === "ADMIN" || me?.role === "LAB_MANAGER") ? (
                      <button
                        onClick={() => openRetest(t)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#ea580c] px-2.5 py-1 text-[10px] font-bold text-white"
                      >
                        <RotateCcw className="h-3 w-3" /> Retest
                      </button>
                    ) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <form onSubmit={handleCreate} className="w-full max-w-lg space-y-3 rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">
                {retestTarget ? `Retest lần ${(retestTarget.retestRound || 1) + 1} (${retestTarget.reportNo})` : "Nhập Tracking LAB cá nhân"}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)}><X className="h-5 w-5 text-slate-400" /></button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input type="date" required value={form.testDate} onChange={(e) => setForm({ ...form, testDate: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              <select
                value={form.brand}
                onChange={(e) => setForm({ ...form, brand: e.target.value as LabBrand })}
                disabled={scope === "LAB_HAI_MERRELL"}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold disabled:bg-slate-50"
              >
                {scope === "LAB_HANG_CAT_SAUCONY" ? (
                  <>
                    <option value="CAT">CAT</option>
                    <option value="SAUCONY">Saucony</option>
                  </>
                ) : (
                  Object.entries(LAB_BRAND_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)
                )}
              </select>

              <input
                required={isCut || isSpec || isSku}
                placeholder="Vật tư (Da / PU / Mesh / Chỉ / Đế...)"
                value={form.materialName}
                onChange={(e) => setForm({ ...form, materialName: e.target.value })}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                placeholder="Mã giày / SKU (tùy chọn với cắt liệu)"
                value={form.styleCode}
                onChange={(e) => setForm({ ...form, styleCode: e.target.value })}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm uppercase"
              />

              {isCut && (
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-500">Số lượng liệu đã cắt hôm nay</label>
                  <input type="number" min={1} value={form.cutQty} onChange={(e) => setForm({ ...form, cutQty: Number(e.target.value) })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold" />
                </div>
              )}

              {isSku && (
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-500">Số SKU đã test hôm nay</label>
                  <input type="number" min={1} value={form.skuCount} onChange={(e) => setForm({ ...form, skuCount: Number(e.target.value) })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold" />
                </div>
              )}

              {isSpec && (
                <select value={form.specDecision} onChange={(e) => setForm({ ...form, specDecision: e.target.value as "NEED_TEST" | "REUSE" })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold">
                  <option value="NEED_TEST">Cần Test mới</option>
                  <option value="REUSE">Đã Test — Dùng lại (REUSE)</option>
                </select>
              )}

              {isProp65 && (
                <>
                  <select value={form.cdResult} onChange={(e) => setForm({ ...form, cdResult: e.target.value as "PASS" | "FAIL" })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold">
                    <option value="PASS">Cd (Cadmium): PASS</option>
                    <option value="FAIL">Cd (Cadmium): FAIL (Cần Retest)</option>
                  </select>
                  <select value={form.pbResult} onChange={(e) => setForm({ ...form, pbResult: e.target.value as "PASS" | "FAIL" })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold">
                    <option value="PASS">Pb (Lead): PASS</option>
                    <option value="FAIL">Pb (Lead): FAIL (Cần Retest)</option>
                  </select>
                </>
              )}

              {isSlip && (
                <select value={form.slipResult} onChange={(e) => setForm({ ...form, slipResult: e.target.value as "PASS" | "FAIL" })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold">
                  <option value="PASS">3.1 &amp; Slip Test: PASS</option>
                  <option value="FAIL">3.1 &amp; Slip Test: FAIL (Cần Retest)</option>
                </select>
              )}

              {isCompound && (
                <>
                  <select value={form.facility} onChange={(e) => setForm({ ...form, facility: e.target.value as LabFacilityCode })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold">
                    <option value="LAB_31">Compounds 3.1</option>
                    <option value="LAB_T34_PROD">Đế nhập kho 3.4</option>
                  </select>
                  <select value={form.resultOverride} onChange={(e) => setForm({ ...form, resultOverride: e.target.value as "PASS" | "FAIL" })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold">
                    <option value="PASS">Kết quả: PASS</option>
                    <option value="FAIL">Kết quả: FAIL (Cần Retest)</option>
                  </select>
                  <input placeholder="Tên file báo cáo / biên bản đính kèm" value={form.attachmentName} onChange={(e) => setForm({ ...form, attachmentName: e.target.value })} className="sm:col-span-2 rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                </>
              )}

              {(isProp65 || isSlip || isCompound) && (
                <input
                  placeholder="Người test mẫu (Tự cộng KPI cho anh Hiệu)"
                  value={form.testedByName}
                  onChange={(e) => setForm({ ...form, testedByName: e.target.value })}
                  className="sm:col-span-2 rounded-xl border border-[#008744]/30 bg-[#ecfdf5]/40 px-3 py-2 text-sm font-semibold"
                />
              )}
            </div>
            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold text-slate-500">Chọn nhanh mã lỗi LAB chuẩn (WTM / ST / WH — 35 mã)</label>
              <select
                value=""
                onChange={(e) => {
                  const v = e.target.value;
                  if (!v) return;
                  setForm((prev) => ({
                    ...prev,
                    conditionSummary: prev.conditionSummary ? `${prev.conditionSummary}; ${v}` : v,
                  }));
                }}
                className="w-full rounded-xl border border-slate-200 bg-[#f8fafc] px-3 py-2 text-xs font-medium"
              >
                <option value="">-- Chọn mã lỗi để chèn nhanh vào mô tả --</option>
                {LAB_FAILURE_CODES.map((c) => (
                  <option key={c.code} value={`${c.code}: ${c.name}`}>
                    {c.code} — {c.name}
                  </option>
                ))}
              </select>
            </div>
            <textarea rows={2} placeholder="Ghi chú nhanh / Giá trị đo thực tế (VD: WTM30 L:3.2 STD:4.5)..." value={form.conditionSummary} onChange={(e) => setForm({ ...form, conditionSummary: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold">Hủy</button>
              <button type="submit" className="rounded-xl bg-[#008744] px-5 py-2 text-xs font-bold text-white">
                {retestTarget ? "Lưu kết quả Retest" : "Lưu Tracking"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
