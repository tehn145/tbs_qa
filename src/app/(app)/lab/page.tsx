"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { isGuestAccount } from "@/lib/guest-access";
import {
  ArrowRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FlaskConical,
  Paperclip,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Scissors,
  Search,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { formatDateVi, todayYmd } from "@/lib/format";
import { TrackingUploadButton } from "@/components/TrackingUploadButton";
import { LabRoleChartsPanel } from "@/components/RoleChartsPanel";
import type {
  LabBrand,
  LabFacilityCode,
  LabSpecTestType,
  LabTaskCategory,
  LabTestRecord,
  LabTestStage,
  LabTestType,
  SafeUser,
} from "@/types/qms";
import {
  LAB_BRAND_LABELS,
  LAB_FAILURE_CODES,
  LAB_SPEC_TEST_LABELS,
  LAB_WORKFLOW_LABELS,
} from "@/types/qms";

interface FacStat {
  facility: LabFacilityCode;
  label: string;
  total: number;
  pass: number;
  fail: number;
  pending: number;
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
  pendingCount: number;
  totalCut: number;
  totalSku: number;
  colorCount: number;
  completeCount: number;
  reuseCount: number;
  retestCount: number;
}

interface PipelineQueues {
  waitingCut: LabTestRecord[];
  readyForTest: LabTestRecord[];
  testing: LabTestRecord[];
  pendingResult: LabTestRecord[];
}

const SCOPE_META: Record<
  string,
  {
    title: string;
    subtitle: string;
    templateKey: string;
    category: LabTaskCategory;
    ctaLabel: string;
  }
> = {
  LAB_MANAGER: {
    title: "Quản trị Phòng LAB Test (3.1 & 3.2)",
    subtitle: "Lê Trường Vũ · Giám sát luồng 3 bước: Hằng/Hải → Hiệu → Long/Uyên/Hà & KPI nhân sự",
    templateKey: "lab-unified",
    category: "STANDARD_TEST",
    ctaLabel: "Thêm phiếu test",
  },
  LAB_TAN_CUT: {
    title: "Hỗ trợ Cắt Vật tư LAB (Ngoài luồng chính)",
    subtitle: "Thái Thị Tân · Ghi nhận cắt liệu hỗ trợ khi cần (luồng chính đã đi thẳng Hằng/Hải → Hiệu)",
    templateKey: "lab-tan",
    category: "CUT_MATERIAL",
    ctaLabel: "Ghi cắt hỗ trợ (Chỉ/Bông gai)",
  },
  LAB_HAI_MERRELL: {
    title: "Spec Kinh doanh — Merrell",
    subtitle: "Nguyễn Thị Hải · Nhập liệu Test Color / Test Complete → chuyển thẳng sang Hiệu test",
    templateKey: "lab-unified",
    category: "SPEC_REVIEW",
    ctaLabel: "Nhập yêu cầu test Merrell",
  },
  LAB_HANG_CAT_SAUCONY: {
    title: "Spec Kinh doanh — CAT & Merrell",
    subtitle: "Lê Thị Thúy Hằng · Nhập liệu Test Color / Test Complete (CAT & Merrell) → chuyển thẳng sang Hiệu test",
    templateKey: "lab-unified",
    category: "SPEC_REVIEW",
    ctaLabel: "Nhập yêu cầu test CAT / Merrell",
  },
  LAB_LONG_PROP65: {
    title: "Kết quả 3.2 & Báo cáo Prop 65 (Cd / Pb)",
    subtitle: "Phạm Hoàng Phi Long · Nhập kết quả PASS/FAIL cho mẫu Hiệu đã test (Test lần đầu / Retest) & Prop 65",
    templateKey: "lab-unified",
    category: "PROP65_32",
    ctaLabel: "Nhập báo cáo Prop 65 / 3.2 mới",
  },
  LAB_UYEN_31_SLIP: {
    title: "Kết quả 3.1 & Slip Test (STD ≥0.3 ≤1.25)",
    subtitle: "Lý Nguyễn Phương Uyên · Nhập kết quả PASS/FAIL (lần đầu hoặc Retest kèm mã lỗi WTM/ST/WH)",
    templateKey: "lab-unified",
    category: "LAB31_SLIP",
    ctaLabel: "Nhập KQ 3.1 / Slip Test mới",
  },
  LAB_HIEU_SKU: {
    title: "Tiến hành Test LAB (Chưa nhập kết quả)",
    subtitle: "Bùi Văn Hiệu · Nhận trực tiếp từ Hằng & Hải → bấm Đang test / Đã test xong (chuyển Long/Uyên/Hà nhập KQ)",
    templateKey: "lab-unified",
    category: "TEST_EXECUTION",
    ctaLabel: "Ghi nhanh SKU ngoài luồng",
  },
  LAB_HA_COMPOUND_34: {
    title: "Compounds 3.1 · Đế nhập kho 3.4 · In / Ép",
    subtitle: "Nguyễn Thị Thu Hà · Nhập kết quả PASS/FAIL (lần đầu hoặc Retest đến khi đạt) kèm file báo cáo",
    templateKey: "lab-unified",
    category: "COMPOUND_34",
    ctaLabel: "Nhập KQ Compounds / 3.4 / In Ép",
  },
};

export default function LabPage() {
  const [me, setMe] = useState<SafeUser | null>(null);
  const [items, setItems] = useState<LabTestRecord[]>([]);
  const [facilities, setFacilities] = useState<FacStat[]>([]);
  const [staffKpis, setStaffKpis] = useState<StaffKpi[]>([]);
  const [queues, setQueues] = useState<PipelineQueues>({
    waitingCut: [],
    readyForTest: [],
    testing: [],
    pendingResult: [],
  });
  const [pendingRetests, setPendingRetests] = useState<LabTestRecord[]>([]);
  const [canSeeAllLab, setCanSeeAllLab] = useState(false);

  const [adminScope, setAdminScope] = useState<string>("LAB_MANAGER");
  const [facFilter, setFacFilter] = useState("ALL");
  const [labSearch, setLabSearch] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [subTab, setSubTab] = useState<"PRIMARY" | "SECONDARY" | "PRINT">("PRIMARY");
  const [showAllRetests, setShowAllRetests] = useState(false);
  const [toast, setToast] = useState<{ ok: boolean; msg: string } | null>(null);

  // Create modal
  const [modalOpen, setModalOpen] = useState(false);
  const [retestParent, setRetestParent] = useState<LabTestRecord | null>(null);

  // Quick Result Entry modal (for Long / Uyên / Hà / Admin on tested records)
  const [resultTarget, setResultTarget] = useState<LabTestRecord | null>(null);
  const [resForm, setResForm] = useState({
    result: "PASS" as "PASS" | "FAIL",
    testStage: "FIRST_TEST" as LabTestStage,
    retestRound: 1,
    facility: "LAB_31" as LabFacilityCode,
    failureCode: "",
    failureCodeCustom: "",
    actualValue: "",
    cdResult: "PASS" as "PASS" | "FAIL" | "N/A",
    pbResult: "PASS" as "PASS" | "FAIL" | "N/A",
    slipResult: "PASS" as "PASS" | "FAIL" | "N/A",
    bondingResult: "",
    flexingResult: "",
    finishedDate: todayYmd(),
    attachmentName: "",
    note: "",
  });

  // Manager Edit / Rollback modal (Vũ & Admin)
  const [editTarget, setEditTarget] = useState<LabTestRecord | null>(null);
  const [editForm, setEditForm] = useState({
    workflowStage: "READY_FOR_TEST" as LabTestRecord["workflowStage"],
    result: "PENDING" as "PENDING" | "PASS" | "FAIL",
    facility: "LAB_31" as LabFacilityCode,
    brand: "MERRELL" as LabBrand,
    styleCode: "",
    submissionNo: "",
    materialName: "",
    colorway: "",
    vendor: "",
    testDate: todayYmd(),
    testStage: "FIRST_TEST" as LabTestStage,
    retestRound: 1,
    failureCode: "",
    actualValue: "",
    conditionSummary: "",
    note: "",
  });

  // Cut quantities inline per WAITING_CUT row (Tân)
  const [cutQtyMap, setCutQtyMap] = useState<Record<string, number>>({});

  // Standalone creation form
  const [form, setForm] = useState({
    testDate: todayYmd(),
    receivedDate: todayYmd(),
    facility: "LAB_31" as LabFacilityCode,
    testType: "PHYSICAL" as LabTestType,
    taskCategory: "STANDARD_TEST" as LabTaskCategory,
    specTestType: "COLOR" as LabSpecTestType,
    testStage: "FIRST_TEST" as LabTestStage,
    retestRound: 1,
    brand: "MERRELL" as LabBrand,
    developmentTeam: "TBS Merrell PD Team",
    requestedLevel: "4 - Adult Casual",
    pdName: "",
    materialName: "",
    colorway: "",
    vendor: "",
    application: "Leather Upper",
    materialType: "new color",
    submissionNo: "",
    season: "SS28",
    outsoleCode: "",
    moldCode: "",
    soleType: "IP",
    lotDate: "",
    hardnessSpec: "",
    reinforcement: "",
    poNumber: "",
    styleCode: "",
    collectionName: "",
    groupName: "",
    rangeName: "",
    waitingReleaseDate: "",
    finishedDate: todayYmd(),
    actualValue: "",
    failureCode: "",
    failureCodeCustom: "",
    cdResult: "PASS" as "PASS" | "FAIL",
    pbResult: "PASS" as "PASS" | "FAIL",
    slipResult: "PASS" as "PASS" | "FAIL",
    bondingResult: "",
    flexingResult: "",
    wpFlexingResult: "",
    washingResult: "",
    centrifugeResult: "",
    uvResult: "",
    borrowSampleNote: "",
    resultOverride: "PASS" as "PASS" | "FAIL",
    skuCount: 1,
    cutQty: 2,
    attachmentName: "",
    conditionSummary: "",
  });

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        const u = d.user as SafeUser | null;
        setMe(u);
        const s = u?.taskScope;
        if (s && SCOPE_META[s]) {
          setForm((prev) => ({
            ...prev,
            taskCategory: SCOPE_META[s].category,
            brand: s === "LAB_HANG_CAT_SAUCONY" ? "CAT" : "MERRELL",
            developmentTeam:
              s === "LAB_HANG_CAT_SAUCONY" ? "62093 TBS CAT PD Team" : "TBS Merrell PD Team",
            facility: s === "LAB_LONG_PROP65" ? "LAB_32" : "LAB_31",
            testType:
              s === "LAB_LONG_PROP65"
                ? "SAFETY"
                : s === "LAB_HA_COMPOUND_34"
                ? "BONDING"
                : "PHYSICAL",
          }));
        }
      })
      .catch(() => {});
  }, []);

  const load = useCallback(async () => {
    const res = await fetch(`/api/lab?facility=${facFilter}`);
    if (res.ok) {
      const json = await res.json();
      setItems(json.items || []);
      setFacilities(json.facilities || []);
      setStaffKpis(json.staffKpis || []);
      setQueues(
        json.queues || { waitingCut: [], readyForTest: [], testing: [], pendingResult: [] }
      );
      setPendingRetests(json.pendingRetests || []);
      setCanSeeAllLab(Boolean(json.canSeeAllLab));
    }
  }, [facFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const isGuest = isGuestAccount(me);
  const activeScope = useMemo(() => {
    if (!me) return "LAB_MANAGER";
    if (isGuest) return "LAB_MANAGER";
    if (me.role === "QA_LAB" && me.taskScope) return me.taskScope;
    if (me.role === "ADMIN" || me.role === "DIRECTOR" || me.role === "LAB_MANAGER") {
      return adminScope;
    }
    return "LAB_MANAGER";
  }, [me, isGuest, adminScope]);

  const meta = SCOPE_META[activeScope] || SCOPE_META.LAB_MANAGER;
  const canManageLab = !isGuest && (me?.role === "ADMIN" || me?.role === "LAB_MANAGER");
  const isReadOnly = isGuest || me?.role === "DIRECTOR";
  const isExec = isGuest || me?.role === "ADMIN" || me?.role === "DIRECTOR" || me?.role === "LAB_MANAGER";
  const canDoCut = canManageLab || activeScope === "LAB_TAN_CUT";
  const canDoExecute = canManageLab || activeScope === "LAB_HIEU_SKU";
  const canEnterResult =
    canManageLab ||
    ["LAB_LONG_PROP65", "LAB_UYEN_31_SLIP", "LAB_HA_COMPOUND_34"].includes(activeScope);

  const showNotice = (ok: boolean, msg: string) => {
    setToast({ ok, msg });
    setTimeout(() => setToast(null), 5000);
  };

  // Pipeline action helper
  const triggerAction = async (
    id: string,
    action: "MARK_CUT" | "START_TEST" | "FINISH_TEST_PENDING_RESULT",
    extra?: { cutQty?: number; note?: string }
  ) => {
    const res = await fetch("/api/lab", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action, ...extra }),
    });
    const json = await res.json();
    if (!res.ok) {
      showNotice(false, json.error || "Không thể cập nhật trạng thái.");
      return;
    }
    showNotice(true, json.item?.conditionSummary || "Đã cập nhật tiến độ quy trình LAB!");
    load();
  };

  const openResultModal = (rec: LabTestRecord, forceRetest = false) => {
    setResultTarget(rec);
    const isRetest = forceRetest || rec.result === "FAIL";
    setResForm({
      result: "PASS",
      testStage: isRetest ? "RETEST" : "FIRST_TEST",
      retestRound: isRetest ? Math.max(2, (rec.retestRound || 1) + 1) : 1,
      facility:
        activeScope === "LAB_LONG_PROP65"
          ? "LAB_32"
          : activeScope === "LAB_UYEN_31_SLIP" || activeScope === "LAB_HA_COMPOUND_34"
          ? "LAB_31"
          : rec.facility,
      failureCode: "",
      failureCodeCustom: "",
      actualValue: rec.actualValue || "",
      cdResult: rec.cdResult || "PASS",
      pbResult: rec.pbResult || "PASS",
      slipResult: rec.slipResult || "PASS",
      bondingResult: rec.bondingResult || "",
      flexingResult: rec.flexingResult || "",
      finishedDate: todayYmd(),
      attachmentName: rec.attachmentName || "",
      note: "",
    });
  };

  const submitResultModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resultTarget) return;
    const effectiveFailureCode =
      resForm.failureCode === "OTHER" ? resForm.failureCodeCustom.trim() : resForm.failureCode;
    if (resForm.result === "FAIL" && !effectiveFailureCode) {
      showNotice(false, "Khi kết quả FAIL, vui lòng chọn mã lỗi hoặc nhập mã lỗi khác.");
      return;
    }
    const res = await fetch("/api/lab", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: resultTarget.id,
        action: "ENTER_RESULT",
        ...resForm,
        failureCode: effectiveFailureCode,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      showNotice(false, json.error || "Không thể lưu kết quả.");
      return;
    }
    setResultTarget(null);
    showNotice(true, `Đã nhập kết quả ${json.item.result} cho ${json.item.reportNo}!`);
    load();
  };

  const openEditModal = (rec: LabTestRecord) => {
    setEditTarget(rec);
    setEditForm({
      workflowStage: rec.workflowStage || "COMPLETED",
      result: rec.result,
      facility: rec.facility,
      brand: rec.brand || "MERRELL",
      styleCode: rec.styleCode || "",
      submissionNo: rec.submissionNo || "",
      materialName: rec.materialName || "",
      colorway: rec.colorway || "",
      vendor: rec.vendor || "",
      testDate: rec.testDate || todayYmd(),
      testStage: rec.testStage || "FIRST_TEST",
      retestRound: rec.retestRound || 1,
      failureCode: rec.failureCode || "",
      actualValue: rec.actualValue || "",
      conditionSummary: rec.conditionSummary || "",
      note: "",
    });
  };

  const submitEditModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    const res = await fetch("/api/lab", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: editTarget.id,
        action: "MANAGER_EDIT",
        ...editForm,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      showNotice(false, json.error || "Không thể cập nhật phiếu LAB.");
      return;
    }
    setEditTarget(null);
    const wfKey = (json.item.workflowStage || "COMPLETED") as keyof typeof LAB_WORKFLOW_LABELS;
    showNotice(
      true,
      `Đã cập nhật phiếu ${json.item.reportNo} → ${LAB_WORKFLOW_LABELS[wfKey]} (${json.item.result}).`
    );
    load();
  };

  const openCreateModal = (parent?: LabTestRecord) => {
    setRetestParent(parent || null);
    if (parent) {
      setForm((prev) => ({
        ...prev,
        testDate: todayYmd(),
        facility: parent.facility,
        testType: parent.testType,
        taskCategory: parent.taskCategory || SCOPE_META[activeScope]?.category || "STANDARD_TEST",
        testStage: "RETEST",
        retestRound: (parent.retestRound || 1) + 1,
        brand: parent.brand || "MERRELL",
        materialName: parent.materialName || "",
        colorway: parent.colorway || "",
        vendor: parent.vendor || "",
        outsoleCode: parent.outsoleCode || "",
        moldCode: parent.moldCode || "",
        styleCode: parent.styleCode,
        poNumber: parent.poNumber,
        submissionNo: parent.submissionNo || "",
        resultOverride: "PASS",
        failureCode: "",
        actualValue: "",
      }));
    } else {
      setForm((prev) => ({
        ...prev,
        taskCategory: SCOPE_META[activeScope]?.category || "STANDARD_TEST",
        testStage: "FIRST_TEST",
        retestRound: 1,
        brand: activeScope === "LAB_HANG_CAT_SAUCONY" ? "CAT" : "MERRELL",
        developmentTeam:
          activeScope === "LAB_HANG_CAT_SAUCONY"
            ? "62093 TBS CAT PD Team"
            : "TBS Merrell PD Team",
        facility: activeScope === "LAB_LONG_PROP65" ? "LAB_32" : "LAB_31",
        specTestType: "COLOR",
        materialType: "new color",
        materialName: "",
        styleCode: "",
        colorway: "",
        submissionNo: "",
        actualValue: "",
        failureCode: "",
        conditionSummary: "",
      }));
    }
    setModalOpen(true);
  };

  const handleSubmitCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const effectiveFailureCode =
      form.failureCode === "OTHER" ? form.failureCodeCustom.trim() : form.failureCode;
    if (
      canEnterResult &&
      activeScope !== "LAB_HIEU_SKU" &&
      form.resultOverride === "FAIL" &&
      !effectiveFailureCode &&
      !(activeScope === "LAB_LONG_PROP65" && (form.cdResult === "FAIL" || form.pbResult === "FAIL"))
    ) {
      showNotice(false, "Khi kết quả FAIL, vui lòng chọn mã lỗi hoặc nhập mã lỗi khác.");
      return;
    }

    const payload = {
      ...form,
      failureCode: effectiveFailureCode,
      parentTestId: retestParent?.id || null,
      specDecision: form.specTestType === "REUSE" ? "REUSE" : "NEED_TEST",
      styleCode: form.styleCode.trim() || form.submissionNo.trim() || "GENERAL",
      colorway: form.colorway.trim() || "STD",
      poNumber: form.poNumber.trim() || form.submissionNo.trim() || "N/A",
      samplesTested:
        activeScope === "LAB_TAN_CUT"
          ? Math.max(1, form.cutQty)
          : activeScope === "LAB_HIEU_SKU"
          ? Math.max(1, form.skuCount)
          : 1,
      samplesFailed: form.resultOverride === "FAIL" ? 1 : 0,
      testedByName: undefined,
    };

    const res = await fetch("/api/lab", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      showNotice(false, json.error || "Không thể lưu dữ liệu LAB.");
      return;
    }
    setModalOpen(false);
    setRetestParent(null);
    showNotice(true, `Đã lưu phiếu ${json.item.reportNo} — ${json.item.conditionSummary}`);
    load();
  };

  const deleteLab = async (id: string, reportNo: string) => {
    if (!window.confirm(`Bạn chắc chắn muốn XÓA phiếu LAB ${reportNo}? (Hành động sẽ ghi vào Audit Log.)`)) return;
    const res = await fetch(`/api/lab?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    const json = await res.json();
    if (!res.ok) {
      showNotice(false, json.error || "Không thể xóa phiếu LAB.");
      return;
    }
    showNotice(true, `Đã xóa phiếu LAB ${reportNo}.`);
    load();
  };

  const myKpi = staffKpis.find((k) => k.userId === me?.id);

  const normalizedSearch = labSearch.trim().toLowerCase();
  const matchLabFilter = (r: LabTestRecord) => {
    if (fromDate && r.testDate < fromDate) return false;
    if (toDate && r.testDate > toDate) return false;
    if (normalizedSearch) {
      const hay = [
        r.reportNo,
        r.styleCode,
        r.submissionNo,
        r.materialName,
        r.poNumber,
        r.colorway,
        r.vendor,
        r.brand,
        r.testerName,
        r.failureCode,
        r.conditionSummary,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!hay.includes(normalizedSearch)) return false;
    }
    return true;
  };

  const hasLabFilter = Boolean(normalizedSearch || fromDate || toDate);
  const filteredWaitingCut = queues.waitingCut.filter(matchLabFilter);
  const filteredReadyForTest = queues.readyForTest.filter(matchLabFilter);
  const filteredTesting = queues.testing.filter(matchLabFilter);
  const filteredPendingResult = queues.pendingResult.filter(matchLabFilter);
  const filteredPendingRetests = pendingRetests.filter(matchLabFilter);
  const filteredItems = items.filter(matchLabFilter);

  const stageBadge = (rec: LabTestRecord) => {
    const st = rec.workflowStage || "COMPLETED";
    if (st === "WAITING_CUT")
      return "bg-amber-50 text-amber-800 ring-amber-200";
    if (st === "READY_FOR_TEST")
      return "bg-sky-50 text-sky-800 ring-sky-200";
    if (st === "TESTING")
      return "bg-indigo-50 text-indigo-800 ring-indigo-200";
    if (st === "TESTED_PENDING_RESULT")
      return "bg-purple-50 text-purple-800 ring-purple-200";
    if (st === "FAIL_WAIT_RETEST")
      return "bg-rose-50 text-rose-700 ring-rose-200";
    return "bg-[#ecfdf5] text-[#065f46] ring-[#008744]/20";
  };

  return (
    <div className="space-y-5">
      {/* Header + Both Template & Live Report downloads */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display flex items-center gap-2 text-2xl font-bold text-[#0f172a]">
            <FlaskConical className="h-6 w-6 text-[#008744]" /> {meta.title}
          </h1>
          <p className="text-sm text-[#475569]">{meta.subtitle}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href={
              activeScope === "LAB_TAN_CUT"
                ? "/api/export/tracking-template?type=lab-tan&mode=template"
                : activeScope === "LAB_HAI_MERRELL" || activeScope === "LAB_HANG_CAT_SAUCONY"
                ? "/api/export/tracking-template?type=lab-spec&mode=template"
                : "/api/export/tracking-template?type=lab-unified&mode=template"
            }
            className="touch-target inline-flex items-center gap-2 rounded-xl border border-[#008744]/30 bg-[#ecfdf5] px-3.5 text-xs font-bold text-[#065f46] hover:bg-[#d1fae5]"
          >
            <FileSpreadsheet className="h-4 w-4 text-[#008744]" />
            {activeScope === "LAB_TAN_CUT"
              ? "Tải mẫu Tracking cắt liệu (Tân)"
              : activeScope === "LAB_HAI_MERRELL" || activeScope === "LAB_HANG_CAT_SAUCONY"
              ? "Tải mẫu Hằng/Hải (trống)"
              : "Tải Mẫu Tracking chung"}
          </a>
          {!isReadOnly && (
            <TrackingUploadButton module="LAB" label="Upload Excel (.xlsx)" onImported={load} />
          )}
          {(activeScope === "LAB_LONG_PROP65" || activeScope === "LAB_MANAGER" || me?.role === "ADMIN" || me?.role === "DIRECTOR") && (
            <a
              href="/prop65-rsl"
              className="touch-target inline-flex items-center gap-2 rounded-xl border border-indigo-300 bg-indigo-50 px-3.5 text-xs font-bold text-indigo-800 hover:bg-indigo-100"
            >
              <FlaskConical className="h-4 w-4 text-indigo-700" /> Mở trang Prop 65 &amp; RSL
            </a>
          )}
          <a
            href={`/api/export/tracking-template?type=${activeScope === "LAB_LONG_PROP65" ? "lab-prop65" : "lab-unified"}&mode=report`}
            className="touch-target inline-flex items-center gap-2 rounded-xl border border-[#ea580c]/30 bg-orange-50 px-3.5 text-xs font-bold text-[#c2410c] hover:bg-orange-100"
          >
            <Download className="h-4 w-4 text-[#ea580c]" /> Tải Báo cáo thực tế
          </a>
          {!isReadOnly && (
            <button
              onClick={() => openCreateModal()}
              className="touch-target inline-flex items-center gap-2 rounded-xl bg-[#008744] px-4 text-xs font-bold text-white shadow-sm hover:bg-[#15803d]"
            >
              <Plus className="h-4 w-4" /> {meta.ctaLabel}
            </button>
          )}
        </div>
      </div>

      {toast && (
        <div
          className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-sm font-semibold ${
            toast.ok
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          <span>{toast.msg}</span>
          <button onClick={() => setToast(null)} className="text-xs underline">
            Đóng
          </button>
        </div>
      )}

      {/* Connected 3-Step Pipeline Flow Strip (Hằng/Hải → Hiệu → Long/Uyên/Hà) */}
      <div className="grid gap-2.5 rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-xs sm:grid-cols-3">
        {[
          {
            step: "Bước 1",
            title: "Hằng & Hải (Spec)",
            desc: "Test Color / Test Complete → gửi thẳng Hiệu",
            count: items.filter((t) => t.specTestType === "COLOR" || t.specTestType === "COMPLETE").length,
            badge: "bg-emerald-50 text-emerald-700",
            active: activeScope === "LAB_HAI_MERRELL" || activeScope === "LAB_HANG_CAT_SAUCONY",
          },
          {
            step: "Bước 2",
            title: "Hiệu (Tiến hành test)",
            desc: "Chờ test / Đang test (chưa nhập KQ)",
            count: queues.readyForTest.length + queues.testing.length,
            badge: "bg-sky-50 text-sky-800",
            active: activeScope === "LAB_HIEU_SKU",
          },
          {
            step: "Bước 3",
            title: "Long · Uyên · Hà (KQ)",
            desc: "Chờ nhập PASS/FAIL · Retest · Prop 65",
            count: queues.pendingResult.length,
            badge: "bg-purple-50 text-purple-800",
            active: ["LAB_LONG_PROP65", "LAB_UYEN_31_SLIP", "LAB_HA_COMPOUND_34"].includes(activeScope),
          },
        ].map((s, idx) => (
          <div
            key={s.step}
            className={`relative flex items-center justify-between rounded-xl border p-3 ${
              s.active ? "border-[#008744] bg-[#ecfdf5]/50 ring-1 ring-[#008744]/20" : "border-slate-200 bg-slate-50/50"
            }`}
          >
            <div>
              <div className="text-[10px] font-extrabold tracking-wider text-slate-500 uppercase">
                {s.step}
              </div>
              <div className="text-xs font-bold text-[#0f172a]">{s.title}</div>
              <div className="text-[11px] text-slate-500">{s.desc}</div>
            </div>
            <div className="flex items-center gap-1.5">
              <span className={`rounded-full px-2.5 py-1 text-xs font-extrabold tabular-nums ${s.badge}`}>
                {s.count}
              </span>
              {idx < 2 && <ArrowRight className="hidden h-3.5 w-3.5 text-slate-300 sm:block" />}
            </div>
          </div>
        ))}
      </div>

      {/* Role switcher ONLY for Managers / PGĐ / Admin */}
      {isExec && (
        <div className="flex flex-wrap gap-1.5 rounded-2xl border border-[#e2e8f0] bg-white p-2">
          {Object.entries(SCOPE_META)
            .filter(([key]) => key !== "LAB_TAN_CUT")
            .map(([key]) => (
            <button
              key={key}
              onClick={() => {
                setAdminScope(key);
                setSubTab("PRIMARY");
              }}
              className={`rounded-xl px-3 py-1.5 text-[11px] font-bold transition ${
                adminScope === key
                  ? "bg-[#008744] text-white"
                  : "text-[#475569] hover:bg-slate-100"
              }`}
            >
              {key === "LAB_MANAGER"
                ? "Tổng quan (TP LAB)"
                : key === "LAB_HAI_MERRELL"
                ? "1. Hải (Merrell)"
                : key === "LAB_HANG_CAT_SAUCONY"
                ? "1. Hằng (CAT/Merrell)"
                : key === "LAB_HIEU_SKU"
                ? "2. Hiệu (Tiến hành test)"
                : key === "LAB_LONG_PROP65"
                ? "3. Long (Prop 65 & 3.2)"
                : key === "LAB_UYEN_31_SLIP"
                ? "3. Uyên (3.1 & Slip)"
                : "3. Hà (3.1/3.4/In Ép)"}
            </button>
          ))}
        </div>
      )}

      {/* Personal sub-tabs */}
      {activeScope === "LAB_UYEN_31_SLIP" && (
        <div className="flex gap-2">
          <button
            onClick={() => setSubTab("PRIMARY")}
            className={`rounded-xl px-4 py-2 text-xs font-bold ${
              subTab === "PRIMARY" ? "bg-[#008744] text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"
            }`}
          >
            Tổng hợp 3.1 Results
          </button>
          <button
            onClick={() => setSubTab("SECONDARY")}
            className={`rounded-xl px-4 py-2 text-xs font-bold ${
              subTab === "SECONDARY" ? "bg-[#008744] text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"
            }`}
          >
            Slip Test (STD: ≥0.3 ≤1.25)
          </button>
        </div>
      )}
      {activeScope === "LAB_HA_COMPOUND_34" && (
        <div className="flex flex-wrap gap-2">
          {[
            { k: "PRIMARY", l: "Compounds 3.1" },
            { k: "SECONDARY", l: "Đế nhập kho 3.4" },
            { k: "PRINT", l: "In / Ép (WTM31 · WTM401)" },
          ].map((tb) => (
            <button
              key={tb.k}
              onClick={() => setSubTab(tb.k as "PRIMARY" | "SECONDARY" | "PRINT")}
              className={`rounded-xl px-4 py-2 text-xs font-bold ${
                subTab === tb.k ? "bg-[#008744] text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"
              }`}
            >
              {tb.l}
            </button>
          ))}
        </div>
      )}

      {/* Executive / Manager Summary (Vũ / Tâm / Thành) */}
      {canSeeAllLab && activeScope === "LAB_MANAGER" && (
        <>
          <div className="grid gap-3 md:grid-cols-2">
            {facilities.map((f) => (
              <button
                key={f.facility}
                onClick={() => setFacFilter(facFilter === f.facility ? "ALL" : f.facility)}
                className={`rounded-2xl border p-4 text-left transition ${
                  facFilter === f.facility
                    ? "border-[#008744] bg-[#ecfdf5] ring-2 ring-[#008744]/20"
                    : "border-[#e2e8f0] bg-white hover:border-[#008744]/50"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="text-sm font-bold text-[#0f172a]">{f.label}</div>
                  <span className="rounded-full bg-[#ecfdf5] px-2.5 py-0.5 text-[11px] font-bold text-[#065f46]">
                    Pass {f.passRate}%
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-600">
                  <span>Tổng: <b className="text-slate-900">{f.total}</b></span>
                  <span className="text-emerald-700">PASS: <b>{f.pass}</b></span>
                  <span className="text-rose-700">FAIL: <b>{f.fail}</b></span>
                  <span className="text-purple-700">Chờ xử lý/KQ: <b>{f.pending}</b></span>
                </div>
              </button>
            ))}
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-xs">
            <div className="border-b border-slate-100 px-5 py-3 text-sm font-bold text-[#0f172a]">
              Bảng KPI Tự động Toàn Phòng LAB (7 Nhân sự — không nhập trùng)
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead className="bg-slate-50 font-bold text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-2.5">Nhân sự</th>
                    <th className="px-4 py-2.5">Phạm vi</th>
                    <th className="px-4 py-2.5 text-right">Hôm nay</th>
                    <th className="px-4 py-2.5 text-right">Tổng liên quan</th>
                    <th className="px-4 py-2.5 text-right">Color / Complete / Reuse</th>
                    <th className="px-4 py-2.5 text-right">Cắt / SKU</th>
                    <th className="px-4 py-2.5 text-right">PASS / FAIL / Chờ KQ</th>
                    <th className="px-4 py-2.5 text-right">Retest</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {staffKpis
                    .filter((k) => k.taskScope !== "LAB_MANAGER")
                    .map((k) => (
                      <tr key={k.userId} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5 font-bold text-[#0f172a]">{k.fullName}</td>
                        <td className="px-4 py-2.5 text-slate-500">{k.title}</td>
                        <td className="px-4 py-2.5 text-right font-bold text-[#008744] tabular-nums">{k.todayRecords}</td>
                        <td className="px-4 py-2.5 text-right font-bold tabular-nums">{k.totalRecords}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-slate-600">
                          {k.colorCount} / {k.completeCount} / {k.reuseCount}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-slate-600">
                          {k.totalCut} / {k.totalSku}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums">
                          <span className="font-bold text-emerald-700">{k.passCount}</span> /{" "}
                          <span className="font-bold text-rose-700">{k.failCount}</span> /{" "}
                          <span className="font-bold text-purple-700">{k.pendingCount}</span>
                        </td>
                        <td className="px-4 py-2.5 text-right font-bold text-[#ea580c] tabular-nums">
                          {k.retestCount}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Personal compact KPI card for QA_LAB */}
      {!canSeeAllLab && myKpi && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-[#e2e8f0] bg-white p-3.5">
            <div className="text-[11px] font-semibold text-slate-500">Hôm nay</div>
            <div className="mt-1 text-2xl font-extrabold text-[#008744] tabular-nums">{myKpi.todayRecords}</div>
          </div>
          <div className="rounded-2xl border border-[#e2e8f0] bg-white p-3.5">
            <div className="text-[11px] font-semibold text-slate-500">Tổng đã xử lý</div>
            <div className="mt-1 text-2xl font-extrabold text-[#0f172a] tabular-nums">{myKpi.totalRecords}</div>
          </div>
          <div className="rounded-2xl border border-[#e2e8f0] bg-white p-3.5">
            <div className="text-[11px] font-semibold text-slate-500">
              {activeScope === "LAB_TAN_CUT"
                ? "Tổng SL cắt"
                : activeScope === "LAB_HIEU_SKU"
                ? "Tổng SKU đã test"
                : "Test Color / Complete"}
            </div>
            <div className="mt-1 text-2xl font-extrabold text-[#0f172a] tabular-nums">
              {activeScope === "LAB_TAN_CUT"
                ? myKpi.totalCut
                : activeScope === "LAB_HIEU_SKU"
                ? myKpi.totalSku
                : `${myKpi.colorCount} / ${myKpi.completeCount}`}
            </div>
          </div>
          <div className="rounded-2xl border border-[#e2e8f0] bg-white p-3.5">
            <div className="text-[11px] font-semibold text-slate-500">PASS / FAIL / Chờ KQ</div>
            <div className="mt-1 text-lg font-extrabold tabular-nums">
              <span className="text-emerald-700">{myKpi.passCount}</span> /{" "}
              <span className="text-rose-700">{myKpi.failCount}</span> /{" "}
              <span className="text-purple-700">{myKpi.pendingCount}</span>
            </div>
          </div>
        </div>
      )}

      {/* ==================== FAST ID SEARCH & DATE FILTER BAR ==================== */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-[#e2e8f0] bg-white p-3 shadow-xs">
        <div className="relative min-w-[230px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={labSearch}
            onChange={(e) => setLabSearch(e.target.value)}
            placeholder="Tìm nhanh ID / Stock / SUB# / Material / Số phiếu..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2 pr-8 pl-9 text-xs font-medium text-slate-800 outline-none focus:border-[#008744] focus:bg-white"
          />
          {labSearch && (
            <button
              type="button"
              onClick={() => setLabSearch("")}
              title="Xóa từ khóa tìm kiếm"
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <div className="flex items-center gap-1.5 text-xs">
          <span className="font-semibold text-slate-500">Từ ngày</span>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-[#008744]"
          />
        </div>
        <div className="flex items-center gap-1.5 text-xs">
          <span className="font-semibold text-slate-500">Đến ngày</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-[#008744]"
          />
        </div>
        {hasLabFilter && (
          <button
            type="button"
            onClick={() => {
              setLabSearch("");
              setFromDate("");
              setToDate("");
            }}
            className="rounded-xl border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-200"
          >
            Xóa lọc
          </button>
        )}
        <span className="ml-auto rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600 tabular-nums">
          {filteredItems.length} / {items.length} phiếu
        </span>
      </div>

      {/* ==================== QUEUE 1: WAITING_CUT (Tân + Managers) ==================== */}
      {filteredWaitingCut.length > 0 && (canDoCut || activeScope === "LAB_MANAGER") && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50/70 p-4 shadow-xs">
          <div className="mb-3 flex items-center gap-2 text-xs font-extrabold text-amber-900 uppercase">
            <Scissors className="h-4 w-4 text-amber-700" />
            Hàng đợi chờ cắt liệu từ Hải &amp; Hằng ({filteredWaitingCut.length})
          </div>
          <div className="space-y-2">
            {filteredWaitingCut.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-3 ring-1 ring-amber-200"
              >
                <div className="min-w-0 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5 font-bold text-[#0f172a]">
                    <span className="rounded bg-slate-900 px-1.5 py-0.5 text-[10px] text-white">
                      {r.brand}
                    </span>
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] text-amber-900">
                      {r.specTestType ? LAB_SPEC_TEST_LABELS[r.specTestType] : r.materialType}
                    </span>
                    <span>{r.materialName || r.styleCode}</span>
                  </div>
                  <div className="mt-1 text-[11px] text-slate-600">
                    Màu: <b>{r.colorway}</b> · NCC: {r.vendor || "—"} · ID: <b>{r.submissionNo || r.styleCode}</b> · Yêu cầu bởi: <b>{r.testerName}</b>
                  </div>
                </div>
                {canDoCut && !isReadOnly && (
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      value={cutQtyMap[r.id] ?? 4}
                      onChange={(e) =>
                        setCutQtyMap((prev) => ({
                          ...prev,
                          [r.id]: Math.max(1, Number(e.target.value) || 1),
                        }))
                      }
                      className="w-16 rounded-lg border border-slate-300 px-2 py-1.5 text-center text-xs font-bold"
                      title="Số lượng liệu đã cắt"
                    />
                    <button
                      onClick={() =>
                        triggerAction(r.id, "MARK_CUT", { cutQty: cutQtyMap[r.id] ?? 4 })
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#008744] px-3 py-2 text-xs font-bold text-white hover:bg-[#15803d]"
                    >
                      <Send className="h-3.5 w-3.5" /> Đã cắt → Chuyển Hiệu test
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== QUEUE 2: READY_FOR_TEST & TESTING (Hiệu + Managers) ==================== */}
      {(filteredReadyForTest.length > 0 || filteredTesting.length > 0) &&
        (canDoExecute || activeScope === "LAB_MANAGER") && (
          <div className="rounded-2xl border border-sky-300 bg-sky-50/70 p-4 shadow-xs">
            <div className="mb-3 flex items-center gap-2 text-xs font-extrabold text-sky-900 uppercase">
              <Play className="h-4 w-4 text-sky-700" />
              Hàng đợi Hiệu tiến hành test — chưa nhập kết quả ({filteredReadyForTest.length + filteredTesting.length})
            </div>
            <div className="space-y-2">
              {[...filteredTesting, ...filteredReadyForTest].map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-3 ring-1 ring-sky-200"
                >
                  <div className="min-w-0 text-xs">
                    <div className="flex flex-wrap items-center gap-1.5 font-bold text-[#0f172a]">
                      <span className="rounded bg-slate-900 px-1.5 py-0.5 text-[10px] text-white">
                        {r.brand}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          r.workflowStage === "TESTING"
                            ? "bg-indigo-100 text-indigo-800"
                            : "bg-sky-100 text-sky-800"
                        }`}
                      >
                        {r.workflowStage === "TESTING" ? "Đang test" : "Chờ test"}
                      </span>
                      <span>{r.materialName || r.styleCode}</span>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-600">
                      Comment: <b className="text-[#0f172a]">{r.conditionSummary || "—"}</b>
                    </div>
                    <div className="mt-0.5 text-[10px] text-slate-500">
                      Stock/ID: <b>{r.styleCode}</b> · Gửi bởi: <b>{r.testerName}</b>
                    </div>
                  </div>
                  {canDoExecute && !isReadOnly && (
                    <button
                      onClick={() => triggerAction(r.id, "START_TEST")}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#008744] px-4 py-2 text-xs font-bold text-white hover:bg-[#15803d]"
                    >
                      <Play className="h-3.5 w-3.5" /> Bắt đầu test
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

      {/* ==================== QUEUE 3: TESTED_PENDING_RESULT (Long / Uyên / Hà + Managers) ==================== */}
      {filteredPendingResult.length > 0 && (canEnterResult || activeScope === "LAB_MANAGER") && (
        <div className="rounded-2xl border border-purple-300 bg-purple-50/70 p-4 shadow-xs">
          <div className="mb-3 flex items-center gap-2 text-xs font-extrabold text-purple-900 uppercase">
            <FlaskConical className="h-4 w-4 text-purple-700" />
            Hàng đợi Hiệu đã test xong — Chờ nhập kết quả PASS / FAIL ({filteredPendingResult.length})
          </div>
          <div className="space-y-2">
            {filteredPendingResult.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-3 ring-1 ring-purple-200"
              >
                <div className="min-w-0 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5 font-bold text-[#0f172a]">
                    <span className="rounded bg-slate-900 px-1.5 py-0.5 text-[10px] text-white">
                      {r.brand}
                    </span>
                    <span className="rounded bg-purple-100 px-1.5 py-0.5 text-[10px] text-purple-900">
                      {r.facility === "LAB_32" ? "Lab 3.2" : "Lab 3.1"}
                    </span>
                    <span>{r.materialName || r.styleCode}</span>
                  </div>
                  <div className="mt-1 text-[11px] text-slate-600">
                    ID/Stock: <b>{r.submissionNo || r.styleCode}</b> · Màu: {r.colorway} · Người test: <b>{r.testedByName || "Bùi Văn Hiệu"}</b>
                  </div>
                </div>
                {canEnterResult && !isReadOnly && (
                  <button
                    onClick={() => openResultModal(r, false)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#ea580c] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#c2410c]"
                  >
                    Nhập kết quả PASS / FAIL
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== QUEUE 4: FAIL WAITING RETEST ==================== */}
      {filteredPendingRetests.length > 0 && (canEnterResult || activeScope === "LAB_MANAGER") && (
        <div className="rounded-2xl border border-rose-300 bg-rose-50/80 p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-extrabold text-rose-900 uppercase">
              Cần Retest đến khi Đạt ({filteredPendingRetests.length})
            </div>
            {filteredPendingRetests.length > 6 && !hasLabFilter && (
              <button
                type="button"
                onClick={() => setShowAllRetests((v) => !v)}
                className="rounded-lg border border-rose-300 bg-white px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
              >
                {showAllRetests
                  ? "Thu gọn (hiện 6)"
                  : `Xem tất cả ${filteredPendingRetests.length} báo cáo (+${filteredPendingRetests.length - 6})`}
              </button>
            )}
          </div>
          <div className="grid gap-2 md:grid-cols-2">
            {(showAllRetests || hasLabFilter ? filteredPendingRetests : filteredPendingRetests.slice(0, 6)).map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-3 text-xs ring-1 ring-rose-200"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-slate-900">
                    {r.styleCode} · {r.failureCode || "FAIL"} (Lần {r.retestRound || 1})
                  </div>
                  <div className="text-[11px] text-slate-600">{r.conditionSummary}</div>
                  <div className="mt-0.5 text-[10px] text-slate-400">
                    {r.reportNo} · {formatDateVi(r.testDate)}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {canManageLab && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditModal(r)}
                        title={`Sửa / Lùi bước phiếu ${r.reportNo}`}
                        className="rounded-lg border border-blue-200 bg-blue-50 p-1.5 text-blue-700 hover:bg-blue-100"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteLab(r.id, r.reportNo)}
                        title={`Xóa phiếu ${r.reportNo}`}
                        className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                  {canEnterResult && !isReadOnly && (
                    <button
                      onClick={() => openResultModal(r, true)}
                      className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-rose-700"
                    >
                      <RefreshCw className="h-3 w-3" /> Retest lần {(r.retestRound || 1) + 1}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Records Table */}
      <div className="overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-left text-xs">
            <thead className="bg-slate-50 font-bold tracking-wide text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3">Số phiếu / Ngày</th>
                <th className="px-4 py-3">Trạng thái luồng</th>
                <th className="px-4 py-3">Hãng / Loại test</th>
                <th className="px-4 py-3">Stock / ID / Material</th>
                <th className="px-4 py-3">Nhân sự chuỗi</th>
                <th className="px-4 py-3">Lần test / Chi tiết KQ</th>
                <th className="px-4 py-3 text-center">Kết quả</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-xs text-slate-500">
                    {hasLabFilter
                      ? "Không tìm thấy phiếu LAB nào khớp bộ lọc / từ khóa ID hiện tại."
                      : "Chưa có dữ liệu phiếu LAB nào."}
                  </td>
                </tr>
              ) : (
                filteredItems.map((t) => (
                <tr key={t.id} className="align-top hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="font-bold text-slate-900">{t.reportNo}</div>
                    <div className="text-[11px] text-slate-500">{formatDateVi(t.testDate)}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold ring-1 ${stageBadge(t)}`}>
                      {LAB_WORKFLOW_LABELS[t.workflowStage || "COMPLETED"]}
                    </span>
                    <div className="mt-1 text-[10px] text-slate-500">
                      {t.facility === "LAB_32" ? "Lab Mẫu 3.2" : "Lab Mẫu 3.1"}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-bold text-[#008744]">{t.brand || "TBS"}</div>
                    <div className="text-[11px] text-slate-600">
                      {t.specTestType ? LAB_SPEC_TEST_LABELS[t.specTestType].split(" (")[0] : t.testType}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-bold text-slate-900">{t.styleCode}</div>
                    <div className="text-[11px] text-slate-600">{t.materialName || t.poNumber}</div>
                    {t.colorway && t.colorway !== "STD" && (
                      <div className="text-[10px] text-slate-400">Màu: {t.colorway}</div>
                    )}
                    {t.attachmentName && (
                      <div className="mt-0.5 inline-flex items-center gap-1 text-[10px] text-blue-700">
                        <Paperclip className="h-3 w-3" /> {t.attachmentName}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-[11px] text-slate-600">
                    <div>Lập: <b className="text-slate-800">{t.testerName}</b></div>
                    {t.cutByName && <div>Cắt: <b>{t.cutByName}</b> ({t.cutQty || 0})</div>}
                    {t.testedByName && <div>Test: <b>{t.testedByName}</b></div>}
                    {t.resultByName && <div>KQ: <b>{t.resultByName}</b></div>}
                  </td>
                  <td className="max-w-xs px-4 py-3 text-[11px] text-slate-700">
                    <div className="mb-0.5 flex flex-wrap items-center gap-1">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                        {t.testStage === "RETEST" || (t.retestRound || 1) > 1
                          ? `Retest lần ${t.retestRound || 2}`
                          : "Test lần đầu"}
                      </span>
                      {t.failureCode && (
                        <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                          {t.failureCode}
                        </span>
                      )}
                      {t.cdResult && t.cdResult !== "N/A" && (
                        <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-blue-800">
                          Cd:{t.cdResult} · Pb:{t.pbResult}
                        </span>
                      )}
                    </div>
                    <div>{t.conditionSummary}</div>
                    {t.actualValue && (
                      <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                        Đo thực tế: {t.actualValue}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <div className="flex items-center justify-center gap-1.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-extrabold ring-1 ${
                          t.result === "PASS"
                            ? "bg-[#ecfdf5] text-[#065f46] ring-[#008744]/25"
                            : t.result === "FAIL"
                            ? "bg-rose-50 text-rose-700 ring-rose-200"
                            : "bg-purple-50 text-purple-800 ring-purple-200"
                        }`}
                      >
                        {t.result === "PENDING" ? "CHỜ KQ" : t.result}
                      </span>
                      {canManageLab && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditModal(t)}
                            title={`Sửa / Lùi bước phiếu ${t.reportNo}`}
                            className="rounded-lg p-1 text-blue-600 hover:bg-blue-50"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteLab(t.id, t.reportNo)}
                            title={`Xóa phiếu ${t.reportNo}`}
                            className="rounded-lg p-1 text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ==================== MODAL: ENTER RESULT (LONG / UYÊN / HÀ) ==================== */}
      {resultTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={submitResultModal}
            className="w-full max-w-xl space-y-3.5 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-bold text-[#0f172a]">
                  Nhập kết quả LAB — {resultTarget.reportNo}
                </h3>
                <p className="text-xs text-slate-500">
                  {resultTarget.brand} · {resultTarget.materialName || resultTarget.styleCode} · Test bởi: {resultTarget.testedByName || "Bùi Văn Hiệu"}
                </p>
              </div>
              <button type="button" onClick={() => setResultTarget(null)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Loại test</label>
                <select
                  value={resForm.testStage}
                  onChange={(e) => {
                    const st = e.target.value as LabTestStage;
                    setResForm((p) => ({
                      ...p,
                      testStage: st,
                      retestRound: st === "RETEST" ? Math.max(2, p.retestRound) : 1,
                    }));
                  }}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                >
                  <option value="FIRST_TEST">Test lần đầu</option>
                  <option value="RETEST">Retest</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Lần thứ mấy</label>
                <input
                  type="number"
                  min={resForm.testStage === "RETEST" ? 2 : 1}
                  max={20}
                  value={resForm.retestRound}
                  onChange={(e) =>
                    setResForm((p) => ({ ...p, retestRound: Math.max(1, Number(e.target.value) || 1) }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Kết quả</label>
                <select
                  value={resForm.result}
                  onChange={(e) => setResForm((p) => ({ ...p, result: e.target.value as "PASS" | "FAIL" }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-extrabold"
                >
                  <option value="PASS">PASS (Đạt)</option>
                  <option value="FAIL">FAIL (Không đạt)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Phòng LAB</label>
                <select
                  value={resForm.facility}
                  onChange={(e) => setResForm((p) => ({ ...p, facility: e.target.value as LabFacilityCode }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                >
                  <option value="LAB_31">Lab Mẫu 3.1 Testing</option>
                  <option value="LAB_32">Lab Mẫu 3.2 Testing</option>
                </select>
              </div>

              {activeScope === "LAB_LONG_PROP65" && (
                <div className="col-span-full rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-2 text-[11px] font-medium text-indigo-800">
                  Prop 65 (Cd / Pb) và RSL đã được tách sang mục riêng{" "}
                  <a href="/prop65-rsl" className="font-bold underline hover:text-indigo-950">
                    Prop 65 &amp; RSL
                  </a>
                  . Ở đây chỉ nhập kết quả chung 3.1 / 3.2.
                </div>
              )}

              {activeScope === "LAB_UYEN_31_SLIP" && (
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">Slip Test (≥0.3 ≤1.25)</label>
                  <select
                    value={resForm.slipResult}
                    onChange={(e) => setResForm((p) => ({ ...p, slipResult: e.target.value as "PASS" | "FAIL" | "N/A" }))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                  >
                    <option value="PASS">PASS</option>
                    <option value="FAIL">FAIL</option>
                    <option value="N/A">N/A</option>
                  </select>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Ngày hoàn thành</label>
                <input
                  type="date"
                  value={resForm.finishedDate}
                  onChange={(e) => setResForm((p) => ({ ...p, finishedDate: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
            </div>

            {resForm.result === "FAIL" && (
              <div>
                <label className="mb-1 block text-xs font-bold text-rose-700">
                  Mã lỗi LAB (bắt buộc khi FAIL — 35 mã chuẩn Excel)
                </label>
                <select
                  required
                  value={resForm.failureCode}
                  onChange={(e) => setResForm((p) => ({ ...p, failureCode: e.target.value }))}
                  className="w-full rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-bold"
                >
                  <option value="">-- Chọn mã lỗi WTM / ST / WH --</option>
                  {LAB_FAILURE_CODES.map((fc) => (
                    <option key={fc.code} value={`${fc.code}: ${fc.name}`}>
                      {fc.code} — {fc.name}
                    </option>
                  ))}
                  <option value="OTHER">Khác (tự nhập mã lỗi)</option>
                </select>
                {resForm.failureCode === "OTHER" && (
                  <input
                    required
                    placeholder="Nhập mã lỗi / mô tả lỗi khác..."
                    value={resForm.failureCodeCustom}
                    onChange={(e) => setResForm((p) => ({ ...p, failureCodeCustom: e.target.value }))}
                    className="mt-2 w-full rounded-xl border border-rose-300 bg-white px-3 py-2 text-xs font-medium outline-none focus:border-rose-500"
                  />
                )}
              </div>
            )}

            <input
              placeholder="Số thực tế đo được (VD: WTM30 L:4.4 W:3.5 / STD:4.5 hoặc 0.98/0.5/0.74/0.34)"
              value={resForm.actualValue}
              onChange={(e) => setResForm((p) => ({ ...p, actualValue: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
            <input
              placeholder="Ghi chú thêm (nếu có)"
              value={resForm.note}
              onChange={(e) => setResForm((p) => ({ ...p, note: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setResultTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#008744] px-5 py-2 text-xs font-bold text-white"
              >
                Lưu kết quả
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: CREATE NEW RECORD (ROLE-TAILORED) ==================== */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSubmitCreate}
            className="max-h-[90vh] w-full max-w-xl space-y-3.5 overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">
                {retestParent ? `Retest lần ${(retestParent.retestRound || 1) + 1}` : meta.ctaLabel}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>

            {/* 1. HẢI & HẰNG: Spec kinh doanh (Test Color / Test Complete / Dùng lại) */}
            {(activeScope === "LAB_HAI_MERRELL" || activeScope === "LAB_HANG_CAT_SAUCONY") && (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { k: "COLOR", label: "Test Color", desc: "Liệu nhắc lại khác màu" },
                      { k: "COMPLETE", label: "Test Complete", desc: "Liệu mới hoàn toàn" },
                      { k: "REUSE", label: "Dùng lại", desc: "Đã có ID / Share" },
                    ] as const
                  ).map((opt) => (
                    <button
                      type="button"
                      key={opt.k}
                      onClick={() =>
                        setForm((p) => ({
                          ...p,
                          specTestType: opt.k,
                          materialType:
                            opt.k === "COLOR" ? "new color" : opt.k === "COMPLETE" ? "new material" : "existing",
                        }))
                      }
                      className={`rounded-xl border p-2.5 text-left transition ${
                        form.specTestType === opt.k
                          ? "border-[#008744] bg-[#ecfdf5] ring-1 ring-[#008744]"
                          : "border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      <div className="text-xs font-extrabold text-[#0f172a]">{opt.label}</div>
                      <div className="text-[10px] text-slate-500">{opt.desc}</div>
                    </button>
                  ))}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <select
                    value={form.brand}
                    onChange={(e) => setForm({ ...form, brand: e.target.value as LabBrand })}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                  >
                    {activeScope === "LAB_HAI_MERRELL" ? (
                      <option value="MERRELL">Merrell</option>
                    ) : (
                      <>
                        <option value="CAT">CAT</option>
                        <option value="SAUCONY">Saucony</option>
                      </>
                    )}
                  </select>
                  <input
                    placeholder="Development Team (VD: 62093 TBS CAT PD Team)"
                    value={form.developmentTeam}
                    onChange={(e) => setForm({ ...form, developmentTeam: e.target.value })}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                  <input
                    required
                    placeholder="Material Name"
                    value={form.materialName}
                    onChange={(e) => setForm({ ...form, materialName: e.target.value })}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                  <input
                    required
                    placeholder="Color (VD: BIRCH 13-0905TPG)"
                    value={form.colorway}
                    onChange={(e) => setForm({ ...form, colorway: e.target.value })}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                  <input
                    placeholder="Vendor / Supplier"
                    value={form.vendor}
                    onChange={(e) => setForm({ ...form, vendor: e.target.value })}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                  <input
                    placeholder="Submission No. / ID"
                    value={form.submissionNo}
                    onChange={(e) => setForm({ ...form, submissionNo: e.target.value })}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                  <input
                    placeholder="Application (Leather Upper, Mesh, Lace...)"
                    value={form.application}
                    onChange={(e) => setForm({ ...form, application: e.target.value })}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                  <input
                    placeholder="Requested Level (VD: 4 - Adult Casual)"
                    value={form.requestedLevel}
                    onChange={(e) => setForm({ ...form, requestedLevel: e.target.value })}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                  <input
                    placeholder="Mã Stock / Pattern"
                    value={form.styleCode}
                    onChange={(e) => setForm({ ...form, styleCode: e.target.value })}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs uppercase"
                  />
                  <input
                    placeholder="Season (VD: SS28)"
                    value={form.season}
                    onChange={(e) => setForm({ ...form, season: e.target.value })}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs uppercase"
                  />
                </div>
                <input
                  placeholder="Comment (VD: Additional Color for 21004821...)"
                  value={form.conditionSummary}
                  onChange={(e) => setForm({ ...form, conditionSummary: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
            )}

            {/* 2. TÂN: Ad-hoc cutting */}
            {activeScope === "LAB_TAN_CUT" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <select
                  value={form.brand}
                  onChange={(e) => setForm({ ...form, brand: e.target.value as LabBrand })}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                >
                  {(Object.entries(LAB_BRAND_LABELS) as Array<[LabBrand, string]>).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  required
                  placeholder="SL liệu đã cắt"
                  value={form.cutQty}
                  onChange={(e) => setForm({ ...form, cutQty: Number(e.target.value) })}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                />
                <input
                  required
                  placeholder="Tên vật tư (VD: Chỉ M40 / Bông gai / Suede)"
                  value={form.materialName}
                  onChange={(e) => setForm({ ...form, materialName: e.target.value })}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
                <input
                  placeholder="Màu sắc"
                  value={form.colorway}
                  onChange={(e) => setForm({ ...form, colorway: e.target.value })}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
            )}

            {/* 3. HIỆU: Ultra-minimal SKU test (NO pass/fail!) */}
            {activeScope === "LAB_HIEU_SKU" && (
              <div className="space-y-3">
                <div className="rounded-xl bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-800">
                  Lưu ý: Anh Hiệu chỉ cập nhật tiến hành test &amp; số SKU — <b>chưa có kết quả PASS/FAIL</b> (Long/Uyên/Hà sẽ nhập sau).
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="date"
                    value={form.testDate}
                    onChange={(e) => setForm({ ...form, testDate: e.target.value })}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                  <select
                    value={form.brand}
                    onChange={(e) => setForm({ ...form, brand: e.target.value as LabBrand })}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                  >
                    <option value="CAT">CAT</option>
                    <option value="MERRELL">Merrell</option>
                    <option value="SAUCONY">Saucony</option>
                  </select>
                  <input
                    type="number"
                    min={1}
                    required
                    placeholder="Số SKU test hôm nay"
                    value={form.skuCount}
                    onChange={(e) => setForm({ ...form, skuCount: Number(e.target.value) })}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                  />
                  <input
                    required
                    placeholder="Material"
                    value={form.materialName}
                    onChange={(e) => setForm({ ...form, materialName: e.target.value })}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
              </div>
            )}

            {/* 4. LONG (Prop 65 Cd/Pb & 3.2), UYÊN (3.1/Slip), HÀ (Compounds 3.1 / Đế 3.4 / In Ép) */}
            {(canEnterResult || activeScope === "LAB_MANAGER") &&
              activeScope !== "LAB_HIEU_SKU" &&
              activeScope !== "LAB_TAN_CUT" &&
              activeScope !== "LAB_HAI_MERRELL" &&
              activeScope !== "LAB_HANG_CAT_SAUCONY" && (
                <div className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <select
                      value={form.testStage}
                      onChange={(e) => {
                        const st = e.target.value as LabTestStage;
                        setForm((p) => ({
                          ...p,
                          testStage: st,
                          retestRound: st === "RETEST" ? Math.max(2, p.retestRound) : 1,
                        }));
                      }}
                      className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                    >
                      <option value="FIRST_TEST">Loại: Test lần đầu</option>
                      <option value="RETEST">Loại: Retest</option>
                    </select>
                    <input
                      type="number"
                      min={form.testStage === "RETEST" ? 2 : 1}
                      max={20}
                      placeholder="Lần thứ mấy"
                      value={form.retestRound}
                      onChange={(e) => setForm({ ...form, retestRound: Math.max(1, Number(e.target.value) || 1) })}
                      className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                    />
                    <input
                      required
                      placeholder="Stock / LAB ID"
                      value={form.styleCode}
                      onChange={(e) => setForm({ ...form, styleCode: e.target.value })}
                      className="rounded-xl border border-slate-200 px-3 py-2 text-xs uppercase"
                    />
                    <input
                      placeholder="Pattern / Material"
                      value={form.materialName}
                      onChange={(e) => setForm({ ...form, materialName: e.target.value })}
                      className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    />
                    <input
                      placeholder="Color"
                      value={form.colorway}
                      onChange={(e) => setForm({ ...form, colorway: e.target.value })}
                      className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                    />
                    <select
                      value={form.resultOverride}
                      onChange={(e) => setForm({ ...form, resultOverride: e.target.value as "PASS" | "FAIL" })}
                      className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-extrabold"
                    >
                      <option value="PASS">Kết quả: PASS</option>
                      <option value="FAIL">Kết quả: FAIL</option>
                    </select>

                    {activeScope === "LAB_LONG_PROP65" && (
                      <>
                        <select
                          value={form.cdResult}
                          onChange={(e) => setForm({ ...form, cdResult: e.target.value as "PASS" | "FAIL" })}
                          className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold"
                        >
                          <option value="PASS">Prop 65 — Cd: PASS</option>
                          <option value="FAIL">Prop 65 — Cd: FAIL</option>
                        </select>
                        <select
                          value={form.pbResult}
                          onChange={(e) => setForm({ ...form, pbResult: e.target.value as "PASS" | "FAIL" })}
                          className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold"
                        >
                          <option value="PASS">Prop 65 — Pb: PASS</option>
                          <option value="FAIL">Prop 65 — Pb: FAIL</option>
                        </select>
                        <input
                          placeholder="SUB#"
                          value={form.submissionNo}
                          onChange={(e) => setForm({ ...form, submissionNo: e.target.value })}
                          className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                        />
                        <input
                          placeholder="Collection Name"
                          value={form.collectionName}
                          onChange={(e) => setForm({ ...form, collectionName: e.target.value })}
                          className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                        />
                      </>
                    )}

                    {activeScope === "LAB_UYEN_31_SLIP" && (
                      <>
                        <select
                          value={form.slipResult}
                          onChange={(e) => setForm({ ...form, slipResult: e.target.value as "PASS" | "FAIL" })}
                          className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                        >
                          <option value="PASS">Slip Test: PASS</option>
                          <option value="FAIL">Slip Test: FAIL</option>
                        </select>
                        <input
                          placeholder="Outsole Code (VD: MR-1854)"
                          value={form.outsoleCode}
                          onChange={(e) => setForm({ ...form, outsoleCode: e.target.value })}
                          className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                        />
                      </>
                    )}

                    {activeScope === "LAB_HA_COMPOUND_34" && (
                      <>
                        <input
                          placeholder="Mã khuôn đế (VD: MRS-1879)"
                          value={form.moldCode}
                          onChange={(e) => setForm({ ...form, moldCode: e.target.value })}
                          className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                        />
                        <input
                          placeholder="Loại (IP / RB / Compound / Print)"
                          value={form.soleType}
                          onChange={(e) => setForm({ ...form, soleType: e.target.value })}
                          className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                        />
                        <input
                          placeholder="PO / Số Lab"
                          value={form.poNumber}
                          onChange={(e) => setForm({ ...form, poNumber: e.target.value })}
                          className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                        />
                        <input
                          placeholder="Tên file báo cáo đính kèm"
                          value={form.attachmentName}
                          onChange={(e) => setForm({ ...form, attachmentName: e.target.value })}
                          className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                        />
                      </>
                    )}
                  </div>

                  {(form.resultOverride === "FAIL" ||
                    form.cdResult === "FAIL" ||
                    form.pbResult === "FAIL" ||
                    form.slipResult === "FAIL") && (
                    <select
                      value={form.failureCode}
                      onChange={(e) => setForm({ ...form, failureCode: e.target.value })}
                      className="w-full rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-bold"
                    >
                      <option value="">-- Chọn mã lỗi (35 mã WTM / ST / WH) --</option>
                      {LAB_FAILURE_CODES.map((fc) => (
                        <option key={fc.code} value={`${fc.code}: ${fc.name}`}>
                          {fc.code} — {fc.name}
                        </option>
                      ))}
                      <option value="OTHER">Khác (tự nhập mã lỗi)</option>
                    </select>
                  )}
                  {(form.resultOverride === "FAIL" ||
                    form.cdResult === "FAIL" ||
                    form.pbResult === "FAIL" ||
                    form.slipResult === "FAIL") &&
                    form.failureCode === "OTHER" && (
                      <input
                        required
                        placeholder="Nhập mã lỗi / mô tả lỗi khác..."
                        value={form.failureCodeCustom}
                        onChange={(e) => setForm({ ...form, failureCodeCustom: e.target.value })}
                        className="w-full rounded-xl border border-rose-300 bg-white px-3 py-2 text-xs font-medium"
                      />
                    )}

                  <input
                    placeholder="Số thực tế đo được / ghi chú chi tiết"
                    value={form.actualValue}
                    onChange={(e) => setForm({ ...form, actualValue: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
              )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#008744] px-5 py-2 text-xs font-bold text-white hover:bg-[#15803d]"
              >
                Lưu &amp; chuyển tiếp
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: MANAGER EDIT / ROLLBACK (VŨ & ADMIN) ==================== */}
      {editTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={submitEditModal}
            className="max-h-[92vh] w-full max-w-2xl space-y-3.5 overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-bold text-[#0f172a]">
                  Chỉnh sửa / Lùi bước phiếu LAB — {editTarget.reportNo}
                </h3>
                <p className="text-xs text-slate-500">
                  Quyền Trưởng phòng LAB (Lê Trường Vũ) &amp; Admin · Mọi thay đổi đều lưu vào Audit Log
                </p>
              </div>
              <button type="button" onClick={() => setEditTarget(null)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>

            {/* Quick 1-click rollback shortcuts */}
            <div className="flex flex-wrap gap-1.5 rounded-xl bg-slate-50 p-2.5 ring-1 ring-slate-200">
              <span className="mr-1 self-center text-[11px] font-bold text-slate-500">Chuyển nhanh:</span>
              <button
                type="button"
                onClick={() => setEditForm((p) => ({ ...p, workflowStage: "READY_FOR_TEST", result: "PENDING", failureCode: "" }))}
                className="rounded-lg bg-sky-100 px-2.5 py-1 text-[11px] font-bold text-sky-800 hover:bg-sky-200"
              >
                ← Lùi về Chờ Hiệu test
              </button>
              <button
                type="button"
                onClick={() => setEditForm((p) => ({ ...p, workflowStage: "TESTED_PENDING_RESULT", result: "PENDING", failureCode: "" }))}
                className="rounded-lg bg-purple-100 px-2.5 py-1 text-[11px] font-bold text-purple-800 hover:bg-purple-200"
              >
                ← Lùi về Chờ nhập KQ
              </button>
              <button
                type="button"
                onClick={() => setEditForm((p) => ({ ...p, workflowStage: "FAIL_WAIT_RETEST", result: "FAIL" }))}
                className="rounded-lg bg-rose-100 px-2.5 py-1 text-[11px] font-bold text-rose-800 hover:bg-rose-200"
              >
                Cần Retest (FAIL)
              </button>
              <button
                type="button"
                onClick={() => setEditForm((p) => ({ ...p, workflowStage: "COMPLETED", result: "PASS", failureCode: "" }))}
                className="rounded-lg bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-200"
              >
                Hoàn thành (PASS)
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Trạng thái luồng</label>
                <select
                  value={editForm.workflowStage || "READY_FOR_TEST"}
                  onChange={(e) => setEditForm((p) => ({ ...p, workflowStage: e.target.value as LabTestRecord["workflowStage"] }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                >
                  <option value="READY_FOR_TEST">Chờ Hiệu test</option>
                  <option value="TESTING">Đang test</option>
                  <option value="TESTED_PENDING_RESULT">Chờ nhập kết quả</option>
                  <option value="FAIL_WAIT_RETEST">FAIL — Chờ Retest</option>
                  <option value="COMPLETED">Hoàn thành</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Kết quả</label>
                <select
                  value={editForm.result}
                  onChange={(e) => setEditForm((p) => ({ ...p, result: e.target.value as "PENDING" | "PASS" | "FAIL" }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                >
                  <option value="PENDING">CHỜ KQ (PENDING)</option>
                  <option value="PASS">PASS (Đạt)</option>
                  <option value="FAIL">FAIL (Không đạt)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Phòng LAB</label>
                <select
                  value={editForm.facility}
                  onChange={(e) => setEditForm((p) => ({ ...p, facility: e.target.value as LabFacilityCode }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                >
                  <option value="LAB_31">Lab Mẫu 3.1</option>
                  <option value="LAB_32">Lab Mẫu 3.2</option>
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Stock / ID</label>
                <input
                  value={editForm.styleCode}
                  onChange={(e) => setEditForm((p) => ({ ...p, styleCode: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs uppercase"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">SUB#</label>
                <input
                  value={editForm.submissionNo}
                  onChange={(e) => setEditForm((p) => ({ ...p, submissionNo: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Material Name</label>
                <input
                  value={editForm.materialName}
                  onChange={(e) => setEditForm((p) => ({ ...p, materialName: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Màu</label>
                <input
                  value={editForm.colorway}
                  onChange={(e) => setEditForm((p) => ({ ...p, colorway: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Mã lỗi (nếu FAIL)</label>
                <input
                  value={editForm.failureCode}
                  onChange={(e) => setEditForm((p) => ({ ...p, failureCode: e.target.value }))}
                  placeholder="VD: WTM30 / lỗi khác..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Số thực tế đo</label>
                <input
                  value={editForm.actualValue}
                  onChange={(e) => setEditForm((p) => ({ ...p, actualValue: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Comment / Ghi chú phiếu</label>
              <textarea
                rows={2}
                value={editForm.conditionSummary}
                onChange={(e) => setEditForm((p) => ({ ...p, conditionSummary: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Lý do chỉnh sửa / lùi bước (ghi Audit Log)</label>
              <input
                value={editForm.note}
                onChange={(e) => setEditForm((p) => ({ ...p, note: e.target.value }))}
                placeholder="VD: Nhập nhầm trạng thái, lùi về cho Hiệu test lại..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#008744] px-5 py-2 text-xs font-bold text-white hover:bg-[#15803d]"
              >
                Lưu thay đổi
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Role-specific LAB Analytics (auto-hidden for chị Tân; full view for Vũ / Admin / Cô Tâm) */}
      <LabRoleChartsPanel taskScope={activeScope} refreshKey={items.length} />
    </div>
  );
}
