import type ExcelJS from "exceljs";
import type {
  VendorGrade,
  VendorMonthlyTrend,
  VendorQualityReport,
  VendorQualityStat,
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
  if (typeof val === "number") {
    if (val > 25000 && val < 80000 && Number.isInteger(val)) {
      const epoch = Date.UTC(1899, 11, 30);
      return new Date(epoch + val * 86400000).toISOString().slice(0, 10);
    }
    return String(val);
  }
  if (typeof val === "object" && "richText" in (val as Record<string, unknown>)) {
    const rt = (val as { richText?: Array<{ text?: string }> }).richText || [];
    return rt.map((x) => x.text || "").join("").trim();
  }
  if (typeof val === "object" && "result" in (val as Record<string, unknown>)) {
    return cellText((val as { result?: unknown }).result);
  }
  if (typeof val === "object" && "text" in (val as Record<string, unknown>)) {
    return String((val as { text?: unknown }).text ?? "").trim();
  }
  return String(val).trim();
}

function parseYmd(raw: string): string | null {
  const s = (raw || "").trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
  if (dmy) {
    const dd = dmy[1].padStart(2, "0");
    const mm = dmy[2].padStart(2, "0");
    const yyyy = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
    return `${yyyy}-${mm}-${dd}`;
  }
  return null;
}

