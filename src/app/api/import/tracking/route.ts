import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { getSessionFromCookies, toActorSnapshot } from "@/lib/auth";
import { appendAuditLog, nextDocNo, persistStore, readStore, waitForCloudFlush } from "@/lib/server/store";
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
  if (typeof val === "object" && "richText" in (val as Record<string, unknown>)) {
    const rt = (val as { richText?: Array<{ text?: string }> }).richText || [];
    return rt.map((x) => x.text || "").join("").trim();
  }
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
  const d = new Date(raw);
  if (!Number.isNaN(d.getTime()) && d.getFullYear() >= 2020 && d.getFullYear() <= 2035) {
    return d.toISOString().slice(0, 10);
  }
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
  if (s.includes("feet") || s.includes("sqft") || s === "ft" || s === "sf" || s.includes("met") || s.includes("yard")) return "MET";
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
    const exact = headers.findIndex((h) => h === a);
    if (exact !== -1) return exact;
  }
  for (const a of aliases) {
    const idx = headers.findIndex((h) => h.includes(a));
    if (idx !== -1) return idx;
  }
  return -1;
}

interface DetectedSheet {
  ws: ExcelJS.Worksheet;
  headerRowIdx: number;
  normHeaders: string[];
  score: number;
}

function hasAnyCellValue(row: ExcelJS.Row, maxC: number): boolean {
  for (let c = 1; c <= maxC; c++) {
    if (cellText(row.getCell(c).value)) return true;
  }
  return false;
}

// Fast lookup for the true last non-empty row (avoids landing in trailing blank formatted rows
// such as "DE" with rowCount=982/last=473 or "3.1 " with rowCount=20511/last~17594)
function findLastDataRow(ws: ExcelJS.Worksheet, headerRowIdx: number, maxC: number): number {
  const cap = ws.rowCount;
  if (cap <= headerRowIdx) return headerRowIdx;
  if (hasAnyCellValue(ws.getRow(cap), maxC)) return cap;

  // Step backward in chunks to find a non-empty region quickly
  const step = cap > 5000 ? 500 : cap > 500 ? 50 : 10;
  let high = cap;
  let low = headerRowIdx + 1;
  let found = headerRowIdx;

  for (let r = cap; r > headerRowIdx; r -= step) {
    if (hasAnyCellValue(ws.getRow(r), maxC)) {
      found = r;
      high = Math.min(cap, r + step);
      low = r;
      break;
    }
    high = r;
  }

  // Refine upward from `found` toward `high` (or binary-search if found stayed headerRowIdx)
  if (found === headerRowIdx) {
    // Check a small range above headerRowIdx in case data is near top
    for (let r = Math.min(cap, headerRowIdx + step); r > headerRowIdx; r--) {
      if (hasAnyCellValue(ws.getRow(r), maxC)) return r;
    }
    return headerRowIdx;
  }

  let l = low;
  let h = high;
  while (l < h) {
    const mid = Math.ceil((l + h) / 2);
    if (hasAnyCellValue(ws.getRow(mid), maxC)) {
      l = mid;
    } else {
      h = mid - 1;
    }
  }
  return l;
}

// Automatically scan ALL sheets in a workbook & find the real data sheet(s)
// so staff can upload their EXACT existing Excel files (even with PIVOT/legend sheets!)
function detectBestSheets(
  wb: ExcelJS.Workbook,
  headerKeywords: string[],
  allowMultipleSheets: boolean
): DetectedSheet[] {
  const candidates: DetectedSheet[] = [];
  const skipNames = ["pivot", "huong dan", "sheet2", "sheet6"];

  for (const ws of wb.worksheets) {
    const normName = stripAccents(ws.name);
    if (ws.rowCount < 2) continue;
    if (skipNames.some((sk) => normName === sk) && wb.worksheets.length > 1) continue;

    let bestRow = -1;
    let bestHits = 0;
    let bestHeaders: string[] = [];

    for (let r = 1; r <= Math.min(8, ws.rowCount); r++) {
      const row = ws.getRow(r);
      const cells: string[] = [];
      const distinctShort = new Set<string>();
      const maxC = Math.min(35, ws.columnCount || 25);
      for (let c = 1; c <= maxC; c++) {
        const txt = stripAccents(cellText(row.getCell(c).value));
        cells.push(txt);
        if (txt && txt.length <= 50) distinctShort.add(txt);
      }
      if (distinctShort.size < 2) continue;
      const shortCells = cells.filter((h) => h && h.length <= 50);
      const hits = headerKeywords.filter((kw) => shortCells.some((h) => h.includes(kw))).length;
      if (hits >= 2 && hits > bestHits) {
        bestHits = hits;
        bestRow = r;
        bestHeaders = cells;
      }
    }

    if (bestRow !== -1) {
      // Strongly prefer newer/active sheets (e.g. 2026, 2025-NEWID, 2024-2026, DE, FILE MOI, Sheet3 for Hà)
      const bonus =
        (normName.includes("2026") ? 8 : 0) +
        (normName.includes("2025") ? 6 : 0) +
        (normName.includes("newid") || normName.includes("new") ? 12 : 0) +
        (normName.includes("old") ? -15 : 0) +
        (normName.includes("id tam") || normName.includes("coppy") ? -10 : 0) +
        (normName.includes("moi") ? 6 : 0) +
        (normName === "3.1" || normName === "de" || normName.includes("compound") ? 4 : 0) +
        (normName === "sheet3" ? 12 : 0) +
        (normName.includes("dismiss") ? 1 : 0);
      candidates.push({ ws, headerRowIdx: bestRow, normHeaders: bestHeaders, score: bestHits * 10 + bonus });
    }
  }

  candidates.sort((a, b) => b.score - a.score || b.ws.rowCount - a.ws.rowCount);
  if (allowMultipleSheets) {
    // For Claims (2026 + 2026 Dismissed), return top matching sheets excluding unrelated summary sheets
    return candidates.filter((c) => !stripAccents(c.ws.name).includes("phong mua") && !stripAccents(c.ws.name).includes("sl loi")).slice(0, 2);
  }
  return candidates.slice(0, 1);
}

