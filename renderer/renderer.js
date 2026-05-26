const state = window.XuwuState;
const elements = window.XuwuElements;

const { extractBarcodeFromFilename, getFilenameTag } = window.XuwuFilenameUtils;
const { buildSquareCropRect } = window.XuwuCropUtils;
const {
  escapeHtml,
  fileUrlFromPath,
  getReadableErrorMessage,
  isMissingImageError
} = window.XuwuUiHelpers;
const { setStatus, showToast } = window.XuwuUiHelpers.createStatusHelpers(elements);
let updateActionState = () => {};
let updateLibrarySelection = () => {};
let renderLibraryList = () => {};
let renderSelectionSummary = () => {};
let renderWhitePreviewState = () => {};
let renderPathPreview = () => {};
const selectionFeature = window.XuwuSelectionFeature.createSelectionFeature({
  elements,
  onActionStateChange: () => updateActionState(),
  onLibrarySelectionChange: () => updateLibrarySelection(),
  state
});
const {
  clearSelectedItems,
  getSelectedItems,
  getSelectionIndex,
  toggleItemSelection
} = selectionFeature;
const libraryFeature = window.XuwuLibraryFeature.createLibraryFeature({
  elements,
  escapeHtml,
  fileUrlFromPath,
  getFilenameTag,
  getSelectionIndex,
  onSelectItem: selectItem,
  onToggleSelection: toggleItemSelection,
  state
});
const { filterLibrary } = libraryFeature;
renderLibraryList = libraryFeature.renderLibraryList;
updateLibrarySelection = libraryFeature.updateLibrarySelection;
const quickSaveFeature = window.XuwuQuickSaveFeature.createQuickSaveFeature({
  elements,
  escapeHtml,
  fileUrlFromPath,
  state
});
const {
  closeQuickSaveModal,
  openQuickSaveModal,
  renderQuickFolderList,
  renderQuickPendingList
} = quickSaveFeature;
const previewFeature = window.XuwuPreviewFeature.createPreviewFeature({
  buildSquareCropRect,
  elements,
  escapeHtml,
  fileUrlFromPath,
  getFilenameTag,
  getOriginalContentForItem,
  state
});
const {
  getSquareCropRect,
  renderPreview,
  renderPreviewHeaderInfo,
  renderPreviewOriginalContent
} = previewFeature;
renderWhitePreviewState = previewFeature.renderWhitePreviewState;
const folderDataFeature = window.XuwuFolderDataFeature.createFolderDataFeature({
  elements,
  onActionStateChange: () => updateActionState(),
  onRenderLibrary: () => renderLibraryList(),
  onRenderSelectionSummary: () => renderSelectionSummary(),
  onRenderWhitePreview: () => renderWhitePreviewState(),
  state
});
const { setFolderData, updateItemAfterFileChange } = folderDataFeature;
renderSelectionSummary = selectionFeature.renderSelectionSummary;
const pathExportFeature = window.XuwuPathExportFeature.createPathExportFeature({
  clearSelectedItems,
  elements,
  filterLibrary,
  getReadableErrorMessage,
  getSelectedItems,
  getSelectionIndex,
  getSquareCropRect,
  onItemFileChange: updateItemAfterFileChange,
  renderPreview,
  renderWhitePreviewState,
  selectItem,
  setStatus,
  showToast,
  state
});
const { copyCurrentPath, selectOutputFolder } = pathExportFeature;
renderPathPreview = pathExportFeature.renderPathPreview;
updateActionState = pathExportFeature.updateActionState;
const dataLoaderFeature = window.XuwuDataLoaderFeature.createDataLoaderFeature({
  elements,
  filterLibrary,
  onFolderData: setFolderData,
  renderPreviewOriginalContent,
  setStatus,
  state
});
const {
  bootstrap,
  importContentExcel,
  refreshCurrentFolder,
  scanFolderPath,
  selectImageFolder
} = dataLoaderFeature;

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
    state.selectedDimensions = await window.desktopAPI.probeImage(item.assetPath);
    state.selectedHasTransparentFirstPixel = await window.desktopAPI.hasTransparentFirstPixel(item.assetPath);

    elements.imageMeta.textContent = item.filename;
    renderPreviewHeaderInfo();
    renderWhitePreviewState();
    elements.emptyState.classList.add("hidden");
    elements.editorSection.classList.remove("hidden");
    elements.cropSlider.value = "50";
    renderPreview();
    updateActionState();
    updateLibrarySelection();
  } catch (error) {
    if (isMissingImageError(error) && state.selectedFolderPath) {
      const missingName = item?.filename || "当前图片";
      const query = elements.searchInput.value;
      setStatus(`找不到 ${missingName}，正在刷新当前文件夹...`, true);
      const result = await window.desktopAPI.scanFolderPath(state.selectedFolderPath);
      setFolderData(result.folderPath, result.folderName, result.items || []);
      elements.searchInput.value = query;
      filterLibrary(query);
      setStatus(`已刷新当前文件夹，${missingName} 可能已被移动、删除或重命名。`, true);
      return;
    }

    setStatus(getReadableErrorMessage(error, "读取图片失败。"), true);
  }
}

async function saveQuickImages() {
  try {
    if (!state.selectedFolderPath) {
      window.alert("请先选择图片文件夹。");
      return;
    }

    if (!state.selectedQuickFolderPath) {
      window.alert("请先选择一个三级文件夹。");
      return;
    }

    if (state.pendingQuickImages.length === 0) {
      window.alert("请先拖入图片。");
      return;
    }

    elements.saveQuickImagesButton.disabled = true;
    const result = await window.desktopAPI.saveDraggedToThirdFolder({
      sourcePaths: state.pendingQuickImages.map((image) => image.path),
      rootFolderPath: state.selectedFolderPath,
      targetRelativeFolderPath: state.selectedQuickFolderPath
    });

    state.pendingQuickImages = [];
    renderQuickPendingList();
    elements.quickSaveStatus.textContent = `已保存 ${result.savedCount} 张图片。`;
    await refreshCurrentFolder();
    renderQuickFolderList();
    showToast(`已保存 ${result.savedCount} 张图片`);
  } catch (error) {
    elements.quickSaveStatus.textContent = getReadableErrorMessage(error, "保存图片失败。");
    renderQuickPendingList();
  }
}

window.XuwuAppEvents.registerAppEvents({
  clearSelectedItems,
  closeQuickSaveModal,
  copyCurrentPath,
  elements,
  filterLibrary,
  getReadableErrorMessage,
  importContentExcel,
  openQuickSaveModal,
  renderPathPreview,
  renderPreview,
  renderQuickFolderList,
  renderQuickPendingList,
  renderWhitePreviewState,
  saveQuickImages,
  scanFolderPath,
  selectImageFolder,
  selectOutputFolder,
  setFolderData,
  setStatus,
  state,
  updateActionState
});

bootstrap();
