"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Camera,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  Minus,
  Play,
  Plus,
  QrCode,
  RotateCcw,
  Save,
  Target,
  Trash2,
  WifiOff,
} from "lucide-react";
import { CameraCaptureModal } from "@/components/CameraCaptureModal";
import { QrScannerModal } from "@/components/QrScannerModal";
import { currentWorkHourSlot, todayYmd } from "@/lib/format";
import { enqueueOfflineInspection } from "@/lib/offline-db";
import type {
  DefectSeverity,
  EvidencePhoto,
  InspectionType,
  InspectionUnit,
  LoggedDefect,
  MasterDataBundle,
  SafeUser,
  SampleRound,
  StyleCriticalPoint,
} from "@/types/qms";
import { SAMPLE_ROUND_LABELS, SEVERITY_LABELS, TASK_SCOPE_LABELS, UNIT_LABELS, WORK_HOUR_SLOTS } from "@/types/qms";

export default function QcCheckPage() {
  const [user, setUser] = useState<SafeUser | null>(null);
  const [master, setMaster] = useState<MasterDataBundle | null>(null);

  // Header form
  const [started, setStarted] = useState(false);
  const [inspectionDate, setInspectionDate] = useState(todayYmd());
  const [inspectionType, setInspectionType] = useState<InspectionType>("INLINE");
  const [workshopId, setWorkshopId] = useState("ws-stitch");
  const [lineId, setLineId] = useState("ln-st-1");
  const [stageId, setStageId] = useState("sg-st-1");
  const [soNumber, setSoNumber] = useState("SO26-1099");
  const [styleCode, setStyleCode] = useState("KIPRUN-KID-GRIP");
  const [sampleRound, setSampleRound] = useState<SampleRound>("SMS");
  const [workHourSlot, setWorkHourSlot] = useState(currentWorkHourSlot());

  // Counters
  const [passedQty, setPassedQty] = useState(0);
  const [defectiveQtyOverride, setDefectiveQtyOverride] = useState<number | null>(null);
  const [defectsMap, setDefectsMap] = useState<Record<string, LoggedDefect>>({});
  const [photos, setPhotos] = useState<EvidencePhoto[]>([]);
  const [notes, setNotes] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("ALL");
  const [defectSearch, setDefectSearch] = useState("");

  // Per-person specialized QA fields
  const [unit, setUnit] = useState<InspectionUnit>("DOI");
  const [subTask, setSubTask] = useState("Chặt");
  const [processMode, setProcessMode] = useState("Nhà máy");
  const [materialType, setMaterialType] = useState("Da");
  const [materialGrade, setMaterialGrade] = useState("Da đẹp / OK");
  const [usablePct, setUsablePct] = useState<string>("100");
  const [colorMatchOk, setColorMatchOk] = useState<boolean>(true);
  const [customDefectName, setCustomDefectName] = useState("");
  const [customDefectQty, setCustomDefectQty] = useState(1);
  const [customDefectSev, setCustomDefectSev] = useState<DefectSeverity>("MINOR");

  // Smart reminder & modals
  const [criticalPoints, setCriticalPoints] = useState<StyleCriticalPoint[]>([]);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraDefect, setCameraDefect] = useState<{ id?: string; name?: string }>({});
  const [qrOpen, setQrOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: "ok" | "warn" | "err"; msg: string } | null>(null);

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setUser(d.user)).catch(() => {});
    fetch("/api/master").then((r) => r.json()).then(setMaster).catch(() => {});
  }, []);

  // Auto-select valid workshop/line/stage for QA user scope
  useEffect(() => {
    if (!master || !user) return;
    if (user.workshopIds.length > 0 && !user.workshopIds.includes(workshopId)) {
      setWorkshopId(user.workshopIds[0]);
      return;
    }
    const validLines = master.lines.filter((l) => l.workshopId === workshopId);
    if (validLines.length > 0 && !validLines.some((l) => l.id === lineId)) {
      setLineId(validLines[0].id);
    }
    const validStages = master.stages.filter((s) => s.workshopId === workshopId);
    if (validStages.length > 0 && !validStages.some((s) => s.id === stageId)) {
      setStageId(validStages[0].id);
    }
  }, [master, user, workshopId, lineId, stageId]);

  // Reset defect category & search whenever user switches workshop
  useEffect(() => {
    setActiveCategory("ALL");
    setDefectSearch("");
  }, [workshopId]);

  // Smart critical point lookup when styleCode changes
  useEffect(() => {
    const clean = styleCode.trim();
    if (clean.length < 3) {
      setCriticalPoints([]);
      return;
    }
    const t = setTimeout(() => {
      fetch(`/api/critical-points?styleCode=${encodeURIComponent(clean)}&exact=true`)
        .then((r) => r.json())
        .then((d) => setCriticalPoints(d.items || []))
        .catch(() => {});
    }, 250);
    return () => clearTimeout(t);
  }, [styleCode]);

  const wsLines = useMemo(() => (master?.lines || []).filter((l) => l.workshopId === workshopId), [master, workshopId]);
  const wsStages = useMemo(() => (master?.stages || []).filter((s) => s.workshopId === workshopId), [master, workshopId]);
  const defectList = useMemo(() => Object.values(defectsMap).filter((d) => d.qty > 0), [defectsMap]);
  const totalDefects = useMemo(() => defectList.reduce((s, d) => s + d.qty, 0), [defectList]);
  const effectiveDefectiveQty = defectiveQtyOverride !== null ? defectiveQtyOverride : totalDefects;
  const checkedQty = passedQty + effectiveDefectiveQty;
  const liveRft = checkedQty > 0 ? Number(((passedQty / checkedQty) * 100).toFixed(1)) : 100;

  const filteredDefectCodes = useMemo(() => {
    const all = master?.defectCodes || [];
    const q = defectSearch.trim().toLowerCase();
    return all.filter((d) => {
      if (!d.isActive) return false;
      // When "ALL", show defects for current workshop; when user clicks a specific category tab, show all defects of that category (supports cross-stage defects!)
      const catMatch =
        activeCategory === "ALL"
          ? d.applicableWorkshopIds.length === 0 || d.applicableWorkshopIds.includes(workshopId)
          : activeCategory === "ALL_GLOBAL"
          ? true
          : d.categoryId === activeCategory;
      const searchMatch = !q || d.code.toLowerCase().includes(q) || d.name.toLowerCase().includes(q);
      return catMatch && searchMatch;
    });
  }, [master, workshopId, activeCategory, defectSearch]);

  const adjustDefect = useCallback((codeId: string, delta: number) => {
    const def = master?.defectCodes.find((d) => d.id === codeId);
    if (!def) return;
    setDefectsMap((prev) => {
      const current = prev[codeId] || {
        defectCodeId: def.id,
        code: def.code,
        name: def.name,
        severity: def.defaultSeverity,
        qty: 0,
      };
      const nextQty = Math.max(0, current.qty + delta);
      return { ...prev, [codeId]: { ...current, qty: nextQty } };
    });
  }, [master]);

  const handleQrScan = useCallback((raw: string) => {
    // Support formats: "SO26-1099|TBS-RUN-2601" or plain style/SO
    if (raw.includes("|")) {
      const [so, style] = raw.split("|");
      if (so) setSoNumber(so.trim().toUpperCase());
      if (style) setStyleCode(style.trim().toUpperCase());
    } else if (raw.toUpperCase().startsWith("SO")) {
      setSoNumber(raw.toUpperCase());
    } else {
      setStyleCode(raw.toUpperCase());
    }
    setToast({ type: "ok", msg: `Đã quét mã: ${raw}` });
  }, []);

  const resetTicket = () => {
    setPassedQty(0);
    setDefectiveQtyOverride(null);
    setDefectsMap({});
    setPhotos([]);
    setNotes("");
    setStarted(false);
  };

  const scope = user?.taskScope;
  const isDiep = scope === "QA_DIEP_STOCK";
  const isHien = scope === "QA_HIEN_CFM";
  const isOai = scope === "QA_OAI_MATERIAL";
  const isThoa = scope === "QA_THOA_SAMPLE";

  // Set default personal sub-task/unit based on scope
  useEffect(() => {
    if (!user) return;
    if (user.taskScope === "QA_DIEP_STOCK") {
      setSubTask("Chặt");
      setProcessMode("Nhà máy");
      setUnit("CHI_TIET");
    } else if (user.taskScope === "QA_HIEN_CFM") {
      setSubTask("Kiểm tra giày CFM");
      setUnit("DOI");
    } else if (user.taskScope === "QA_OAI_MATERIAL") {
      setSubTask("Kiểm vật tư đầu vào");
      setMaterialType("Da");
      setUnit("TAM");
    } else if (user.taskScope === "QA_THOA_SAMPLE") {
      setSubTask("Kiểm giày mẫu / thành phẩm");
      setUnit("DOI");
    }
  }, [user]);

  const templateKey = isDiep ? "qa-diep" : isHien ? "qa-hien" : isOai ? "qa-oai" : "qa-thoa";

  const addCustomDefect = () => {
    const clean = customDefectName.trim();
    if (!clean) return;
    const key = `custom_${Date.now()}`;
    setDefectsMap((prev) => ({
      ...prev,
      [key]: {
        defectCodeId: key,
        code: "KHÁC",
        name: clean,
        severity: customDefectSev,
        qty: Math.max(1, customDefectQty),
      },
    }));
    setCustomDefectName("");
    setCustomDefectQty(1);
    setToast({ type: "ok", msg: `Đã thêm lỗi khác: "${clean}"` });
  };

  const handleSave = async () => {
    if (checkedQty <= 0) {
      setToast({ type: "err", msg: `Vui lòng ghi nhận ít nhất 1 ${UNIT_LABELS[unit].toLowerCase()} Đạt hoặc Lỗi trước khi lưu phiếu.` });
      return;
    }
    setSaving(true);
    setToast(null);
    const clientUuid = `qc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const payload = {
      clientUuid,
      inspectionDate,
      inspectionType,
      workshopId,
      lineId,
      stageId,
      soNumber,
      styleCode,
      sampleRound,
      workHourSlot,
      unit,
      subTask,
      processMode: isDiep ? processMode : undefined,
      materialType: isOai ? materialType : undefined,
      materialGrade: isOai ? materialGrade : undefined,
      usablePct: isOai ? Math.min(100, Math.max(0, Number(usablePct) || 0)) : null,
      colorMatchOk: isOai ? colorMatchOk : null,
      passedQty,
      defectiveQty: effectiveDefectiveQty,
      notes,
      defects: defectList,
      photos,
    };

    try {
      if (!navigator.onLine) {
        await enqueueOfflineInspection("QC", clientUuid, payload);
        window.dispatchEvent(new Event("tbs-offline-updated"));
        setToast({ type: "warn", msg: "Mất mạng — Phiếu & ảnh watermark đã lưu vào hàng đợi Offline (IndexedDB) và sẽ tự đồng bộ khi có Wi-Fi!" });
        resetTicket();
        return;
      }

      const res = await fetch("/api/inspections/qc", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setToast({ type: "err", msg: json.error || "Không thể lưu phiếu kiểm." });
        return;
      }
      setToast({ type: "ok", msg: `Đã lưu phiếu ${json.record.docNo} (RFT: ${json.record.rftPct}%) thành công!` });
      resetTicket();
    } catch {
      await enqueueOfflineInspection("QC", clientUuid, payload);
      window.dispatchEvent(new Event("tbs-offline-updated"));
      setToast({ type: "warn", msg: "Không kết nối được máy chủ — Đã lưu tạm vào bộ nhớ Offline để tự đồng bộ sau." });
      resetTicket();
    } finally {
      setSaving(false);
    }
  };

  const wsName = master?.workshops.find((w) => w.id === workshopId)?.name || "";
  const lnName = master?.lines.find((l) => l.id === lineId)?.name || "";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display flex items-center gap-2 text-2xl font-bold text-[#0f172a]">
            <ClipboardCheck className="h-6 w-6 text-[#008744]" /> Báo cáo Kiểm soát Chất lượng QA
          </h1>
          <p className="text-sm text-[#475569]">
            {scope ? TASK_SCOPE_LABELS[scope] : "Kiểm soát chất lượng Trung tâm Giày Mẫu"} · Cho phép Allow Camera trực tiếp trên điện thoại
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href={`/api/export/tracking-template?type=${templateKey}`}
            className="touch-target inline-flex items-center gap-2 rounded-xl border border-[#008744]/30 bg-[#ecfdf5] px-4 text-xs font-bold text-[#065f46] hover:bg-[#d1fae5]"
          >
            <FileSpreadsheet className="h-4 w-4 text-[#008744]" /> Tải mẫu Excel Tracking
          </a>
          <button
            type="button"
            onClick={() => setQrOpen(true)}
            className="touch-target inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 text-xs font-bold text-blue-700 hover:bg-blue-100"
          >
            <QrCode className="h-4 w-4" /> Quét QR SO / Mã giày
          </button>
        </div>
      </div>

      {toast && (
        <div
          className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-sm font-medium ${
            toast.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : toast.type === "warn"
              ? "border-amber-200 bg-amber-50 text-amber-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          <span className="flex items-center gap-2">
            {toast.type === "warn" ? <WifiOff className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
            {toast.msg}
          </span>
          <button onClick={() => setToast(null)} className="text-xs underline">Đóng</button>
        </div>
      )}

      {/* Setup Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Ngày kiểm</label>
            <input type="date" value={inspectionDate} onChange={(e) => setInspectionDate(e.target.value)} disabled={started} className="touch-target w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-500 disabled:bg-slate-50" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Phân xưởng / Khu</label>
            <select value={workshopId} onChange={(e) => setWorkshopId(e.target.value)} disabled={started} className="touch-target w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-[#008744] disabled:bg-slate-50">
              {(master?.workshops || [])
                .filter((w) => !user || user.workshopIds.length === 0 || user.workshopIds.includes(w.id))
                .map((w) => <option key={w.id} value={w.id}>{w.name} (KPI ≤ {w.defectTargetPct}%)</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Tổ mẫu</label>
            <select value={lineId} onChange={(e) => setLineId(e.target.value)} disabled={started} className="touch-target w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-500 disabled:bg-slate-50">
              {wsLines.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Công đoạn</label>
            <select value={stageId} onChange={(e) => setStageId(e.target.value)} disabled={started} className="touch-target w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-500 disabled:bg-slate-50">
              {wsStages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Số SO (Sales Order)</label>
            <input value={soNumber} onChange={(e) => setSoNumber(e.target.value)} disabled={started} placeholder="VD: SO26-1099" className="touch-target w-full rounded-xl border border-slate-200 px-3 text-sm uppercase outline-none focus:border-blue-500 disabled:bg-slate-50" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Mã giày (Style)</label>
            <input
              list="qc-style-list"
              value={styleCode}
              onChange={(e) => setStyleCode(e.target.value)}
              disabled={started}
              placeholder="VD: TBS-RUN-2601"
              className="touch-target w-full rounded-xl border border-slate-200 px-3 text-sm font-semibold uppercase outline-none focus:border-blue-500 disabled:bg-slate-50"
            />
            <datalist id="qc-style-list">
              <option value="KIPRUN-KID-GRIP" />
              <option value="SOFT-140WS" />
              <option value="TS-190-MS" />
              <option value="TBS-RUN-2601" />
              <option value="AGILITY-100" />
            </datalist>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Vòng mẫu & Loại kiểm</label>
            <div className="flex gap-2">
              <select value={sampleRound} onChange={(e) => setSampleRound(e.target.value as SampleRound)} disabled={started} className="touch-target w-1/2 rounded-xl border border-slate-200 px-2 text-xs font-semibold disabled:bg-slate-50">
                {Object.entries(SAMPLE_ROUND_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <select value={inspectionType} onChange={(e) => setInspectionType(e.target.value as InspectionType)} disabled={started} className="touch-target w-1/2 rounded-xl border border-slate-200 px-2 text-xs font-semibold disabled:bg-slate-50">
                <option value="PROCESS_AUDIT">QA Quá trình</option>
                <option value="INPUT_AUDIT">QA Đầu vào</option>
                <option value="ENDLINE">End-line</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Khung giờ làm việc</label>
            <select value={workHourSlot} onChange={(e) => setWorkHourSlot(e.target.value)} disabled={started} className="touch-target w-full rounded-xl border border-slate-200 px-3 text-sm disabled:bg-slate-50">
              {WORK_HOUR_SLOTS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Đơn vị tính</label>
            <select value={unit} onChange={(e) => setUnit(e.target.value as InspectionUnit)} disabled={started} className="touch-target w-full rounded-xl border border-slate-200 px-3 text-sm font-semibold disabled:bg-slate-50">
              {Object.entries(UNIT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          {(isDiep || (!isHien && !isOai && !isThoa)) && (
            <>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Hạng mục Stock (Điệp)</label>
                <select value={subTask} onChange={(e) => setSubTask(e.target.value)} disabled={started} className="touch-target w-full rounded-xl border border-slate-200 px-3 text-sm font-semibold disabled:bg-slate-50">
                  <option value="Chặt">Chặt</option>
                  <option value="In">In</option>
                  <option value="Ép">Ép</option>
                  <option value="Thêu">Thêu</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Nguồn / Công nghệ</label>
                <select value={processMode} onChange={(e) => setProcessMode(e.target.value)} disabled={started} className="touch-target w-full rounded-xl border border-slate-200 px-3 text-sm font-semibold disabled:bg-slate-50">
                  <option value="Nhà máy">Nhà máy</option>
                  <option value="Gia công">Gia công</option>
                  <option value="Nosew">Nosew</option>
                </select>
              </div>
            </>
          )}
          {isThoa && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Đối tượng kiểm (Thoa)</label>
              <select value={subTask} onChange={(e) => setSubTask(e.target.value)} disabled={started} className="touch-target w-full rounded-xl border border-slate-200 px-3 text-sm font-semibold disabled:bg-slate-50">
                <option value="Kiểm giày mẫu">Kiểm giày mẫu</option>
                <option value="Kiểm giày thành phẩm">Kiểm giày thành phẩm</option>
                <option value="Kiểm đế (Bonding)">Kiểm đế (Bonding)</option>
              </select>
            </div>
          )}
          {isOai && (
            <>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Loại vật tư (Oai)</label>
                <select value={materialType} onChange={(e) => setMaterialType(e.target.value)} disabled={started} className="touch-target w-full rounded-xl border border-slate-200 px-3 text-sm font-semibold disabled:bg-slate-50">
                  <option value="Da">Da (Leather)</option>
                  <option value="PU">PU / Synthetic</option>
                  <option value="Mesh">Mesh / Vải</option>
                  <option value="Phụ liệu">Phụ liệu khác</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">So màu &amp; Đánh giá cấp độ</label>
                <div className="flex gap-2">
                  <select value={colorMatchOk ? "OK" : "NG"} onChange={(e) => setColorMatchOk(e.target.value === "OK")} disabled={started} className="touch-target w-1/2 rounded-xl border border-slate-200 px-2 text-xs font-semibold disabled:bg-slate-50">
                    <option value="OK">Màu: OK</option>
                    <option value="NG">Màu: Lệch</option>
                  </select>
                  <select value={materialGrade} onChange={(e) => setMaterialGrade(e.target.value)} disabled={started} className="touch-target w-1/2 rounded-xl border border-slate-200 px-2 text-xs font-semibold disabled:bg-slate-50">
                    <option value="Da đẹp / OK">Da đẹp / OK</option>
                    <option value="Da xấu / Cảnh báo">Da xấu / Cảnh báo</option>
                    <option value="Không OK">Không OK</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">% Da xài được</label>
                <input type="number" min={0} max={100} value={usablePct} onChange={(e) => setUsablePct(e.target.value)} disabled={started} className="touch-target w-full rounded-xl border border-slate-200 px-3 text-sm font-bold disabled:bg-slate-50" />
              </div>
            </>
          )}
        </div>

        {/* Smart Critical Points Alert Banner */}
        {criticalPoints.length > 0 && (
          <div className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 p-4">
            <div className="flex items-center gap-2 text-xs font-extrabold text-amber-900 uppercase">
              <Target className="h-4 w-4 text-amber-600" />
              Nhắc tự động: {criticalPoints.length} điểm trọng yếu của mã giày {styleCode.toUpperCase()}
            </div>
            <div className="mt-2 grid gap-2 md:grid-cols-2">
              {criticalPoints.map((cp) => (
                <div key={cp.id} className="rounded-xl bg-white/85 px-3.5 py-2.5 text-xs ring-1 ring-amber-200">
                  <div className="font-bold text-slate-900">{cp.title}</div>
                  <p className="mt-0.5 text-slate-600">{cp.description}</p>
                  {cp.checkMethod && <div className="mt-1 font-semibold text-amber-800">Cách kiểm: {cp.checkMethod}</div>}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
          {!started ? (
            <button
              type="button"
              disabled={!soNumber.trim() || !styleCode.trim()}
              onClick={() => setStarted(true)}
              className="touch-target inline-flex items-center gap-2 rounded-xl bg-[#008744] px-6 text-sm font-bold text-white shadow-lg shadow-[#008744]/25 hover:bg-[#15803d] disabled:opacity-50"
            >
              <Play className="h-4 w-4" /> Bắt đầu kiểm
            </button>
          ) : (
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-700">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-500" />
              Đang kiểm: {styleCode.toUpperCase()} ({soNumber.toUpperCase()}) · {wsName} / {lnName}
            </div>
          )}
          {started && (
            <button type="button" onClick={resetTicket} className="touch-target inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 text-xs font-semibold text-slate-600 hover:bg-slate-50">
              <RotateCcw className="h-3.5 w-3.5" /> Đặt lại phiếu
            </button>
          )}
        </div>
      </div>

      {/* Live Checking Panel */}
      {started && (
        <div className="grid min-w-0 gap-5 lg:grid-cols-12">
          {/* Left: Fast defect buttons */}
          <div className="min-w-0 space-y-4 lg:col-span-8">
            {/* Pass counter */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
              <div>
                <div className="text-xs font-bold text-emerald-800 uppercase">Số lượng ĐẠT (Pass ngay lần đầu)</div>
                <div className="mt-1 text-3xl font-extrabold text-emerald-900 tabular-nums">{passedQty} {UNIT_LABELS[unit].toLowerCase()}</div>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setPassedQty((q) => Math.max(0, q - 1))} className="touch-target flex h-12 w-12 items-center justify-center rounded-xl bg-white text-slate-700 shadow-xs ring-1 ring-emerald-200 hover:bg-emerald-100">
                  <Minus className="h-5 w-5" />
                </button>
                <button type="button" onClick={() => setPassedQty((q) => q + 1)} className="touch-target flex h-12 w-20 items-center justify-center rounded-xl bg-emerald-600 text-lg font-extrabold text-white shadow-md hover:bg-emerald-700">
                  +1
                </button>
                <button type="button" onClick={() => setPassedQty((q) => q + 5)} className="touch-target flex h-12 w-16 items-center justify-center rounded-xl bg-emerald-700 text-sm font-extrabold text-white shadow-md hover:bg-emerald-800">
                  +5
                </button>
              </div>
            </div>

            {/* Category filter tabs + quick search */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveCategory("ALL")}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                    activeCategory === "ALL" ? "bg-[#008744] text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
                  }`}
                >
                  Lỗi khu vực này
                </button>
                <button
                  type="button"
                  onClick={() => setActiveCategory("ALL_GLOBAL")}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                    activeCategory === "ALL_GLOBAL" ? "bg-[#ea580c] text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
                  }`}
                >
                  Tất cả mã lỗi ({master?.defectCodes.length || 0})
                </button>
                {master?.defectCategories.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setActiveCategory(c.id)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                      activeCategory === c.id ? "bg-[#0f172a] text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
              <input
                type="search"
                value={defectSearch}
                onChange={(e) => setDefectSearch(e.target.value)}
                placeholder="Tìm nhanh mã lỗi hoặc tên lỗi (VD: M22, C14, keo, ôdê, lỗi khác)..."
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs outline-none focus:border-[#008744] focus:ring-2 focus:ring-[#008744]/15"
              />
              {/* Custom free-text "Lỗi khác" entry (for Điệp, Hiền, Oai, Thoa) */}
              <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-dashed border-[#ea580c]/40 bg-[#fff7ed]/60 p-3">
                <input
                  value={customDefectName}
                  onChange={(e) => setCustomDefectName(e.target.value)}
                  placeholder="Nhập tên lỗi khác phát sinh (tự quản lý chi tiết)..."
                  className="min-w-[200px] flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-[#ea580c]"
                />
                <select value={customDefectSev} onChange={(e) => setCustomDefectSev(e.target.value as DefectSeverity)} className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold">
                  <option value="MINOR">Nhẹ</option>
                  <option value="MAJOR">Nặng</option>
                  <option value="CRITICAL">Nghiêm trọng</option>
                </select>
                <input type="number" min={1} value={customDefectQty} onChange={(e) => setCustomDefectQty(Math.max(1, Number(e.target.value) || 1))} className="w-16 rounded-xl border border-slate-200 bg-white px-2 py-2 text-center text-xs font-bold" />
                <button type="button" onClick={addCustomDefect} className="inline-flex items-center gap-1 rounded-xl bg-[#ea580c] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#c2410c]">
                  <Plus className="h-3.5 w-3.5" /> Thêm lỗi khác
                </button>
              </div>
              {defectList.some((d) => d.code === "KHÁC") && (
                <div className="flex flex-wrap gap-2">
                  {defectList.filter((d) => d.code === "KHÁC").map((d) => (
                    <span key={d.defectCodeId} className="inline-flex items-center gap-1.5 rounded-full bg-[#fef3c7] px-3 py-1 text-xs font-bold text-[#92400e]">
                      [KHÁC] {d.name}: {d.qty}
                      <button type="button" onClick={() => setDefectsMap((prev) => { const n = { ...prev }; delete n[d.defectCodeId]; return n; })} className="text-rose-600">×</button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Defect cards grid */}
            <div className="grid min-w-0 gap-3 sm:grid-cols-2 2xl:grid-cols-3">
              {filteredDefectCodes.map((def) => {
                const qty = defectsMap[def.id]?.qty || 0;
                const sevStyle =
                  def.defaultSeverity === "CRITICAL"
                    ? "bg-rose-600 text-white"
                    : def.defaultSeverity === "MAJOR"
                    ? "bg-amber-100 text-amber-800"
                    : "bg-slate-100 text-slate-700";
                return (
                  <div
                    key={def.id}
                    className={`min-w-0 rounded-2xl border bg-white p-3.5 transition ${
                      qty > 0 ? "border-rose-300 ring-2 ring-rose-100" : "border-slate-200"
                    }`}
                  >
                    <div className="flex min-w-0 items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="mr-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">{def.code}</span>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${sevStyle}`}>
                          {SEVERITY_LABELS[def.defaultSeverity]}
                        </span>
                        <div className="mt-1.5 text-sm font-semibold text-slate-900">{def.name}</div>
                      </div>
                    <button
                      type="button"
                      title="Chụp ảnh lỗi này"
                      onClick={() => {
                        setCameraDefect({ id: def.id, name: `${def.code} ${def.name}` });
                        setCameraOpen(true);
                      }}
                      className="touch-target flex shrink-0 items-center justify-center rounded-xl bg-[#ea580c] text-white shadow-sm hover:bg-[#c2410c]"
                    >
                      <Camera className="h-4 w-4" />
                    </button>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="text-lg font-extrabold tabular-nums text-rose-600">{qty}</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => adjustDefect(def.id, -1)}
                          className="touch-target flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => adjustDefect(def.id, 1)}
                          className="touch-target flex h-11 w-16 items-center justify-center rounded-xl bg-rose-600 text-sm font-bold text-white hover:bg-rose-700"
                        >
                          <Plus className="h-4 w-4" /> 1
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Summary & Evidence Photos */}
          <div className="min-w-0 space-y-4 lg:col-span-4">
            <div className="sticky top-20 space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900">Tổng hợp phiếu kiểm</h3>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-slate-50 p-2.5">
                  <div className="text-[11px] text-slate-500">Tổng kiểm</div>
                  <div className="text-xl font-extrabold text-slate-900">{checkedQty}</div>
                </div>
                <div className="rounded-xl bg-rose-50 p-2.5">
                  <div className="text-[11px] text-rose-600">Điểm lỗi</div>
                  <div className="text-xl font-extrabold text-rose-600">{totalDefects}</div>
                </div>
                <div className="rounded-xl bg-emerald-50 p-2.5">
                  <div className="text-[11px] text-emerald-700">RFT</div>
                  <div className="text-xl font-extrabold text-emerald-700">{liveRft}%</div>
                </div>
              </div>

              <div>
                <label className="mb-1 flex items-center justify-between text-xs font-medium text-slate-600">
                  <span>Số đôi lỗi thực tế (tùy chọn sửa)</span>
                  <span className="text-[10px] text-slate-400">Nếu 1 đôi có nhiều lỗi</span>
                </label>
                <input
                  type="number"
                  min={0}
                  value={defectiveQtyOverride ?? totalDefects}
                  onChange={(e) => setDefectiveQtyOverride(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Ghi chú QC</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ghi chú nhanh tình trạng lô mẫu..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-blue-500"
                />
              </div>

              {/* Evidence Photos — Đạt & Không đạt */}
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-700">Ảnh minh chứng ({photos.length})</span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setCameraDefect({ id: "ok_photo", name: `Ảnh ĐẠT (OK) — ${subTask}` });
                        setCameraOpen(true);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#008744] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#15803d]"
                    >
                      <Camera className="h-3.5 w-3.5" /> Ảnh Đạt
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCameraDefect({ id: "ng_photo", name: `Ảnh LỖI (NG) — ${subTask}` });
                        setCameraOpen(true);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#ea580c] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#c2410c]"
                    >
                      <Camera className="h-3.5 w-3.5" /> Ảnh Lỗi
                    </button>
                  </div>
                </div>
                {photos.length > 0 && (
                  <div className="grid grid-cols-2 gap-2">
                    {photos.map((p) => (
                      <div key={p.id} className="group relative overflow-hidden rounded-xl border border-slate-200">
                        <img src={p.dataUrl} alt="minh chứng" className="h-24 w-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setPhotos((prev) => prev.filter((x) => x.id !== p.id))}
                          className="absolute top-1 right-1 rounded-full bg-rose-600 p-1 text-white"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={saving || user?.role === "DIRECTOR"}
                onClick={handleSave}
                className="touch-target flex w-full items-center justify-center gap-2 rounded-xl bg-[#008744] py-3.5 text-sm font-bold text-white shadow-lg shadow-[#008744]/20 hover:bg-[#15803d] disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                {user?.role === "DIRECTOR" ? "Chế độ PGĐ (Chỉ xem)" : saving ? "Đang gửi báo cáo..." : "Gửi Báo cáo QA lên Dashboard"}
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
          refCode: soNumber.toUpperCase(),
          workshopName: wsName,
          lineName: lnName,
          qcName: user?.fullName || "QC",
          defectCodeId: cameraDefect.id,
          defectCodeName: cameraDefect.name,
        }}
      />

      <QrScannerModal open={qrOpen} onClose={() => setQrOpen(false)} onScan={handleQrScan} />
    </div>
  );
}
