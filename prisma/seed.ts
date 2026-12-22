import { PrismaClient } from "@prisma/client";
import { createSeedState } from "../src/lib/server/seed-data";

// Use direct connection if available for fast batch seeding
const prisma = new PrismaClient({
  datasources: process.env.DIRECT_URL ? { db: { url: process.env.DIRECT_URL } } : undefined,
});

async function main() {
  const t0 = Date.now();
  console.log("Seeding TBS Group QMS v2.5 (batch mode, skipDuplicates) into Supabase PostgreSQL...");
  const state = createSeedState();

  const wRes = await prisma.workshop.createMany({
    data: state.workshops.map((w) => ({
      id: w.id,
      code: w.code,
      name: w.name,
      sortOrder: w.sortOrder,
      defectTargetPct: w.defectTargetPct,
      rftTargetPct: w.rftTargetPct,
      rftWarningPct: w.rftWarningPct,
      ownerNames: w.ownerNames ?? null,
      isActive: w.isActive,
    })),
    skipDuplicates: true,
  });
  console.log(`  [1/13] workshops: +${wRes.count} (total ${state.workshops.length})`);

  const lRes = await prisma.line.createMany({
    data: state.lines,
    skipDuplicates: true,
  });
  console.log(`  [2/13] lines: +${lRes.count} (total ${state.lines.length})`);

  const sRes = await prisma.stage.createMany({
    data: state.stages,
    skipDuplicates: true,
  });
  console.log(`  [3/13] stages: +${sRes.count} (total ${state.stages.length})`);

  const catRes = await prisma.defectCategory.createMany({
    data: state.defectCategories,
    skipDuplicates: true,
  });
  console.log(`  [4/13] defectCategories: +${catRes.count} (total ${state.defectCategories.length})`);

  const codeRes = await prisma.defectCode.createMany({
    data: state.defectCodes.map((d) => ({
      id: d.id,
      categoryId: d.categoryId,
      code: d.code,
      name: d.name,
      defaultSeverity: d.defaultSeverity,
      applicableWorkshopIds: d.applicableWorkshopIds,
      isActive: d.isActive,
    })),
    skipDuplicates: true,
  });
  console.log(`  [5/13] defectCodes: +${codeRes.count} (total ${state.defectCodes.length})`);

  const uRes = await prisma.user.createMany({
    data: state.users.map((u) => ({
      id: u.id,
      employeeCode: u.employeeCode,
      fullName: u.fullName,
      title: u.title ?? "",
      email: u.email,
      passwordHash: u.passwordHash,
      passwordEnc: u.passwordEnc ?? null,
      role: u.role,
      taskScope: u.taskScope ?? null,
      canCfa: Boolean(u.canCfa),
      labAccess: Boolean(u.labAccess),
      avatarUrl: u.avatarUrl ?? null,
      isActive: u.isActive,
    })),
    skipDuplicates: true,
  });
  const uwRows = state.users.flatMap((u) =>
    u.workshopIds.map((wsId) => ({ userId: u.id, workshopId: wsId }))
  );
  await prisma.userWorkshop.createMany({ data: uwRows, skipDuplicates: true });
  console.log(`  [6/13] users: +${uRes.count} (total ${state.users.length}), userWorkshops: ${uwRows.length}`);

  const cpRes = await prisma.styleCriticalPoint.createMany({
    data: state.criticalPoints.map((cp) => ({
      id: cp.id,
      styleCode: cp.styleCode,
      stageId: cp.stageId,
      sampleRound: cp.sampleRound,
      title: cp.title,
      description: cp.description,
      checkMethod: cp.checkMethod,
      okPhotoUrl: cp.okPhotoUrl ?? null,
      ngPhotoUrl: cp.ngPhotoUrl ?? null,
      isActive: cp.isActive,
      createdBy: cp.createdBy,
      createdBySnap: cp.createdBySnap as unknown as object,
      editHistory: cp.editHistory as unknown as object[],
    })),
    skipDuplicates: true,
  });
  console.log(`  [7/13] criticalPoints: +${cpRes.count} (total ${state.criticalPoints.length})`);

  const qcRes = await prisma.qcInspection.createMany({
    data: state.qcInspections.map((q) => ({
      id: q.id,
      docNo: q.docNo,
      clientUuid: q.clientUuid,
      inspectionDate: q.inspectionDate,
      inspectionType: q.inspectionType,
      workshopId: q.workshopId,
      lineId: q.lineId,
      stageId: q.stageId,
      soNumber: q.soNumber,
      styleCode: q.styleCode,
      patternName: q.patternName ?? q.styleCode,
      zoneName: q.zoneName ?? null,
      processStageText: q.processStageText ?? null,
      sampleRound: q.sampleRound,
      workHourSlot: q.workHourSlot,
      unit: q.unit ?? "DOI",
      processMode: q.processMode ?? null,
      subTask: q.subTask ?? null,
      materialType: q.materialType ?? null,
      materialGrade: q.materialGrade ?? null,
      usablePct: q.usablePct ?? null,
      colorMatchOk: q.colorMatchOk ?? null,
      checkedQty: q.checkedQty,
      passedQty: q.passedQty,
      defectiveQty: q.defectiveQty,
      totalDefects: q.totalDefects,
      criticalCount: q.criticalCount,
      majorCount: q.majorCount,
      minorCount: q.minorCount,
      rftPct: q.rftPct,
      notes: q.notes,
      defectsJson: q.defects as unknown as object[],
      photosJson: q.photos as unknown as object[],
      remindersJson: (q.reminders ?? []) as unknown as object[],
      createdBy: q.createdBy,
      createdBySnap: q.createdBySnap as unknown as object,
      editHistory: q.editHistory as unknown as object[],
      isSuspiciousEdit: q.isSuspiciousEdit,
      isDeleted: q.isDeleted,
    })),
    skipDuplicates: true,
  });
  console.log(`  [8/13] qcInspections: +${qcRes.count} (total ${state.qcInspections.length})`);

  const cfaRes = await prisma.cfaInspection.createMany({
    data: state.cfaInspections.map((c) => ({
      id: c.id,
      docNo: c.docNo,
      clientUuid: c.clientUuid,
      inspectionDate: c.inspectionDate,
      poNumber: c.poNumber,
      soNumber: c.soNumber,
      styleCode: c.styleCode,
      customerName: c.customerName,
      workshopId: c.workshopId,
      lineId: c.lineId,
      lotSize: c.lotSize,
      inspectionMethod: c.inspectionMethod,
      orderType: c.orderType,
      aqlMajor: c.aqlMajor,
      aqlMinor: c.aqlMinor,
      codeLetter: c.codeLetter,
      sampleSize: c.sampleSize,
      criticalAc: c.criticalAc,
      criticalRe: c.criticalRe,
      majorAc: c.majorAc,
      majorRe: c.majorRe,
      minorAc: c.minorAc,
      minorRe: c.minorRe,
      actualCheckedQty: c.actualCheckedQty,
      criticalCount: c.criticalCount,
      majorCount: c.majorCount,
      minorCount: c.minorCount,
      result: c.result,
      notes: c.notes,
      defectsJson: c.defects as unknown as object[],
      photosJson: c.photos as unknown as object[],
      createdBy: c.createdBy,
      createdBySnap: c.createdBySnap as unknown as object,
      editHistory: c.editHistory as unknown as object[],
      isSuspiciousEdit: c.isSuspiciousEdit,
      isDeleted: c.isDeleted,
    })),
    skipDuplicates: true,
  });
  console.log(`  [9/13] cfaInspections: +${cfaRes.count} (total ${state.cfaInspections.length})`);

  const clRes = await prisma.qualityClaim.createMany({
    data: state.claims.map((cl) => ({
      id: cl.id,
      claimNo: cl.claimNo,
      claimYear: cl.claimYear,
      tbsNo: cl.tbsNo ?? null,
      shipToCountry: cl.shipToCountry ?? null,
      sapNo: cl.sapNo ?? null,
      itemNo: cl.itemNo ?? null,
      sku: cl.sku ?? null,
      upperColor: cl.upperColor ?? null,
      lotQty: cl.lotQty ?? null,
      claimQty: cl.claimQty ?? null,
      bGradeQty: cl.bGradeQty ?? null,
      cGradeQty: cl.cGradeQty ?? null,
      sewingLine: cl.sewingLine ?? null,
      lastingLine: cl.lastingLine ?? null,
      inspectionDate: cl.inspectionDate ?? null,
      shipDate: cl.shipDate ?? null,
      claimDate: cl.claimDate ?? null,
      isDismissed: Boolean(cl.isDismissed),
      poNumber: cl.poNumber,
      styleCode: cl.styleCode,
      customerName: cl.customerName,
      responsibleWorkshopId: cl.responsibleWorkshopId,
      defectSummary: cl.defectSummary,
      amountUsd: cl.amountUsd,
      exchangeRateVnd: cl.exchangeRateVnd,
      amountVnd: cl.amountVnd,
      status: cl.status,
      rootCause4m1e: cl.rootCause4m1e,
      capaAction: cl.capaAction,
      dueDate: cl.dueDate ?? null,
      createdBy: cl.createdBy,
      createdBySnap: cl.createdBySnap as unknown as object,
      editHistory: cl.editHistory as unknown as object[],
    })),
    skipDuplicates: true,
  });
  console.log(`  [10/13] claims: +${clRes.count} (total ${state.claims.length})`);

  const capRes = await prisma.capItem.createMany({
    data: state.capItems.map((cap) => ({
      id: cap.id,
      capNo: cap.capNo,
      weekNo: cap.weekNo,
      monthNo: cap.monthNo,
      yearNo: cap.yearNo,
      workshopId: cap.workshopId,
      lineName: cap.lineName,
      styleCode: cap.styleCode,
      issueTitle: cap.issueTitle,
      analysis: cap.analysis,
      improvement: cap.improvement,
      beforePhotoUrl: cap.beforePhotoUrl ?? null,
      afterPhotoUrl: cap.afterPhotoUrl ?? null,
      targetDate: cap.targetDate,
      personInCharge: cap.personInCharge,
      inspectorName: cap.inspectorName,
      status: cap.status,
      createdBy: cap.createdBy,
      createdBySnap: cap.createdBySnap as unknown as object,
      editHistory: cap.editHistory as unknown as object[],
    })),
    skipDuplicates: true,
  });
  console.log(`  [11/13] capItems: +${capRes.count} (total ${state.capItems.length})`);

  const rcRes = await prisma.recycleRecord.createMany({
    data: state.recycleRecords.map((rc) => ({
      id: rc.id,
      recordDate: rc.recordDate,
      weekNo: rc.weekNo,
      monthNo: rc.monthNo,
      yearNo: rc.yearNo,
      workshopId: rc.workshopId,
      styleCode: rc.styleCode,
      poNumber: rc.poNumber,
      issueSummary: rc.issueSummary,
      inspectedQty: rc.inspectedQty,
      reworkQty: rc.reworkQty,
      causeType: rc.causeType,
      source: rc.source,
      handleMethod: rc.handleMethod,
      createdBy: rc.createdBy,
      createdBySnap: rc.createdBySnap as unknown as object,
    })),
    skipDuplicates: true,
  });
  console.log(`  [12/13] recycleRecords: +${rcRes.count} (total ${state.recycleRecords.length})`);

  const ltRes = await prisma.labTestRecord.createMany({
    data: state.labTests.map((lt) => ({
      id: lt.id,
      reportNo: lt.reportNo,
      testDate: lt.testDate,
      weekNo: lt.weekNo,
      monthNo: lt.monthNo,
      yearNo: lt.yearNo,
      facility: lt.facility,
      testType: lt.testType,
      taskCategory: lt.taskCategory ?? "STANDARD_TEST",
      specTestType: lt.specTestType ?? null,
      workflowStage: lt.workflowStage ?? "COMPLETED",
      testStage: lt.testStage ?? "FIRST_TEST",
      brand: lt.brand ?? "MERRELL",
      developmentTeam: lt.developmentTeam ?? null,
      requestedLevel: lt.requestedLevel ?? null,
      materialName: lt.materialName ?? "",
      pdName: lt.pdName ?? null,
      vendor: lt.vendor ?? null,
      application: lt.application ?? null,
      materialType: lt.materialType ?? null,
      submissionNo: lt.submissionNo ?? null,
      season: lt.season ?? null,
      outsoleCode: lt.outsoleCode ?? null,
      moldCode: lt.moldCode ?? null,
      soleType: lt.soleType ?? null,
      lotDate: lt.lotDate ?? null,
      hardnessSpec: lt.hardnessSpec ?? null,
      reinforcement: lt.reinforcement ?? null,
      actualValue: lt.actualValue ?? null,
      failureCode: lt.failureCode ?? null,
      specDecision: lt.specDecision ?? null,
      retestRound: lt.retestRound ?? 1,
      parentTestId: lt.parentTestId ?? null,
      isFinalPass: Boolean(lt.isFinalPass),
      collectionName: lt.collectionName ?? null,
      groupName: lt.groupName ?? null,
      rangeName: lt.rangeName ?? null,
      receivedDate: lt.receivedDate ?? null,
      waitingReleaseDate: lt.waitingReleaseDate ?? null,
      finishedDate: lt.finishedDate ?? null,
      resendDate: lt.resendDate ?? null,
      cdResult: lt.cdResult ?? null,
      pbResult: lt.pbResult ?? null,
      slipResult: lt.slipResult ?? null,
      bondingResult: lt.bondingResult ?? null,
      flexingResult: lt.flexingResult ?? null,
      wpFlexingResult: lt.wpFlexingResult ?? null,
      washingResult: lt.washingResult ?? null,
      centrifugeResult: lt.centrifugeResult ?? null,
      uvResult: lt.uvResult ?? null,
      borrowSampleNote: lt.borrowSampleNote ?? null,
      skuCount: lt.skuCount ?? 0,
      cutQty: lt.cutQty ?? 0,
      cutByName: lt.cutByName ?? null,
      cutDate: lt.cutDate ?? null,
      testedByName: lt.testedByName ?? null,
      testedDate: lt.testedDate ?? null,
      resultByName: lt.resultByName ?? null,
      attachmentName: lt.attachmentName ?? null,
      attachmentUrl: lt.attachmentUrl ?? null,
      styleCode: lt.styleCode,
      colorway: lt.colorway,
      poNumber: lt.poNumber,
      samplesTested: lt.samplesTested,
      samplesFailed: lt.samplesFailed,
      result: lt.result,
      conditionSummary: lt.conditionSummary,
      testerName: lt.testerName,
      photoUrl: lt.photoUrl ?? null,
      createdBy: lt.createdBy,
      createdBySnap: lt.createdBySnap as unknown as object,
    })),
    skipDuplicates: true,
  });
  console.log(`  [13/13] labTests: +${ltRes.count} (total ${state.labTests.length})`);

  await prisma.systemSetting.createMany({
    data: [
      { key: "exchange_rate_vnd", value: { rate: state.exchangeRateVnd } },
      { key: "chain_kpis", value: state.chainKpis as unknown as object },
    ],
    skipDuplicates: true,
  });

  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(`Seed completed successfully in ${secs}s!`);
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
