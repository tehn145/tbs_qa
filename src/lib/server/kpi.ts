import type { QmsDatabaseState } from "./seed-data";
import type { UserRecord } from "@/types/qms";

export interface UserKpiStats {
  qcTickets: number;
  cfaTickets: number;
  recycleTickets: number;
  labReports: number;
  capReports: number;
  claimsCount: number;
  remindersSent: number;
  totalChecked: number;
  totalDefects: number;
  avgRftPct: number | null;
  totalEdits: number;
  suspiciousEdits: number;
  todayCount: number;
  kpiSummary: string;
}

export function computeUserKpiStats(state: QmsDatabaseState, u: UserRecord): UserKpiStats {
  const today = new Date().toISOString().slice(0, 10);
  const qcList = state.qcInspections.filter((q) => !q.isDeleted && q.createdBy === u.id);
  const cfaList = state.cfaInspections.filter((c) => !c.isDeleted && c.createdBy === u.id);
  const recycleList = state.recycleRecords.filter((r) => r.createdBy === u.id);
  const capList = state.capItems.filter((c) => c.createdBy === u.id);
  const claimsList = state.claims.filter((c) => c.createdBy === u.id);
  const remindersSent = state.auditLogs.filter((l) => l.actorId === u.id && l.action === "REMIND").length;
  const auditActions = state.auditLogs.filter((l) => l.actorId === u.id).length;

  const labCreated = state.labTests.filter((l) => l.createdBy === u.id || (!l.createdBy && l.testerName === u.fullName));
  const labCut = state.labTests.filter((l) => l.cutByName === u.fullName || (u.taskScope === "LAB_TAN_CUT" && l.createdBy === u.id));
  const labTested = state.labTests.filter((l) => l.testedByName === u.fullName || (u.taskScope === "LAB_HIEU_SKU" && l.createdBy === u.id));
  const labResulted = state.labTests.filter((l) => l.resultByName === u.fullName || (l.createdBy === u.id && l.result !== "PENDING"));
  const labPass = labResulted.filter((l) => l.result === "PASS").length;
  const labFail = labResulted.filter((l) => l.result === "FAIL").length;
  const labRetest = labResulted.filter((l) => l.testStage === "RETEST" || (l.retestRound || 1) > 1).length;
  const labColor = labCreated.filter((l) => l.specTestType === "COLOR").length;
  const labComplete = labCreated.filter((l) => l.specTestType === "COMPLETE").length;
  const labReuse = labCreated.filter((l) => l.specTestType === "REUSE").length;

  const totalCutQty = labCut.reduce((s, l) => s + (l.cutQty || 0), 0);
  const totalSkuTested = labTested.reduce((s, l) => s + (l.skuCount || 1), 0);
  const totalChecked = qcList.reduce((s, q) => s + q.checkedQty, 0);
  const totalDefects = qcList.reduce((s, q) => s + q.totalDefects, 0);
  const avgRftPct =
    qcList.length > 0
      ? Number((qcList.reduce((s, q) => s + q.rftPct, 0) / qcList.length).toFixed(1))
      : null;
  const suspiciousEdits = qcList.filter((q) => q.isSuspiciousEdit).length;
  const totalEdits = qcList.reduce((s, q) => s + q.editHistory.length, 0);

  let kpiSummary = `${auditActions} thao tác`;
  let todayCount = state.auditLogs.filter((l) => l.actorId === u.id && l.createdAt.slice(0, 10) === today).length;

  switch (u.taskScope) {
    case "ADMIN_ALL":
      kpiSummary = `${auditActions} hoạt động quản trị · ${state.users.filter((x) => x.isActive).length} TK hoạt động`;
      break;
    case "DIRECTOR_VIEW":
      kpiSummary = `${auditActions} lượt giám sát điều hành (Read-only)`;
      break;
    case "LAB_MANAGER":
      kpiSummary = `Giám sát ${state.labTests.length} mẫu LAB (3.1/3.2)`;
      todayCount = state.labTests.filter((l) => l.testDate === today).length;
      break;
    case "CLAIMS_AND_INPUT_REVIEW":
      kpiSummary = `${claimsList.length} Claim · ${remindersSent} Nhắc nhở QA`;
      todayCount =
        claimsList.filter((c) => c.createdAt.slice(0, 10) === today).length +
        state.auditLogs.filter((l) => l.actorId === u.id && l.action === "REMIND" && l.createdAt.slice(0, 10) === today).length;
      break;
    case "QA_DIEP_STOCK":
    case "QA_HIEN_CFM":
    case "QA_OAI_MATERIAL":
      kpiSummary = `${qcList.length} phiếu · ${totalChecked} SL · RFT ${avgRftPct ?? 100}%`;
      todayCount = qcList.filter((q) => q.inspectionDate === today).length;
      break;
    case "QA_THOA_SAMPLE":
      kpiSummary = `${qcList.length} phiếu · ${cfaList.length} CFA · ${recycleList.length} Tái chế`;
      todayCount = qcList.filter((q) => q.inspectionDate === today).length + cfaList.filter((c) => c.inspectionDate === today).length;
      break;
    case "LAB_TAN_CUT":
      kpiSummary = `${labCut.length} mẫu cắt · ${totalCutQty} SL liệu`;
      todayCount = labCut.filter((l) => l.cutDate === today || l.testDate === today).length;
      break;
    case "LAB_HAI_MERRELL":
    case "LAB_HANG_CAT_SAUCONY":
      kpiSummary = `Color: ${labColor} · Complete: ${labComplete} · Dùng lại: ${labReuse}`;
      todayCount = labCreated.filter((l) => l.testDate === today).length;
      break;
    case "LAB_HIEU_SKU":
      kpiSummary = `${labTested.length} mẫu đã test · ${totalSkuTested} SKU`;
      todayCount = labTested.filter((l) => l.testedDate === today || l.testDate === today).length;
      break;
    case "LAB_LONG_PROP65":
    case "LAB_UYEN_31_SLIP":
    case "LAB_HA_COMPOUND_34":
      kpiSummary = `PASS: ${labPass} · FAIL: ${labFail} · Retest: ${labRetest}`;
      todayCount = labResulted.filter((l) => l.finishedDate === today || l.testDate === today).length;
      break;
    default:
      if (qcList.length > 0) kpiSummary = `${qcList.length} phiếu QA · RFT ${avgRftPct ?? 100}%`;
  }

  return {
    qcTickets: qcList.length,
    cfaTickets: cfaList.length,
    recycleTickets: recycleList.length,
    labReports: Math.max(labCreated.length, labCut.length, labTested.length, labResulted.length),
    capReports: capList.length,
    claimsCount: claimsList.length,
    remindersSent,
    totalChecked,
    totalDefects,
    avgRftPct,
    totalEdits,
    suspiciousEdits,
    todayCount,
    kpiSummary,
  };
}
