const fs = require("fs/promises");
const path = require("path");
const os = require("os");
const sharp = require("sharp");
const { buildSquareCropRect, shouldFlagForReview } = require("../electron/export-utils");

const OUTPUT_SIZE = 1500;

function buildCombinedPath(prefix, relativePath) {
  const cleanPrefix = String(prefix || "").trim().replace(/^\/+|\/+$/g, "");
  return cleanPrefix ? `${cleanPrefix}/${relativePath}` : relativePath;
}

async function replaceImageWithSquareCrop(sourcePath, cropRect) {
  const metadata = await sharp(sourcePath).metadata();
  const extension = path.extname(sourcePath).toLowerCase();
  const tempPath = path.join(path.dirname(sourcePath), `.${path.basename(sourcePath)}.tmp${extension}`);
  const pipeline = sharp(sourcePath)
    .extract({
      left: Math.min(Math.max(0, cropRect.left), metadata.width - 1),
      top: Math.min(Math.max(0, cropRect.top), metadata.height - 1),
      width: Math.min(cropRect.width, metadata.width - cropRect.left),
      height: Math.min(cropRect.height, metadata.height - cropRect.top)
    })
    .resize(OUTPUT_SIZE, OUTPUT_SIZE, {
      fit: "fill"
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

async function main() {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "xuwu-path-tool-"));
  const folderPath = path.join(tempRoot, "folderA");
  const nestedPath = path.join(folderPath, "sub");
  await fs.mkdir(nestedPath, { recursive: true });

  const squarePath = path.join(folderPath, "product_alpha_false_01.jpg");
  const reviewPath = path.join(nestedPath, "product_beta_true_02.jpg");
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

  if (shouldFlagForReview(path.basename(squarePath))) {
    throw new Error("false 文件名不应显示需检查。");
  }

  if (!shouldFlagForReview(path.basename(reviewPath))) {
    throw new Error("true 文件名应显示需检查。");
  }

  const relativePath = ["folderA", "sub", path.basename(reviewPath)].join("/");
  const combinedPath = buildCombinedPath("products", relativePath);
  if (combinedPath !== `products/${relativePath}`) {
    throw new Error("路径组合结果不符合预期。");
  }

  const trimmedCombinedPath = buildCombinedPath("/products/", relativePath);
  if (trimmedCombinedPath !== `products/${relativePath}`) {
    throw new Error("路径组合应自动去掉输入内容两侧的斜杠。");
  }

  const noPrefixPath = buildCombinedPath("", relativePath);
  if (noPrefixPath !== relativePath) {
    throw new Error("没有输入内容时，应只复制文件夹相对路径。");
  }

  const cropRect = buildSquareCropRect({ width: 1200, height: 800 }, 50);
  await replaceImageWithSquareCrop(reviewPath, cropRect);
  const updatedMeta = await sharp(reviewPath).metadata();
  if (updatedMeta.width !== OUTPUT_SIZE || updatedMeta.height !== OUTPUT_SIZE || updatedMeta.format !== "jpeg") {
    throw new Error("非正方形图片没有被正确覆盖为 1500x1500 JPG。");
  }

  console.log("Smoke tests passed for folder path workflow.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
