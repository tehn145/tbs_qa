import type { DashboardFilter, QcInspection } from "@/types/qms";
import { LAB_FACILITY_LABELS, WORK_HOUR_SLOTS } from "@/types/qms";
import { computePChartLimits, computeSixSigma } from "@/lib/six-sigma";
import type { QmsDatabaseState } from "./seed-data";

export function filterQcRecords(records: QcInspection[], filter: DashboardFilter): QcInspection[] {
  return records.filter((r) => {
    if (r.isDeleted) return false;
    if (filter.fromDate && r.inspectionDate < filter.fromDate) return false;
    if (filter.toDate && r.inspectionDate > filter.toDate) return false;
    if (filter.workshopId && r.workshopId !== filter.workshopId) return false;
    if (filter.lineId && r.lineId !== filter.lineId) return false;
    if (filter.stageId && r.stageId !== filter.stageId) return false;
    if (filter.styleCode && !r.styleCode.toLowerCase().includes(filter.styleCode.trim().toLowerCase())) {
      return false;
    }
    return true;
  });
}

function summarize(records: QcInspection[]) {
  const checkedQty = records.reduce((s, r) => s + r.checkedQty, 0);
  const passedQty = records.reduce((s, r) => s + r.passedQty, 0);
  const defectiveQty = records.reduce((s, r) => s + r.defectiveQty, 0);
  const totalDefects = records.reduce((s, r) => s + r.totalDefects, 0);
  const ticketCount = records.length;
  const defectRatePct = checkedQty > 0 ? Number(((defectiveQty / checkedQty) * 100).toFixed(2)) : 0;
  const rftPct = checkedQty > 0 ? Number(((passedQty / checkedQty) * 100).toFixed(2)) : 100;
  return { checkedQty, passedQty, defectiveQty, totalDefects, ticketCount, defectRatePct, rftPct };
}

function shiftDate(ymd: string, deltaDays: number): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

