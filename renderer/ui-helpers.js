(function initUiHelpers(globalScope) {
  function fileUrlFromPath(assetPath, cacheKey = "") {
    const normalized = String(assetPath || "").replace(/\\/g, "/");
    const encodedPath = normalized
      .split("/")
      .map((segment, index) => {
        if (index === 0 && /^[A-Za-z]:$/.test(segment)) {
          return segment;
        }

        return encodeURIComponent(segment);
      })
      .join("/");
    const url = `${normalized.startsWith("/") ? "file://" : "file:///"}${encodedPath}`;
    return cacheKey ? `${url}?v=${encodeURIComponent(cacheKey)}` : url;
  }

  function escapeHtml(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getReadableErrorMessage(error, fallback) {
    const message = String(error?.message || fallback || "操作失败。");
    return message
      .replace(/^Error invoking remote method '[^']+': Error:\s*/i, "")
      .replace(/^Error invoking remote method '[^']+':\s*/i, "");
  }

  function isMissingImageError(error) {
    const message = String(error?.message || "");
    return message.includes("图片文件不存在") || message.includes("Input file is missing") || message.includes("ENOENT");
  }

  function createStatusHelpers(elements) {
    let toastTimer = null;

    function setStatus(message, isError = false) {
      elements.statusMessage.textContent = message;
      elements.statusMessage.style.color = isError ? "#a6391f" : "";
    }

    function showToast(message) {
      if (toastTimer) {
        window.clearTimeout(toastTimer);
      }

      elements.toast.textContent = message;
      elements.toast.classList.remove("hidden");

      toastTimer = window.setTimeout(() => {
        elements.toast.classList.add("hidden");
      }, 2200);
    }

    return {
      setStatus,
      showToast
    };
  }

  globalScope.XuwuUiHelpers = {
    createStatusHelpers,
    escapeHtml,
    fileUrlFromPath,
    getReadableErrorMessage,
    isMissingImageError
  };
})(window);
