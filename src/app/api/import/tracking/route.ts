import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { getSessionFromCookies, toActorSnapshot } from "@/lib/auth";
import { appendAuditLog, nextDocNo, persistStore, readStore } from "@/lib/server/store";
import type {
  ClaimStatus,
  InspectionUnit,
  LabBrand,
  LabFacilityCode,
  LabResultValue,
  LabSpecTestType,
  LabTestRecord,
  LabTestStage,
  LabWorkflowStage,
  LoggedDefect,
  QcInspection,
  QualityClaim,
} from "@/types/qms";

function stripAccents(str: string): string {
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

function cellText(val: unknown): string {
  if (val == null) return "";
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  if (typeof val === "object" && "text" in (val as Record<string, unknown>)) {
    return String((val as { text?: unknown }).text ?? "").trim();
  }
  if (typeof val === "object" && "result" in (val as Record<string, unknown>)) {
    const r = (val as { result?: unknown }).result;
    return r instanceof Date ? r.toISOString().slice(0, 10) : String(r ?? "").trim();
  }
  return String(val).trim();
}

function parseYmd(raw: string): string {
  if (!raw) return new Date().toISOString().slice(0, 10);
  const iso = raw.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (iso) return `${iso[1]}-${iso[2].padStart(2, "0")}-${iso[3].padStart(2, "0")}`;
  const dmy = raw.match(/(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`;
  return new Date().toISOString().slice(0, 10);
}

function parseNum(raw: string, fallback = 0): number {
  const cleaned = raw.replace(/[^0-9.-]/g, "");
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : fallback;
}

function mapShift(raw: string): "Sáng" | "Chiều" | "Tăng ca" {
  const s = stripAccents(raw);
  if (s.includes("chieu") || s.includes("12:") || s.includes("14:")) return "Chiều";
  if (s.includes("tang ca") || s.includes("16:") || s.includes("17:")) return "Tăng ca";
  return "Sáng";
}

function mapUnit(raw: string): InspectionUnit {
  const s = stripAccents(raw);
  if (s.includes("tam")) return "TAM";
  if (s.includes("met") || s.includes("yard")) return "MET";
  if (s.includes("chiec")) return "CHIEC";
  if (s.includes("chi tiet")) return "CHI_TIET";
  return "DOI";
}

function mapZoneToWorkshop(zone: string, fallbackWs: string): string {
  const s = stripAccents(zone);
  if (s.includes("chat") || s.includes("cat")) return "ws-cut";
  if (s.includes("in") || s.includes("ep") || s.includes("theu")) return "ws-print";
  if (s.includes("mu") || s.includes("may")) return "ws-stitch";
  if (s.includes("de")) return "ws-sole";
  if (s.includes("go") || s.includes("thanh pham")) return "ws-last";
  if (s.includes("cfm") || s.includes("dau vao") || s.includes("vat tu")) return "ws-input";
  return fallbackWs;
}

function isoWeek(dateStr: string): number {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

function findCol(headers: string[], aliases: string[]): number {
  for (const a of aliases) {
    const idx = headers.findIndex((h) => h.includes(a));
    if (idx !== -1) return idx;
  }
  return -1;
}

function parseDefectsText(raw: string, catalog: Array<{ id: string; code: string; name: string; defaultSeverity: LoggedDefect["severity"] }>): LoggedDefect[] {
  if (!raw.trim()) return [];
  const parts = raw.split(/[,;]/).map((p) => p.trim()).filter(Boolean);
  const out: LoggedDefect[] = [];
  for (const part of parts) {
    const m = part.match(/^([A-Za-z]\d{2})\s*(?:\((\d+)\)|:\s*(\d+))?/);
    if (m) {
      const code = m[1].toUpperCase();
      const qty = Math.max(1, Number(m[2] || m[3] || 1));
      const found = catalog.find((c) => c.code.toUpperCase() === code);
      out.push({
        defectCodeId: found?.id || `imp_${code.toLowerCase()}`,
        code,
        name: found?.name || part,
        severity: found?.defaultSeverity || "MAJOR",
        qty,
      });
    } else if (part.length >= 2) {
      out.push({
        defectCodeId: `imp_other_${out.length}`,
        code: "KHÁC",
        name: part,
        severity: "MINOR",
        qty: 1,
      });
    }
  }
  return out;
}

export async function POST(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (session.role === "DIRECTOR" || session.role === "LAB_MANAGER") {
    return NextResponse.json(
      { error: "Tài khoản quản lý/PGĐ ở chế độ xem (Read-only), không thể upload dữ liệu." },
      { status: 403 }
    );
  }

  const formData = await req.formData();
  const file = formData.get("file");
  const mod = String(formData.get("module") || "QA").toUpperCase();

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Vui lòng chọn file Excel (.xlsx) để upload." }, { status: 400 });
  }
  if (!file.name.toLowerCase().endsWith(".xlsx")) {
    return NextResponse.json({ error: "Chỉ hỗ trợ định dạng file Excel .xlsx." }, { status: 400 });
  }

  // RBAC check per module
  if (mod === "QA" && session.role !== "ADMIN" && session.role !== "QA") {
    return NextResponse.json({ error: "Chỉ nhân viên QA hoặc Admin được upload file Tracking QA." }, { status: 403 });
  }
  if (mod === "LAB" && session.role !== "ADMIN" && session.role !== "QA_LAB") {
    return NextResponse.json({ error: "Chỉ nhân sự phòng LAB hoặc Admin được upload file Tracking LAB." }, { status: 403 });
  }
  if (mod === "CLAIMS" && session.role !== "ADMIN" && session.role !== "CLAIMS_MANAGER") {
    return NextResponse.json({ error: "Chỉ phụ trách Claims hoặc Admin được upload file Claims." }, { status: 403 });
  }

  const ab = await file.arrayBuffer();
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(ab);
  } catch {
    return NextResponse.json({ error: "Không đọc được file Excel. Vui lòng dùng đúng file .xlsx hợp lệ." }, { status: 400 });
  }

  const ws = wb.worksheets[0];
  if (!ws) {
    return NextResponse.json({ error: "File Excel không có trang tính nào." }, { status: 400 });
  }

  // Auto-detect header row within rows 1..8
  let headerRowIdx = -1;
  let normHeaders: string[] = [];
  const headerKeywords =
    mod === "CLAIMS"
      ? ["claim no", "style", "sap", "tbs no"]
      : mod === "LAB"
      ? ["material", "stock", "pattern", "lab id", "submission", "hang", "brand"]
      : ["ma stock", "ma giay", "pattern", "ngay kiem", "sl kiem", "so luong"];

  for (let r = 1; r <= Math.min(8, ws.rowCount); r++) {
    const row = ws.getRow(r);
    const cells: string[] = [];
    for (let c = 1; c <= Math.min(30, ws.columnCount || 25); c++) {
      cells.push(stripAccents(cellText(row.getCell(c).value)));
    }
    const hits = headerKeywords.filter((kw) => cells.some((h) => h.includes(kw))).length;
    if (hits >= 2) {
      headerRowIdx = r;
      normHeaders = cells;
      break;
    }
  }

  if (headerRowIdx === -1) {
    return NextResponse.json(
      { error: "Không nhận diện được dòng tiêu đề cột. Vui lòng tải 'Mẫu Tracking Thống Nhất' về nhập rồi upload lại." },
      { status: 400 }
    );
  }

  const state = readStore();
  const actor = toActorSnapshot(session);
  const nowIso = new Date().toISOString();
  let importedCount = 0;
  let skippedCount = 0;
  const errors: string[] = [];
  const MAX_ROWS = 500;

  const getCell = (row: ExcelJS.Row, colIdx: number) =>
    colIdx >= 0 ? cellText(row.getCell(colIdx + 1).value) : "";

  if (mod === "QA") {
    const cDate = findCol(normHeaders, ["ngay kiem", "ngay"]);
    const cZone = findCol(normHeaders, ["khu"]);
    const cStage = findCol(normHeaders, ["cong doan", "hang muc"]);
    const cStock = findCol(normHeaders, ["ma stock", "ma giay", "stock", "sku", "style"]);
    const cPattern = findCol(normHeaders, ["pattern", "ten ma giay"]);
    const cShift = findCol(normHeaders, ["khung gio", "ca"]);
    const cUnit = findCol(normHeaders, ["dvt", "don vi"]);
    const cChecked = findCol(normHeaders, ["sl kiem", "tong kiem"]);
    const cPassed = findCol(normHeaders, ["sl dat", "dat"]);
    const cFailed = findCol(normHeaders, ["sl loi", "khong dat", "loi"]);
    const cDefCode = findCol(normHeaders, ["ma loi"]);
    const cMatType = findCol(normHeaders, ["loai vt", "loai vat tu"]);
    const cColor = findCol(normHeaders, ["so mau"]);
    const cGrade = findCol(normHeaders, ["cap do"]);
    const cUsable = findCol(normHeaders, ["xai duoc", "%"]);
    const cNote = findCol(normHeaders, ["ghi chu", "note"]);

    const defaultWs =
      session.workshopIds?.[0] ||
      (session.taskScope === "QA_DIEP_STOCK"
        ? "ws-cut"
        : session.taskScope === "QA_THOA_SAMPLE"
        ? "ws-stitch"
        : "ws-input");

    for (let r = headerRowIdx + 1; r <= Math.min(ws.rowCount, headerRowIdx + MAX_ROWS); r++) {
      const row = ws.getRow(r);
      const stockRaw = getCell(row, cStock).toUpperCase();
      if (!stockRaw) continue; // skip empty row

      const checkedRaw = parseNum(getCell(row, cChecked), 0);
      const passedRaw = parseNum(getCell(row, cPassed), 0);
      const failedRaw = parseNum(getCell(row, cFailed), 0);
      const effectivePassed = passedRaw > 0 || failedRaw > 0 ? passedRaw : Math.max(0, checkedRaw - failedRaw);
      const effectiveFailed = failedRaw > 0 ? failedRaw : Math.max(0, checkedRaw - effectivePassed);
      const effectiveChecked = Math.max(checkedRaw, effectivePassed + effectiveFailed);
      if (effectiveChecked <= 0) {
        skippedCount++;
        errors.push(`Dòng ${r}: bỏ qua vì SL Kiểm = 0.`);
        continue;
      }

      const zoneName = getCell(row, cZone) || (session.taskScope === "QA_HIEN_CFM" ? "Giày CFM (Conform)" : "Đầu vào");
      const wsId = mapZoneToWorkshop(zoneName, defaultWs);
      const wsLine = state.lines.find((l) => l.workshopId === wsId) || state.lines[0];
      const wsStage = state.stages.find((s) => s.workshopId === wsId) || state.stages[0];
      const defects = parseDefectsText(getCell(row, cDefCode), state.defectCodes);
      const totalDefects = Math.max(effectiveFailed, defects.reduce((s, d) => s + d.qty, 0));
      const inspDate = parseYmd(getCell(row, cDate));

      const rec: QcInspection = {
        id: `qa_imp_${Date.now()}_${r}_${Math.random().toString(36).slice(2, 5)}`,
        docNo: nextDocNo("QA", inspDate, state.qcInspections),
        clientUuid: `imp_${file.name}_${r}_${Date.now()}`,
        inspectionDate: inspDate,
        inspectionType: wsId === "ws-input" ? "INPUT_AUDIT" : wsId === "ws-last" ? "ENDLINE" : "PROCESS_AUDIT",
        workshopId: wsId,
        lineId: wsLine.id,
        stageId: wsStage.id,
        soNumber: "EXCEL-IMPORT",
        styleCode: stockRaw,
        patternName: (getCell(row, cPattern) || stockRaw).toUpperCase(),
        zoneName,
        processStageText: getCell(row, cStage) || zoneName,
        sampleRound: "CONFIRM",
        workHourSlot: mapShift(getCell(row, cShift)),
        unit: mapUnit(getCell(row, cUnit)),
        materialType: cMatType >= 0 ? getCell(row, cMatType) || undefined : undefined,
        materialGrade: cGrade >= 0 ? getCell(row, cGrade) || undefined : undefined,
        colorMatchOk: cColor >= 0 && getCell(row, cColor) ? !stripAccents(getCell(row, cColor)).includes("lech") : null,
        usablePct: cUsable >= 0 && getCell(row, cUsable) ? Math.min(100, Math.max(0, parseNum(getCell(row, cUsable), 100))) : null,
        checkedQty: effectiveChecked,
        passedQty: effectivePassed,
        defectiveQty: effectiveFailed,
        totalDefects,
        criticalCount: defects.filter((d) => d.severity === "CRITICAL").reduce((s, d) => s + d.qty, 0),
        majorCount: defects.filter((d) => d.severity === "MAJOR").reduce((s, d) => s + d.qty, 0),
        minorCount: defects.filter((d) => d.severity === "MINOR").reduce((s, d) => s + d.qty, 0),
        rftPct: Number(((effectivePassed / effectiveChecked) * 100).toFixed(1)),
        notes: getCell(row, cNote),
        defects,
        photos: [],
        reminders: [],
        createdBy: actor.id,
        createdBySnap: actor,
        createdAt: nowIso,
        updatedAt: nowIso,
        editHistory: [],
        isSuspiciousEdit: false,
        isDeleted: false,
      };
      state.qcInspections.unshift(rec);
      importedCount++;
    }
  } else if (mod === "LAB") {
    const cDate = findCol(normHeaders, ["ngay", "date"]);
    const cBrand = findCol(normHeaders, ["hang", "brand"]);
    const cSpecType = findCol(normHeaders, ["loai yeu cau", "loai yc", "spec type", "material type"]);
    const cStock = findCol(normHeaders, ["stock", "sku", "lab id", "id"]);
    const cSub = findCol(normHeaders, ["sub", "submission"]);
    const cMat = findCol(normHeaders, ["material", "ten vat tu", "pattern"]);
    const cColor = findCol(normHeaders, ["color", "mau"]);
    const cVendor = findCol(normHeaders, ["vendor", "supplier", "ncc", "ncu"]);
    const cApp = findCol(normHeaders, ["application", "app"]);
    const cStage = findCol(normHeaders, ["loai test", "test stage"]);
    const cRound = findCol(normHeaders, ["lan thu", "retest round"]);
    const cRes = findCol(normHeaders, ["ket qua", "result"]);
    const cCd = findCol(normHeaders, ["cd"]);
    const cPb = findCol(normHeaders, ["pb"]);
    const cSlip = findCol(normHeaders, ["slip"]);
    const cFail = findCol(normHeaders, ["ma loi", "fail"]);
    const cActual = findCol(normHeaders, ["so thuc te", "detail"]);
    const cFac = findCol(normHeaders, ["phong lab", "facility"]);
    const cNote = findCol(normHeaders, ["ghi chu", "comment", "note", "remark"]);

    for (let r = headerRowIdx + 1; r <= Math.min(ws.rowCount, headerRowIdx + MAX_ROWS); r++) {
      const row = ws.getRow(r);
      const mat = getCell(row, cMat);
      const stock = getCell(row, cStock).toUpperCase();
      if (!mat && !stock) continue;

      const brandRaw = stripAccents(getCell(row, cBrand));
      let brand: LabBrand = brandRaw.includes("cat")
        ? "CAT"
        : brandRaw.includes("saucony")
        ? "SAUCONY"
        : brandRaw.includes("merrell") || brandRaw.includes("merrel")
        ? "MERRELL"
        : session.taskScope === "LAB_HANG_CAT_SAUCONY"
        ? "CAT"
        : "MERRELL";

      if (session.taskScope === "LAB_HAI_MERRELL" && brand !== "MERRELL") {
        skippedCount++;
        errors.push(`Dòng ${r}: bỏ qua hãng ${brand} (tài khoản Hải chỉ phụ trách Merrell).`);
        continue;
      }
      if (session.taskScope === "LAB_HANG_CAT_SAUCONY" && brand !== "CAT" && brand !== "SAUCONY") {
        skippedCount++;
        errors.push(`Dòng ${r}: bỏ qua hãng ${brand} (tài khoản Hằng chỉ phụ trách CAT/Saucony).`);
        continue;
      }

      const specRaw = stripAccents(getCell(row, cSpecType));
      const specTestType: LabSpecTestType | null = specRaw.includes("reuse") || specRaw.includes("dung lai") || specRaw.includes("existing")
        ? "REUSE"
        : specRaw.includes("color")
        ? "COLOR"
        : specRaw.includes("complete") || specRaw.includes("new material")
        ? "COMPLETE"
        : null;

      const resRaw = stripAccents(getCell(row, cRes));
      const cdRaw = stripAccents(getCell(row, cCd));
      const pbRaw = stripAccents(getCell(row, cPb));
      const slipRaw = stripAccents(getCell(row, cSlip));
      const cdResult = cdRaw.includes("fail") ? "FAIL" : cdRaw.includes("pass") ? "PASS" : "N/A";
      const pbResult = pbRaw.includes("fail") ? "FAIL" : pbRaw.includes("pass") ? "PASS" : "N/A";
      const slipResult = slipRaw.includes("fail") ? "FAIL" : slipRaw.includes("pass") ? "PASS" : "N/A";

      let result: LabResultValue = "PENDING";
      let workflowStage: LabWorkflowStage = "READY_FOR_TEST";

      if (session.taskScope === "LAB_HAI_MERRELL" || session.taskScope === "LAB_HANG_CAT_SAUCONY") {
        if (specTestType === "REUSE") {
          result = "PASS";
          workflowStage = "COMPLETED";
        } else {
          result = "PENDING";
          workflowStage = "READY_FOR_TEST"; // Direct to Hiệu!
        }
      } else if (session.taskScope === "LAB_HIEU_SKU") {
        result = "PENDING";
        workflowStage = "TESTED_PENDING_RESULT";
      } else {
        if (resRaw.includes("fail") || cdResult === "FAIL" || pbResult === "FAIL" || slipResult === "FAIL") {
          result = "FAIL";
          workflowStage = "FAIL_WAIT_RETEST";
        } else if (resRaw.includes("pass")) {
          result = "PASS";
          workflowStage = "COMPLETED";
        } else {
          result = "PENDING";
          workflowStage = specTestType ? "READY_FOR_TEST" : "TESTED_PENDING_RESULT";
        }
      }

      const stageRaw = stripAccents(getCell(row, cStage));
      const testStage: LabTestStage = stageRaw.includes("retest") ? "RETEST" : "FIRST_TEST";
      const retestRound = Math.max(testStage === "RETEST" ? 2 : 1, parseNum(getCell(row, cRound), 1));
      const testDate = parseYmd(getCell(row, cDate));
      const facRaw = getCell(row, cFac);
      const facility: LabFacilityCode =
        facRaw.includes("3.2") || session.taskScope === "LAB_LONG_PROP65" ? "LAB_32" : "LAB_31";

      const rec: LabTestRecord = {
        id: `lab_imp_${Date.now()}_${r}_${Math.random().toString(36).slice(2, 5)}`,
        reportNo: nextDocNo("LAB", testDate, state.labTests),
        testDate,
        receivedDate: testDate,
        weekNo: isoWeek(testDate),
        monthNo: Number(testDate.slice(5, 7)),
        yearNo: Number(testDate.slice(0, 4)),
        facility,
        testType: cdResult !== "N/A" || pbResult !== "N/A" ? "SAFETY" : "PHYSICAL",
        taskCategory:
          session.taskScope === "LAB_LONG_PROP65"
            ? "PROP65_32"
            : session.taskScope === "LAB_UYEN_31_SLIP"
            ? "LAB31_SLIP"
            : session.taskScope === "LAB_HA_COMPOUND_34"
            ? "COMPOUND_34"
            : session.taskScope === "LAB_HIEU_SKU"
            ? "TEST_EXECUTION"
            : "SPEC_REVIEW",
        specTestType,
        workflowStage,
        testStage,
        brand,
        materialName: mat || stock,
        vendor: getCell(row, cVendor) || undefined,
        application: getCell(row, cApp) || undefined,
        submissionNo: getCell(row, cSub) || undefined,
        actualValue: getCell(row, cActual) || undefined,
        failureCode: result === "FAIL" ? getCell(row, cFail) || undefined : undefined,
        retestRound,
        isFinalPass: result === "PASS",
        cdResult: cdResult === "N/A" ? undefined : cdResult,
        pbResult: pbResult === "N/A" ? undefined : pbResult,
        slipResult: slipResult === "N/A" ? undefined : slipResult,
        skuCount: session.taskScope === "LAB_HIEU_SKU" ? 1 : 0,
        testedByName: session.taskScope === "LAB_HIEU_SKU" ? actor.fullName : undefined,
        testedDate: session.taskScope === "LAB_HIEU_SKU" ? testDate : undefined,
        resultByName: result !== "PENDING" && session.taskScope !== "LAB_HAI_MERRELL" && session.taskScope !== "LAB_HANG_CAT_SAUCONY" ? actor.fullName : undefined,
        finishedDate: result !== "PENDING" ? testDate : undefined,
        styleCode: stock || getCell(row, cSub).toUpperCase() || "IMPORT",
        colorway: (getCell(row, cColor) || "STD").toUpperCase(),
        poNumber: getCell(row, cSub).toUpperCase() || "EXCEL-IMPORT",
        samplesTested: 1,
        samplesFailed: result === "FAIL" ? 1 : 0,
        result,
        conditionSummary: getCell(row, cNote) || `Import tự động từ Excel (${file.name})`,
        testerName: actor.fullName,
        createdBy: actor.id,
        createdBySnap: actor,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      state.labTests.unshift(rec);
      importedCount++;
    }
  } else if (mod === "CLAIMS") {
    const cNo = findCol(normHeaders, ["claim no"]);
    const cTbs = findCol(normHeaders, ["tbs no"]);
    const cYear = findCol(normHeaders, ["nam", "year"]);
    const cCountry = findCol(normHeaders, ["thi truong", "ship to", "country"]);
    const cSap = findCol(normHeaders, ["sap", "po"]);
    const cStyle = findCol(normHeaders, ["style"]);
    const cSku = findCol(normHeaders, ["sku"]);
    const cColor = findCol(normHeaders, ["color", "mau"]);
    const cCustomer = findCol(normHeaders, ["khach hang", "customer"]);
    const cLot = findCol(normHeaders, ["qty lo", "qty"]);
    const cClaimQty = findCol(normHeaders, ["claim qty"]);
    const cSew = findCol(normHeaders, ["chuyen may"]);
    const cLast = findCol(normHeaders, ["chuyen go"]);
    const cUsd = findCol(normHeaders, ["usd", "charge back"]);
    const cIssue = findCol(normHeaders, ["loi claim", "issues"]);
    const cStatus = findCol(normHeaders, ["trang thai", "status"]);
    const cDis = findCol(normHeaders, ["mien phat", "dismiss"]);

    for (let r = headerRowIdx + 1; r <= Math.min(ws.rowCount, headerRowIdx + MAX_ROWS); r++) {
      const row = ws.getRow(r);
      const claimNo = getCell(row, cNo).toUpperCase();
      const style = getCell(row, cStyle).toUpperCase();
      if (!claimNo || !style) continue;
      if (state.claims.some((c) => c.claimNo === claimNo)) {
        skippedCount++;
        errors.push(`Dòng ${r}: bỏ qua ${claimNo} (đã tồn tại trên hệ thống).`);
        continue;
      }
      const usd = parseNum(getCell(row, cUsd), 0);
      const statusRaw = getCell(row, cStatus).toUpperCase();
      const status: ClaimStatus = ["OPEN", "INVESTIGATING", "CAPA_PENDING", "CLOSED"].includes(statusRaw)
        ? (statusRaw as ClaimStatus)
        : "OPEN";
      const item: QualityClaim = {
        id: `clm_imp_${Date.now()}_${r}`,
        claimNo,
        claimYear: parseNum(getCell(row, cYear), new Date().getFullYear()),
        tbsNo: getCell(row, cTbs).toUpperCase() || undefined,
        shipToCountry: getCell(row, cCountry) || undefined,
        sapNo: getCell(row, cSap).toUpperCase() || undefined,
        poNumber: getCell(row, cSap).toUpperCase() || claimNo,
        styleCode: style,
        sku: getCell(row, cSku).toUpperCase() || undefined,
        upperColor: getCell(row, cColor).toUpperCase() || undefined,
        customerName: getCell(row, cCustomer) || "WWW",
        lotQty: parseNum(getCell(row, cLot), 0),
        claimQty: parseNum(getCell(row, cClaimQty), 0),
        sewingLine: getCell(row, cSew) || undefined,
        lastingLine: getCell(row, cLast) || undefined,
        responsibleWorkshopId: "ws-last",
        defectSummary: getCell(row, cIssue) || "Import từ file Excel Claims",
        amountUsd: usd,
        exchangeRateVnd: state.exchangeRateVnd,
        amountVnd: Math.round(usd * state.exchangeRateVnd),
        status,
        rootCause4m1e: "",
        capaAction: "",
        isDismissed: stripAccents(getCell(row, cDis)).includes("dismiss") || stripAccents(getCell(row, cDis)).includes("mien"),
        createdBy: actor.id,
        createdBySnap: actor,
        createdAt: nowIso,
        updatedAt: nowIso,
        editHistory: [],
      };
      state.claims.unshift(item);
      importedCount++;
    }
  }

  appendAuditLog(state, {
    entityType: mod === "LAB" ? "LAB" : mod === "CLAIMS" ? "CLAIM" : "QC",
    entityId: `import_${mod}_${Date.now()}`,
    action: "CREATE",
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    afterData: { filename: file.name, importedCount, skippedCount },
    reason: `Upload Excel Tracking tự động (${mod}): ${file.name} — nhập ${importedCount} dòng, bỏ qua ${skippedCount} dòng`,
  });
  persistStore(state);

  return NextResponse.json({
    ok: true,
    filename: file.name,
    importedCount,
    skippedCount,
    errors: errors.slice(0, 15),
  });
}