export function buildDashboardAnalytics(state: QmsDatabaseState, filter: DashboardFilter) {
  const filtered = filterQcRecords(state.qcInspections, filter);
  const current = summarize(filtered);

  // Previous equivalent period comparison
  let prevFrom = "";
  let prevTo = "";
  if (filter.fromDate && filter.toDate) {
    const start = new Date(`${filter.fromDate}T00:00:00Z`);
    const end = new Date(`${filter.toDate}T00:00:00Z`);
    const span = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000) + 1);
    prevTo = shiftDate(filter.fromDate, -1);
    prevFrom = shiftDate(prevTo, -(span - 1));
  } else {
    const today = new Date().toISOString().slice(0, 10);
    prevTo = shiftDate(today, -30);
    prevFrom = shiftDate(today, -59);
  }
  const prevFiltered = filterQcRecords(state.qcInspections, { ...filter, fromDate: prevFrom, toDate: prevTo });
  const prev = summarize(prevFiltered);

  const deltaPct = (currVal: number, prevVal: number) => {
    if (prevVal === 0) return currVal === 0 ? 0 : 100;
    return Number((((currVal - prevVal) / prevVal) * 100).toFixed(1));
  };

  // Cumulative Trend (grouped by day for WEEK/MONTH or by month for YEAR)
  const groupByMonth = filter.period === "YEAR";
  const byBucket = new Map<string, { checked: number; defective: number; passed: number; defects: number }>();
  for (const r of filtered) {
    const key = groupByMonth ? r.inspectionDate.slice(0, 7) : r.inspectionDate;
    const cur = byBucket.get(key) || { checked: 0, defective: 0, passed: 0, defects: 0 };
    cur.checked += r.checkedQty;
    cur.defective += r.defectiveQty;
    cur.passed += r.passedQty;
    cur.defects += r.totalDefects;
    byBucket.set(key, cur);
  }
  const trend = Array.from(byBucket.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, v]) => ({
      date,
      defectRatePct: v.checked > 0 ? Number(((v.defective / v.checked) * 100).toFixed(2)) : 0,
      rftPct: v.checked > 0 ? Number(((v.passed / v.checked) * 100).toFixed(2)) : 100,
      totalDefects: v.defects,
      checkedQty: v.checked,
      defectiveQty: v.defective,
    }));

  // 6 Workshops + KPI Compliance Check
  const workshopBreakdown = state.workshops
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((w) => {
      const recs = filtered.filter((r) => r.workshopId === w.id);
      const s = summarize(recs);
      const sigma = computeSixSigma(s.checkedQty, s.totalDefects, 5);
      return {
        id: w.id,
        name: w.name,
        code: w.code,
        defectTargetPct: w.defectTargetPct,
        rftTargetPct: w.rftTargetPct,
        kpiPassed: s.checkedQty === 0 || s.defectRatePct <= w.defectTargetPct,
        sigmaLevel: sigma.sigmaLevel,
        dpmo: sigma.dpmo,
        ...s,
      };
    });

  // Top 10 Stages
  const stageBreakdown = state.stages
    .map((sg) => {
      const recs = filtered.filter((r) => r.stageId === sg.id);
      const s = summarize(recs);
      return { id: sg.id, name: sg.name, workshopId: sg.workshopId, ...s };
    })
    .filter((s) => s.totalDefects > 0)
    .sort((a, b) => b.totalDefects - a.totalDefects)
    .slice(0, 10);

  // Pareto (Top defect codes + cumulative %)
  const defectMap = new Map<string, { code: string; name: string; severity: string; qty: number }>();
  for (const r of filtered) {
    for (const d of r.defects) {
      const cur = defectMap.get(d.defectCodeId) || { code: d.code, name: d.name, severity: d.severity, qty: 0 };
      cur.qty += d.qty;
      defectMap.set(d.defectCodeId, cur);
    }
  }
  const sortedDefects = Array.from(defectMap.values()).sort((a, b) => b.qty - a.qty).slice(0, 10);
  const paretoSum = sortedDefects.reduce((s, d) => s + d.qty, 0) || 1;
  let running = 0;
  const pareto = sortedDefects.map((d) => {
    running += d.qty;
    return {
      ...d,
      pct: Number(((d.qty / paretoSum) * 100).toFixed(1)),
      cumulativePct: Number(((running / paretoSum) * 100).toFixed(1)),
    };
  });

  // Hourly defect rate (official 6 Excel shifts)
  const hourly = WORK_HOUR_SLOTS.map((slot) => {
    const recs = filtered.filter((r) => r.workHourSlot === slot);
    const s = summarize(recs);
    return { slot, ...s };
  });

  // Heatmap: Top 8 active stages × 6 work hour slots
  const heatStages = state.stages
    .map((sg) => ({
      stage: sg,
      total: filtered.filter((r) => r.stageId === sg.id).reduce((s, r) => s + r.totalDefects, 0),
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 8)
    .map((x) => x.stage);

  const heatmapPoints: Array<[number, number, number]> = [];
  let heatmapMax = 0;
  heatStages.forEach((sg, yIdx) => {
    WORK_HOUR_SLOTS.forEach((slot, xIdx) => {
      const recs = filtered.filter((r) => r.stageId === sg.id && r.workHourSlot === slot);
      const checked = recs.reduce((s, r) => s + r.checkedQty, 0);
      const def = recs.reduce((s, r) => s + r.totalDefects, 0);
      const rate = checked > 0 ? Number(((def / checked) * 100).toFixed(1)) : 0;
      if (rate > heatmapMax) heatmapMax = rate;
      heatmapPoints.push([xIdx, yIdx, rate]);
    });
  });

  // CFA Summary
  const cfaFiltered = state.cfaInspections.filter((c) => {
    if (c.isDeleted) return false;
    if (filter.fromDate && c.inspectionDate < filter.fromDate) return false;
    if (filter.toDate && c.inspectionDate > filter.toDate) return false;
    if (filter.styleCode && !c.styleCode.toLowerCase().includes(filter.styleCode.trim().toLowerCase())) return false;
    return true;
  });

  // Recycling / Block Rate Summary
  const recycleFiltered = state.recycleRecords.filter((rc) => {
    if (filter.fromDate && rc.recordDate < filter.fromDate) return false;
    if (filter.toDate && rc.recordDate > filter.toDate) return false;
    return true;
  });
  const totalRework = recycleFiltered.reduce((s, r) => s + r.reworkQty, 0);
  const totalReworkInspected = recycleFiltered.reduce((s, r) => s + r.inspectedQty, 0);
  const blockRatePct = totalReworkInspected > 0 ? Number(((totalRework / totalReworkInspected) * 100).toFixed(2)) : 0;
  const subjectiveQty = recycleFiltered.filter((r) => r.causeType === "SUBJECTIVE").reduce((s, r) => s + r.reworkQty, 0);
  const objectiveQty = recycleFiltered.filter((r) => r.causeType === "OBJECTIVE").reduce((s, r) => s + r.reworkQty, 0);

  // CAP Summary
  const capSummary = {
    total: state.capItems.length,
    open: state.capItems.filter((c) => c.status === "OPEN").length,
    inProgress: state.capItems.filter((c) => c.status === "IN_PROGRESS").length,
    closed: state.capItems.filter((c) => c.status === "CLOSED" || c.status === "VERIFIED").length,
  };

  // 2 Active LAB Facilities Summary (ignore PENDING tests when computing passRate)
  const labSummary = (["LAB_31", "LAB_32"] as const).map((fac) => {
    const recs = state.labTests.filter((t) => t.facility === fac);
    const total = recs.length;
    const pass = recs.filter((t) => t.result === "PASS").length;
    const fail = recs.filter((t) => t.result === "FAIL").length;
    const decided = pass + fail;
    const passRate = decided > 0 ? Number(((pass / decided) * 100).toFixed(1)) : 100;
    return {
      facility: fac,
      label: LAB_FACILITY_LABELS[fac],
      total,
      pass,
      fail,
      passRate,
    };
  });

  // Six Sigma Overall & p-Chart
  const sixSigma = computeSixSigma(current.checkedQty, current.totalDefects, 5);
  const pChart = computePChartLimits(
    trend.map((t) => ({ label: groupByMonth ? t.date : t.date.slice(5), checked: t.checkedQty, defective: t.defectiveQty }))
  );

  // Monthly cumulative table (YTD)
  const monthlyMap = new Map<string, { checked: number; defects: number; defective: number }>();
  for (const r of state.qcInspections.filter((q) => !q.isDeleted)) {
    const mKey = r.inspectionDate.slice(0, 7);
    const cur = monthlyMap.get(mKey) || { checked: 0, defects: 0, defective: 0 };
    cur.checked += r.checkedQty;
    cur.defects += r.totalDefects;
    cur.defective += r.defectiveQty;
    monthlyMap.set(mKey, cur);
  }
  const monthlyCumulative = Array.from(monthlyMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([month, v]) => ({
      month,
      checkedQty: v.checked,
      totalDefects: v.defects,
      defectRatePct: v.checked > 0 ? Number(((v.defective / v.checked) * 100).toFixed(2)) : 0,
      rftPct: v.checked > 0 ? Number((((v.checked - v.defective) / v.checked) * 100).toFixed(2)) : 100,
    }));

  // QA Personal Performance Breakdown (Điệp · Hiền · Oai · Thoa)
  const qaStaffIds = [
    { id: "u-diep", name: "Vũ Thị Điệp (Stock)" },
    { id: "u-hien", name: "Hà Thị Hiền (CFM)" },
    { id: "u-oai", name: "Trần Thanh Oai (Vật tư)" },
    { id: "u-thoa", name: "Trần Thị Kim Thoa (Mẫu)" },
  ];
  const qaStaffBreakdown = qaStaffIds.map((st) => {
    const recs = filtered.filter((r) => r.createdBy === st.id);
    const s = summarize(recs);
    return { userId: st.id, name: st.name, ...s };
  });

  return {
    kpis: {
      ...current,
      mom: {
        defectRateDiffPts: Number((current.defectRatePct - prev.defectRatePct).toFixed(2)),
        defectRatePctChange: deltaPct(current.defectRatePct, prev.defectRatePct),
        rftDiffPts: Number((current.rftPct - prev.rftPct).toFixed(2)),
        totalDefectsPctChange: deltaPct(current.totalDefects, prev.totalDefects),
        checkedQtyPctChange: deltaPct(current.checkedQty, prev.checkedQty),
        ticketCountPctChange: deltaPct(current.ticketCount, prev.ticketCount),
      },
      cfaPassCount: cfaFiltered.filter((c) => c.result === "PASS").length,
      cfaFailCount: cfaFiltered.filter((c) => c.result === "FAIL").length,
    },
    chainKpis: state.chainKpis,
    recycleSummary: {
      totalRework,
      totalReworkInspected,
      blockRatePct,
      subjectiveQty,
      objectiveQty,
      targetPct: state.chainKpis.blockRateLastingTarget,
      recordsCount: recycleFiltered.length,
    },
    capSummary,
    labSummary,
    qaStaffBreakdown,
    sixSigma,
    pChart,
    monthlyCumulative,
    trend,
    workshopBreakdown,
    stageBreakdown,
    pareto,
    hourly,
    heatmap: {
      xLabels: [...WORK_HOUR_SLOTS],
      yLabels: heatStages.map((s) => s.name),
      points: heatmapPoints,
      max: Math.max(5, heatmapMax),
    },
    availableStyles: Array.from(new Set(state.qcInspections.map((q) => q.styleCode))).sort(),
  };
}
