import { NextResponse } from "next/server";
import { canAccessClaims, canAccessLab, canGuestView, canReviewInputQa, getSessionFromCookies, isExecutive, isGuestSession } from "@/lib/auth";
import { computeUserKpiStats } from "@/lib/server/kpi";
import { readStore } from "@/lib/server/store";

function addCount(map: Map<string, number>, key: string, delta = 1) {
  const k = (key || "Khác").trim() || "Khác";
  map.set(k, (map.get(k) || 0) + delta);
}

function topEntries(map: Map<string, number>, limit = 8) {
  return Array.from(map.entries())
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, limit);
}

function getMondayOfCurrentWeek(): string {
  const now = new Date();
  const day = now.getDay(); // 0=Sun
  const diff = now.getDate() - day + (day === 0 ? -6 : 1);
  const mon = new Date(now);
  mon.setDate(diff);
  return mon.toISOString().slice(0, 10);
}

export async function GET(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });

  const url = new URL(req.url);
  const vendorFilter = (url.searchParams.get("vendor") || "").trim().toUpperCase();
  const materialFilter = (url.searchParams.get("materialType") || "").trim().toUpperCase();
  const brandFilter = (url.searchParams.get("brand") || "").trim().toUpperCase();

  const state = readStore();
  const today = new Date().toISOString().slice(0, 10);
  const weekStart = getMondayOfCurrentWeek();

  const exec = isExecutive(session);
  const guest = isGuestSession(session);
  const canSeeAllQa = exec || canReviewInputQa(session) || canGuestView(session, "DASHBOARD") || canGuestView(session, "RECORDS_ALL");
  const canSeeOwnQa = !guest && session.role === "QA";
  const canSeeLab = exec || (guest ? canGuestView(session, "LAB_FLOW") : canAccessLab(session));
  const canSeeClaims = exec || canAccessClaims(session);

  // 1. QA By Person (OK vs NG + Top Defects for Hiền, Điệp, Oai, Thoa)
  let qaByPerson: Array<{
    userId: string;
    fullName: string;
    taskScope: string;
    areaLabel: string;
    ticketCount: number;
    checkedQty: number;
    passedQty: number;
    defectiveQty: number;
    rftPct: number;
    topDefects: Array<{ name: string; value: number }>;
  }> = [];

  if (canSeeAllQa || canSeeOwnQa) {
    const qaScopes = [
      { scope: "QA_HIEN_CFM", areaLabel: "Giày mẫu CFM (Conform)" },
      { scope: "QA_DIEP_STOCK", areaLabel: "Chi tiết (Chặt / In / Ép / Thêu)" },
      { scope: "QA_OAI_MATERIAL", areaLabel: "Vật tư đầu vào (Da / PU / Mesh)" },
      { scope: "QA_THOA_SAMPLE", areaLabel: "Mũ / Đế / Giày thành phẩm" },
    ];
    qaByPerson = qaScopes
      .filter((qs) => canSeeAllQa || session.taskScope === qs.scope)
      .map((qs) => {
        const u = state.users.find((x) => x.taskScope === qs.scope);
        const docs = state.qcInspections.filter((q) => !q.isDeleted && u && q.createdBy === u.id);
        const checkedQty = docs.reduce((s, q) => s + q.checkedQty, 0);
        const passedQty = docs.reduce((s, q) => s + q.passedQty, 0);
        const defectiveQty = docs.reduce((s, q) => s + q.defectiveQty, 0);
        const defMap = new Map<string, number>();
        for (const q of docs) {
          for (const d of q.defects) {
            addCount(defMap, `${d.code} — ${d.name}`, d.qty);
          }
        }
        return {
          userId: u?.id || qs.scope,
          fullName: u?.fullName || qs.areaLabel,
          taskScope: qs.scope,
          areaLabel: qs.areaLabel,
          ticketCount: docs.length,
          checkedQty,
          passedQty,
          defectiveQty,
          rftPct: checkedQty > 0 ? Number(((passedQty / checkedQty) * 100).toFixed(1)) : 0,
          topDefects: topEntries(defMap, 8),
        };
      });
  }

  // 2. LAB Analytics (Submissions Hằng/Hải + Vendor/Material filters + Hiệu daily + Uyên 3.1 + Hà 3.2/Đế + Prop 65 daily)
  let labAnalytics: Record<string, unknown> | null = null;
  if (canSeeLab) {
    const allLab = state.labTests;
    const vendorSet = new Set<string>();
    const matTypeSet = new Set<string>();
    const brandSet = new Set<string>();
    for (const l of allLab) {
      if (l.vendor) vendorSet.add(l.vendor.trim());
      const mt = (l.application || l.materialType || "").trim();
      if (mt) matTypeSet.add(mt);
      if (l.brand) brandSet.add(l.brand);
    }

    const filteredLab = allLab.filter((l) => {
      if (vendorFilter && (l.vendor || "").toUpperCase() !== vendorFilter) return false;
      if (materialFilter && (l.application || l.materialType || "").toUpperCase() !== materialFilter) return false;
      if (brandFilter && (l.brand || "").toUpperCase() !== brandFilter) return false;
      return true;
    });

    // Daily submissions (Hằng / Hải & filtered)
    const dailySubMap = new Map<string, { date: string; total: number; color: number; complete: number }>();
    const vendorMap = new Map<string, number>();
    const matTypeMap = new Map<string, number>();
    for (const l of filteredLab) {
      const d = l.receivedDate || l.testDate;
      const cur = dailySubMap.get(d) || { date: d, total: 0, color: 0, complete: 0 };
      cur.total += 1;
      if (l.specTestType === "COLOR") cur.color += 1;
      if (l.specTestType === "COMPLETE") cur.complete += 1;
      dailySubMap.set(d, cur);
      if (l.vendor) addCount(vendorMap, l.vendor);
      const mt = (l.application || l.materialType || "").trim();
      if (mt) addCount(matTypeMap, mt);
    }
    const dailySubmissions = Array.from(dailySubMap.values()).sort((a, b) => a.date.localeCompare(b.date)).slice(-30);

    // Hiệu daily test confirmations
    const hieuMap = new Map<string, { date: string; count: number; skuSum: number }>();
    for (const l of allLab) {
      if (l.testedDate || l.testedByName || l.taskCategory === "TEST_EXECUTION") {
        const d = l.testedDate || l.testDate;
        const cur = hieuMap.get(d) || { date: d, count: 0, skuSum: 0 };
        cur.count += 1;
        cur.skuSum += l.skuCount || 1;
        hieuMap.set(d, cur);
      }
    }
    const hieuDaily = Array.from(hieuMap.values()).sort((a, b) => a.date.localeCompare(b.date)).slice(-30);

    // Uyên 3.1 (OK/NG + Top defects)
    const uyenDocs = allLab.filter(
      (l) => (l.facility === "LAB_31" && l.taskCategory !== "COMPOUND_34" && l.taskCategory !== "PROP65_32") || l.taskCategory === "LAB31_SLIP"
    );
    const uyenDefMap = new Map<string, number>();
    for (const l of uyenDocs) {
      if (l.result === "FAIL") addCount(uyenDefMap, l.failureCode || "Chưa ghi mã lỗi");
    }

    // Hà 3.2 & Test Đế (OK/NG + Top defects)
    const haDocs = allLab.filter(
      (l) => l.taskCategory === "COMPOUND_34" || (l.facility === "LAB_32" && l.taskCategory !== "PROP65_32")
    );
    const haDefMap = new Map<string, number>();
    for (const l of haDocs) {
      if (l.result === "FAIL") addCount(haDefMap, l.failureCode || "Chưa ghi mã lỗi");
    }

    // Long Prop 65 daily chart
    const p65Docs = allLab.filter((l) => l.taskCategory === "PROP65_32" || l.poNumber === "PROP65");
    const p65Map = new Map<string, { date: string; pass: number; fail: number; pending: number; total: number }>();
    for (const l of p65Docs) {
      const d = l.finishedDate || l.testDate;
      const cur = p65Map.get(d) || { date: d, pass: 0, fail: 0, pending: 0, total: 0 };
      cur.total += 1;
      if (l.result === "PASS") cur.pass += 1;
      else if (l.result === "FAIL") cur.fail += 1;
      else cur.pending += 1;
      p65Map.set(d, cur);
    }
    const prop65Daily = Array.from(p65Map.values()).sort((a, b) => a.date.localeCompare(b.date)).slice(-30);

    // Tân cutting summary (record only — no heavy dashboard needed)
    const tanDocs = allLab.filter((l) => l.taskCategory === "CUT_MATERIAL" || (l.cutQty || 0) > 0);
    const tanTotalQty = tanDocs.reduce((s, l) => s + (l.cutQty || 0), 0);

    labAnalytics = {
      totalLab: allLab.length,
      filterOptions: {
        vendors: Array.from(vendorSet).sort(),
        materialTypes: Array.from(matTypeSet).sort(),
        brands: Array.from(brandSet).sort(),
      },
      dailySubmissions,
      byVendor: topEntries(vendorMap, 10),
      byMaterialType: topEntries(matTypeMap, 10),
      hieuDaily,
      uyen31: {
        total: uyenDocs.length,
        pass: uyenDocs.filter((x) => x.result === "PASS").length,
        fail: uyenDocs.filter((x) => x.result === "FAIL").length,
        pending: uyenDocs.filter((x) => x.result === "PENDING").length,
        topDefects: topEntries(uyenDefMap, 8),
      },
      ha32Sole: {
        total: haDocs.length,
        pass: haDocs.filter((x) => x.result === "PASS").length,
        fail: haDocs.filter((x) => x.result === "FAIL").length,
        pending: haDocs.filter((x) => x.result === "PENDING").length,
        topDefects: topEntries(haDefMap, 8),
      },
      prop65: {
        total: p65Docs.length,
        pass: p65Docs.filter((x) => x.result === "PASS").length,
        fail: p65Docs.filter((x) => x.result === "FAIL").length,
        pending: p65Docs.filter((x) => x.result === "PENDING").length,
        daily: prop65Daily,
      },
      tanCut: {
        records: tanDocs.length,
        totalQty: tanTotalQty,
      },
    };
  }

  // 3. Claims Analytics (modeled on Bảo's Excel)
  let claimsAnalytics: Record<string, unknown> | null = null;
  if (canSeeClaims) {
    const active = state.claims.filter((c) => !c.isDismissed);
    const dismissed = state.claims.filter((c) => Boolean(c.isDismissed));

    const monthMap = new Map<string, { month: string; activeUsd: number; dismissedUsd: number; count: number }>();
    const styleUsdMap = new Map<string, number>();
    const countryMap = new Map<string, number>();
    const lineMap = new Map<string, number>();
    const issueMap = new Map<string, number>();

    for (const c of state.claims) {
      const m = `${c.claimYear}-${(c.claimDate || c.createdAt).slice(5, 7) || "01"}`;
      const cur = monthMap.get(m) || { month: m, activeUsd: 0, dismissedUsd: 0, count: 0 };
      cur.count += 1;
      if (c.isDismissed) cur.dismissedUsd += c.amountUsd;
      else cur.activeUsd += c.amountUsd;
      monthMap.set(m, cur);

      if (!c.isDismissed) {
        addCount(styleUsdMap, c.styleCode, c.amountUsd);
        if (c.shipToCountry) addCount(countryMap, c.shipToCountry, 1);
        const lineName = [c.sewingLine, c.lastingLine].filter(Boolean).join(" / ");
        if (lineName) addCount(lineMap, lineName, 1);
        addCount(issueMap, (c.defectSummary || "Khác").slice(0, 48), 1);
      }
    }

    claimsAnalytics = {
      activeCount: active.length,
      dismissedCount: dismissed.length,
      activeUsd: Number(active.reduce((s, c) => s + c.amountUsd, 0).toFixed(2)),
      dismissedUsd: Number(dismissed.reduce((s, c) => s + c.amountUsd, 0).toFixed(2)),
      exchangeRateVnd: state.exchangeRateVnd,
      byMonth: Array.from(monthMap.values()).sort((a, b) => a.month.localeCompare(b.month)),
      byStyleUsd: topEntries(styleUsdMap, 10),
      byCountry: topEntries(countryMap, 8),
      byLine: topEntries(lineMap, 8),
      topIssues: topEntries(issueMap, 8),
    };
  }

  // 4. Weekly Performance for ALL 15 staff (Admin & Cô Tâm)
  let weeklyPerformance: Array<{
    userId: string;
    employeeCode: string;
    fullName: string;
    role: string;
    title: string;
    taskScope: string;
    weekRecords: number;
    todayCount: number;
    kpiSummary: string;
  }> = [];

  if (exec) {
    weeklyPerformance = state.users
      .filter((u) => u.isActive)
      .map((u) => {
        const kpi = computeUserKpiStats(state, u);
        const weekQc = state.qcInspections.filter((q) => !q.isDeleted && q.createdBy === u.id && q.inspectionDate >= weekStart).length;
        const weekCfa = state.cfaInspections.filter((c) => !c.isDeleted && c.createdBy === u.id && c.inspectionDate >= weekStart).length;
        const weekLab = state.labTests.filter(
          (l) =>
            (l.createdBy === u.id || (!l.createdBy && l.testerName === u.fullName) || l.testedByName === u.fullName || l.resultByName === u.fullName || l.cutByName === u.fullName) &&
            (l.finishedDate || l.testedDate || l.cutDate || l.testDate) >= weekStart
        ).length;
        const weekClaims = state.claims.filter((c) => c.createdBy === u.id && c.createdAt.slice(0, 10) >= weekStart).length;
        const weekAudit = state.auditLogs.filter((l) => l.actorId === u.id && l.createdAt.slice(0, 10) >= weekStart).length;
        const weekRecords = weekQc + weekCfa + weekLab + weekClaims;
        return {
          userId: u.id,
          employeeCode: u.employeeCode,
          fullName: u.fullName,
          role: u.role,
          title: u.title || u.role,
          taskScope: u.taskScope || "",
          weekRecords: weekRecords > 0 ? weekRecords : weekAudit,
          todayCount: kpi.todayCount,
          kpiSummary: kpi.kpiSummary,
        };
      });
  }

  return NextResponse.json({
    weekStart,
    today,
    qaByPerson,
    labAnalytics,
    claimsAnalytics,
    weeklyPerformance,
  });
}
