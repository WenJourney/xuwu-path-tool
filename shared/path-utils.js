(function initPathUtils(globalScope) {
  function sanitizePrefixInput(value) {
    return String(value || "").trim().replace(/^\/+|\/+$/g, "");
  }

  function getOutputFolderName(outputFolderPath) {
    return String(outputFolderPath || "")
      .split(/[\\/]+/)
      .filter(Boolean)
      .pop() || "";
  }

  function getPathWithoutSourceFolder(item) {
    return String(item?.relativePath || "").split("/").slice(1).join("/");
  }

  function buildCopyRelativePath(item, outputFolderPath) {
    const outputFolderName = getOutputFolderName(outputFolderPath);
    const exportedRelativePath = getPathWithoutSourceFolder(item);
    return outputFolderName && exportedRelativePath ? `${outputFolderName}/${exportedRelativePath}` : item?.relativePath || "";
  }

  function buildPathForItem(item, { pathPrefix = "", outputFolderPath = "" } = {}) {
    const prefix = sanitizePrefixInput(pathPrefix);
    const relativePath = buildCopyRelativePath(item, outputFolderPath);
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
      relativePath: getPathWithoutSourceFolder(item)
    }));
  }

  const api = {
    buildBatchCopyText,
    buildCopyRelativePath,
    buildCopyText,
    buildOutputItems,
    buildPathForItem,
    getOutputFolderName,
    getPathWithoutSourceFolder,
    sanitizePrefixInput
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  if (globalScope) {
    globalScope.XuwuPathUtils = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
