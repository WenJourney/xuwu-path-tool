const fs = require("fs/promises");
const path = require("path");
const os = require("os");
const sharp = require("sharp");
const XLSX = require("xlsx");
const {
  extractThirteenDigitBarcode,
  getOriginalCellText,
  readOriginalContentByBarcodeFromExcel
} = require("../electron/excel-utils");
const { buildSquareCropRect, resolveSquareCropRect } = require("../electron/export-utils");
const {
  buildBatchCopyText: buildBatchCopyTextFromItems,
  buildCopyRelativePath,
  buildCopyText: buildCopyTextFromItem,
  buildPathForItem,
  getExportFilename
} = require("../shared/path-utils");
const {
  replaceImageWithSquareCrop,
  replaceTransparentBackgroundWithWhite
} = require("../electron/services/image-service");
const { copyImagesToOutputFolder } = require("../electron/services/export-service");
const { getUniqueImagePath } = require("../electron/services/quick-save-service");

function buildCombinedPath(prefix, relativePath) {
  return buildPathForItem({ relativePath }, { pathPrefix: prefix });
}

function buildCopyText(prefix, relativePath, appendPipe = false) {
  return buildCopyTextFromItem({ relativePath }, { pathPrefix: prefix, appendPipe });
}

function buildBatchCopyText(prefix, relativePaths) {
  return buildBatchCopyTextFromItems(
    relativePaths.map((relativePath) => ({ relativePath })),
    { pathPrefix: prefix }
  );
}

function buildOutputRelativePath(relativePath) {
  return getExportFilename({ relativePath });
}

function getThirdFolderName(relativePath) {
  return String(relativePath || "").split("/")[2] || "";
}

