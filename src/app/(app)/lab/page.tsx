"use client";

import { useCallback, useEffect, useState } from "react";
import { FlaskConical, Plus, X } from "lucide-react";
import { formatDateVi, todayYmd } from "@/lib/format";
import {
  LAB_FACILITY_LABELS,
  LAB_TEST_TYPE_LABELS,
  type LabFacilityCode,
  type LabTestRecord,
  type LabTestType,
} from "@/types/qms";

interface FacilitySummary {
  facility: LabFacilityCode;
  label: string;
  total: number;
  pass: number;
  fail: number;
  passRate: number;
}

export default function LabPage() {
  const [items, setItems] = useState<LabTestRecord[]>([]);
  const [facilities, setFacilities] = useState<FacilitySummary[]>([]);
  const [selectedFac, setSelectedFac] = useState("ALL");
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    testDate: todayYmd(),
    facility: "LAB_32" as LabFacilityCode,
    testType: "BONDING" as LabTestType,
    styleCode: "TBS-RUN-2601",
    colorway: "BLK",
    poNumber: "",
    samplesTested: 10,
    samplesFailed: 0,
    conditionSummary: "",
  });

  const load = useCallback(async () => {
    const res = await fetch(`/api/lab?facility=${selectedFac}`);
    if (res.ok) {
      const json = await res.json();
      setItems(json.items || []);
      setFacilities(json.facilities || []);
    }
  }, [selectedFac]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/lab", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      setModalOpen(false);
      setForm({ testDate: todayYmd(), facility: "LAB_32", testType: "BONDING", styleCode: "", colorway: "BLK", poNumber: "", samplesTested: 10, samplesFailed: 0, conditionSummary: "" });
      load();
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display flex items-center gap-2 text-2xl font-bold text-[#0f172a]">
            <FlaskConical className="h-6 w-6 text-[#008744]" /> Quản lý Hệ thống LAB Testing (4 Phòng LAB)
          </h1>
          <p className="text-sm text-[#475569]">
            Lab Mẫu 3.1 Testing · Lab Mẫu 3.2 Testing · Lab T2 Công nghệ · Lab T3–T4 Sản xuất (Bonding, Physical & Safety Test)
          </p>
        </div>
        <button onClick={() => setModalOpen(true)} className="touch-target inline-flex items-center gap-2 rounded-xl bg-[#008744] px-4 text-xs font-bold text-white hover:bg-[#15803d]">
          <Plus className="h-4 w-4" /> Gửi báo cáo LAB
        </button>
      </div>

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

      <div className="overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-xs">
            <thead className="bg-[#f8fafc] font-bold text-[#475569] uppercase">
              <tr>
                <th className="px-4 py-3">Mã BC</th>
                <th className="px-4 py-3">Ngày</th>
                <th className="px-4 py-3">Phòng LAB</th>
                <th className="px-4 py-3">Loại test</th>
                <th className="px-4 py-3">Mã giày / Màu / P/O</th>
                <th className="px-4 py-3">Kết quả & Tình trạng</th>
                <th className="px-4 py-3 text-center">Kết luận</th>
                <th className="px-4 py-3">Kỹ thuật viên</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-bold text-[#0f172a]">{t.reportNo}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{formatDateVi(t.testDate)}</td>
                  <td className="px-4 py-3 font-semibold text-[#008744]">{LAB_FACILITY_LABELS[t.facility]}</td>
                  <td className="px-4 py-3">{LAB_TEST_TYPE_LABELS[t.testType]}</td>
                  <td className="px-4 py-3"><b>{t.styleCode}</b> ({t.colorway})<div className="text-[11px] text-slate-500">P/O: {t.poNumber}</div></td>
                  <td className="max-w-xs px-4 py-3">{t.conditionSummary}<div className="text-[11px] text-slate-400">Mẫu fail: {t.samplesFailed}/{t.samplesTested}</div></td>
                  <td className="px-4 py-3 text-center">
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${t.result === "PASS" ? "bg-[#ecfdf5] text-[#065f46]" : "bg-[#fef2f2] text-[#991b1b]"}`}>
                      {t.result}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-medium text-[#475569]">{t.testerName}</td>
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
              <h3 className="font-display text-base font-bold">Gửi Báo cáo Kiểm nghiệm LAB</h3>
              <button type="button" onClick={() => setModalOpen(false)}><X className="h-5 w-5 text-slate-400" /></button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input type="date" required value={form.testDate} onChange={(e) => setForm({ ...form, testDate: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              <select value={form.facility} onChange={(e) => setForm({ ...form, facility: e.target.value as LabFacilityCode })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold">
                {Object.entries(LAB_FACILITY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <select value={form.testType} onChange={(e) => setForm({ ...form, testType: e.target.value as LabTestType })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm">
                {Object.entries(LAB_TEST_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <input required placeholder="Mã giày (Style)" value={form.styleCode} onChange={(e) => setForm({ ...form, styleCode: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm uppercase" />
              <input placeholder="Màu (Colorway)" value={form.colorway} onChange={(e) => setForm({ ...form, colorway: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm uppercase" />
              <input required placeholder="Số P/O / SO" value={form.poNumber} onChange={(e) => setForm({ ...form, poNumber: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm uppercase" />
              <input required type="number" min={1} placeholder="Số mẫu test" value={form.samplesTested} onChange={(e) => setForm({ ...form, samplesTested: Number(e.target.value) })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              <input required type="number" min={0} placeholder="Số mẫu FAIL" value={form.samplesFailed} onChange={(e) => setForm({ ...form, samplesFailed: Number(e.target.value) })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            </div>
            <textarea required rows={2} placeholder="Kết quả đo / Tình trạng mẫu (VD: 2.4 N/mm < 3.0 N/mm tách keo eo trong)..." value={form.conditionSummary} onChange={(e) => setForm({ ...form, conditionSummary: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold">Hủy</button>
              <button type="submit" className="rounded-xl bg-[#008744] px-5 py-2 text-xs font-bold text-white">Gửi báo cáo LAB</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
