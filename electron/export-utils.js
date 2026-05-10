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

function shouldFlagForReview(filename) {
  const baseName = String(filename || "").replace(/\.[^.]+$/, "");
  const parts = baseName.split("_");
  if (parts.length < 2) {
    return false;
  }
  return parts[parts.length - 2].toLowerCase() === "true";
}

module.exports = {
  sanitizeFileName,
  buildSquareCropRect,
  shouldFlagForReview
};