async function main() {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "xuwu-path-tool-"));
  const folderPath = path.join(tempRoot, "folderA");
  const nestedPath = path.join(folderPath, "sub");
  const thirdLevelPath = path.join(folderPath, "brand", "Product_A");
  await fs.mkdir(nestedPath, { recursive: true });
  await fs.mkdir(thirdLevelPath, { recursive: true });

  const squarePath = path.join(folderPath, "product_alpha_false_01_main.jpg");
  const reviewPath = path.join(nestedPath, "product_beta_true_02_main.jpg");
  const barcodeImagePath = path.join(folderPath, "8809983770076_product_false_03_main.jpg");
  await sharp({
    create: {
      width: 800,
      height: 800,
      channels: 3,
      background: "#f8efe1"
    }
  })
    .jpeg()
    .toFile(squarePath);

  await sharp({
    create: {
      width: 1200,
      height: 800,
      channels: 3,
      background: "#d46f31"
    }
  })
    .jpeg()
    .toFile(reviewPath);

  await sharp({
    create: {
      width: 640,
      height: 640,
      channels: 3,
      background: "#d8f4ef"
    }
  })
    .jpeg()
    .toFile(barcodeImagePath);

  const contentWorkbook = XLSX.utils.book_new();
  const originalExcelText = " Hydrating  toner pad,\n gentle formula ";
  const contentWorksheet = XLSX.utils.aoa_to_sheet([
    ["Barcode", "Original EN (CSV)"],
    [8809983770076, originalExcelText],
    ["1234567890123", "Other product copy"]
  ]);
  XLSX.utils.book_append_sheet(contentWorkbook, contentWorksheet, "Sheet1");
  const contentExcelPath = path.join(tempRoot, "content.xlsx");
  XLSX.writeFile(contentWorkbook, contentExcelPath);

  const originalContentByBarcode = readOriginalContentByBarcodeFromExcel(contentExcelPath);
  if (originalContentByBarcode["8809983770076"] !== originalExcelText) {
    throw new Error("内容 Excel 应通过 Barcode 原样读取 Original EN (CSV)，不能 trim 或改空格换行。");
  }

  const filenameBarcode = extractThirteenDigitBarcode(path.basename(barcodeImagePath));
  if (originalContentByBarcode[filenameBarcode] !== originalExcelText) {
    throw new Error("图片文件名中的 13 位数字应能匹配内容 Excel 的 Barcode。");
  }

  if (getOriginalCellText("  keep\nspaces  ") !== "  keep\nspaces  ") {
    throw new Error("Original EN (CSV) 原文显示不能改变空格或换行。");
  }

  const relativePath = ["folderA", "sub", path.basename(reviewPath)].join("/");
  const combinedPath = buildCombinedPath("products", relativePath);
  if (combinedPath !== `products/${path.basename(reviewPath)}`) {
    throw new Error("路径组合结果不符合预期。");
  }

  const subImagePath = buildCopyText("products", relativePath, true);
  if (subImagePath !== `products/${path.basename(reviewPath)}|`) {
    throw new Error("副图路径应在普通复制路径末尾追加 |。");
  }

  const batchPath = buildBatchCopyText("products", [
    ["folderA", path.basename(squarePath)].join("/"),
    relativePath
  ]);
  if (batchPath !== `products/${path.basename(squarePath)}|products/${path.basename(reviewPath)}`) {
    throw new Error("多选路径应按勾选顺序用 | 拼接。");
  }

  const trimmedCombinedPath = buildCombinedPath("/products/", relativePath);
  if (trimmedCombinedPath !== `products/${path.basename(reviewPath)}`) {
    throw new Error("路径组合应自动去掉输入内容两侧的斜杠。");
  }

  const noPrefixPath = buildCombinedPath("", relativePath);
  if (noPrefixPath !== path.basename(reviewPath)) {
    throw new Error("没有输入内容时，应只复制导出图片文件名。");
  }

  const outputRelativePath = buildOutputRelativePath(relativePath);
  if (outputRelativePath !== path.basename(reviewPath)) {
    throw new Error("导出文件夹应直接保存图片文件名，不再保留原文件夹结构。");
  }

  const thirdLevelRelativePath = ["folderA", "brand", "Product_A", "source.jpg"].join("/");
  const thirdFolderName = getThirdFolderName(thirdLevelRelativePath);
  if (thirdFolderName !== "Product_A") {
    throw new Error("三级文件夹名称应来自相对路径的第三段。");
  }

  const nextSupplementPath = await getUniqueImagePath(thirdLevelPath, thirdFolderName, ".jpg");
  if (path.basename(nextSupplementPath) !== "Product_A.jpg") {
    throw new Error("补充图片应使用三级文件夹名称命名。");
  }
  await fs.writeFile(nextSupplementPath, "placeholder");
  const secondSupplementPath = await getUniqueImagePath(thirdLevelPath, thirdFolderName, ".png");
  if (path.basename(secondSupplementPath) !== "Product_A_1.png") {
    throw new Error("补充图片重名时应忽略扩展名并追加递增编号。");
  }

  const copiedRelativePath = buildCopyRelativePath({ relativePath }, path.join(path.sep, "20260520"));
  if (copiedRelativePath !== path.basename(reviewPath)) {
    throw new Error("复制路径不应再使用导出文件夹名称或原文件夹结构。");
  }

  const outputFolderPath = path.join(tempRoot, "exported");
  await fs.mkdir(outputFolderPath, { recursive: true });
  await copyImagesToOutputFolder(outputFolderPath, [
    {
      sourcePath: squarePath,
      relativePath: ["folderA", "nested", path.basename(squarePath)].join("/")
    }
  ]);
  const flatExportPath = path.join(outputFolderPath, path.basename(squarePath));
  const nestedExportPath = path.join(outputFolderPath, "folderA", "nested", path.basename(squarePath));
  await fs.access(flatExportPath);
  try {
    await fs.access(nestedExportPath);
    throw new Error("导出图片不应再写入原文件夹结构。");
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw error;
    }
  }

  const cropRect = buildSquareCropRect({ width: 1200, height: 800 }, 50);
  const resolvedCropRect = resolveSquareCropRect({ width: 1200, height: 800 }, cropRect);
  if (resolvedCropRect.width !== resolvedCropRect.height || resolvedCropRect.width !== 800) {
    throw new Error("裁剪区域必须先解析成严格正方形，不能拉伸非正方形区域。");
  }

  await replaceImageWithSquareCrop(reviewPath, cropRect);
  const updatedMeta = await sharp(reviewPath).metadata();
  if (updatedMeta.width !== 800 || updatedMeta.height !== 800 || updatedMeta.format !== "jpeg") {
    throw new Error("非正方形图片应按原图短边裁剪覆盖，不能拉伸或放大。");
  }

  const transparentPath = path.join(folderPath, "transparent_product.png");
  await sharp({
    create: {
      width: 12,
      height: 12,
      channels: 4,
      background: {
        r: 0,
        g: 0,
        b: 0,
        alpha: 0
      }
    }
  })
    .png()
    .toFile(transparentPath);

  const transparentResult = await replaceTransparentBackgroundWithWhite(transparentPath);
  if (!transparentResult.changed) {
    throw new Error("左上角透明的图片导出前应被白底覆盖。");
  }

  const flattenedFirstPixel = await sharp(transparentPath)
    .ensureAlpha()
    .extract({
      left: 0,
      top: 0,
      width: 1,
      height: 1
    })
    .raw()
    .toBuffer();
  if (
    flattenedFirstPixel[0] !== 255 ||
    flattenedFirstPixel[1] !== 255 ||
    flattenedFirstPixel[2] !== 255 ||
    flattenedFirstPixel[3] !== 255
  ) {
    throw new Error("透明背景应被填充成不透明白色。");
  }

  console.log("Smoke tests passed for folder path workflow.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
