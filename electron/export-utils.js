function sanitizeFileName(name) {
  return name.replace(/[<>:"/\\|?*\u0000-\u001F]/g, " ").trim().replace(/\s+/g, " ");
}

function buildSquareCropRect(dimensions, cropOffset = 50) {
  const { width, height } = dimensions;
  if (width === height) {
    return {
      left: 0,
      top: 0,
      width,
      height
    };
  }

  if (width > height) {
    const maxOffset = width - height;
    return {
      left: Math.round((cropOffset / 100) * maxOffset),
      top: 0,
      width: height,
      height
    };
  }

  const maxOffset = height - width;
  return {
    left: 0,
    top: Math.round((cropOffset / 100) * maxOffset),
    width,
    height: width
  };
}

function resolveSquareCropRect(metadata, cropRect) {
  const imageWidth = Math.max(1, Math.round(metadata.width));
  const imageHeight = Math.max(1, Math.round(metadata.height));
  const requestedLeft = Math.max(0, Math.round(cropRect.left));
  const requestedTop = Math.max(0, Math.round(cropRect.top));
  const requestedWidth = Math.max(1, Math.round(cropRect.width));
  const requestedHeight = Math.max(1, Math.round(cropRect.height));
  const cropSize = Math.max(1, Math.min(requestedWidth, requestedHeight, imageWidth, imageHeight));

  return {
    left: Math.min(requestedLeft, imageWidth - cropSize),
    top: Math.min(requestedTop, imageHeight - cropSize),
    width: cropSize,
    height: cropSize
  };
}

function shouldFlagForReview(filename) {
  const baseName = String(filename || "").replace(/\.[^.]+$/, "");
  const parts = baseName.split("_");
  if (parts.length < 3) {
    return false;
  }
  return parts[parts.length - 3].toLowerCase() === "true";
}

module.exports = {
  sanitizeFileName,
  buildSquareCropRect,
  resolveSquareCropRect,
  shouldFlagForReview
};