function diffDays(startYmd: string | null, endYmd: string | null): number | null {
  if (!startYmd || !endYmd) return null;
  const a = Date.parse(`${startYmd}T00:00:00Z`);
  const b = Date.parse(`${endYmd}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  const d = Math.round((b - a) / 86400000);
  if (d < 0 || d > 90) return null;
  return d;
}

function canonicalVendor(raw: string): { key: string; display: string; isInternal: boolean } {
  const cleanedRaw = stripAccents(raw || "")
    .toUpperCase()
    .replace(/\(\s*\d+\s*\)/g, " ")
    .replace(/\b(CO\.?,?\s*LTD\.?|LIMITED|CORPORATION|CORP\.?|INC\.?|VIETNAM|VN|LTD\.?|JSC|COMPANY|TEXTILE|LEATHER|IND\.?)\b/g, " ")
    .replace(/[,._\-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleanedRaw || cleanedRaw === "N/A" || cleanedRaw === "-") {
    return { key: "KHONGRONCU", display: "KHÔNG RÕ NCU", isInternal: true };
  }

  let key = cleanedRaw.replace(/[^A-Z0-9]/g, "");
  let display = cleanedRaw;

  if (key.includes("PAIHO") || key.includes("PAIHONG") || key.includes("BAIHE")) {
    key = "PAIHO";
    display = "PAI HO";
  } else if (key === "JJC" || key === "JJ" || key.startsWith("JJCORPOR")) {
    key = "JJ";
    display = "JJ CORP";
  } else if (key === "LUCTHIEN" || key.startsWith("LUCTHIEN")) {
    key = "LUCTHIEN";
    display = "LUC THIEN";
  } else if (key === "TAISHENG") {
    display = "TAI SHENG";
  } else if (key === "PENGHUI") {
    display = "PENG HUI";
  } else if (key === "HUACHANG") {
    display = "HUA CHANG";
  } else if (key === "SHENGFA") {
    display = "SHENG FA";
  } else if (key === "FENGSHENG") {
    display = "FENG SHENG";
  } else if (key === "CHENTAI") {
    display = "CHEN TAI";
  } else if (key === "HANGTONKHO" || key.includes("TONKHO")) {
    key = "HANGTONKHO";
    display = "HÀNG TỒN KHO (Nội bộ)";
  } else if (key === "KHAITHACMAU") {
    key = "KHAITHACMAU";
    display = "KHAI THÁC MẪU (Nội bộ)";
  }

  const isInternal =
    key === "HANGTONKHO" ||
    key === "KHAITHACMAU" ||
    key === "KHONGRONCU" ||
    key === "NOIBO" ||
    key === "TBS" ||
    key === "MAU";

  return { key, display, isInternal };
}

function extractFailCodes(text: string): string[] {
  const upper = (text || "").toUpperCase();
  if (!upper.trim()) return [];
  const matches = upper.match(
    /\b(?:WTM\s*\d+(?:\/\d+)?|WTS\s*\d+(?:-\d+)?|ST-\d+|WH-\d+|NON[\s-]?WICKING|YELLOWING|CROCK\w*|TENSILE|TEAR|BONDING|FLEX\w*|ABRASION|SHRINK\w*|WATER\s*FASTNESS|HARDNESS|DENSITY|SLIP|COLOR\s*CHANGE|MIGRATION|HYDROLYSIS)\b/g
  );
  if (!matches || matches.length === 0) {
    const trimmed = upper.replace(/\s+/g, " ").trim();
    return trimmed.length <= 28 ? [trimmed] : [];
  }
  const normalized = matches.map((m) => {
    const c = m.replace(/\s+/g, "");
    if (c === "NON-WICKING" || c === "NONWICKING") return "WTM305/NON-WICKING";
    if (c === "YELLOWING") return "WTM260/YELLOWING";
    if (c.startsWith("TENSILE")) return "TENSILE";
    if (c.startsWith("TEAR")) return "TEAR";
    if (c.startsWith("FLEX")) return "FLEX";
    if (c.startsWith("ABRASION")) return "ABRASION";
    if (c.startsWith("SHRINK")) return "SHRINKAGE";
    return c;
  });
  return Array.from(new Set(normalized));
}

function classifyResult(raw: string): "PASS" | "OVERRIDE" | "FAIL" | "REJECT" | "OTHER" | "" {
  const u = (raw || "").toUpperCase().trim();
  if (!u) return "";
  if (u.includes("OVERRIDE")) return "OVERRIDE";
  if (u.includes("REJECT")) return "REJECT";
  if (u.includes("FAIL") || u.includes("NG")) return "FAIL";
  if (u.includes("PASS") || u === "OK") return "PASS";
  return "OTHER";
}

function computeScoreAndGrade(v: {
  pass1: number;
  fail1: number;
  reject1: number;
  finalFail: number;
  retest: number;
  devFails: number;
  openDevFails: number;
  avgLeadDays: number | null;
  total: number;
}): { testedCount: number; fpyPct: number; finalFailRatePct: number; retestRatePct: number; score: number; grade: VendorGrade } {
  const testedCount = v.pass1 + v.fail1 + v.reject1;
  const fpyPct = testedCount > 0 ? Number(((v.pass1 / testedCount) * 100).toFixed(1)) : v.devFails > 0 ? 70 : 95;
  const finalDenom = Math.max(1, testedCount);
  const finalFailRatePct = testedCount > 0 ? Number(((v.finalFail / finalDenom) * 100).toFixed(1)) : 0;
  const retestRatePct = v.total > 0 ? Number(((v.retest / v.total) * 100).toFixed(1)) : 0;

  const fpyPts = Math.max(0, Math.min(45, (fpyPct / 100) * 45));
  const finalFailPts = Math.max(0, Math.min(25, 25 - finalFailRatePct * 2.0));
  const retestPts = Math.max(0, Math.min(10, 10 - retestRatePct * 0.8));
  const devPenalty = Math.min(6, v.devFails * 0.35) + Math.min(4, v.openDevFails * 0.5);
  const devPts = Math.max(0, 10 - devPenalty);
  let leadPts = 8;
  if (v.avgLeadDays !== null) {
    if (v.avgLeadDays <= 3) leadPts = 10;
    else if (v.avgLeadDays <= 4) leadPts = 8.5;
    else if (v.avgLeadDays <= 5) leadPts = 7;
    else if (v.avgLeadDays <= 7) leadPts = 4.5;
    else leadPts = 2;
  }

  const score = Number((fpyPts + finalFailPts + retestPts + devPts + leadPts).toFixed(1));
  const grade: VendorGrade = score >= 90 ? "A" : score >= 78 ? "B" : score >= 65 ? "C" : "D";
  return { testedCount, fpyPct, finalFailRatePct, retestRatePct, score, grade };
}

interface VendorBucket {
  key: string;
  nameCounts: Map<string, number>;
  isInternal: boolean;
  total: number;
  devFails: number;
  openDevFails: number;
  prodTotal: number;
  plmTotal: number;
  pass1: number;
  override1: number;
  fail1: number;
  reject1: number;
  finalFail: number;
  retest: number;
  leadSum: number;
  leadCount: number;
  codes: Map<string, number>;
  materials: Map<string, number>;
  lastDate: string;
}

function getOrCreateBucket(map: Map<string, VendorBucket>, rawVendor: string): VendorBucket {
  const c = canonicalVendor(rawVendor);
  let b = map.get(c.key);
  if (!b) {
    b = {
      key: c.key,
      nameCounts: new Map(),
      isInternal: c.isInternal,
      total: 0,
      devFails: 0,
      openDevFails: 0,
      prodTotal: 0,
      plmTotal: 0,
      pass1: 0,
      override1: 0,
      fail1: 0,
      reject1: 0,
      finalFail: 0,
      retest: 0,
      leadSum: 0,
      leadCount: 0,
      codes: new Map(),
      materials: new Map(),
      lastDate: "",
    };
    map.set(c.key, b);
  }
  b.nameCounts.set(c.display, (b.nameCounts.get(c.display) || 0) + 1);
  return b;
}

export async function analyzeVendorQualityWorkbook(
  buffer: ArrayBuffer | Uint8Array,
  sourceFileName: string,
  updatedBy: string
): Promise<VendorQualityReport> {
  const excelMod = await import("exceljs");
  const ExcelJSLib = (excelMod as unknown as { default?: typeof ExcelJS }).default ?? (excelMod as unknown as typeof ExcelJS);
  const wb = new ExcelJSLib.Workbook();
  const arrayBuf =
    buffer instanceof ArrayBuffer
      ? buffer
      : buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
  await wb.xlsx.load(arrayBuf as unknown as Parameters<ExcelJS.Workbook["xlsx"]["load"]>[0]);

  const bucketMap = new Map<string, VendorBucket>();
  const globalCodes = new Map<string, number>();
  const monthly: VendorMonthlyTrend[] = Array.from({ length: 12 }, (_, i) => ({
    month: i + 1,
    label: `T${i + 1}`,
    devFail: 0,
    prodPass: 0,
    prodFail: 0,
    prodReject: 0,
    prodOverride: 0,
    plmPass: 0,
    plmFail: 0,
    plmReject: 0,
    plmOverride: 0,
  }));

  let devFailRows = 0;
  let openDevFails = 0;
  let prodRows = 0;
  let plmRows = 0;
  let globalLeadSum = 0;
  let globalLeadCount = 0;
  let detectedYear = 2026;

  // Detect format: 3-sheet raw file vs standard single-sheet template
  const sheetNamesNorm = wb.worksheets.map((ws) => stripAccents(ws.name));
  const isMultiSheet2026 =
    sheetNamesNorm.some((n) => n.includes("phat trien")) ||
    sheetNamesNorm.some((n) => n.includes("san xuat")) ||
    sheetNamesNorm.some((n) => n.includes("plm"));

  if (isMultiSheet2026) {
    // 1. Sheet: Tracking Phát triển Fail
    const wsDev = wb.worksheets.find((ws) => stripAccents(ws.name).includes("phat trien"));
    if (wsDev) {
      for (let r = 2; r <= wsDev.rowCount; r++) {
        const row = wsDev.getRow(r);
        const id = cellText(row.getCell(4).value);
        const vendorRaw = cellText(row.getCell(6).value);
        const failTxt = cellText(row.getCell(10).value);
        if (!id && !vendorRaw && !failTxt) continue;
        devFailRows++;
        const monthNum = Number(cellText(row.getCell(1).value));
        const matType = cellText(row.getCell(5).value).toUpperCase().trim();
        const updDate = parseYmd(cellText(row.getCell(13).value));
        if (updDate && /^\d{4}/.test(updDate)) detectedYear = Number(updDate.slice(0, 4)) || detectedYear;
        const status = stripAccents(cellText(row.getCell(14).value));
        const isOpen = status && !status.includes("hoan thanh") && !status.includes("done") && !status.includes("closed");

        const b = getOrCreateBucket(bucketMap, vendorRaw);
        b.devFails++;
        if (isOpen) {
          b.openDevFails++;
          openDevFails++;
        }
        if (matType) b.materials.set(matType, (b.materials.get(matType) || 0) + 1);
        if (updDate && updDate > b.lastDate) b.lastDate = updDate;
        if (monthNum >= 1 && monthNum <= 12) monthly[monthNum - 1].devFail++;
        for (const c of extractFailCodes(failTxt)) {
          b.codes.set(c, (b.codes.get(c) || 0) + 1);
          globalCodes.set(c, (globalCodes.get(c) || 0) + 1);
        }
      }
    }

    // 2. Sheet: Tracking sản xuất
    const wsProd = wb.worksheets.find((ws) => stripAccents(ws.name).includes("san xuat"));
    if (wsProd) {
      for (let r = 2; r <= wsProd.rowCount; r++) {
        const row = wsProd.getRow(r);
        const mat = cellText(row.getCell(2).value);
        const vendorRaw = cellText(row.getCell(3).value);
        const sap = cellText(row.getCell(5).value);
        if (!mat && !vendorRaw && !sap) continue;
        prodRows++;

        const monthNum = Number(cellText(row.getCell(7).value));
        const recDate = parseYmd(cellText(row.getCell(9).value)) || parseYmd(cellText(row.getCell(8).value));
        const finDate = parseYmd(cellText(row.getCell(10).value));
        if (finDate && /^\d{4}/.test(finDate)) detectedYear = Number(finDate.slice(0, 4)) || detectedYear;
        const lead = diffDays(recDate, finDate);

        const rounds = [11, 12, 13, 14, 15].map((col) => classifyResult(cellText(row.getCell(col).value))).filter(Boolean);
        const res1 = rounds[0] || "";
        const finalRes = rounds[rounds.length - 1] || res1;
        const failReason = cellText(row.getCell(16).value);

        const b = getOrCreateBucket(bucketMap, vendorRaw);
        b.total++;
        b.prodTotal++;
        if (res1 === "PASS") b.pass1++;
        else if (res1 === "OVERRIDE") b.override1++;
        else if (res1 === "FAIL") b.fail1++;
        else if (res1 === "REJECT") b.reject1++;
        if (finalRes === "FAIL" || finalRes === "REJECT") b.finalFail++;
        if (rounds.length >= 2) b.retest++;
        if (lead !== null) {
          b.leadSum += lead;
          b.leadCount++;
          globalLeadSum += lead;
          globalLeadCount++;
        }
        const dateRef = finDate || recDate;
        if (dateRef && dateRef > b.lastDate) b.lastDate = dateRef;
        if (monthNum >= 1 && monthNum <= 12) {
          const m = monthly[monthNum - 1];
          if (res1 === "PASS") m.prodPass++;
          else if (res1 === "OVERRIDE") m.prodOverride++;
          else if (res1 === "FAIL") m.prodFail++;
          else if (res1 === "REJECT") m.prodReject++;
        }
        if (failReason && (res1 === "FAIL" || res1 === "REJECT" || finalRes === "FAIL" || finalRes === "REJECT")) {
          for (const c of extractFailCodes(failReason)) {
            b.codes.set(c, (b.codes.get(c) || 0) + 1);
            globalCodes.set(c, (globalCodes.get(c) || 0) + 1);
          }
        }
      }
    }

    // 3. Sheet: Tracking PLM 1
    const wsPlm = wb.worksheets.find((ws) => stripAccents(ws.name).includes("plm"));
    if (wsPlm) {
      for (let r = 2; r <= wsPlm.rowCount; r++) {
        const row = wsPlm.getRow(r);
        const mat = cellText(row.getCell(2).value);
        const vendorRaw = cellText(row.getCell(3).value);
        const sap = cellText(row.getCell(5).value);
        if (!mat && !vendorRaw && !sap) continue;
        plmRows++;

        const monthNum = Number(cellText(row.getCell(7).value));
        const recDate = parseYmd(cellText(row.getCell(8).value));
        const finDate = parseYmd(cellText(row.getCell(9).value));
        const lead = diffDays(recDate, finDate);

        const rounds = [10, 11, 12].map((col) => classifyResult(cellText(row.getCell(col).value))).filter(Boolean);
        const res1 = rounds[0] || "";
        const finalRes = rounds[rounds.length - 1] || res1;
        const failReason = cellText(row.getCell(13).value);
        const matType = cellText(row.getCell(17).value).toUpperCase().trim();

        const b = getOrCreateBucket(bucketMap, vendorRaw);
        b.total++;
        b.plmTotal++;
        if (res1 === "PASS") b.pass1++;
        else if (res1 === "OVERRIDE") b.override1++;
        else if (res1 === "FAIL") b.fail1++;
        else if (res1 === "REJECT") b.reject1++;
        if (finalRes === "FAIL" || finalRes === "REJECT") b.finalFail++;
        if (rounds.length >= 2) b.retest++;
        if (lead !== null) {
          b.leadSum += lead;
          b.leadCount++;
          globalLeadSum += lead;
          globalLeadCount++;
        }
        if (matType) b.materials.set(matType, (b.materials.get(matType) || 0) + 1);
        const dateRef = finDate || recDate;
        if (dateRef && dateRef > b.lastDate) b.lastDate = dateRef;
        if (monthNum >= 1 && monthNum <= 12) {
          const m = monthly[monthNum - 1];
          if (res1 === "PASS") m.plmPass++;
          else if (res1 === "OVERRIDE") m.plmOverride++;
          else if (res1 === "FAIL") m.plmFail++;
          else if (res1 === "REJECT") m.plmReject++;
        }
        if (failReason) {
          for (const c of extractFailCodes(failReason)) {
            b.codes.set(c, (b.codes.get(c) || 0) + 1);
            globalCodes.set(c, (globalCodes.get(c) || 0) + 1);
          }
        }
      }
    }
  } else {
    // Standard single-sheet template (Mau_Tracking_DanhGia_NCU_TBS.xlsx)
    const ws = wb.worksheets[0];
    if (!ws) throw new Error("File Excel không có sheet dữ liệu.");
    let headerRowIdx = 1;
    for (let r = 1; r <= Math.min(8, ws.rowCount); r++) {
      const line = stripAccents(
        Array.from({ length: Math.min(20, ws.columnCount) }, (_, i) => cellText(ws.getRow(r).getCell(i + 1).value)).join(" ")
      );
      if (line.includes("ncu") || line.includes("vendor") || line.includes("nha cung")) {
        headerRowIdx = r;
        break;
      }
    }
    const headers: string[] = [];
    for (let c = 1; c <= ws.columnCount; c++) {
      headers.push(stripAccents(cellText(ws.getRow(headerRowIdx).getCell(c).value)));
    }
    const findCol = (preds: string[]) => headers.findIndex((h) => preds.some((p) => h.includes(p))) + 1;
    const colSource = findCol(["nguon", "source"]);
    const colRec = findCol(["ngay nhan", "received"]);
    const colFin = findCol(["ngay hoan thanh", "finish"]);
    const colMonth = findCol(["thang", "month"]);
    const colVendor = findCol(["ten ncu", "ncu", "vendor", "nha cung"]);
    const colMatType = findCol(["loai vat tu", "loai vt", "material type"]);
    const colRes1 = findCol(["kq lan 1", "result 1", "ket qua 1", "kq 1"]);
    const colFinal = findCol(["kq cuoi", "final", "ket qua cuoi"]);
    const colFail = findCol(["ma loi", "nguyen nhan", "fail", "ly do"]);
    const colStatus = findCol(["trang thai", "status"]);
    if (!colVendor) {
      throw new Error("Không tìm thấy cột 'Tên NCU / Vendor' trong file Excel. Vui lòng dùng đúng Mẫu Tracking Đánh giá NCU.");
    }

    for (let r = headerRowIdx + 1; r <= ws.rowCount; r++) {
      const row = ws.getRow(r);
      const vendorRaw = cellText(row.getCell(colVendor).value);
      if (!vendorRaw) continue;
      const srcNorm = colSource ? stripAccents(cellText(row.getCell(colSource).value)) : "san xuat";
      const recDate = colRec ? parseYmd(cellText(row.getCell(colRec).value)) : null;
      const finDate = colFin ? parseYmd(cellText(row.getCell(colFin).value)) : null;
      if (finDate && /^\d{4}/.test(finDate)) detectedYear = Number(finDate.slice(0, 4)) || detectedYear;
      else if (recDate && /^\d{4}/.test(recDate)) detectedYear = Number(recDate.slice(0, 4)) || detectedYear;

      const moRaw = colMonth ? Number(cellText(row.getCell(colMonth).value)) : 0;
      const monthNum = moRaw >= 1 && moRaw <= 12 ? moRaw : finDate ? Number(finDate.slice(5, 7)) : recDate ? Number(recDate.slice(5, 7)) : 0;
      const matType = colMatType ? cellText(row.getCell(colMatType).value).toUpperCase().trim() : "";
      const res1 = colRes1 ? classifyResult(cellText(row.getCell(colRes1).value)) : "";
      const finalRes = colFinal ? classifyResult(cellText(row.getCell(colFinal).value)) || res1 : res1;
      const failReason = colFail ? cellText(row.getCell(colFail).value) : "";
      const status = colStatus ? stripAccents(cellText(row.getCell(colStatus).value)) : "";
      const isDev = srcNorm.includes("phat trien") || srcNorm.includes("dev");
      const isPlm = srcNorm.includes("plm");
      const b = getOrCreateBucket(bucketMap, vendorRaw);
      if (matType) b.materials.set(matType, (b.materials.get(matType) || 0) + 1);
      const dateRef = finDate || recDate;
      if (dateRef && dateRef > b.lastDate) b.lastDate = dateRef;

      if (isDev) {
        devFailRows++;
        b.devFails++;
        const isOpen = status && !status.includes("hoan thanh") && !status.includes("done") && !status.includes("closed");
        if (isOpen) {
          b.openDevFails++;
          openDevFails++;
        }
        if (monthNum >= 1 && monthNum <= 12) monthly[monthNum - 1].devFail++;
      } else {
        b.total++;
        if (isPlm) {
          plmRows++;
          b.plmTotal++;
        } else {
          prodRows++;
          b.prodTotal++;
        }
        if (res1 === "PASS") b.pass1++;
        else if (res1 === "OVERRIDE") b.override1++;
        else if (res1 === "FAIL") b.fail1++;
        else if (res1 === "REJECT") b.reject1++;
        if (finalRes === "FAIL" || finalRes === "REJECT") b.finalFail++;
        if (res1 && finalRes && res1 !== finalRes) b.retest++;
        const lead = diffDays(recDate, finDate);
        if (lead !== null) {
          b.leadSum += lead;
          b.leadCount++;
          globalLeadSum += lead;
          globalLeadCount++;
        }
        if (monthNum >= 1 && monthNum <= 12) {
          const m = monthly[monthNum - 1];
          if (isPlm) {
            if (res1 === "PASS") m.plmPass++;
            else if (res1 === "OVERRIDE") m.plmOverride++;
            else if (res1 === "FAIL") m.plmFail++;
            else if (res1 === "REJECT") m.plmReject++;
          } else {
            if (res1 === "PASS") m.prodPass++;
            else if (res1 === "OVERRIDE") m.prodOverride++;
            else if (res1 === "FAIL") m.prodFail++;
            else if (res1 === "REJECT") m.prodReject++;
          }
        }
      }
      if (failReason) {
        for (const c of extractFailCodes(failReason)) {
          b.codes.set(c, (b.codes.get(c) || 0) + 1);
          globalCodes.set(c, (globalCodes.get(c) || 0) + 1);
        }
      }
    }
  }

  let sumPass1 = 0;
  let sumOverride1 = 0;
  let sumFail1 = 0;
  let sumReject1 = 0;
  let sumFinalFail = 0;
  let sumRetest = 0;
  const gradeCounts: Record<VendorGrade, number> = { A: 0, B: 0, C: 0, D: 0 };

  const allVendors: VendorQualityStat[] = Array.from(bucketMap.values())
    .map((b) => {
      const displayName =
        Array.from(b.nameCounts.entries()).sort((x, y) => y[1] - x[1])[0]?.[0] || b.key;
      const avgLeadDays = b.leadCount > 0 ? Number((b.leadSum / b.leadCount).toFixed(1)) : null;
      const scoring = computeScoreAndGrade({
        pass1: b.pass1,
        fail1: b.fail1,
        reject1: b.reject1,
        finalFail: b.finalFail,
        retest: b.retest,
        devFails: b.devFails,
        openDevFails: b.openDevFails,
        avgLeadDays,
        total: b.total,
      });

      sumPass1 += b.pass1;
      sumOverride1 += b.override1;
      sumFail1 += b.fail1;
      sumReject1 += b.reject1;
      sumFinalFail += b.finalFail;
      sumRetest += b.retest;
      if (!b.isInternal) {
        gradeCounts[scoring.grade]++;
      }

      return {
        key: b.key,
        name: displayName,
        isInternal: b.isInternal,
        total: b.total,
        devFails: b.devFails,
        openDevFails: b.openDevFails,
        prodTotal: b.prodTotal,
        plmTotal: b.plmTotal,
        pass1: b.pass1,
        override1: b.override1,
        fail1: b.fail1,
        reject1: b.reject1,
        finalFail: b.finalFail,
        retest: b.retest,
        testedCount: scoring.testedCount,
        fpyPct: scoring.fpyPct,
        finalFailRatePct: scoring.finalFailRatePct,
        retestRatePct: scoring.retestRatePct,
        avgLeadDays,
        score: scoring.score,
        grade: scoring.grade,
        topCodes: Array.from(b.codes.entries())
          .sort((x, y) => y[1] - x[1])
          .slice(0, 3)
          .map(([code, count]) => ({ code, count })),
        materialTypes: Array.from(b.materials.entries())
          .sort((x, y) => y[1] - x[1])
          .slice(0, 3)
          .map(([m]) => m),
        lastDate: b.lastDate || undefined,
      };
    })
    .sort((a, b) => b.total + b.devFails - (a.total + a.devFails));

  const externalVendors = allVendors.filter((v) => !v.isInternal).length;
  const internalBuckets = allVendors.length - externalVendors;
  const globalTested = sumPass1 + sumFail1 + sumReject1;
  const overallFpyPct = globalTested > 0 ? Number(((sumPass1 / globalTested) * 100).toFixed(2)) : 100;
  const avgLeadDays = globalLeadCount > 0 ? Number((globalLeadSum / globalLeadCount).toFixed(1)) : null;

  return {
    updatedAt: new Date().toISOString(),
    updatedBy,
    sourceFileName,
    year: detectedYear,
    formatDetected: isMultiSheet2026 ? "MULTI_SHEET_2026" : "STANDARD_TEMPLATE",
    summary: {
      totalRows: devFailRows + prodRows + plmRows,
      devFailRows,
      openDevFails,
      prodRows,
      plmRows,
      externalVendors,
      internalBuckets,
      pass1: sumPass1,
      override1: sumOverride1,
      fail1: sumFail1,
      reject1: sumReject1,
      finalFail: sumFinalFail,
      retestCount: sumRetest,
      overallFpyPct,
      avgLeadDays,
      gradeCounts,
    },
    monthlyTrend: monthly,
    topFailCodes: Array.from(globalCodes.entries())
      .sort((x, y) => y[1] - x[1])
      .slice(0, 15)
      .map(([code, count]) => ({ code, count })),
    // Keep up to 200 highest-volume vendors so Supabase JSON stays compact (<60 KB)
    vendors: allVendors.slice(0, 200),
  };
}
