import { PrismaClient } from "@prisma/client";
import { createSeedState } from "../src/lib/server/seed-data";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding TBS Group QMS v2.3 (Trung tâm Giày Mẫu) into Supabase PostgreSQL...");
  const state = createSeedState();

  for (const w of state.workshops) {
    await prisma.workshop.upsert({
      where: { code: w.code },
      update: {
        name: w.name,
        sortOrder: w.sortOrder,
        defectTargetPct: w.defectTargetPct,
        rftTargetPct: w.rftTargetPct,
        rftWarningPct: w.rftWarningPct,
        ownerNames: w.ownerNames ?? null,
        isActive: w.isActive,
      },
      create: {
        id: w.id,
        code: w.code,
        name: w.name,
        sortOrder: w.sortOrder,
        defectTargetPct: w.defectTargetPct,
        rftTargetPct: w.rftTargetPct,
        rftWarningPct: w.rftWarningPct,
        ownerNames: w.ownerNames ?? null,
        isActive: w.isActive,
      },
    });
  }

  for (const l of state.lines) {
    await prisma.line.upsert({
      where: { code: l.code },
      update: { name: l.name, workshopId: l.workshopId, isActive: l.isActive },
      create: l,
    });
  }

  for (const s of state.stages) {
    await prisma.stage.upsert({
      where: { code: s.code },
      update: { name: s.name, workshopId: s.workshopId, sortOrder: s.sortOrder, isActive: s.isActive },
      create: s,
    });
  }

  for (const c of state.defectCategories) {
    await prisma.defectCategory.upsert({
      where: { code: c.code },
      update: { name: c.name, sortOrder: c.sortOrder },
      create: c,
    });
  }

  for (const d of state.defectCodes) {
    await prisma.defectCode.upsert({
      where: { code: d.code },
      update: {
        name: d.name,
        defaultSeverity: d.defaultSeverity,
        applicableWorkshopIds: d.applicableWorkshopIds,
        isActive: d.isActive,
      },
      create: d,
    });
  }

  for (const u of state.users) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: {
        employeeCode: u.employeeCode,
        fullName: u.fullName,
        title: u.title ?? "",
        role: u.role,
        taskScope: u.taskScope ?? null,
        canCfa: Boolean(u.canCfa),
        labAccess: Boolean(u.labAccess),
        avatarUrl: u.avatarUrl ?? null,
        isActive: u.isActive,
      },
      create: {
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
      },
    });
    for (const wsId of u.workshopIds) {
      await prisma.userWorkshop.upsert({
        where: { userId_workshopId: { userId: u.id, workshopId: wsId } },
        update: {},
        create: { userId: u.id, workshopId: wsId },
      });
    }
  }

  for (const cp of state.criticalPoints) {
    await prisma.styleCriticalPoint.upsert({
      where: { id: cp.id },
      update: { title: cp.title, description: cp.description, isActive: cp.isActive },
      create: {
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
      },
    });
  }

  for (const q of state.qcInspections) {
    await prisma.qcInspection.upsert({
      where: { docNo: q.docNo },
      update: {},
      create: {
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
      },
    });
  }

  for (const c of state.cfaInspections) {
    await prisma.cfaInspection.upsert({
      where: { docNo: c.docNo },
      update: {},
      create: {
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
      },
    });
  }

  for (const cl of state.claims) {
    await prisma.qualityClaim.upsert({
      where: { claimNo: cl.claimNo },
      update: {},
      create: {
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
      },
    });
  }

  for (const cap of state.capItems) {
    await prisma.capItem.upsert({
      where: { capNo: cap.capNo },
      update: {},
      create: {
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
      },
    });
  }

  for (const rc of state.recycleRecords) {
    await prisma.recycleRecord.upsert({
      where: { id: rc.id },
      update: {},
      create: {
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
      },
    });
  }

  for (const lt of state.labTests) {
    await prisma.labTestRecord.upsert({
      where: { reportNo: lt.reportNo },
      update: {},
      create: {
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
      },
    });
  }

  await prisma.systemSetting.upsert({
    where: { key: "exchange_rate_vnd" },
    update: { value: { rate: state.exchangeRateVnd } },
    create: { key: "exchange_rate_vnd", value: { rate: state.exchangeRateVnd } },
  });

  await prisma.systemSetting.upsert({
    where: { key: "chain_kpis" },
    update: { value: state.chainKpis as unknown as object },
    create: { key: "chain_kpis", value: state.chainKpis as unknown as object },
  });

  console.log("Seed completed successfully! (15 users, 141 defect codes, QA/CFA/CAP/Recycle/Claims/LAB 3.1 & 3.2)");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
