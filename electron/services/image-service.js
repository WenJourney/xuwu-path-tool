const path = require("path");
const fs = require("fs/promises");
const sharp = require("sharp");
const { resolveSquareCropRect } = require("../export-utils");

// libvips keeps decoded inputs in an operation cache, which on Windows leaves a
// lock/handle on the source file. That makes overwriting the original image fail
// with EBUSY/EPERM/UNKNOWN during copyFile. Disabling the cache releases the
// source as soon as the pipeline finishes. (POSIX/macOS tolerates the open handle,
// which is why this only surfaced on Windows.)
sharp.cache(false);

const WHITE_BACKGROUND_OVERLAY_PATH = path.join(
  __dirname,
  "..",
  "..",
  "renderer",
  "assets",
  "white-background-overlay.png"
);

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

function createTempImagePath(sourcePath, extension) {
  const suffix = extension || ".jpg";
  const uniqueId = `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
  return path.join(path.dirname(sourcePath), `.xuwu-${uniqueId}${suffix}`);
}

async function makeFileWritable(filePath) {
  await fs.chmod(filePath, 0o666).catch((error) => {
    if (error?.code !== "ENOENT") {
      throw error;
    }
  });
}

async function overwriteFileContents(tempPath, targetPath) {
  await makeFileWritable(targetPath);
  await fs.copyFile(tempPath, targetPath);
  await fs.unlink(tempPath).catch(() => {});
}

function isRetryableReplaceError(error) {
  return ["EACCES", "EPERM", "EBUSY", "EEXIST", "ENOTEMPTY", "UNKNOWN"].includes(error?.code);
}

async function replaceFileWithRetry(tempPath, targetPath) {
  const retryDelays = [0, 80, 180, 360, 700];
  let lastError = null;

  for (const delay of retryDelays) {
    if (delay > 0) {
      await wait(delay);
    }

    try {
      await overwriteFileContents(tempPath, targetPath);
      return;
    } catch (error) {
      lastError = error;
      if (!isRetryableReplaceError(error)) {
        throw error;
      }
    }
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
  // Read into a buffer so sharp never holds a handle on the file we overwrite.
  const sourceBuffer = await fs.readFile(sourcePath);
  const metadata = await sharp(sourceBuffer).metadata();
  if (!metadata.width || !metadata.height) {
    throw new Error("无法读取原图尺寸。");
  }

  const squareCropRect = resolveSquareCropRect(metadata, cropRect);
  const extension = path.extname(sourcePath).toLowerCase();
  const tempPath = createTempImagePath(sourcePath, extension);

  const pipeline = sharp(sourceBuffer)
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

function normalizeHexColor(value) {
  const color = String(value || "#ffffff").trim();
  return /^#[0-9a-f]{6}$/i.test(color) ? color : "#ffffff";
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

async function buildWhiteBackgroundOverlay(size) {
  const overlayBuffer = await fs.readFile(WHITE_BACKGROUND_OVERLAY_PATH);
  return sharp(overlayBuffer)
    .resize({
      fit: "cover",
      height: size,
      width: size
    })
    .toBuffer();
}

function getVisibleCompositeRegion({ imageHeight, imageWidth, left, outputSize, top }) {
  const visibleLeft = Math.max(0, left);
  const visibleTop = Math.max(0, top);
  const visibleRight = Math.min(outputSize, left + imageWidth);
  const visibleBottom = Math.min(outputSize, top + imageHeight);
  const visibleWidth = Math.round(visibleRight - visibleLeft);
  const visibleHeight = Math.round(visibleBottom - visibleTop);

  if (visibleWidth <= 0 || visibleHeight <= 0) {
    return null;
  }

  return {
    extract: {
      height: visibleHeight,
      left: Math.max(0, Math.round(visibleLeft - left)),
      top: Math.max(0, Math.round(visibleTop - top)),
      width: visibleWidth
    },
    left: Math.round(visibleLeft),
    top: Math.round(visibleTop)
  };
}

function getOverlayCompositeRegion({ left, outputSize, size, top }) {
  const visibleRegion = getVisibleCompositeRegion({
    imageHeight: size,
    imageWidth: size,
    left,
    outputSize,
    top
  });

  if (!visibleRegion) {
    return null;
  }

  return {
    extract: visibleRegion.extract,
    left: visibleRegion.left,
    top: visibleRegion.top
  };
}

async function replaceImageWithEditorCrop(sourcePath, cropTransform = {}) {
  // Read into a buffer so sharp never holds a handle on the file we overwrite.
  const sourceBuffer = await fs.readFile(sourcePath);
  const metadata = await sharp(sourceBuffer).metadata();
  if (!metadata.width || !metadata.height) {
    throw new Error("无法读取原图尺寸。");
  }

  const outputSize = Math.max(1, Math.round(cropTransform.outputSize || Math.min(metadata.width, metadata.height)));
  const scale = Math.max(0.05, Number(cropTransform.scale) || 1);
  const resizedWidth = Math.max(1, Math.round(metadata.width * scale));
  const resizedHeight = Math.max(1, Math.round(metadata.height * scale));
  const left = Math.round((outputSize - resizedWidth) / 2 + (Number(cropTransform.offsetX) || 0));
  const top = Math.round((outputSize - resizedHeight) / 2 + (Number(cropTransform.offsetY) || 0));
  const backgroundColor = normalizeHexColor(cropTransform.backgroundColor);
  const extension = path.extname(sourcePath).toLowerCase();
  const tempPath = createTempImagePath(sourcePath, extension);
  const visibleRegion = getVisibleCompositeRegion({
    imageHeight: resizedHeight,
    imageWidth: resizedWidth,
    left,
    outputSize,
    top
  });

  let pipeline = sharp({
    create: {
      background: backgroundColor,
      channels: 3,
      height: outputSize,
      width: outputSize
    }
  });
  const compositeInputs = [];

  if (visibleRegion) {
    const overlay = await sharp(sourceBuffer)
      .flatten({
        background: backgroundColor
      })
      .resize({
        height: resizedHeight,
        width: resizedWidth
      })
      .extract(visibleRegion.extract)
      .toBuffer();

    compositeInputs.push({
      input: overlay,
      left: visibleRegion.left,
      top: visibleRegion.top
    });
  }

  if (cropTransform.applyWhiteBackgroundOverlay) {
    const overlaySize = Math.max(1, Math.round(Math.min(outputSize, outputSize * scale)));
    const maxOverlayOffset = Math.max(0, outputSize - overlaySize);
    const overlayLeft = Math.round(
      clamp((outputSize - overlaySize) / 2 + (Number(cropTransform.offsetX) || 0), 0, maxOverlayOffset)
    );
    const overlayTop = Math.round(
      clamp((outputSize - overlaySize) / 2 + (Number(cropTransform.offsetY) || 0), 0, maxOverlayOffset)
    );
    const overlayRegion = getOverlayCompositeRegion({
      left: overlayLeft,
      outputSize,
      size: overlaySize,
      top: overlayTop
    });

    if (overlayRegion) {
      const overlay = await sharp(await buildWhiteBackgroundOverlay(overlaySize))
        .extract(overlayRegion.extract)
        .toBuffer();

      compositeInputs.push({
        input: overlay,
        left: overlayRegion.left,
        top: overlayRegion.top
      });
    }
  }

  if (compositeInputs.length > 0) {
    pipeline = pipeline.composite(compositeInputs);
  }

  await getSharpWriter(pipeline, extension).toFile(tempPath);
  await replaceFileWithRetry(tempPath, sourcePath);

  return {
    width: outputSize,
    height: outputSize
  };
}

async function sampleImageColor(sourcePath, point) {
  const metadata = await sharp(sourcePath).metadata();
  if (!metadata.width || !metadata.height) {
    throw new Error("无法读取原图尺寸。");
  }

  const x = Math.min(metadata.width - 1, Math.max(0, Math.round(point.x)));
  const y = Math.min(metadata.height - 1, Math.max(0, Math.round(point.y)));
  const pixel = await sharp(sourcePath)
    .flatten({
      background: "#ffffff"
    })
    .extract({
      left: x,
      top: y,
      width: 1,
      height: 1
    })
    .raw()
    .toBuffer();
  const [r = 255, g = 255, b = 255] = pixel;
  const hex = `#${[r, g, b].map((value) => value.toString(16).padStart(2, "0")).join("")}`;

  return {
    b,
    g,
    hex,
    r
  };
}

async function hasTransparentFirstPixel(source) {
  const firstPixel = await sharp(source)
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
  // Read into a buffer so sharp never holds a handle on the file we overwrite.
  const sourceBuffer = await fs.readFile(sourcePath);
  const metadata = await sharp(sourceBuffer).metadata();
  if (!metadata.width || !metadata.height) {
    throw new Error("无法读取原图尺寸。");
  }

  if (!(await hasTransparentFirstPixel(sourceBuffer))) {
    return {
      width: metadata.width,
      height: metadata.height,
      changed: false
    };
  }

  const extension = path.extname(sourcePath).toLowerCase();
  const tempPath = createTempImagePath(sourcePath, extension);
  const pipeline = sharp(sourceBuffer).flatten({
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
  replaceImageWithEditorCrop,
  replaceImageWithSquareCrop,
  replaceTransparentBackgroundWithWhite,
  sampleImageColor
};
