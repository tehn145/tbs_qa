"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileSpreadsheet,
  Minus,
  Play,
  Plus,
  QrCode,
  RotateCcw,
  Save,
  Search,
  Target,
  Trash2,
  Upload,
  WifiOff,
} from "lucide-react";
import { CameraCaptureModal } from "@/components/CameraCaptureModal";
import { QrScannerModal } from "@/components/QrScannerModal";
import { TrackingUploadButton } from "@/components/TrackingUploadButton";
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
import {
  QA_PROCESS_SUGGESTIONS,
  QA_ZONES,
  SEVERITY_LABELS,
  UNIT_LABELS,
  WORK_HOUR_SLOTS,
} from "@/types/qms";

type QaViewMode = "QA_DIEP_STOCK" | "QA_HIEN_CFM" | "QA_OAI_MATERIAL" | "QA_THOA_SAMPLE";

const VIEW_META: Record<
  QaViewMode,
  {
    title: string;
    subtitle: string;
    templateKey: string;
    allowedCategories: string[];
    allowedWorkshops: string[];
    defaultWorkshop: string;
    defaultUnit: InspectionUnit;
    defaultType: InspectionType;
    styleLabel: string;
    stylePlaceholder: string;
  }
> = {
  QA_DIEP_STOCK: {
    title: "Kiểm Chi tiết Mã giày — Chặt · In · Ép · Thêu",
    subtitle: "Kiểm chi tiết từng mã giày theo mã lỗi chuẩn C01–C20, I01–I21 (có thêm mục Khác)",
    templateKey: "qa-diep",
    allowedCategories: ["cat-cut", "cat-print"],
    allowedWorkshops: ["ws-cut", "ws-print"],
    defaultWorkshop: "ws-cut",
    defaultUnit: "CHI_TIET",
    defaultType: "INPUT_AUDIT",
    styleLabel: "Mã Stock (Mã giày)",
    stylePlaceholder: "VD: KIPRUN-KID-GRIP",
  },
  QA_HIEN_CFM: {
    title: "Kiểm tra Giày CFM (Conform — E01–E09)",
    subtitle: "Kiểm giày Conform (CFM) theo 9 mã lỗi chuẩn E01–E09 (cập nhật 22/12/2026)",
    templateKey: "qa-hien",
    allowedCategories: ["cat-cfm"],
    allowedWorkshops: ["ws-input"],
    defaultWorkshop: "ws-input",
    defaultUnit: "DOI",
    defaultType: "INPUT_AUDIT",
    styleLabel: "Mã Stock (Giày CFM / Conform)",
    stylePlaceholder: "VD: MOAB-3-CFM",
  },
  QA_OAI_MATERIAL: {
    title: "Kiểm Vật tư Đầu vào — Da · PU · Mesh",
    subtitle: "So màu, đánh giá cấp độ, % da xài được & mã lỗi chuẩn V01–V20 (có thêm mục Khác)",
    templateKey: "qa-oai",
    allowedCategories: ["cat-input"],
    allowedWorkshops: ["ws-input"],
    defaultWorkshop: "ws-input",
    defaultUnit: "MET",
    defaultType: "INPUT_AUDIT",
    styleLabel: "Mã SAP",
    stylePlaceholder: "VD: 10045821 / SUEDE-01",
  },
  QA_THOA_SAMPLE: {
    title: "Kiểm Mẫu · Mũ · Đế · Gò · Thành phẩm",
    subtitle: "Mã lỗi chuẩn May (M01–M29), Đế (D01–D16), Gò (G01–G26)",
    templateKey: "qa-thoa",
    allowedCategories: ["cat-stitch", "cat-sole", "cat-last"],
    allowedWorkshops: ["ws-stitch", "ws-sole", "ws-last"],
    defaultWorkshop: "ws-stitch",
    defaultUnit: "DOI",
    defaultType: "PROCESS_AUDIT",
    styleLabel: "Mã Stock (Mã giày)",
    stylePlaceholder: "VD: AGILITY-100",
  },
};

