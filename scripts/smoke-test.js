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

function buildCombinedPath(prefix, relativePath) {
  const cleanPrefix = String(prefix || "").trim().replace(/^\/+|\/+$/g, "");
  return cleanPrefix ? `${cleanPrefix}/${relativePath}` : relativePath;
}

function buildCopiedRelativePath(outputFolderName, relativePath) {
  const outputRelativePath = buildOutputRelativePath(relativePath);
  return outputFolderName && outputRelativePath ? `${outputFolderName}/${outputRelativePath}` : relativePath;
}

function buildCopyText(prefix, relativePath, appendPipe = false) {
  const combinedPath = buildCombinedPath(prefix, relativePath);
  return appendPipe ? `${combinedPath}|` : combinedPath;
}

function buildBatchCopyText(prefix, relativePaths) {
  return relativePaths.map((relativePath) => buildCombinedPath(prefix, relativePath)).join("|");
}

function buildOutputRelativePath(relativePath) {
  return String(relativePath || "").split("/").slice(1).join("/");
}

function getThirdFolderName(relativePath) {
  return String(relativePath || "").split("/")[2] || "";
}

async function replaceImageWithSquareCrop(sourcePath, cropRect) {
  const metadata = await sharp(sourcePath).metadata();
  const extension = path.extname(sourcePath).toLowerCase();
  const tempPath = path.join(path.dirname(sourcePath), `.${path.basename(sourcePath)}.tmp${extension}`);
  const squareCropRect = resolveSquareCropRect(metadata, cropRect);
  const pipeline = sharp(sourcePath)
    .extract({
      left: squareCropRect.left,
      top: squareCropRect.top,
      width: squareCropRect.width,
      height: squareCropRect.height
    });

  if (extension === ".png") {
    await pipeline.png({ compressionLevel: 9, adaptiveFiltering: true, palette: false }).toFile(tempPath);
  } else if (extension === ".webp") {
    await pipeline.webp({ quality: 95, lossless: false, smartSubsample: true }).toFile(tempPath);
  } else {
    await pipeline.jpeg({ quality: 95, mozjpeg: true, chromaSubsampling: "4:4:4" }).toFile(tempPath);
  }

  await fs.rename(tempPath, sourcePath);
}

async function replaceTransparentBackgroundWithWhite(sourcePath) {
  const firstPixel = await sharp(sourcePath)
    .ensureAlpha()
    .extract({
      left: 0,
      top: 0,
      width: 1,
      height: 1
    })
    .raw()
    .toBuffer();

  if (firstPixel.length < 4 || firstPixel[3] === 255) {
    return false;
  }

  const extension = path.extname(sourcePath).toLowerCase();
  const tempPath = path.join(path.dirname(sourcePath), `.${path.basename(sourcePath)}.transparent.tmp${extension}`);
  const pipeline = sharp(sourcePath).flatten({
    background: "#ffffff"
  });

  if (extension === ".png") {
    await pipeline.png({ compressionLevel: 9, adaptiveFiltering: true, palette: false }).toFile(tempPath);
  } else if (extension === ".webp") {
    await pipeline.webp({ quality: 95, lossless: false, smartSubsample: true }).toFile(tempPath);
  } else {
    await pipeline.jpeg({ quality: 95, mozjpeg: true, chromaSubsampling: "4:4:4" }).toFile(tempPath);
  }

  await fs.rename(tempPath, sourcePath);
  return true;
}

async function getUniqueImagePath(targetFolderPath, folderName, extension) {
  const existingStems = new Set(
    (await fs.readdir(targetFolderPath, { withFileTypes: true }))
      .filter((entry) => entry.isFile())
      .map((entry) => path.parse(entry.name).name)
  );
  let index = 0;
  while (true) {
    const suffix = index === 0 ? "" : `_${index}`;
    const candidateStem = `${folderName}${suffix}`;
    if (!existingStems.has(candidateStem)) {
      return path.join(targetFolderPath, `${candidateStem}${extension}`);
    }
    index += 1;
  }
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
  if (combinedPath !== `products/${relativePath}`) {
    throw new Error("路径组合结果不符合预期。");
  }

  const subImagePath = buildCopyText("products", relativePath, true);
  if (subImagePath !== `products/${relativePath}|`) {
    throw new Error("副图路径应在普通复制路径末尾追加 |。");
  }

  const batchPath = buildBatchCopyText("products", [
    ["folderA", path.basename(squarePath)].join("/"),
    relativePath
  ]);
  if (batchPath !== `products/folderA/${path.basename(squarePath)}|products/${relativePath}`) {
    throw new Error("多选路径应按勾选顺序用 | 拼接。");
  }

  const trimmedCombinedPath = buildCombinedPath("/products/", relativePath);
  if (trimmedCombinedPath !== `products/${relativePath}`) {
    throw new Error("路径组合应自动去掉输入内容两侧的斜杠。");
  }

  const noPrefixPath = buildCombinedPath("", relativePath);
  if (noPrefixPath !== relativePath) {
    throw new Error("没有输入内容时，应只复制文件夹相对路径。");
  }

  const outputRelativePath = buildOutputRelativePath(relativePath);
  if (outputRelativePath !== `sub/${path.basename(reviewPath)}`) {
    throw new Error("导出文件夹应替代当前文件夹名称，保存时从二级目录开始。");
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

  const copiedRelativePath = buildCopiedRelativePath("20260520", relativePath);
  if (copiedRelativePath !== `20260520/sub/${path.basename(reviewPath)}`) {
    throw new Error("复制路径应使用导出文件夹名称替换当前文件夹名称。");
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

  const changed = await replaceTransparentBackgroundWithWhite(transparentPath);
  if (!changed) {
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