function parseDefectsText(
  raw: string,
  catalog: Array<{ id: string; code: string; name: string; defaultSeverity: LoggedDefect["severity"] }>
): LoggedDefect[] {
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
      out.push({ defectCodeId: `imp_other_${out.length}`, code: "KHÁC", name: part, severity: "MINOR", qty: 1 });
    }
  }
  return out;
}

export async function POST(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (session.role === "DIRECTOR" || session.role === "LAB_MANAGER") {
    return NextResponse.json({ error: "Tài khoản quản lý/PGĐ ở chế độ xem (Read-only)." }, { status: 403 });
  }

  const formData = await req.formData();
  const file = formData.get("file");
  const mod = String(formData.get("module") || "QA").toUpperCase();
  const isPreview = String(formData.get("preview") || "") === "1" || String(formData.get("preview") || "").toLowerCase() === "true";

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Vui lòng chọn file Excel (.xlsx) để upload." }, { status: 400 });
  }
  if (!file.name.toLowerCase().endsWith(".xlsx")) {
    return NextResponse.json({ error: "Chỉ hỗ trợ định dạng file Excel .xlsx." }, { status: 400 });
  }

  if (mod === "QA" && session.role !== "ADMIN" && session.role !== "QA") {
    return NextResponse.json({ error: "Chỉ nhân viên QA hoặc Admin được upload file Tracking QA." }, { status: 403 });
  }
  if (mod === "LAB" && session.role !== "ADMIN" && session.role !== "QA_LAB") {
    return NextResponse.json({ error: "Chỉ nhân sự phòng LAB hoặc Admin được upload file Tracking LAB." }, { status: 403 });
  }
  if ((mod === "PROP65" || mod === "RSL") && session.role !== "ADMIN" && session.taskScope !== "LAB_LONG_PROP65") {
    return NextResponse.json({ error: "Chỉ Phạm Hoàng Phi Long (Prop 65 / RSL) hoặc Admin được upload file này." }, { status: 403 });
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

  const headerKeywords =
    mod === "CLAIMS"
      ? ["claim no", "style", "sap", "tbs no", "charge back"]
      : mod === "PROP65" || mod === "RSL"
      ? ["sku", "stock", "collection", "status"]
      : mod === "LAB"
      ? ["material", "meterial", "ngay cat", "colors", "vendor", "application", "ten vt", "ten vat tu", "stock", "sku", "lab id", "so lab", "submission", "brand", "hang", "comment", "bonding", "result", "ket qua", "model name", "outsole", "sole name", "ma de", "color", "id"]
      : ["ma sap", "sap", "ten vat tu", "ma stock", "ma giay", "pattern", "ngay kiem", "sl kiem", "so luong"];

  const detected = detectBestSheets(wb, headerKeywords, mod === "CLAIMS");
  if (detected.length === 0) {
    return NextResponse.json(
      { error: "Không nhận diện được sheet dữ liệu trong file Excel này. Vui lòng kiểm tra lại dòng tiêu đề cột." },
      { status: 400 }
    );
  }

  const state = readStore();
  const actor = toActorSnapshot(session);
  const nowIso = new Date().toISOString();
  let importedCount = 0;
  let skippedCount = 0;
  let dupCount = 0;
  const errors: string[] = [];
  const usedSheets: string[] = [];
  const MAX_ROWS = 400; // cap per upload for snappy response (most recent rows prioritized when file is huge)

  interface PreviewRow {
    rowNo: number;
    sheet: string;
    status: "NEW" | "DUP" | "SKIP";
    reason?: string;
    cells: Record<string, string>;
  }
  const previewNewRows: PreviewRow[] = [];
  const previewOtherRows: PreviewRow[] = [];
  const mappedColumns = new Set<string>();
  const recordMapped = (label: string, headers: string[], idx: number) => {
    if (idx >= 0 && headers[idx]) {
      mappedColumns.add(`${label} ← ${headers[idx].toUpperCase()}`);
    }
  };
  const pushPreview = (row: PreviewRow) => {
    if (!isPreview) return;
    if (row.status === "NEW" && previewNewRows.length < 20) previewNewRows.push(row);
    else if (row.status !== "NEW" && previewOtherRows.length < 8) previewOtherRows.push(row);
  };

  const getCell = (row: ExcelJS.Row, colIdx: number) =>
    colIdx >= 0 ? cellText(row.getCell(colIdx + 1).value) : "";

  for (const { ws, headerRowIdx, normHeaders } of detected) {
    usedSheets.push(ws.name);

    // Find true last non-empty row (skipping trailing empty formatted rows!)
    const maxCheckCols = Math.min(20, ws.columnCount || 15);
    const lastDataRow = findLastDataRow(ws, headerRowIdx, maxCheckCols);
    const totalDataRows = Math.max(0, lastDataRow - headerRowIdx);
    const startRow = totalDataRows > MAX_ROWS ? lastDataRow - MAX_ROWS + 1 : headerRowIdx + 1;
    const endRow = Math.min(lastDataRow, startRow + MAX_ROWS - 1);

    if (mod === "QA") {
      const cDate = findCol(normHeaders, ["ngay kiem", "ngay"]);
      const cZone = findCol(normHeaders, ["khu"]);
      const cStage = findCol(normHeaders, ["cong doan", "hang muc"]);
      const cStock = findCol(normHeaders, ["ma sap", "sap", "ma stock", "ma giay", "stock", "sku", "style"]);
      const cPattern = findCol(normHeaders, ["ten vat tu", "ten vt", "pattern", "ten ma giay"]);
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
        (session.taskScope === "QA_DIEP_STOCK" ? "ws-cut" : session.taskScope === "QA_THOA_SAMPLE" ? "ws-stitch" : "ws-input");

      recordMapped("Ngày", normHeaders, cDate);
      recordMapped("Khu", normHeaders, cZone);
      recordMapped("Công đoạn", normHeaders, cStage);
      recordMapped("Mã Stock", normHeaders, cStock);
      recordMapped("Pattern", normHeaders, cPattern);
      recordMapped("SL kiểm", normHeaders, cChecked);
      recordMapped("SL lỗi", normHeaders, cFailed);
      recordMapped("Mã lỗi", normHeaders, cDefCode);

      const qaExistingKeys = new Set(
        state.qcInspections
          .filter((q) => !q.isDeleted && q.createdBy === actor.id)
          .map((q) => `${q.inspectionDate}|${q.styleCode}|${q.workHourSlot}|${q.checkedQty}`)
      );

      for (let r = startRow; r <= endRow; r++) {
        const row = ws.getRow(r);
        const stockRaw = getCell(row, cStock).toUpperCase();
        if (!stockRaw) continue;
        const checkedRaw = parseNum(getCell(row, cChecked), 0);
        const passedRaw = parseNum(getCell(row, cPassed), 0);
        const failedRaw = parseNum(getCell(row, cFailed), 0);
        const effectivePassed =
          cPassed >= 0 && (passedRaw > 0 || failedRaw > 0)
            ? passedRaw
            : Math.max(0, checkedRaw - failedRaw);
        const effectiveFailed = failedRaw > 0 ? failedRaw : Math.max(0, checkedRaw - effectivePassed);
        const effectiveChecked = Math.max(checkedRaw, effectivePassed + effectiveFailed);
        const inspDate = parseYmd(getCell(row, cDate));
        const shift = mapShift(getCell(row, cShift));
        const isHien = session.taskScope === "QA_HIEN_CFM" || actor.id === "u-hien";
        const zoneName = isHien ? (getCell(row, cZone) || "Kiểm giày CFM (Conform)") : (getCell(row, cZone) || "Đầu vào");
        const patternVal = (getCell(row, cPattern) || stockRaw).toUpperCase();
        const defText = getCell(row, cDefCode);

        if (effectiveChecked <= 0) {
          skippedCount++;
          pushPreview({
            rowNo: r,
            sheet: ws.name,
            status: "SKIP",
            reason: "SL kiểm = 0",
            cells: { date: inspDate, zone: zoneName, stock: stockRaw, pattern: patternVal, checked: "0", failed: "0", defects: defText || "—" },
          });
          continue;
        }
        const qaKey = `${inspDate}|${stockRaw}|${shift}|${effectiveChecked}`;
        if (qaExistingKeys.has(qaKey)) {
          dupCount++;
          pushPreview({
            rowNo: r,
            sheet: ws.name,
            status: "DUP",
            reason: "Đã có trên hệ thống",
            cells: { date: inspDate, zone: zoneName, stock: stockRaw, pattern: patternVal, checked: String(effectiveChecked), failed: String(effectiveFailed), defects: defText || "—" },
          });
          continue;
        }
        qaExistingKeys.add(qaKey);

        pushPreview({
          rowNo: r,
          sheet: ws.name,
          status: "NEW",
          cells: { date: inspDate, zone: zoneName, stock: stockRaw, pattern: patternVal, checked: String(effectiveChecked), failed: String(effectiveFailed), defects: defText || "—" },
        });
        importedCount++;
        if (isPreview) continue;

        const wsId = mapZoneToWorkshop(zoneName, defaultWs);
        const wsLine = state.lines.find((l) => l.workshopId === wsId) || state.lines[0];
        const wsStage = state.stages.find((s) => s.workshopId === wsId) || state.stages[0];
        const defects = parseDefectsText(defText, state.defectCodes);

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
          patternName: patternVal,
          zoneName,
          processStageText: getCell(row, cStage) || (session.taskScope === "QA_HIEN_CFM" || actor.id === "u-hien" ? "Kiểm giày CFM (Conform)" : zoneName),
          sampleRound: "CONFIRM",
          workHourSlot: shift,
          unit: mapUnit(getCell(row, cUnit)),
          materialType: cMatType >= 0 ? getCell(row, cMatType) || undefined : undefined,
          materialGrade: cGrade >= 0 ? getCell(row, cGrade) || undefined : undefined,
          colorMatchOk: cColor >= 0 && getCell(row, cColor) ? !stripAccents(getCell(row, cColor)).includes("lech") : null,
          usablePct: cUsable >= 0 && getCell(row, cUsable) ? Math.min(100, Math.max(0, parseNum(getCell(row, cUsable), 100))) : null,
          checkedQty: effectiveChecked,
          passedQty: effectivePassed,
          defectiveQty: effectiveFailed,
          totalDefects: Math.max(effectiveFailed, defects.reduce((s, d) => s + d.qty, 0)),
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
      }
    } else if (mod === "PROP65" || mod === "RSL") {
      // Strictly pulls Stock, Collection Name, Status from Long's real Prop 65 / RSL Excel!
      const isRsl = mod === "RSL";
      const tagLabel = isRsl ? "RSL" : "Prop 65";
      const tagPo = isRsl ? "RSL" : "PROP65";
      const cStock = findCol(normHeaders, ["sku/ stocks", "sku", "stock"]);
      const cCollection = findCol(normHeaders, ["collection name", "collection"]);
      const cStatus = findCol(normHeaders, ["status"]);
      const cDate = findCol(normHeaders, ["complete date", "received date", "date"]);

      recordMapped("Stock", normHeaders, cStock);
      recordMapped("Collection", normHeaders, cCollection);
      recordMapped("Status", normHeaders, cStatus);
      recordMapped("Ngày", normHeaders, cDate);

      const existingKeys = new Set(
        state.labTests
          .filter((t) => t.poNumber === tagPo)
          .map((t) => `${t.styleCode}|${(t.collectionName || "").toUpperCase()}`)
      );

      for (let r = startRow; r <= endRow; r++) {
        const row = ws.getRow(r);
        const stock = getCell(row, cStock).toUpperCase();
        const collectionName = getCell(row, cCollection);
        const statusText = getCell(row, cStatus).toUpperCase();
        if (!stock) continue;

        const isComplete = statusText.includes("COMPLETE") || statusText.includes("PASS") || statusText.includes("DONE");
        const isFail = statusText.includes("FAIL");
        const result: LabResultValue = isFail ? "FAIL" : isComplete ? "PASS" : "PENDING";

        const key = `${stock}|${collectionName.toUpperCase()}`;
        if (existingKeys.has(key)) {
          dupCount++;
          pushPreview({
            rowNo: r,
            sheet: ws.name,
            status: "DUP",
            reason: "Đã có trên hệ thống",
            cells: { stock, collection: collectionName || "—", statusRaw: statusText || "WAITING", result },
          });
          continue;
        }
        existingKeys.add(key);

        pushPreview({
          rowNo: r,
          sheet: ws.name,
          status: "NEW",
          cells: { stock, collection: collectionName || "—", statusRaw: statusText || "WAITING", result },
        });
        importedCount++;
        if (isPreview) continue;

        const testDate = parseYmd(getCell(row, cDate));

        state.labTests.unshift({
          id: `p65_imp_${Date.now()}_${r}_${Math.random().toString(36).slice(2, 5)}`,
          reportNo: nextDocNo("LAB", testDate, state.labTests),
          testDate,
          receivedDate: testDate,
          weekNo: isoWeek(testDate),
          monthNo: Number(testDate.slice(5, 7)),
          yearNo: Number(testDate.slice(0, 4)),
          facility: "LAB_32",
          testType: "SAFETY",
          taskCategory: "PROP65_32",
          workflowStage: result === "FAIL" ? "FAIL_WAIT_RETEST" : result === "PASS" ? "COMPLETED" : "TESTED_PENDING_RESULT",
          testStage: "FIRST_TEST",
          brand: stock.startsWith("S") ? "SAUCONY" : stock.startsWith("J") ? "MERRELL" : "CAT",
          collectionName: collectionName || undefined,
          materialName: collectionName || stock,
          styleCode: stock,
          colorway: "STD",
          poNumber: tagPo,
          samplesTested: 1,
          samplesFailed: result === "FAIL" ? 1 : 0,
          result,
          retestRound: 1,
          isFinalPass: result === "PASS",
          resultByName: result !== "PENDING" ? actor.fullName : undefined,
          finishedDate: result !== "PENDING" ? testDate : undefined,
          conditionSummary: `${tagLabel} | Collection: ${collectionName || "—"} | Status: ${statusText || "WAITING"}`,
          testerName: actor.fullName,
          createdBy: actor.id,
          createdBySnap: actor,
          createdAt: nowIso,
          updatedAt: nowIso,
        });
      }
    } else if (mod === "LAB") {
      // Accepts Hằng/Hải Spec, Long 3.2, Uyên 3.1/Slip/Retest, Hà Compounds/3.4/In-Ép natively!
      const cDate = findCol(normHeaders, ["ngay cat", "received date", "ngay nhan", "nhan ngay", "ngay gui", "date", "ngay"]);
      const cBrand = findCol(normHeaders, ["brand/licensor", "brand", "hang", "style"]);
      const cSpecType = findCol(normHeaders, ["loai yeu cau", "material type", "meterial type", "spec type", "id full"]);
      const cStock = findCol(normHeaders, ["stock", "sku", "lab id", "so lab", "ma de", "id"]);
      const cSub = findCol(normHeaders, ["submission no.", "submission", "sub#", "po"]);
      const cMat = findCol(normHeaders, ["material name", "material", "ten vat tu", "ten vt", "outsole compound", "sole name", "pattern", "model name", "ten ma giay"]);
      const cColor = findCol(normHeaders, ["colors", "color", "mau"]);
      const cVendor = findCol(normHeaders, ["supplier", "vendor", "ncc", "ncu"]);
      const cApp = findCol(normHeaders, ["application", "app", "type loai de"]);
      const cStage = findCol(normHeaders, ["loai test", "retest"]);
      const cRound = findCol(normHeaders, ["lan thu"]);
      const cRes = findCol(normHeaders, ["test result", "ket qua", "result", "bonding"]);
      const cCd = findCol(normHeaders, ["cd"]);
      const cPb = findCol(normHeaders, ["pb"]);
      const cSlip = findCol(normHeaders, ["slip"]);
      const cFail = findCol(normHeaders, ["failed reason", "ma loi", "fail"]);
      const cActual = findCol(normHeaders, ["so thuc te", "detail"]);
      const cFac = findCol(normHeaders, ["phong lab", "facility"]);
      const cCutQty = findCol(normHeaders, ["sl cat", "so luong cat", "qty cat", "so luong", "qty"]);
      const cComment = findCol(normHeaders, ["comment", "ghi chu", "remark", "note"]);

      recordMapped("Brand", normHeaders, cBrand);
      recordMapped("Stock/ID", normHeaders, cStock);
      recordMapped("Vật tư", normHeaders, cMat);
      recordMapped("Màu", normHeaders, cColor);
      recordMapped("NCC", normHeaders, cVendor);
      recordMapped("Application", normHeaders, cApp);
      recordMapped("Material Type", normHeaders, cSpecType);
      recordMapped("Ngày", normHeaders, cDate);
      recordMapped("Kết quả", normHeaders, cRes);
      recordMapped("Comment", normHeaders, cComment);

      const existingKeys = new Set(
        state.labTests.map(
          (t) => `${t.styleCode}|${(t.materialName || "").toUpperCase()}|${(t.colorway || "STD").toUpperCase()}|${(t.conditionSummary || "").slice(0, 60)}`
        )
      );

      for (let r = startRow; r <= endRow; r++) {
        const row = ws.getRow(r);
        const mat = getCell(row, cMat);
        const stock = getCell(row, cStock).toUpperCase();
        const colorVal = (getCell(row, cColor) || "STD").toUpperCase();
        const commentText = getCell(row, cComment);
        if (!mat && !stock && !commentText) continue;

        const brandRaw = stripAccents(getCell(row, cBrand));
        const brand: LabBrand = brandRaw.includes("cat")
          ? "CAT"
          : brandRaw.includes("saucony")
          ? "SAUCONY"
          : brandRaw.includes("merrell") || brandRaw.includes("merrel")
          ? "MERRELL"
          : session.taskScope === "LAB_HANG_CAT_SAUCONY"
          ? "CAT"
          : "MERRELL";

        const styleVal = stock || getCell(row, cSub).toUpperCase() || "LAB";
        const summaryVal = commentText || getCell(row, cRes) || `Import từ Excel (${ws.name})`;

        if (session.taskScope === "LAB_HAI_MERRELL" && brand !== "MERRELL") {
          skippedCount++;
          pushPreview({
            rowNo: r,
            sheet: ws.name,
            status: "SKIP",
            reason: `Hãng ${brand} ≠ Merrell (tài khoản Hải chỉ phụ trách Merrell — đổi sang chị Hằng để upload CAT/Saucony)`,
            cells: { brand, stock: styleVal, material: mat || styleVal, color: colorVal, result: "—", comment: summaryVal.slice(0, 90) },
          });
          continue;
        }
        if (session.taskScope === "LAB_HANG_CAT_SAUCONY" && brand !== "CAT" && brand !== "SAUCONY") {
          skippedCount++;
          pushPreview({
            rowNo: r,
            sheet: ws.name,
            status: "SKIP",
            reason: `Hãng ${brand} ≠ CAT/Saucony (tài khoản Hằng chỉ phụ trách CAT/Saucony — đổi sang chị Hải để upload Merrell)`,
            cells: { brand, stock: styleVal, material: mat || styleVal, color: colorVal, result: "—", comment: summaryVal.slice(0, 90) },
          });
          continue;
        }

        const dedupKey = `${styleVal}|${(mat || styleVal).toUpperCase()}|${colorVal}|${summaryVal.slice(0, 60)}`;
        if (existingKeys.has(dedupKey)) {
          dupCount++;
          pushPreview({
            rowNo: r,
            sheet: ws.name,
            status: "DUP",
            reason: "Đã có trên hệ thống",
            cells: { brand, stock: styleVal, material: mat || styleVal, color: colorVal, result: "—", comment: summaryVal.slice(0, 90) },
          });
          continue;
        }
        existingKeys.add(dedupKey);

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

        if (session.taskScope === "LAB_TAN_CUT") {
          // Tân cutting is stored standalone like Prop 65 / RSL — NEVER pushed to Hiệu/LAB test!
          result = "PASS";
          workflowStage = "COMPLETED";
        } else if (session.taskScope === "LAB_HAI_MERRELL" || session.taskScope === "LAB_HANG_CAT_SAUCONY") {
          result = specTestType === "REUSE" ? "PASS" : "PENDING";
          workflowStage = specTestType === "REUSE" ? "COMPLETED" : "READY_FOR_TEST";
        } else if (session.taskScope === "LAB_HIEU_SKU") {
          result = "PENDING";
          workflowStage = "TESTED_PENDING_RESULT";
        } else if (resRaw.includes("fail") || cdResult === "FAIL" || pbResult === "FAIL" || slipResult === "FAIL") {
          result = "FAIL";
          workflowStage = "FAIL_WAIT_RETEST";
        } else if (resRaw.includes("pass")) {
          result = "PASS";
          workflowStage = "COMPLETED";
        }

        pushPreview({
          rowNo: r,
          sheet: ws.name,
          status: "NEW",
          cells: { brand, stock: styleVal, material: mat || styleVal, color: colorVal, result, comment: summaryVal.slice(0, 90) },
        });
        importedCount++;
        if (isPreview) continue;

        const testStage: LabTestStage =
          stripAccents(getCell(row, cStage)).includes("retest") || resRaw.includes("retest")
            ? "RETEST"
            : "FIRST_TEST";
        const retestRound = Math.max(testStage === "RETEST" ? 2 : 1, parseNum(getCell(row, cRound), 1));
        const testDate = parseYmd(getCell(row, cDate));
        const facility: LabFacilityCode =
          getCell(row, cFac).includes("3.2") || session.taskScope === "LAB_LONG_PROP65" ? "LAB_32" : "LAB_31";

        state.labTests.unshift({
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
            session.taskScope === "LAB_TAN_CUT"
              ? "CUT_MATERIAL"
              : session.taskScope === "LAB_LONG_PROP65"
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
          materialName: mat || styleVal,
          vendor: getCell(row, cVendor) || undefined,
          application: getCell(row, cApp) || undefined,
          materialType: getCell(row, cSpecType) || undefined,
          submissionNo: getCell(row, cSub) || undefined,
          actualValue: getCell(row, cActual) || undefined,
          failureCode: result === "FAIL" ? getCell(row, cFail) || undefined : undefined,
          retestRound,
          isFinalPass: result === "PASS",
          cdResult: cdResult === "N/A" ? undefined : cdResult,
          pbResult: pbResult === "N/A" ? undefined : pbResult,
          slipResult: slipResult === "N/A" ? undefined : slipResult,
          skuCount: session.taskScope === "LAB_HIEU_SKU" ? 1 : 0,
          cutQty: session.taskScope === "LAB_TAN_CUT" ? Math.max(1, parseNum(getCell(row, cCutQty), 1)) : 0,
          cutByName: session.taskScope === "LAB_TAN_CUT" ? actor.fullName : undefined,
          cutDate: session.taskScope === "LAB_TAN_CUT" ? testDate : undefined,
          testedByName: session.taskScope === "LAB_HIEU_SKU" ? actor.fullName : undefined,
          testedDate: session.taskScope === "LAB_HIEU_SKU" ? testDate : undefined,
          resultByName: result !== "PENDING" && session.taskScope !== "LAB_HAI_MERRELL" && session.taskScope !== "LAB_HANG_CAT_SAUCONY" ? actor.fullName : undefined,
          finishedDate: result !== "PENDING" ? testDate : undefined,
          styleCode: styleVal,
          colorway: colorVal,
          poNumber: session.taskScope === "LAB_TAN_CUT" ? "TAN_CUT" : getCell(row, cSub).toUpperCase() || "EXCEL-IMPORT",
          samplesTested: 1,
          samplesFailed: result === "FAIL" ? 1 : 0,
          result,
          conditionSummary: summaryVal,
          testerName: actor.fullName,
          createdBy: actor.id,
          createdBySnap: actor,
          createdAt: nowIso,
          updatedAt: nowIso,
        });
      }
    } else if (mod === "CLAIMS") {
      const isDismissedSheet = stripAccents(ws.name).includes("dismiss");
      const cNo = findCol(normHeaders, ["claim no"]);
      const cTbs = findCol(normHeaders, ["tbs no"]);
      const cYear = findCol(normHeaders, ["nam", "year"]);
      const cCountry = findCol(normHeaders, ["ship to country", "thi truong", "country"]);
      const cSap = findCol(normHeaders, ["www sap no", "sap", "po"]);
      const cStyle = findCol(normHeaders, ["style name", "style"]);
      const cSku = findCol(normHeaders, ["sku"]);
      const cColor = findCol(normHeaders, ["upper color", "color", "mau"]);
      const cCustomer = findCol(normHeaders, ["khach hang", "customer"]);
      const cLot = findCol(normHeaders, ["qty lo", "qty"]);
      const cClaimQty = findCol(normHeaders, ["claim qty"]);
      const cSew = findCol(normHeaders, ["chuyen may"]);
      const cLast = findCol(normHeaders, ["chuyen go"]);
      const cUsd = findCol(normHeaders, ["charge back", "usd"]);
      const cIssue = findCol(normHeaders, ["issues", "loi claim"]);
      const cStatus = findCol(normHeaders, ["status", "trang thai"]);
      const cDis = findCol(normHeaders, ["mien phat", "dismiss"]);

      recordMapped("Claim No", normHeaders, cNo);
      recordMapped("TBS No", normHeaders, cTbs);
      recordMapped("Style", normHeaders, cStyle);
      recordMapped("Charge back", normHeaders, cUsd);
      recordMapped("Status", normHeaders, cStatus);

      const claimByNo = new Map<string, (typeof state.claims)[number]>();
      for (const c of state.claims) claimByNo.set(c.claimNo.trim().toUpperCase(), c);
      const previewMerged = new Map<string, { tbsSet: Set<string>; usd: number }>();

      const mergeTbsList = (existing: string | undefined, incoming: string): { merged: string; added: boolean } => {
        const set = new Set(
          (existing || "")
            .split(/[,;/\n\r]+/)
            .map((s) => s.trim().toUpperCase())
            .filter(Boolean)
        );
        let added = false;
        for (const tok of incoming.split(/[,;/\n\r]+/)) {
          const clean = tok.trim().toUpperCase();
          if (clean && !set.has(clean)) {
            set.add(clean);
            added = true;
          }
        }
        return { merged: Array.from(set).join(", "), added };
      };

      for (let r = startRow; r <= endRow; r++) {
        const row = ws.getRow(r);
        const claimNoRaw = getCell(row, cNo).toUpperCase().trim();
        const tbsNo = getCell(row, cTbs).toUpperCase().trim();
        const style = getCell(row, cStyle).toUpperCase();
        if (!style) continue;
        // Group strictly by QIR# / Claim No so 1 QIR with multiple TBS No. stays ONE claim!
        const baseClaimNo =
          claimNoRaw && claimNoRaw !== "DISMISSED"
            ? claimNoRaw
            : tbsNo || `CLM-${ws.name}-${r}`;
        const usd = parseNum(getCell(row, cUsd), 0);
        const lotQty = parseNum(getCell(row, cLot), 0);
        const claimQty = parseNum(getCell(row, cClaimQty), 0);
        const dismissedFlag =
          isDismissedSheet ||
          stripAccents(claimNoRaw).includes("dismiss") ||
          stripAccents(getCell(row, cDis)).includes("dismiss") ||
          stripAccents(getCell(row, cDis)).includes("mien");

        const existing = claimByNo.get(baseClaimNo);
        if (existing) {
          const { merged, added } = mergeTbsList(existing.tbsNo, tbsNo);
          if (added && !isPreview) {
            existing.tbsNo = merged || existing.tbsNo;
            existing.lotQty = (existing.lotQty || 0) + lotQty;
            existing.claimQty = (existing.claimQty || 0) + claimQty;
            existing.amountUsd = Number(((existing.amountUsd || 0) + usd).toFixed(2));
            existing.amountVnd = Math.round(existing.amountUsd * state.exchangeRateVnd);
            existing.updatedAt = nowIso;
          }
          dupCount++;
          pushPreview({
            rowNo: r,
            sheet: ws.name,
            status: "DUP",
            reason: added ? `Gộp TBS (${tbsNo}) vào ${baseClaimNo}` : "Đã có trên hệ thống",
            cells: { claimNo: `${baseClaimNo}${tbsNo ? ` · ${tbsNo}` : ""}`, style, usd: `$${usd.toLocaleString("en-US")}`, type: dismissedFlag ? "Miễn phạt" : "Active", issue: (getCell(row, cIssue) || "—").slice(0, 70) },
          });
          continue;
        }

        if (isPreview) {
          const pEntry = previewMerged.get(baseClaimNo);
          if (pEntry) {
            const added = Boolean(tbsNo && !pEntry.tbsSet.has(tbsNo));
            if (tbsNo) pEntry.tbsSet.add(tbsNo);
            if (added) pEntry.usd += usd;
            dupCount++;
            pushPreview({
              rowNo: r,
              sheet: ws.name,
              status: "DUP",
              reason: added ? `Gộp TBS (${tbsNo}) vào ${baseClaimNo}` : "Trùng dòng trong file",
              cells: { claimNo: `${baseClaimNo}${tbsNo ? ` · ${tbsNo}` : ""}`, style, usd: `$${usd.toLocaleString("en-US")}`, type: dismissedFlag ? "Miễn phạt" : "Active", issue: (getCell(row, cIssue) || "—").slice(0, 70) },
            });
            continue;
          }
          previewMerged.set(baseClaimNo, { tbsSet: new Set(tbsNo ? [tbsNo] : []), usd });
        }

        pushPreview({
          rowNo: r,
          sheet: ws.name,
          status: "NEW",
          cells: { claimNo: `${baseClaimNo}${tbsNo ? ` · ${tbsNo}` : ""}`, style, usd: `$${usd.toLocaleString("en-US")}`, type: dismissedFlag ? "Miễn phạt" : "Active", issue: (getCell(row, cIssue) || "—").slice(0, 70) },
        });
        importedCount++;
        if (isPreview) continue;

        const statusRaw = getCell(row, cStatus).toUpperCase();
        const status: ClaimStatus = ["OPEN", "INVESTIGATING", "CAPA_PENDING", "CLOSED"].includes(statusRaw)
          ? (statusRaw as ClaimStatus)
          : statusRaw.includes("DONE")
          ? "CLOSED"
          : "OPEN";
        const newClaim = {
          id: `clm_imp_${Date.now()}_${r}_${Math.random().toString(36).slice(2, 5)}`,
          claimNo: baseClaimNo,
          claimYear: parseNum(getCell(row, cYear), 2026),
          tbsNo: mergeTbsList(undefined, tbsNo).merged || undefined,
          shipToCountry: getCell(row, cCountry) || undefined,
          sapNo: getCell(row, cSap).toUpperCase() || undefined,
          poNumber: getCell(row, cSap).toUpperCase() || baseClaimNo,
          styleCode: style,
          sku: getCell(row, cSku).toUpperCase() || undefined,
          upperColor: getCell(row, cColor).toUpperCase() || undefined,
          customerName: getCell(row, cCustomer) || "WWW",
          lotQty,
          claimQty,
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
          isDismissed: dismissedFlag,
          createdBy: actor.id,
          createdBySnap: actor,
          createdAt: nowIso,
          updatedAt: nowIso,
          editHistory: [],
        };
        state.claims.unshift(newClaim);
        claimByNo.set(baseClaimNo, newClaim);
      }
    }
  }

  if (dupCount > 0) {
    errors.unshift(`Đã tự động bỏ qua ${dupCount} dòng trùng (có sẵn trên hệ thống).`);
  }

  if (isPreview) {
    const columns =
      mod === "PROP65" || mod === "RSL"
        ? [
            { key: "stock", label: "SKU / Stock" },
            { key: "collection", label: "Collection Name" },
            { key: "statusRaw", label: "Status gốc" },
            { key: "result", label: "KQ hệ thống" },
          ]
        : mod === "CLAIMS"
        ? [
            { key: "claimNo", label: "Claim No" },
            { key: "style", label: "Style" },
            { key: "usd", label: "Charge back" },
            { key: "type", label: "Loại" },
            { key: "issue", label: "Lỗi / Ghi chú" },
          ]
        : mod === "LAB"
        ? [
            { key: "brand", label: "Brand" },
            { key: "stock", label: "Stock / ID" },
            { key: "material", label: "Vật tư" },
            { key: "color", label: "Màu" },
            { key: "result", label: "KQ" },
            { key: "comment", label: "Comment / Ghi chú" },
          ]
        : [
            { key: "date", label: "Ngày" },
            { key: "zone", label: "Khu" },
            { key: "stock", label: "Mã Stock" },
            { key: "pattern", label: "Pattern" },
            { key: "checked", label: "SL Kiểm" },
            { key: "failed", label: "SL Lỗi" },
            { key: "defects", label: "Mã lỗi" },
          ];

    return NextResponse.json({
      ok: true,
      preview: true,
      module: mod,
      filename: file.name,
      sheets: usedSheets,
      mappedColumns: Array.from(mappedColumns),
      columns,
      readyCount: importedCount,
      dupCount,
      skippedCount: skippedCount + dupCount,
      sampleRows: [...previewNewRows, ...previewOtherRows],
      errors: errors.slice(0, 15),
    });
  }

  appendAuditLog(state, {
    entityType: mod === "LAB" || mod === "PROP65" || mod === "RSL" ? "LAB" : mod === "CLAIMS" ? "CLAIM" : "QC",
    entityId: `import_${mod}_${Date.now()}`,
    action: "CREATE",
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    afterData: { filename: file.name, sheets: usedSheets, importedCount, dupCount, skippedCount },
    reason: `Upload file Excel gốc (${mod}): ${file.name} [sheet: ${usedSheets.join(", ")}] — nhập ${importedCount} dòng mới, bỏ trùng ${dupCount}`,
  });
  persistStore(state);
  await waitForCloudFlush();

  return NextResponse.json({
    ok: true,
    filename: file.name,
    sheets: usedSheets,
    importedCount,
    dupCount,
    skippedCount: skippedCount + dupCount,
    errors: errors.slice(0, 15),
  });
}