export default function QcCheckPage() {
  const [user, setUser] = useState<SafeUser | null>(null);
  const [master, setMaster] = useState<MasterDataBundle | null>(null);
  const [adminView, setAdminView] = useState<QaViewMode>("QA_DIEP_STOCK");

  // Header fields
  const [started, setStarted] = useState(false);
  const [inspectionDate, setInspectionDate] = useState(todayYmd());
  const [workshopId, setWorkshopId] = useState("ws-cut");
  const [lineId, setLineId] = useState("ln-cut-1");
  const [stageId, setStageId] = useState("sg-cut-1");
  const [soNumber, setSoNumber] = useState("");
  const [styleCode, setStyleCode] = useState("");
  const [patternName, setPatternName] = useState("");
  const [zoneName, setZoneName] = useState<string>("Chặt");
  const [processStageText, setProcessStageText] = useState<string>("Chặt");
  const [customProcessStage, setCustomProcessStage] = useState<string>("");
  const [sampleRound] = useState<SampleRound>("CONFIRM");
  const [workHourSlot, setWorkHourSlot] = useState(currentWorkHourSlot());

  // Dedicated personal fields
  const [unit, setUnit] = useState<InspectionUnit>("DOI");
  const [subTask, setSubTask] = useState("Chặt");
  const [processMode, setProcessMode] = useState("Nhà máy");
  const [materialType, setMaterialType] = useState("Da");
  const [customMaterialType, setCustomMaterialType] = useState("");
  const [vendorName, setVendorName] = useState("");
  const [materialGrade, setMaterialGrade] = useState("Da đẹp / OK");
  const [usablePct, setUsablePct] = useState("100");
  const [colorMatchOk, setColorMatchOk] = useState(true);

  // Counters
  const [passedQty, setPassedQty] = useState(0);
  const [defectiveQtyOverride, setDefectiveQtyOverride] = useState<number | null>(null);
  const [defectsMap, setDefectsMap] = useState<Record<string, LoggedDefect>>({});
  const [photos, setPhotos] = useState<EvidencePhoto[]>([]);
  const [notes, setNotes] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("ALL");
  const [defectSearch, setDefectSearch] = useState("");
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

  const isExec = user?.role === "ADMIN" || user?.role === "DIRECTOR";
  const viewMode: QaViewMode = useMemo(() => {
    if (!user) return "QA_DIEP_STOCK";
    if (
      user.taskScope === "QA_DIEP_STOCK" ||
      user.taskScope === "QA_HIEN_CFM" ||
      user.taskScope === "QA_OAI_MATERIAL" ||
      user.taskScope === "QA_THOA_SAMPLE"
    ) {
      return user.taskScope;
    }
    return adminView;
  }, [user, adminView]);

  const meta = VIEW_META[viewMode];

  // Reset form defaults cleanly when active personal view changes
  useEffect(() => {
    setStarted(false);
    setActiveCategory("ALL");
    setDefectSearch("");
    setWorkshopId(meta.defaultWorkshop);
    setUnit(meta.defaultUnit);
    if (viewMode === "QA_DIEP_STOCK") {
      setSubTask("Chặt");
      setZoneName("Chặt");
      setProcessStageText("Chặt");
      setCustomProcessStage("");
      setProcessMode("Nhà máy");
    } else if (viewMode === "QA_HIEN_CFM") {
      setSubTask("Giày CFM (Conform)");
      setZoneName("Giày CFM (Conform)");
      setProcessStageText("Kiểm giày CFM (Conform)");
      setCustomProcessStage("");
    } else if (viewMode === "QA_OAI_MATERIAL") {
      setSubTask("Vật tư đầu vào");
      setZoneName("Đầu vào");
      setProcessStageText("Kiểm vật tư Da / PU / Mesh");
      setCustomProcessStage("");
      setMaterialType("Da");
      setCustomMaterialType("");
    } else {
      setSubTask("Kiểm giày mẫu");
      setZoneName("Mũ");
      setProcessStageText("May mũ");
      setCustomProcessStage("");
    }
  }, [viewMode, meta]);

  // Sync valid workshop/line/stage
  useEffect(() => {
    if (!master) return;
    if (!meta.allowedWorkshops.includes(workshopId)) {
      setWorkshopId(meta.allowedWorkshops[0]);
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
  }, [master, meta, workshopId, lineId, stageId]);

  // Auto critical points hint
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

  // Strictly scoped defect categories & codes for THIS person ONLY
  const allowedCategories = useMemo(
    () => (master?.defectCategories || []).filter((c) => meta.allowedCategories.includes(c.id)),
    [master, meta]
  );

  const filteredDefectCodes = useMemo(() => {
    const q = defectSearch.trim().toLowerCase();
    return (master?.defectCodes || []).filter((d) => {
      if (!d.isActive) return false;
      if (!meta.allowedCategories.includes(d.categoryId)) return false;
      if (activeCategory !== "ALL" && d.categoryId !== activeCategory) return false;
      if (q && !d.code.toLowerCase().includes(q) && !d.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [master, meta, activeCategory, defectSearch]);

  const defectList = useMemo(() => Object.values(defectsMap).filter((d) => d.qty > 0), [defectsMap]);
  const totalDefects = useMemo(() => defectList.reduce((s, d) => s + d.qty, 0), [defectList]);
  const effectiveDefectiveQty = defectiveQtyOverride !== null ? defectiveQtyOverride : totalDefects;
  const checkedQty = passedQty + effectiveDefectiveQty;
  const liveRft = checkedQty > 0 ? Number(((passedQty / checkedQty) * 100).toFixed(1)) : 100;

  const adjustDefect = useCallback(
    (codeId: string, delta: number) => {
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
        return { ...prev, [codeId]: { ...current, qty: Math.max(0, current.qty + delta) } };
      });
    },
    [master]
  );

  const setDefectQty = useCallback(
    (codeId: string, nextQty: number) => {
      const def = master?.defectCodes.find((d) => d.id === codeId);
      if (!def) return;
      const safeQty = Math.max(0, Math.floor(Number.isFinite(nextQty) ? nextQty : 0));
      setDefectsMap((prev) => {
        const current = prev[codeId] || {
          defectCodeId: def.id,
          code: def.code,
          name: def.name,
          severity: def.defaultSeverity,
          qty: 0,
        };
        return { ...prev, [codeId]: { ...current, qty: safeQty } };
      });
    },
    [master]
  );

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

  const handleQrScan = useCallback((raw: string) => {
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

  const handleSave = async () => {
    if (checkedQty <= 0) {
      setToast({
        type: "err",
        msg: `Vui lòng nhập ít nhất 1 ${UNIT_LABELS[unit].toLowerCase()} Đạt hoặc Không đạt trước khi lưu.`,
      });
      return;
    }
    setSaving(true);
    setToast(null);
    const clientUuid = `qc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const extraNote = [
      viewMode === "QA_OAI_MATERIAL" && vendorName ? `NCC: ${vendorName}` : "",
      notes.trim(),
    ]
      .filter(Boolean)
      .join(" · ");

    const resolvedProcess =
      processStageText === "KHAC" ? customProcessStage.trim() || "Khác" : processStageText.trim() || subTask;
    const resolvedMaterial =
      materialType === "KHAC" ? customMaterialType.trim() || "Khác" : materialType;

    const payload = {
      clientUuid,
      inspectionDate,
      inspectionType: meta.defaultType,
      workshopId,
      lineId,
      stageId,
      soNumber: soNumber.trim() || "INTERNAL",
      styleCode: styleCode.trim().toUpperCase(),
      patternName: (patternName.trim() || styleCode.trim()).toUpperCase(),
      zoneName,
      processStageText: resolvedProcess,
      sampleRound,
      workHourSlot,
      unit,
      subTask: resolvedProcess,
      processMode: viewMode === "QA_DIEP_STOCK" ? resolvedProcess : undefined,
      materialType: viewMode === "QA_OAI_MATERIAL" ? resolvedMaterial : undefined,
      materialGrade: viewMode === "QA_OAI_MATERIAL" ? materialGrade : undefined,
      usablePct: viewMode === "QA_OAI_MATERIAL" ? Math.min(100, Math.max(0, Number(usablePct) || 0)) : null,
      colorMatchOk: viewMode === "QA_OAI_MATERIAL" ? colorMatchOk : null,
      passedQty,
      defectiveQty: effectiveDefectiveQty,
      notes: extraNote,
      defects: defectList,
      photos,
    };

    try {
      if (!navigator.onLine) {
        await enqueueOfflineInspection("QC", clientUuid, payload);
        window.dispatchEvent(new Event("tbs-offline-updated"));
        setToast({ type: "warn", msg: "Mất mạng — Đã lưu tạm vào bộ nhớ Offline, sẽ tự đồng bộ khi có Wi-Fi!" });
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
        setToast({ type: "err", msg: json.error || "Không thể lưu báo cáo." });
        return;
      }
      setToast({
        type: "ok",
        msg: `Đã lưu phiếu ${json.record.docNo} (Đạt: ${passedQty} · Lỗi: ${effectiveDefectiveQty} · RFT: ${json.record.rftPct}%) — Đã đẩy lên Dashboard!`,
      });
      resetTicket();
    } catch {
      await enqueueOfflineInspection("QC", clientUuid, payload);
      window.dispatchEvent(new Event("tbs-offline-updated"));
      setToast({ type: "warn", msg: "Lỗi mạng — Đã lưu tạm Offline." });
      resetTicket();
    } finally {
      setSaving(false);
    }
  };

  const wsName = master?.workshops.find((w) => w.id === workshopId)?.name || "";
  const lnName = master?.lines.find((l) => l.id === lineId)?.name || "";
  void wsLines;
  void wsStages;

  return (
    <div className="space-y-5">
      {/* Header scoped to current person */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display flex items-center gap-2 text-2xl font-bold text-[#0f172a]">
            <ClipboardCheck className="h-6 w-6 text-[#008744]" /> {meta.title}
          </h1>
          <p className="text-sm text-[#475569]">{meta.subtitle}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href={`/api/export/tracking-template?type=${meta.templateKey}&mode=template`}
            className="touch-target inline-flex items-center gap-2 rounded-xl border border-[#008744]/30 bg-[#ecfdf5] px-3.5 text-xs font-bold text-[#065f46] hover:bg-[#d1fae5]"
          >
            <FileSpreadsheet className="h-4 w-4 text-[#008744]" /> Tải Mẫu Tracking (Dropdown lỗi)
          </a>
          <TrackingUploadButton
            module="QA"
            label="Upload Excel (.xlsx)"
            onImported={() => setToast({ type: "ok", msg: "Đã tự động đồng bộ dữ liệu từ file Excel lên hệ thống & Dashboard!" })}
          />
          <a
            href={`/api/export/tracking-template?type=${meta.templateKey}&mode=report`}
            className="touch-target inline-flex items-center gap-2 rounded-xl border border-[#ea580c]/30 bg-orange-50 px-3.5 text-xs font-bold text-[#c2410c] hover:bg-orange-100"
          >
            <Download className="h-4 w-4 text-[#ea580c]" /> Tải Báo cáo thực tế
          </a>
          <button
            type="button"
            onClick={() => setQrOpen(true)}
            className="touch-target inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3.5 text-xs font-bold text-blue-700 hover:bg-blue-100"
          >
            <QrCode className="h-4 w-4" /> Quét QR
          </button>
        </div>
      </div>

      {/* Admin / PGĐ view switcher ONLY */}
      {isExec && (
        <div className="flex flex-wrap gap-1.5 rounded-2xl border border-[#e2e8f0] bg-white p-2">
          {(
            [
              { k: "QA_DIEP_STOCK", l: "Chi tiết Mã giày (Chặt/In/Ép/Thêu)" },
              { k: "QA_HIEN_CFM", l: "Giày CFM (Conform — E01–E09)" },
              { k: "QA_OAI_MATERIAL", l: "Vật tư Đầu vào (Da/PU/Mesh)" },
              { k: "QA_THOA_SAMPLE", l: "Mẫu · Mũ · Đế · Gò · Thành phẩm" },
            ] as const
          ).map((t) => (
            <button
              key={t.k}
              type="button"
              onClick={() => setAdminView(t.k)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                viewMode === t.k ? "bg-[#008744] text-white shadow-xs" : "text-[#475569] hover:bg-slate-100"
              }`}
            >
              {t.l}
            </button>
          ))}
        </div>
      )}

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

      {/* Locked Dropdowns + Uppercase Inputs per User Spec */}
      <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-xs">
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Ngày kiểm</label>
            <input type="date" value={inspectionDate} onChange={(e) => setInspectionDate(e.target.value)} disabled={started} className="touch-target h-11 w-full rounded-xl border border-slate-200 px-3 text-sm disabled:bg-slate-50" />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Khu</label>
            <select
              value={zoneName}
              onChange={(e) => {
                const z = e.target.value;
                setZoneName(z);
                if (z === "Chặt" && meta.allowedWorkshops.includes("ws-cut")) setWorkshopId("ws-cut");
                else if (["In", "Ép", "Thêu"].includes(z) && meta.allowedWorkshops.includes("ws-print")) setWorkshopId("ws-print");
                else if (z === "Mũ" && meta.allowedWorkshops.includes("ws-stitch")) setWorkshopId("ws-stitch");
                else if (z === "Đế" && meta.allowedWorkshops.includes("ws-sole")) setWorkshopId("ws-sole");
                else if (["Gò", "Thành phẩm"].includes(z) && meta.allowedWorkshops.includes("ws-last")) setWorkshopId("ws-last");
              }}
              disabled={started}
              className="touch-target h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-0 text-sm font-semibold leading-normal disabled:bg-slate-50"
            >
              {QA_ZONES.map((z) => (
                <option key={z} value={z}>{z}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Công đoạn</label>
            <select
              value={processStageText}
              onChange={(e) => setProcessStageText(e.target.value)}
              disabled={started}
              className="touch-target h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-0 text-sm font-semibold leading-normal disabled:bg-slate-50"
            >
              {QA_PROCESS_SUGGESTIONS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
              <option value="KHAC">Khác (tự nhập)</option>
            </select>
          </div>

          {processStageText === "KHAC" && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#ea580c]">Nhập công đoạn khác</label>
              <input
                value={customProcessStage}
                onChange={(e) => setCustomProcessStage(e.target.value)}
                disabled={started}
                placeholder="Ghi rõ công đoạn..."
                className="touch-target h-11 w-full rounded-xl border border-[#ea580c]/50 bg-orange-50/40 px-3 text-sm outline-none focus:border-[#ea580c] disabled:bg-slate-50"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">{meta.styleLabel} (IN HOA)</label>
            <input
              value={styleCode}
              onChange={(e) => setStyleCode(e.target.value.toUpperCase())}
              disabled={started}
              placeholder={meta.stylePlaceholder}
              className="touch-target h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold uppercase outline-none focus:border-[#008744] disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              {viewMode === "QA_OAI_MATERIAL" ? "Tên vật tư (IN HOA)" : "Pattern Name (IN HOA)"}
            </label>
            <input
              value={patternName}
              onChange={(e) => setPatternName(e.target.value.toUpperCase())}
              disabled={started}
              placeholder={viewMode === "QA_OAI_MATERIAL" ? "VD: DA SUEDE BLACK 1.4-1.6MM" : "VD: MOAB 3 MID WP"}
              className="touch-target h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold uppercase outline-none focus:border-[#008744] disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Khung giờ kiểm</label>
            <div className="grid grid-cols-3 gap-1.5">
              {WORK_HOUR_SLOTS.map((s) => (
                <button
                  type="button"
                  key={s}
                  disabled={started}
                  onClick={() => setWorkHourSlot(s)}
                  className={`touch-target h-11 rounded-xl border text-xs font-bold transition ${
                    workHourSlot === s
                      ? "border-[#008744] bg-[#008744] text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  } disabled:opacity-60`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Đơn vị tính</label>
            <select value={unit} onChange={(e) => setUnit(e.target.value as InspectionUnit)} disabled={started} className="touch-target h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-0 text-sm font-semibold leading-normal disabled:bg-slate-50">
              {viewMode === "QA_OAI_MATERIAL" ? (
                <>
                  <option value="TAM">Tấm</option>
                  <option value="MET">Feet</option>
                  <option value="CHI_TIET">Chi tiết</option>
                </>
              ) : viewMode === "QA_HIEN_CFM" ? (
                <>
                  <option value="DOI">Đôi</option>
                  <option value="CHIEC">Chiếc</option>
                </>
              ) : (
                <>
                  <option value="DOI">Đôi</option>
                  <option value="CHIEC">Chiếc</option>
                  <option value="CHI_TIET">Chi tiết</option>
                </>
              )}
            </select>
          </div>

          {/* Material inspection locked dropdown (Da / PU / Mesh / Khác) */}
          {viewMode === "QA_OAI_MATERIAL" && (
            <>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Loại vật tư</label>
                <select value={materialType} onChange={(e) => setMaterialType(e.target.value)} disabled={started} className="touch-target h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-0 text-sm font-semibold leading-normal disabled:bg-slate-50">
                  <option value="Da">Da (Leather)</option>
                  <option value="PU">PU / Synthetic</option>
                  <option value="Mesh">Mesh / Vải</option>
                  <option value="KHAC">Khác (tự nhập)</option>
                </select>
              </div>
              {materialType === "KHAC" && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#ea580c]">Nhập vật tư khác</label>
                  <input
                    value={customMaterialType}
                    onChange={(e) => setCustomMaterialType(e.target.value)}
                    disabled={started}
                    placeholder="Ghi rõ loại vật tư..."
                    className="touch-target h-11 w-full rounded-xl border border-[#ea580c]/50 bg-orange-50/40 px-3 text-sm outline-none focus:border-[#ea580c] disabled:bg-slate-50"
                  />
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">So màu</label>
                <select value={colorMatchOk ? "OK" : "NG"} onChange={(e) => setColorMatchOk(e.target.value === "OK")} disabled={started} className="touch-target h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-0 text-sm font-bold leading-normal disabled:bg-slate-50">
                  <option value="OK">Đạt (OK)</option>
                  <option value="NG">Không đạt (Lệch màu)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Cấp độ da / VT</label>
                <select value={materialGrade} onChange={(e) => setMaterialGrade(e.target.value)} disabled={started} className="touch-target h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-0 text-sm font-bold leading-normal disabled:bg-slate-50">
                  <option value="Da đẹp / OK">Da đẹp / OK</option>
                  <option value="Da xấu / Cần lưu ý">Da xấu / Cần lưu ý</option>
                  <option value="Không OK (Loại)">Không OK (Loại)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">% Da xài được</label>
                <input type="number" min={0} max={100} value={usablePct} onChange={(e) => setUsablePct(e.target.value)} disabled={started} className="touch-target h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-extrabold text-[#008744] disabled:bg-slate-50" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Nhà cung cấp</label>
                <input value={vendorName} onChange={(e) => setVendorName(e.target.value)} disabled={started} placeholder="VD: PONY / KAIDA" className="touch-target h-11 w-full rounded-xl border border-slate-200 px-3 text-sm disabled:bg-slate-50" />
              </div>
            </>
          )}
        </div>

        {/* Critical Points reminder */}
        {criticalPoints.length > 0 && (
          <div className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 p-4">
            <div className="flex items-center gap-2 text-xs font-extrabold text-amber-900 uppercase">
              <Target className="h-4 w-4 text-amber-600" />
              Lưu ý trọng điểm mã {styleCode.toUpperCase()} ({criticalPoints.length})
            </div>
            <div className="mt-2 grid gap-2 md:grid-cols-2">
              {criticalPoints.map((cp) => (
                <div key={cp.id} className="rounded-xl bg-white/85 px-3.5 py-2.5 text-xs ring-1 ring-amber-200">
                  <div className="font-bold text-slate-900">{cp.title}</div>
                  <p className="mt-0.5 text-slate-600">{cp.description}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
          {!started ? (
            <button
              type="button"
              disabled={!styleCode.trim()}
              onClick={() => setStarted(true)}
              className="touch-target inline-flex items-center gap-2 rounded-xl bg-[#008744] px-6 text-sm font-bold text-white shadow-lg shadow-[#008744]/25 hover:bg-[#15803d] disabled:opacity-50"
            >
              <Play className="h-4 w-4" /> Bắt đầu kiểm
            </button>
          ) : (
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-700">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-500" />
              Đang kiểm: {styleCode.toUpperCase()} · {subTask} ({UNIT_LABELS[unit]})
            </div>
          )}
          {started && (
            <button type="button" onClick={resetTicket} className="touch-target inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 text-xs font-semibold text-slate-600 hover:bg-slate-50">
              <RotateCcw className="h-3.5 w-3.5" /> Đặt lại phiếu
            </button>
          )}
        </div>
      </div>

      {/* Live Checking Panel — STRICTLY ONLY THIS PERSON'S DEFECT CODES */}
      {started && (
        <div className="grid min-w-0 gap-5 lg:grid-cols-12">
          <div className="min-w-0 space-y-4 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
              <div>
                <div className="text-xs font-bold text-emerald-800 uppercase">Số lượng ĐẠT (OK)</div>
                <div className="mt-1 text-3xl font-extrabold text-emerald-900 tabular-nums">
                  {passedQty} {UNIT_LABELS[unit].toLowerCase()}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {viewMode === "QA_OAI_MATERIAL" ? (
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-bold text-[#065f46]">Số {UNIT_LABELS[unit].toLowerCase()} OK</label>
                    <input
                      type="number"
                      min={0}
                      inputMode="numeric"
                      value={passedQty}
                      onChange={(e) => setPassedQty(Math.max(0, Math.floor(Number(e.target.value) || 0)))}
                      placeholder="Nhập số feet OK"
                      className="h-12 w-32 rounded-xl border border-emerald-300 bg-white px-3 text-center text-xl font-extrabold text-[#008744] tabular-nums outline-none focus:border-[#008744] focus:ring-2 focus:ring-[#008744]/20"
                    />
                  </div>
                ) : (
                  <>
                    <button type="button" onClick={() => setPassedQty((q) => Math.max(0, q - 1))} className="touch-target flex h-12 w-12 items-center justify-center rounded-xl bg-white text-slate-700 shadow-xs ring-1 ring-emerald-200">
                      <Minus className="h-5 w-5" />
                    </button>
                    <button type="button" onClick={() => setPassedQty((q) => q + 1)} className="touch-target flex h-12 w-16 items-center justify-center rounded-xl bg-[#008744] text-lg font-extrabold text-white shadow-md">
                      +1
                    </button>
                    <button type="button" onClick={() => setPassedQty((q) => q + 5)} className="touch-target flex h-12 w-16 items-center justify-center rounded-xl bg-[#15803d] text-sm font-extrabold text-white shadow-md">
                      +5
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Only show category pills when this person has 2+ categories */}
            {allowedCategories.length > 1 && (
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveCategory("ALL")}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                    activeCategory === "ALL" ? "bg-[#008744] text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"
                  }`}
                >
                  Tất cả mã lỗi của tôi
                </button>
                {allowedCategories.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setActiveCategory(c.id)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                      activeCategory === c.id ? "bg-[#0f172a] text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"
                    }`}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            )}

            {/* Search + Custom Other Defect */}
            <div className="space-y-2.5">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={defectSearch}
                  onChange={(e) => setDefectSearch(e.target.value)}
                  placeholder="Tìm mã hoặc tên lỗi..."
                  className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-3 pl-9 text-xs outline-none focus:border-[#008744]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-dashed border-[#ea580c]/40 bg-[#fff7ed]/60 p-3">
                <input
                  value={customDefectName}
                  onChange={(e) => setCustomDefectName(e.target.value)}
                  placeholder="Lỗi khác (tự nhập để quản lý chi tiết)..."
                  className="min-w-[190px] flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-[#ea580c]"
                />
                <select value={customDefectSev} onChange={(e) => setCustomDefectSev(e.target.value as DefectSeverity)} className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold">
                  <option value="MINOR">Nhẹ</option>
                  <option value="MAJOR">Nặng</option>
                  <option value="CRITICAL">Nghiêm trọng</option>
                </select>
                <input type="number" min={1} value={customDefectQty} onChange={(e) => setCustomDefectQty(Math.max(1, Number(e.target.value) || 1))} className="w-16 rounded-xl border border-slate-200 bg-white px-2 py-2 text-center text-xs font-bold" />
                <button type="button" onClick={addCustomDefect} className="inline-flex items-center gap-1 rounded-xl bg-[#ea580c] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#c2410c]">
                  <Plus className="h-3.5 w-3.5" /> Thêm khác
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

            {/* Scoped Defect Grid */}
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
                  <div key={def.id} className={`min-w-0 rounded-2xl border bg-white p-3.5 transition ${qty > 0 ? "border-rose-300 ring-2 ring-rose-100" : "border-slate-200"}`}>
                    <div className="flex min-w-0 items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="mr-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">{def.code}</span>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${sevStyle}`}>{SEVERITY_LABELS[def.defaultSeverity]}</span>
                        <div className="mt-1.5 text-sm font-semibold text-slate-900">{def.name}</div>
                      </div>
                      <button
                        type="button"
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
                      {viewMode === "QA_OAI_MATERIAL" ? (
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-600">Số {UNIT_LABELS[unit].toLowerCase()} lỗi</span>
                          <input
                            type="number"
                            min={0}
                            inputMode="numeric"
                            value={qty}
                            onChange={(e) => setDefectQty(def.id, Number(e.target.value) || 0)}
                            className="h-10 w-24 rounded-xl border border-rose-200 bg-rose-50/40 px-2.5 text-center text-base font-extrabold text-rose-600 tabular-nums outline-none focus:border-rose-500 focus:bg-white"
                          />
                        </div>
                      ) : (
                        <>
                          <span className="text-lg font-extrabold tabular-nums text-rose-600">{qty}</span>
                          <div className="flex items-center gap-1.5">
                            <button type="button" onClick={() => adjustDefect(def.id, -1)} className="touch-target flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 text-slate-600">
                              <Minus className="h-4 w-4" />
                            </button>
                            <button type="button" onClick={() => adjustDefect(def.id, 1)} className="touch-target flex h-11 w-16 items-center justify-center rounded-xl bg-rose-600 text-sm font-bold text-white">
                              <Plus className="h-4 w-4" /> 1
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Summary Card */}
          <div className="min-w-0 space-y-4 lg:col-span-4">
            <div className="sticky top-20 space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900">Tổng hợp phiếu ({UNIT_LABELS[unit]})</h3>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-slate-50 p-2.5">
                  <div className="text-[11px] text-slate-500">Tổng kiểm</div>
                  <div className="text-xl font-extrabold text-slate-900">{checkedQty}</div>
                </div>
                <div className="rounded-xl bg-rose-50 p-2.5">
                  <div className="text-[11px] text-rose-600">Không đạt</div>
                  <div className="text-xl font-extrabold text-rose-600">{effectiveDefectiveQty}</div>
                </div>
                <div className="rounded-xl bg-emerald-50 p-2.5">
                  <div className="text-[11px] text-emerald-700">RFT</div>
                  <div className="text-xl font-extrabold text-emerald-700">{liveRft}%</div>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Sửa SL không đạt thực tế (nếu 1 đôi nhiều lỗi)</label>
                <input
                  type="number"
                  min={0}
                  value={defectiveQtyOverride ?? totalDefects}
                  onChange={(e) => setDefectiveQtyOverride(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Ghi chú</label>
                <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ghi chú chi tiết..." className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
              </div>

              {/* NG-Only Photo Capture Rule: Đạt không cần chụp, chỉ Không đạt mới chụp */}
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-slate-700">Ảnh minh chứng lỗi ({photos.length})</span>
                    <div className="text-[10px] text-slate-500">Đạt: không cần chụp hình · Không đạt: chụp minh chứng</div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <label className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-orange-300 bg-orange-50 px-3 py-1.5 text-[11px] font-bold text-[#c2410c] hover:bg-orange-100">
                      <Upload className="h-3.5 w-3.5" /> Chọn ảnh
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = "";
                          if (!file) return;
                          const lbl = processStageText === "KHAC" ? customProcessStage || "Khác" : processStageText;
                          const { compressAndWatermarkSource } = await import("@/lib/watermark");
                          const photo = await compressAndWatermarkSource(file, {
                            styleCode: styleCode.toUpperCase(),
                            refCode: (soNumber || "INTERNAL").toUpperCase(),
                            workshopName: wsName,
                            lineName: lnName,
                            qcName: user?.fullName || "QA",
                            defectCodeId: "ng_photo",
                            defectCodeName: `Ảnh LỖI (Không đạt) — ${lbl}`,
                          });
                          setPhotos((prev) => [...prev, photo]);
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const lbl = processStageText === "KHAC" ? customProcessStage || "Khác" : processStageText;
                        setCameraDefect({ id: "ng_photo", name: `Ảnh LỖI (Không đạt) — ${lbl}` });
                        setCameraOpen(true);
                      }}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#ea580c] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#c2410c]"
                    >
                      <Camera className="h-3.5 w-3.5" /> Chụp ảnh lỗi
                    </button>
                  </div>
                </div>
                {photos.length > 0 && (
                  <div className="grid grid-cols-2 gap-2">
                    {photos.map((p) => (
                      <div key={p.id} className="group relative overflow-hidden rounded-xl border border-slate-200">
                        <img src={p.dataUrl} alt="minh chứng" className="h-24 w-full object-cover" />
                        <button type="button" onClick={() => setPhotos((prev) => prev.filter((x) => x.id !== p.id))} className="absolute top-1 right-1 rounded-full bg-rose-600 p-1 text-white">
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
                className="touch-target flex w-full items-center justify-center gap-2 rounded-xl bg-[#008744] py-3.5 text-sm font-bold text-white shadow-lg hover:bg-[#15803d] disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                {user?.role === "DIRECTOR" ? "Chế độ PGĐ (Chỉ xem)" : saving ? "Đang gửi..." : "Gửi báo cáo lên Dashboard"}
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
          refCode: (soNumber || "INTERNAL").toUpperCase(),
          workshopName: wsName,
          lineName: lnName,
          qcName: user?.fullName || "QA",
          defectCodeId: cameraDefect.id,
          defectCodeName: cameraDefect.name,
        }}
      />
      <QrScannerModal open={qrOpen} onClose={() => setQrOpen(false)} onScan={handleQrScan} />
    </div>
  );
}
