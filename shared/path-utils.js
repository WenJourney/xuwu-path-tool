(function initPathUtils(globalScope) {
  function sanitizePrefixInput(value) {
    return String(value || "").trim().replace(/^\/+|\/+$/g, "");
  }

  function getExportFilename(item) {
    const filename = String(item?.filename || "").trim();
    if (filename) {
      return filename;
    }

    return String(item?.relativePath || "")
      .split(/[\\/]+/)
      .filter(Boolean)
      .pop() || "";
  }

  function buildCopyRelativePath(item) {
    return getExportFilename(item);
  }

  function buildPathForItem(item, { pathPrefix = "" } = {}) {
    const prefix = sanitizePrefixInput(pathPrefix);
    const relativePath = buildCopyRelativePath(item);
    return prefix ? `${prefix}/${relativePath}` : relativePath;
  }

  function buildBatchCopyText(items, options = {}) {
    return items.map((item) => buildPathForItem(item, options)).join("|");
  }

  function buildCopyText(item, options = {}) {
    const combinedPath = buildPathForItem(item, options);
    return options.appendPipe ? `${combinedPath}|` : combinedPath;
  }

  function buildOutputItems(items) {
    return items.map((item) => ({
      sourcePath: item.assetPath,
      relativePath: getExportFilename(item)
    }));
  }

  const api = {
    buildBatchCopyText,
    buildCopyRelativePath,
    buildCopyText,
    buildOutputItems,
    buildPathForItem,
    getExportFilename,
    sanitizePrefixInput
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  if (globalScope) {
    globalScope.XuwuPathUtils = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
