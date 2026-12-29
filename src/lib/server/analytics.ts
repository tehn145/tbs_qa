import type { DashboardFilter, DefectSeverity, QcInspection, WeeklyLabRecurringDefect, WeeklyRecurringDefect } from "@/types/qms";
import { LAB_FACILITY_LABELS, WORK_HOUR_SLOTS } from "@/types/qms";
import { computePChartLimits, computeSixSigma } from "@/lib/six-sigma";
import type { QmsDatabaseState } from "./seed-data";

function getIsoWeekMeta(ymd: string): { key: string; weekNo: number; year: number; startDate: string; endDate: string; label: string } {
  const safeYmd = /^\d{4}-\d{2}-\d{2}$/.test(ymd) ? ymd : new Date().toISOString().slice(0, 10);
  const dt = new Date(`${safeYmd}T00:00:00Z`);
  const day = dt.getUTCDay() || 7; // 1=Mon..7=Sun
  const monday = new Date(dt);
  monday.setUTCDate(dt.getUTCDate() - (day - 1));
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);
  const thu = new Date(monday);
  thu.setUTCDate(monday.getUTCDate() + 3);
  const isoYear = thu.getUTCFullYear();
  const jan4 = new Date(Date.UTC(isoYear, 0, 4));
  const jan4Day = jan4.getUTCDay() || 7;
  const week1Mon = new Date(jan4);
  week1Mon.setUTCDate(jan4.getUTCDate() - (jan4Day - 1));
  const weekNo = Math.max(1, Math.round((monday.getTime() - week1Mon.getTime()) / (7 * 86400000)) + 1);
  const startDate = monday.toISOString().slice(0, 10);
  const endDate = sunday.toISOString().slice(0, 10);
  const key = `${isoYear}-W${String(weekNo).padStart(2, "0")}`;
  const fmt = (s: string) => `${s.slice(8, 10)}/${s.slice(5, 7)}`;
  return { key, weekNo, year: isoYear, startDate, endDate, label: `Tuần ${weekNo}/${isoYear} (${fmt(startDate)}–${fmt(endDate)})` };
}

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

  // Weekly Recurring Defects Tracker (QA + LAB grouped by ISO week)
  const weekMap = new Map<string, { key: string; label: string; startDate: string; endDate: string; ticketCount: number }>();
  const allActiveQc = state.qcInspections.filter((q) => !q.isDeleted);
  for (const r of allActiveQc) {
    const meta = getIsoWeekMeta(r.inspectionDate);
    const cur = weekMap.get(meta.key) || { key: meta.key, label: meta.label, startDate: meta.startDate, endDate: meta.endDate, ticketCount: 0 };
    cur.ticketCount++;
    weekMap.set(meta.key, cur);
  }
  for (const lt of state.labTests) {
    if (!lt.testDate) continue;
    const meta = getIsoWeekMeta(lt.testDate);
    if (!weekMap.has(meta.key)) {
      weekMap.set(meta.key, { key: meta.key, label: meta.label, startDate: meta.startDate, endDate: meta.endDate, ticketCount: 0 });
    }
  }
  const availableWeeks = Array.from(weekMap.values()).sort((a, b) => b.key.localeCompare(a.key));
  const fallbackWeek = getIsoWeekMeta(new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10));
  const selectedWeek =
    (filter.week && availableWeeks.find((w) => w.key === filter.week)) ||
    availableWeeks[0] || {
      key: fallbackWeek.key,
      label: fallbackWeek.label,
      startDate: fallbackWeek.startDate,
      endDate: fallbackWeek.endDate,
      ticketCount: 0,
    };

  const weekQc = allActiveQc.filter((q) => {
    if (q.inspectionDate < selectedWeek.startDate || q.inspectionDate > selectedWeek.endDate) return false;
    if (filter.workshopId && q.workshopId !== filter.workshopId) return false;
    if (filter.styleCode && !q.styleCode.toLowerCase().includes(filter.styleCode.trim().toLowerCase())) return false;
    return true;
  });

  const qaRepeatAcc = new Map<
    string,
    {
      key: string;
      code: string;
      name: string;
      severity: DefectSeverity;
      tickets: Set<string>;
      dates: Set<string>;
      totalQty: number;
      styles: Set<string>;
      workshops: Set<string>;
      inspectors: Set<string>;
    }
  >();
  const wsNameMap = new Map(state.workshops.map((w) => [w.id, w.name.split(" (")[0]]));

  for (const r of weekQc) {
    for (const d of r.defects || []) {
      const code = (d.code || "KHÁC").trim().toUpperCase();
      const key = code === "KHÁC" ? `KHAC_${(d.name || "").trim().toLowerCase().slice(0, 24)}` : code;
      const cur = qaRepeatAcc.get(key) || {
        key,
        code,
        name: d.name || code,
        severity: d.severity || "MAJOR",
        tickets: new Set<string>(),
        dates: new Set<string>(),
        totalQty: 0,
        styles: new Set<string>(),
        workshops: new Set<string>(),
        inspectors: new Set<string>(),
      };
      cur.tickets.add(r.id);
      cur.dates.add(r.inspectionDate);
      cur.totalQty += Number(d.qty || 1);
      if (r.styleCode) cur.styles.add(r.styleCode);
      const wsLabel = r.zoneName || wsNameMap.get(r.workshopId) || r.workshopId;
      if (wsLabel) cur.workshops.add(wsLabel);
      if (r.createdBySnap?.fullName) cur.inspectors.add(r.createdBySnap.fullName);
      if (d.severity === "CRITICAL") cur.severity = "CRITICAL";
      else if (d.severity === "MAJOR" && cur.severity === "MINOR") cur.severity = "MAJOR";
      qaRepeatAcc.set(key, cur);
    }
  }

  const qaRecurring: WeeklyRecurringDefect[] = Array.from(qaRepeatAcc.values())
    .map((x) => {
      const ticketCount = x.tickets.size;
      const dayCount = x.dates.size;
      const status: WeeklyRecurringDefect["status"] =
        ticketCount >= 3 || dayCount >= 3
          ? "CRITICAL_REPEAT"
          : ticketCount >= 2 || dayCount >= 2
          ? "WARNING_REPEAT"
          : "SINGLE";
      const recommendation =
        status === "CRITICAL_REPEAT"
          ? "Lặp nghiêm trọng: Mở CAPA / phân tích 4M1E & kiểm chặt đầu chuyền ngay"
          : status === "WARNING_REPEAT"
          ? "Có dấu hiệu lặp: Nhắc nhở tổ/NCU & rà soát tiêu chuẩn công đoạn"
          : "Theo dõi thêm trong các ca kế tiếp";
      return {
        key: x.key,
        code: x.code,
        name: x.name,
        severity: x.severity,
        ticketCount,
        dayCount,
        totalQty: x.totalQty,
        dates: Array.from(x.dates).sort(),
        styles: Array.from(x.styles).slice(0, 6),
        workshops: Array.from(x.workshops).slice(0, 4),
        inspectors: Array.from(x.inspectors).slice(0, 4),
        status,
        recommendation,
      };
    })
    .sort((a, b) => b.ticketCount - a.ticketCount || b.dayCount - a.dayCount || b.totalQty - a.totalQty);

  const labRepeatAcc = new Map<
    string,
    { code: string; count: number; dates: Set<string>; brands: Set<string>; vendors: Set<string>; styles: Set<string> }
  >();
  for (const lt of state.labTests) {
    if (lt.result !== "FAIL") continue;
    const dRef = lt.finishedDate || lt.testDate;
    if (!dRef || dRef < selectedWeek.startDate || dRef > selectedWeek.endDate) continue;
    const code = (lt.failureCode || "Chưa ghi mã lỗi").trim().toUpperCase();
    const cur = labRepeatAcc.get(code) || {
      code,
      count: 0,
      dates: new Set<string>(),
      brands: new Set<string>(),
      vendors: new Set<string>(),
      styles: new Set<string>(),
    };
    cur.count++;
    cur.dates.add(dRef);
    if (lt.brand) cur.brands.add(lt.brand);
    if (lt.vendor) cur.vendors.add(lt.vendor);
    if (lt.styleCode) cur.styles.add(lt.styleCode);
    labRepeatAcc.set(code, cur);
  }
  const labRecurring: WeeklyLabRecurringDefect[] = Array.from(labRepeatAcc.values())
    .map((x) => ({
      code: x.code,
      count: x.count,
      dayCount: x.dates.size,
      brands: Array.from(x.brands).slice(0, 4),
      vendors: Array.from(x.vendors).slice(0, 4),
      styles: Array.from(x.styles).slice(0, 5),
    }))
    .sort((a, b) => b.count - a.count || b.dayCount - a.dayCount);

  const repeatOnly = qaRecurring.filter((d) => d.status !== "SINGLE");
  const weeklyRecurring = {
    selectedWeek,
    availableWeeks,
    summary: {
      repeatCodeCount: repeatOnly.length,
      criticalRepeatCount: qaRecurring.filter((d) => d.status === "CRITICAL_REPEAT").length,
      singleCodeCount: qaRecurring.filter((d) => d.status === "SINGLE").length,
      totalRepeatQty: repeatOnly.reduce((s, d) => s + d.totalQty, 0),
      labRepeatCodeCount: labRecurring.filter((d) => d.count >= 2).length,
    },
    qaRecurring: qaRecurring.slice(0, 20),
    labRecurring: labRecurring.slice(0, 12),
  };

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
    weeklyRecurring,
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
