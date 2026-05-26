(function initDataLoaderFeature(globalScope) {
  function createDataLoaderFeature({
    elements,
    filterLibrary,
    onFolderData,
    renderPreviewOriginalContent,
    setStatus,
    state
  }) {
    async function bootstrap() {
      try {
        const data = await globalScope.desktopAPI.bootstrap();
        state.pathPrefix = data.config.pathPrefix || "";
        state.originalContentByBarcode = data.config.originalContentByBarcode || {};
        state.contentExcelFileName = data.config.contentExcelFileName || "";
        state.outputFolderPath = data.config.outputFolderPath || "";
        elements.pathPrefixInput.value = state.pathPrefix;
        elements.outputFolderInput.value = state.outputFolderPath;
        elements.outputFolderInput.title = state.outputFolderPath;
        onFolderData(data.config.folderPath || "", data.config.folderName || "", data.folderItems || []);
      } catch (error) {
        setStatus(error.message || "初始化失败。", true);
      }
    }

    async function selectImageFolder() {
      try {
        setStatus("正在读取文件夹...");
        const result = await globalScope.desktopAPI.selectImageFolder();
        if (result.canceled) {
          setStatus("");
          return;
        }
        onFolderData(result.folderPath, result.folderName, result.items || []);
        setStatus(`已读取 ${result.items.length} 张图片。`);
      } catch (error) {
        setStatus(error.message || "读取文件夹失败。", true);
      }
    }

    async function scanFolderPath(folderPath) {
      try {
        setStatus("正在读取文件夹...");
        const result = await globalScope.desktopAPI.scanFolderPath(folderPath);
        onFolderData(result.folderPath, result.folderName, result.items || []);
        setStatus(`已读取 ${result.items.length} 张图片。`);
      } catch (error) {
        setStatus(error.message || "读取文件夹失败。", true);
      }
    }

    async function refreshCurrentFolder({ preserveQuery = true } = {}) {
      if (!state.selectedFolderPath) {
        return;
      }

      const query = preserveQuery ? elements.searchInput.value : "";
      const result = await globalScope.desktopAPI.scanFolderPath(state.selectedFolderPath);
      onFolderData(result.folderPath, result.folderName, result.items || []);
      elements.searchInput.value = query;
      if (query) {
        filterLibrary(query);
      }
    }

    async function importContentExcel() {
      try {
        setStatus("正在读取内容 Excel...");
        const result = await globalScope.desktopAPI.selectContentExcel();
        if (result.canceled) {
          setStatus("");
          return;
        }

        state.originalContentByBarcode = result.originalContentByBarcode || {};
        state.contentExcelFileName = result.filename || "";
        renderPreviewOriginalContent();
        const matchedCount = Object.keys(state.originalContentByBarcode).length;
        setStatus(`已导入 ${state.contentExcelFileName}，读取 ${matchedCount} 条 Original EN 内容。`);
      } catch (error) {
        setStatus(error.message || "读取内容 Excel 失败。", true);
      }
    }

    return {
      bootstrap,
      importContentExcel,
      refreshCurrentFolder,
      scanFolderPath,
      selectImageFolder
    };
  }

  globalScope.XuwuDataLoaderFeature = {
    createDataLoaderFeature
  };
})(window);
