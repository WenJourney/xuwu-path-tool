(function initFilenameUtils(globalScope) {
  function extractBarcodeFromFilename(filename) {
    const match = String(filename || "").match(/\d{13}/);
    return match ? match[0] : "";
  }

  function getFilenameTag(filename) {
    const baseName = String(filename || "").replace(/\.[^.]+$/, "");
    const lastUnderscoreIndex = baseName.lastIndexOf("_");
    if (lastUnderscoreIndex <= 0) {
      return "";
    }

    const beforeLastUnderscore = baseName.slice(0, lastUnderscoreIndex);
    const previousUnderscoreIndex = beforeLastUnderscore.lastIndexOf("_");
    return beforeLastUnderscore.slice(previousUnderscoreIndex + 1).trim();
  }

  const api = {
    extractBarcodeFromFilename,
    getFilenameTag
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  if (globalScope) {
    globalScope.XuwuFilenameUtils = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
