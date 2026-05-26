const path = require("path");
const fs = require("fs/promises");
const sharp = require("sharp");
const { resolveSquareCropRect } = require("../export-utils");

function getSharpWriter(pipeline, extension) {
  if (extension === ".png") {
    return pipeline.png({
      compressionLevel: 9,
      adaptiveFiltering: true,
      palette: false
    });
  }

  if (extension === ".webp") {
    return pipeline.webp({
      quality: 95,
      lossless: false,
      smartSubsample: true
    });
  }

  if (extension === ".tif" || extension === ".tiff") {
    return pipeline.tiff({
      quality: 95,
      compression: "lzw"
    });
  }

  return pipeline.jpeg({
    quality: 95,
    mozjpeg: true,
    chromaSubsampling: "4:4:4"
  });
}

function wait(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function replaceFileWithRetry(tempPath, targetPath) {
  const retryDelays = [0, 80, 180, 360, 700];
  let lastError = null;

  for (const delay of retryDelays) {
    if (delay > 0) {
      await wait(delay);
    }

    try {
      await fs.rename(tempPath, targetPath);
      return;
    } catch (error) {
      lastError = error;
      if (!["EACCES", "EPERM", "EBUSY"].includes(error.code)) {
        throw error;
      }
    }
  }

  try {
    await fs.copyFile(tempPath, targetPath);
    await fs.unlink(tempPath);
    return;
  } catch (error) {
    lastError = error;
  }

  throw new Error(`无法覆盖原图，可能图片正在被占用或文件夹没有写入权限：${lastError?.message || "未知错误"}`);
}

async function probeImage(sourcePath) {
  const metadata = await sharp(sourcePath).metadata();
  if (!metadata.width || !metadata.height) {
    throw new Error("无法读取图片尺寸。");
  }
  return {
    width: metadata.width,
    height: metadata.height
  };
}

async function replaceImageWithSquareCrop(sourcePath, cropRect) {
  const metadata = await sharp(sourcePath).metadata();
  if (!metadata.width || !metadata.height) {
    throw new Error("无法读取原图尺寸。");
  }

  const squareCropRect = resolveSquareCropRect(metadata, cropRect);
  const extension = path.extname(sourcePath).toLowerCase();
  const tempPath = path.join(
    path.dirname(sourcePath),
    `.${path.basename(sourcePath)}.${Date.now()}.tmp${extension || ".jpg"}`
  );

  const pipeline = sharp(sourcePath)
    .flatten({
      background: "#ffffff"
    })
    .extract({
      left: squareCropRect.left,
      top: squareCropRect.top,
      width: squareCropRect.width,
      height: squareCropRect.height
    });

  await getSharpWriter(pipeline, extension).toFile(tempPath);
  await replaceFileWithRetry(tempPath, sourcePath);

  return {
    width: squareCropRect.width,
    height: squareCropRect.height
  };
}

async function hasTransparentFirstPixel(sourcePath) {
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

  return firstPixel.length >= 4 && firstPixel[3] < 255;
}

async function replaceTransparentBackgroundWithWhite(sourcePath) {
  const metadata = await sharp(sourcePath).metadata();
  if (!metadata.width || !metadata.height) {
    throw new Error("无法读取原图尺寸。");
  }

  if (!(await hasTransparentFirstPixel(sourcePath))) {
    return {
      width: metadata.width,
      height: metadata.height,
      changed: false
    };
  }

  const extension = path.extname(sourcePath).toLowerCase();
  const tempPath = path.join(
    path.dirname(sourcePath),
    `.${path.basename(sourcePath)}.${Date.now()}.tmp${extension || ".jpg"}`
  );
  const pipeline = sharp(sourcePath).flatten({
    background: "#ffffff"
  });

  await getSharpWriter(pipeline, extension).toFile(tempPath);
  await replaceFileWithRetry(tempPath, sourcePath);

  return {
    width: metadata.width,
    height: metadata.height,
    changed: true
  };
}

module.exports = {
  hasTransparentFirstPixel,
  probeImage,
  replaceImageWithSquareCrop,
  replaceTransparentBackgroundWithWhite
};
