"use client";

import { useEffect, useMemo, useState } from "react";
import { Camera, CheckCircle2, Minus, Play, Plus, Save, ShieldAlert, Target, Trash2, XCircle } from "lucide-react";
import { CameraCaptureModal } from "@/components/CameraCaptureModal";
import { calculateAqlPlan, evaluateCfaResult } from "@/lib/aql-calculator";
import { todayYmd } from "@/lib/format";
import type { CfaMethod, CfaOrderType, EvidencePhoto, LoggedDefect, MasterDataBundle, SafeUser, StyleCriticalPoint } from "@/types/qms";

export default function CfaAuditPage() {
  const [user, setUser] = useState<SafeUser | null>(null);
  const [master, setMaster] = useState<MasterDataBundle | null>(null);

  const [started, setStarted] = useState(false);
  const [inspectionDate, setInspectionDate] = useState(todayYmd());
  const [poNumber, setPoNumber] = useState("PO-EU-9200");
  const [soNumber, setSoNumber] = useState("SO26-1120");
  const [styleCode, setStyleCode] = useState("TBS-RUN-2601");
  const [customerName, setCustomerName] = useState("Decathlon EU");
  const [lotSize, setLotSize] = useState(500);
  const [method, setMethod] = useState<CfaMethod>("AQL");
  const [orderType, setOrderType] = useState<CfaOrderType>("NORMAL");
  const [aqlMajor, setAqlMajor] = useState(2.5);

  const [defectsMap, setDefectsMap] = useState<Record<string, LoggedDefect>>({});
  const [photos, setPhotos] = useState<EvidencePhoto[]>([]);
  const [notes, setNotes] = useState("");
  const [criticalPoints, setCriticalPoints] = useState<StyleCriticalPoint[]>([]);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setUser(d.user)).catch(() => {});
    fetch("/api/master").then((r) => r.json()).then(setMaster).catch(() => {});
  }, []);

  useEffect(() => {
    if (styleCode.trim().length < 3) return;
    fetch(`/api/critical-points?styleCode=${encodeURIComponent(styleCode.trim())}&exact=true`)
      .then((r) => r.json())
      .then((d) => setCriticalPoints(d.items || []))
      .catch(() => {});
  }, [styleCode]);

  const plan = useMemo(
    () => calculateAqlPlan({ lotSize, method, orderType, aqlMajor }),
    [lotSize, method, orderType, aqlMajor]
  );

  const defectList = useMemo(() => Object.values(defectsMap).filter((d) => d.qty > 0), [defectsMap]);
  const criticalCount = defectList.filter((d) => d.severity === "CRITICAL").reduce((s, d) => s + d.qty, 0);
  const majorCount = defectList.filter((d) => d.severity === "MAJOR").reduce((s, d) => s + d.qty, 0);
  const minorCount = defectList.filter((d) => d.severity === "MINOR").reduce((s, d) => s + d.qty, 0);

  const verdict = useMemo(
    () =>
      evaluateCfaResult({
        criticalCount,
        majorCount,
        minorCount,
        criticalAc: plan.criticalAc,
        majorAc: plan.majorAc,
        minorAc: plan.minorAc,
      }),
    [criticalCount, majorCount, minorCount, plan]
  );

  const photoRequired = (criticalCount > 0 || majorCount > 0 || verdict.result === "FAIL") && photos.length === 0;

  const adjustDefect = (id: string, delta: number) => {
    const def = master?.defectCodes.find((d) => d.id === id);
    if (!def) return;
    setDefectsMap((prev) => {
      const cur = prev[id] || { defectCodeId: def.id, code: def.code, name: def.name, severity: def.defaultSeverity, qty: 0 };
      return { ...prev, [id]: { ...cur, qty: Math.max(0, cur.qty + delta) } };
    });
  };

  const handleSave = async () => {
    setToast(null);
    if (photoRequired) {
      setToast({ type: "err", msg: "Bắt buộc chụp ít nhất 1 ảnh minh chứng khi có lỗi Nặng/Nghiêm trọng hoặc kết quả FAIL." });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/inspections/cfa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientUuid: `cfa_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          inspectionDate,
          poNumber,
          soNumber,
          styleCode,
          customerName,
          lotSize,
          inspectionMethod: method,
          orderType,
          aqlMajor,
          notes,
          defects: defectList,
          photos,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setToast({ type: "err", msg: json.error || "Lưu phiếu CFA thất bại" });
        return;
      }
      setToast({ type: "ok", msg: `Đã lưu phiếu CFA ${json.record.docNo} — Kết luận: ${json.record.result}` });
      setDefectsMap({});
      setPhotos([]);
      setNotes("");
      setStarted(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-slate-900">
          <CheckCircle2 className="h-6 w-6 text-blue-600" /> CFA Kiểm hàng (Chuẩn AQL — ISO 2859-1)
        </h1>
        <p className="text-sm text-slate-500">
          Tự động tra Code Letter, số đôi rút kiểm, Ac/Re và tự kết luận PASS / FAIL (hỗ trợ đơn Đặc biệt nhân đôi mẫu)
        </p>
      </div>

      {toast && (
        <div className={`rounded-2xl border px-4 py-3 text-sm font-semibold ${toast.type === "ok" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-800"}`}>
          {toast.msg}
        </div>
      )}

      {/* AQL Configuration */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Ngày kiểm</label>
            <input type="date" value={inspectionDate} onChange={(e) => setInspectionDate(e.target.value)} disabled={started} className="touch-target w-full rounded-xl border border-slate-200 px-3 text-sm disabled:bg-slate-50" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Số P/O</label>
            <input value={poNumber} onChange={(e) => setPoNumber(e.target.value)} disabled={started} className="touch-target w-full rounded-xl border border-slate-200 px-3 text-sm font-semibold uppercase disabled:bg-slate-50" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Mã giày (Style)</label>
            <input value={styleCode} onChange={(e) => setStyleCode(e.target.value)} disabled={started} className="touch-target w-full rounded-xl border border-slate-200 px-3 text-sm font-semibold uppercase disabled:bg-slate-50" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Khách hàng</label>
            <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} disabled={started} className="touch-target w-full rounded-xl border border-slate-200 px-3 text-sm disabled:bg-slate-50" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Số đôi của lô (Lot Size)</label>
            <input type="number" min={2} value={lotSize} onChange={(e) => setLotSize(Math.max(2, Number(e.target.value) || 2))} disabled={started} className="touch-target w-full rounded-xl border border-slate-200 px-3 text-sm font-bold disabled:bg-slate-50" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Hình thức kiểm</label>
            <select value={method} onChange={(e) => setMethod(e.target.value as CfaMethod)} disabled={started} className="touch-target w-full rounded-xl border border-slate-200 px-3 text-sm font-semibold disabled:bg-slate-50">
              <option value="AQL">Kiểm mẫu theo bảng AQL</option>
              <option value="FULL_100">Kiểm 100% toàn lô</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Loại đơn hàng</label>
            <select value={orderType} onChange={(e) => setOrderType(e.target.value as CfaOrderType)} disabled={started} className="touch-target w-full rounded-xl border border-slate-200 px-3 text-sm font-semibold disabled:bg-slate-50">
              <option value="NORMAL">Thường (Normal)</option>
              <option value="SPECIAL_DOUBLE">Đặc biệt (Nhân đôi mẫu kiểm)</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Mức AQL Major</label>
            <select value={aqlMajor} onChange={(e) => setAqlMajor(Number(e.target.value))} disabled={started || method === "FULL_100"} className="touch-target w-full rounded-xl border border-slate-200 px-3 text-sm font-semibold disabled:bg-slate-50">
              <option value={2.5}>AQL 2.5 (Chuẩn ngành giày)</option>
              <option value={1.5}>AQL 1.5 (Khách hàng nghiêm ngặt)</option>
            </select>
          </div>
        </div>

        {/* Auto-calculated AQL Result Box */}
        <div className="mt-5 grid gap-3 rounded-2xl bg-gradient-to-r from-[#008744] to-[#15803d] p-4 text-white shadow-md sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <div className="text-[11px] text-[#ecfdf5]">Code Letter</div>
            <div className="text-2xl font-black text-white">{plan.codeLetter}</div>
          </div>
          <div>
            <div className="text-[11px] text-[#ecfdf5]">Số đôi phải rút kiểm</div>
            <div className="text-2xl font-black text-[#fef3c7]">{plan.sampleSize} đôi</div>
          </div>
          <div>
            <div className="text-[11px] text-rose-200">Critical (AQL 0.0)</div>
            <div className="text-lg font-extrabold">Ac {plan.criticalAc} / Re {plan.criticalRe}</div>
          </div>
          <div>
            <div className="text-[11px] text-amber-200">Major (AQL {plan.aqlMajor})</div>
            <div className="text-lg font-extrabold">Ac {plan.majorAc} / Re {plan.majorRe}</div>
          </div>
          <div>
            <div className="text-[11px] text-slate-300">Minor (AQL {plan.aqlMinor})</div>
            <div className="text-lg font-extrabold">Ac {plan.minorAc} / Re {plan.minorRe}</div>
          </div>
        </div>
        <p className="mt-2 text-xs text-slate-500">{plan.note}</p>

        {criticalPoints.length > 0 && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <div className="flex items-center gap-1.5 font-bold">
              <Target className="h-4 w-4 text-amber-600" /> Trọng điểm mã giày {styleCode.toUpperCase()}:
            </div>
            <ul className="mt-1 space-y-0.5">
              {criticalPoints.map((c) => <li key={c.id}>• <b>{c.title}</b> — {c.checkMethod || c.description}</li>)}
            </ul>
          </div>
        )}

        <div className="mt-4 border-t border-slate-100 pt-4">
          {!started ? (
            <button
              type="button"
              onClick={() => setStarted(true)}
              className="touch-target inline-flex items-center gap-2 rounded-xl bg-[#008744] px-6 text-sm font-bold text-white shadow-lg shadow-[#008744]/25 hover:bg-[#15803d]"
            >
              <Play className="h-4 w-4" /> Bắt đầu kiểm hàng ({plan.sampleSize} đôi)
            </button>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-emerald-700">Đang kiểm P/O {poNumber.toUpperCase()} — {plan.sampleSize} đôi rút mẫu</span>
              <button onClick={() => setStarted(false)} className="text-xs font-semibold text-slate-500 underline">Chỉnh lại thông số lô</button>
            </div>
          )}
        </div>
      </div>

      {/* Audit Defects Entry */}
      {started && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3 lg:col-span-8">
            {master?.defectCodes.filter((d) => d.isActive).map((def) => {
              const qty = defectsMap[def.id]?.qty || 0;
              return (
                <div key={def.id} className={`rounded-2xl border bg-white p-3.5 ${qty > 0 ? "border-rose-300 ring-2 ring-rose-100" : "border-slate-200"}`}>
                  <div className="flex items-center justify-between">
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold">{def.code}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      def.defaultSeverity === "CRITICAL" ? "bg-rose-600 text-white" : def.defaultSeverity === "MAJOR" ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-600"
                    }`}>
                      {def.defaultSeverity}
                    </span>
                  </div>
                  <div className="mt-1.5 text-sm font-semibold text-slate-900">{def.name}</div>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-lg font-extrabold text-rose-600 tabular-nums">{qty}</span>
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => adjustDefect(def.id, -1)} className="touch-target flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200">
                        <Minus className="h-4 w-4" />
                      </button>
                      <button type="button" onClick={() => adjustDefect(def.id, 1)} className="touch-target flex h-10 w-14 items-center justify-center rounded-xl bg-rose-600 text-sm font-bold text-white">
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="lg:col-span-4">
            <div className="sticky top-20 space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className={`rounded-2xl p-4 text-center ${verdict.result === "PASS" ? "bg-emerald-50 ring-1 ring-emerald-200" : "bg-rose-50 ring-1 ring-rose-200"}`}>
                <div className="text-xs font-bold uppercase text-slate-600">Kết luận tự động</div>
                <div className={`mt-1 flex items-center justify-center gap-2 text-3xl font-black ${verdict.result === "PASS" ? "text-emerald-700" : "text-rose-700"}`}>
                  {verdict.result === "PASS" ? <CheckCircle2 className="h-7 w-7" /> : <XCircle className="h-7 w-7" />}
                  {verdict.result}
                </div>
                {verdict.reasons.length > 0 && (
                  <p className="mt-1.5 text-xs font-medium text-rose-700">{verdict.reasons.join(" ")}</p>
                )}
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-2">
                  <span>Critical (Ac={plan.criticalAc})</span>
                  <b className={criticalCount > plan.criticalAc ? "text-rose-600" : "text-slate-900"}>{criticalCount}</b>
                </div>
                <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-2">
                  <span>Major (Ac={plan.majorAc})</span>
                  <b className={majorCount > plan.majorAc ? "text-rose-600" : "text-slate-900"}>{majorCount}</b>
                </div>
                <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-2">
                  <span>Minor (Ac={plan.minorAc})</span>
                  <b className={minorCount > plan.minorAc ? "text-rose-600" : "text-slate-900"}>{minorCount}</b>
                </div>
              </div>

              {photoRequired && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                  Bắt buộc chụp ảnh minh chứng vì có lỗi Nặng / Nghiêm trọng hoặc kết quả FAIL.
                </div>
              )}

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-bold">Ảnh minh chứng ({photos.length})</span>
                  <button type="button" onClick={() => setCameraOpen(true)} className="inline-flex items-center gap-1 rounded-lg bg-[#ea580c] px-2.5 py-1.5 text-xs font-bold text-white hover:bg-[#c2410c]">
                    <Camera className="h-3.5 w-3.5" /> Chụp ảnh
                  </button>
                </div>
                {photos.length > 0 && (
                  <div className="grid grid-cols-2 gap-2">
                    {photos.map((p) => (
                      <div key={p.id} className="relative overflow-hidden rounded-xl border border-slate-200">
                        <img src={p.dataUrl} alt="CFA evidence" className="h-20 w-full object-cover" />
                        <button onClick={() => setPhotos((prev) => prev.filter((x) => x.id !== p.id))} className="absolute top-1 right-1 rounded-full bg-rose-600 p-1 text-white">
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ghi chú lô kiểm hàng..." className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-blue-500" />

              <button
                type="button"
                disabled={saving || user?.role === "DIRECTOR"}
                onClick={handleSave}
                className="touch-target flex w-full items-center justify-center gap-2 rounded-xl bg-[#0f1e36] py-3.5 text-sm font-bold text-white hover:bg-blue-900 disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                {user?.role === "DIRECTOR" ? "Chế độ Read-only" : saving ? "Đang lưu..." : "Lưu phiếu kiểm hàng CFA"}
              </button>
            </div>
          </div>
        </div>
      )}

      <CameraCaptureModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={(photo) => setPhotos((prev) => [...prev, photo])}
        meta={{
          styleCode: styleCode.toUpperCase(),
          refCode: poNumber.toUpperCase(),
          workshopName: "Khu Hoàn thiện",
          lineName: "Tổ CFA Kiểm xuất mẫu",
          qcName: user?.fullName || "CFA",
        }}
      />
    </div>
  );
}
