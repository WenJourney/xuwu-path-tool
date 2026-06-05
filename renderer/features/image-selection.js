import { extractBarcodeFromFilename } from "../../shared/filename-utils.mjs";

export function createImageSelectionFeature({
  elements,
  filterLibrary,
  getReadableErrorMessage,
  isMissingImageError,
  onActionStateChange,
  onFolderData,
  onLibrarySelectionChange,
  onPreviewHeaderRender,
  onPreviewRender,
  onResetEditor,
  onWhitePreviewRender,
  setStatus,
  state
}) {
  function getOriginalContentForItem(item) {
    const barcode = extractBarcodeFromFilename(item?.filename);
    return barcode ? state.originalContentByBarcode[barcode] || "" : "";
  }

  async function selectItem(item) {
    try {
      setStatus("");
      state.selectedItem = item;
      state.cropOffset = 50;
      state.cropAdjusted = false;
      state.selectedHasTransparentFirstPixel = false;
      state.whitePreviewEnabled = false;
      onResetEditor();
      state.selectedDimensions = await window.desktopAPI.probeImage(item.assetPath);
      state.selectedHasTransparentFirstPixel = await window.desktopAPI.hasTransparentFirstPixel(item.assetPath);

      elements.imageMeta.textContent = item.filename;
      onPreviewHeaderRender();
      onWhitePreviewRender();
      elements.emptyState.classList.add("hidden");
      elements.editorSection.classList.remove("hidden");
      elements.cropSlider.value = "50";
      onPreviewRender();
      onActionStateChange();
      onLibrarySelectionChange();
    } catch (error) {
      if (isMissingImageError(error) && state.selectedFolderPath) {
        const missingName = item?.filename || "当前图片";
        const query = elements.searchInput.value;
        setStatus(`找不到 ${missingName}，正在刷新当前文件夹...`, true);
        const result = await window.desktopAPI.scanFolderPath(state.selectedFolderPath);
        onFolderData(result.folderPath, result.folderName, result.items || []);
        elements.searchInput.value = query;
        filterLibrary(query);
        setStatus(`已刷新当前文件夹，${missingName} 可能已被移动、删除或重命名。`, true);
        return;
      }

      setStatus(getReadableErrorMessage(error, "读取图片失败。"), true);
    }
  }

  return {
    getOriginalContentForItem,
    selectItem
  };
}
