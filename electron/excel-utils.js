const XLSX = require("xlsx");

function normalizeHeader(value) {
  return String(value || "").trim().toLowerCase();
}

function normalizeBarcode(value) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Number.isInteger(value) ? String(value) : String(value).replace(/\.0+$/, "");
  }
  const stringValue = String(value || "").trim();
  if (/^\d+(?:\.0+)?$/.test(stringValue)) {
    return stringValue.replace(/\.0+$/, "");
  }
  return stringValue;
}

function readHongmallBarcodesFromExcel(excelPath) {
  const workbook = XLSX.readFile(excelPath, {
    cellDates: false
  });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error("Excel 文件中没有工作表。");
  }

  const rows = XLSX.utils.sheet_to_json(workbook.Sheets[firstSheetName], {
    header: 1,
    defval: "",
    raw: true
  });
  const [headers, ...dataRows] = rows;
  if (!Array.isArray(headers)) {
    throw new Error("Excel 文件为空。");
  }

  const normalizedHeaders = headers.map(normalizeHeader);
  const barcodeIndex = normalizedHeaders.indexOf("barcode");
  const sourcesIndex = normalizedHeaders.indexOf("sources");
  if (barcodeIndex === -1 || sourcesIndex === -1) {
    throw new Error("Excel 需要包含 barcode 和 sources 两列。");
  }

  const barcodeSet = new Set();
  for (const row of dataRows) {
    const barcode = normalizeBarcode(row[barcodeIndex]);
    const sources = String(row[sourcesIndex] || "").toLowerCase();
    if (barcode && sources.includes("hongmall")) {
      barcodeSet.add(barcode);
    }
  }

  return Array.from(barcodeSet);
}

function extractThirteenDigitBarcode(value) {
  const barcode = normalizeBarcode(value);
  const match = String(barcode || "").match(/\d{13}/);
  return match ? match[0] : "";
}

function readOriginalContentByBarcodeFromExcel(excelPath) {
  const workbook = XLSX.readFile(excelPath, {
    cellDates: false
  });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error("Excel 文件中没有工作表。");
  }

  const rows = XLSX.utils.sheet_to_json(workbook.Sheets[firstSheetName], {
    header: 1,
    defval: "",
    raw: true
  });
  const [headers, ...dataRows] = rows;
  if (!Array.isArray(headers)) {
    throw new Error("Excel 文件为空。");
  }

  const normalizedHeaders = headers.map(normalizeHeader);
  const barcodeIndex = normalizedHeaders.indexOf("barcode");
  const originalContentIndex = normalizedHeaders.indexOf("original en (csv)");
  if (barcodeIndex === -1 || originalContentIndex === -1) {
    throw new Error("Excel 需要包含 Barcode 和 Original EN (CSV) 两列。");
  }

  const contentByBarcode = {};
  for (const row of dataRows) {
    const barcode = extractThirteenDigitBarcode(row[barcodeIndex]);
    const originalContent = String(row[originalContentIndex] || "").trim();
    if (barcode && originalContent) {
      contentByBarcode[barcode] = originalContent;
    }
  }

  return contentByBarcode;
}

module.exports = {
  extractThirteenDigitBarcode,
  normalizeBarcode,
  readOriginalContentByBarcodeFromExcel,
  readHongmallBarcodesFromExcel
};
