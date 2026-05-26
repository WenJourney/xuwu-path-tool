const state = window.XuwuState;
const elements = window.XuwuElements;

const {
  buildBatchCopyText: buildBatchCopyTextFromItems,
  buildCopyText: buildCopyTextFromItem,
  buildOutputItems,
  buildPathForItem: buildPathForItemFromItem,
  sanitizePrefixInput
} = window.XuwuPathUtils;
const { extractBarcodeFromFilename, getFilenameTag } = window.XuwuFilenameUtils;
const { buildSquareCropRect } = window.XuwuCropUtils;
const {
  escapeHtml,
  fileUrlFromPath,
  getReadableErrorMessage,
  isMissingImageError
} = window.XuwuUiHelpers;
const { setStatus, showToast } = window.XuwuUiHelpers.createStatusHelpers(elements);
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
const { filterLibrary, renderLibraryList, updateLibrarySelection } = libraryFeature;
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
  renderPreviewOriginalContent,
  renderWhitePreviewState
} = previewFeature;

function buildCombinedPath() {
  if (!state.selectedItem) {
    return "";
  }

  return buildPathForItem(state.selectedItem);
}

function buildPathForItem(item) {
  return buildPathForItemFromItem(item, {
    pathPrefix: elements.pathPrefixInput.value,
    outputFolderPath: state.outputFolderPath
  });
}

function buildCopyText({ appendPipe = false } = {}) {
  return buildCopyTextFromItem(state.selectedItem, {
    appendPipe,
    pathPrefix: elements.pathPrefixInput.value,
    outputFolderPath: state.outputFolderPath
  });
}

function buildBatchCopyText() {
  return buildBatchCopyTextFromItems(getSelectedItems(), {
    pathPrefix: elements.pathPrefixInput.value,
    outputFolderPath: state.outputFolderPath
  });
}

async function copyItemsToOutputFolder(items) {
  return window.desktopAPI.copyImagesToOutputFolder({
    outputFolderPath: state.outputFolderPath,
    items: buildOutputItems(items)
  });
}

function renderPathPreview() {
  const combinedPath = state.selectedOrder.length >= 1 ? buildBatchCopyText() : buildCombinedPath();
  elements.pathPreviewText.textContent = combinedPath || "等待选择图片";
}

function setDragActive(active) {
  elements.previewPanel.classList.toggle("drag-active", active);
  elements.emptyState.classList.toggle("drag-active", active);
}

function getSelectedItems() {
  return state.selectedOrder
    .map((id) => state.folderItems.find((item) => item.id === id))
    .filter(Boolean);
}

function getSelectionIndex(itemId) {
  return state.selectedOrder.indexOf(itemId);
}

function renderSelectionSummary() {
  elements.selectionSummary.textContent = `已选 ${state.selectedOrder.length} 个`;
}

function getOriginalContentForItem(item) {
  const barcode = extractBarcodeFromFilename(item?.filename);
  return barcode ? state.originalContentByBarcode[barcode] || "" : "";
}

function toggleItemSelection(itemId, checked) {
  if (checked && !state.selectedOrder.includes(itemId)) {
    state.selectedOrder.push(itemId);
  }
  if (!checked) {
    state.selectedOrder = state.selectedOrder.filter((id) => id !== itemId);
  }
  renderSelectionSummary();
  updateActionState();
  updateLibrarySelection();
}

function clearSelectedItems() {
  if (state.selectedOrder.length === 0) {
    return;
  }

  state.selectedOrder = [];
  renderSelectionSummary();
  updateActionState();
  updateLibrarySelection();
}

function updateItemAfterFileChange(item, dimensions) {
  const cacheKey = String(Date.now());
  item.width = dimensions.width;
  item.height = dimensions.height;
  item.cacheKey = cacheKey;

  const itemIndex = state.folderItems.findIndex((folderItem) => folderItem.id === item.id);
  if (itemIndex !== -1) {
    state.folderItems[itemIndex] = {
      ...state.folderItems[itemIndex],
      width: dimensions.width,
      height: dimensions.height,
      cacheKey
    };
  }

  if (state.selectedItem?.id === item.id) {
    state.selectedItem.width = dimensions.width;
    state.selectedItem.height = dimensions.height;
    state.selectedItem.cacheKey = cacheKey;
    state.selectedDimensions = {
      width: dimensions.width,
      height: dimensions.height
    };
  }
}

function updateActionState() {
  const selectedCount = state.selectedOrder.length;
  const ready = selectedCount >= 1 || Boolean(state.selectedItem && state.selectedDimensions);
  elements.copyPathButton.disabled = !ready;
  elements.copySubPathButton.disabled = selectedCount >= 2 || !ready;
  renderPathPreview();
}

function mapFolderItem(item) {
  return {
    ...item,
    thumbnailPath: item.thumbnailPath || item.assetPath,
    cacheKey: String(Date.now())
  };
}

function setFolderData(folderPath, folderName, items) {
  state.selectedFolderPath = folderPath || "";
  state.selectedFolderName = folderName || "";
  state.folderItems = items.map(mapFolderItem);
  state.filteredItems = [...state.folderItems];
  state.selectedItem = null;
  state.selectedDimensions = null;
  state.selectedOrder = [];
  state.cropOffset = 50;
  state.cropAdjusted = false;
  state.selectedHasTransparentFirstPixel = false;
  state.whitePreviewEnabled = false;

  elements.selectedFolderLabel.textContent = state.selectedFolderName || "未选择文件夹";
  elements.imageMeta.textContent = state.selectedFolderPath
    ? `${state.folderItems.length} 张图片`
    : "未选择图片";
  elements.emptyState.classList.remove("hidden");
  elements.editorSection.classList.add("hidden");
  elements.previewFilenameTagRow.classList.add("hidden");
  elements.previewFilenameTagRow.innerHTML = "";
  elements.previewOriginalText.classList.add("hidden");
  elements.previewOriginalText.textContent = "";
  renderWhitePreviewState();
  elements.searchInput.value = "";
  renderLibraryList();
  renderSelectionSummary();
  updateActionState();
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

async function bootstrap() {
  try {
    const data = await window.desktopAPI.bootstrap();
    state.pathPrefix = data.config.pathPrefix || "";
    state.originalContentByBarcode = data.config.originalContentByBarcode || {};
    state.contentExcelFileName = data.config.contentExcelFileName || "";
    state.outputFolderPath = data.config.outputFolderPath || "";
    elements.pathPrefixInput.value = state.pathPrefix;
    elements.outputFolderInput.value = state.outputFolderPath;
    elements.outputFolderInput.title = state.outputFolderPath;
    setFolderData(data.config.folderPath || "", data.config.folderName || "", data.folderItems || []);
  } catch (error) {
    setStatus(error.message || "初始化失败。", true);
  }
}

async function selectImageFolder() {
  try {
    setStatus("正在读取文件夹...");
    const result = await window.desktopAPI.selectImageFolder();
    if (result.canceled) {
      setStatus("");
      return;
    }
    setFolderData(result.folderPath, result.folderName, result.items || []);
    setStatus(`已读取 ${result.items.length} 张图片。`);
  } catch (error) {
    setStatus(error.message || "读取文件夹失败。", true);
  }
}

async function scanFolderPath(folderPath) {
  try {
    setStatus("正在读取文件夹...");
    const result = await window.desktopAPI.scanFolderPath(folderPath);
    setFolderData(result.folderPath, result.folderName, result.items || []);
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
  const result = await window.desktopAPI.scanFolderPath(state.selectedFolderPath);
  setFolderData(result.folderPath, result.folderName, result.items || []);
  elements.searchInput.value = query;
  if (query) {
    filterLibrary(query);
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

async function importContentExcel() {
  try {
    setStatus("正在读取内容 Excel...");
    const result = await window.desktopAPI.selectContentExcel();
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

async function selectOutputFolder() {
  try {
    const result = await window.desktopAPI.selectOutputFolder();
    if (result.canceled) {
      return;
    }

    state.outputFolderPath = result.outputFolderPath || "";
    elements.outputFolderInput.value = state.outputFolderPath;
    elements.outputFolderInput.title = state.outputFolderPath;
    renderPathPreview();
    setStatus("已设置导出文件夹。");
  } catch (error) {
    setStatus(error.message || "设置导出文件夹失败。", true);
  }
}

elements.searchInput.addEventListener("input", (event) => {
  filterLibrary(event.target.value);
});

elements.selectFolderButton.addEventListener("click", selectImageFolder);
elements.importContentExcelButton.addEventListener("click", importContentExcel);
elements.openQuickSaveButton.addEventListener("click", openQuickSaveModal);
elements.closeQuickSaveButton.addEventListener("click", closeQuickSaveModal);
elements.quickFolderSearchInput.addEventListener("input", renderQuickFolderList);
elements.saveQuickImagesButton.addEventListener("click", saveQuickImages);
elements.selectOutputFolderButton.addEventListener("click", selectOutputFolder);
elements.clearSelectionButton.addEventListener("click", () => {
  clearSelectedItems();
  setStatus("");
});
elements.clearFolderButton.addEventListener("click", async () => {
  await window.desktopAPI.clearFolderPath();
  state.originalContentByBarcode = {};
  state.contentExcelFileName = "";
  setFolderData("", "", []);
  setStatus("已清空当前文件夹和 Excel。");
});

["dragenter", "dragover", "drop"].forEach((eventName) => {
  window.addEventListener(eventName, (event) => {
    event.preventDefault();
  });
});

["dragenter", "dragover"].forEach((eventName) => {
  elements.previewPanel.addEventListener(eventName, (event) => {
    event.preventDefault();
    event.stopPropagation();
    const hasFiles = Array.from(event.dataTransfer?.types || []).includes("Files");
    if (hasFiles) {
      setDragActive(true);
    }
  });
});

["dragleave", "dragend", "drop"].forEach((eventName) => {
  elements.previewPanel.addEventListener(eventName, (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (eventName !== "drop") {
      const related = event.relatedTarget;
      if (!related || !elements.previewPanel.contains(related)) {
        setDragActive(false);
      }
    }
  });
});

elements.previewPanel.addEventListener("drop", async (event) => {
  setDragActive(false);
  const [file] = Array.from(event.dataTransfer?.files || []);
  const droppedPath = file ? window.desktopAPI.getDroppedFilePath(file) : "";
  if (!droppedPath) {
    setStatus("无法读取拖入的文件夹，请使用选择按钮。", true);
    return;
  }
  await scanFolderPath(droppedPath);
});

["dragenter", "dragover"].forEach((eventName) => {
  elements.quickPendingList.addEventListener(eventName, (event) => {
    event.preventDefault();
    event.stopPropagation();
    elements.quickPendingList.classList.add("drag-active");
  });
});

["dragleave", "dragend", "drop"].forEach((eventName) => {
  elements.quickPendingList.addEventListener(eventName, (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (eventName !== "drop") {
      elements.quickPendingList.classList.remove("drag-active");
    }
  });
});

elements.quickPendingList.addEventListener("drop", async (event) => {
  elements.quickPendingList.classList.remove("drag-active");

  try {
    const files = Array.from(event.dataTransfer?.files || []);
    const images = files
      .map((file) => ({
        path: window.desktopAPI.getDroppedFilePath(file),
        name: file.name
      }))
      .filter((image) => image.path);

    if (images.length === 0) {
      window.alert("无法读取拖入的图片。");
      return;
    }

    state.pendingQuickImages.push(...images);
    renderQuickPendingList();
  } catch (error) {
    elements.quickSaveStatus.textContent = getReadableErrorMessage(error, "读取图片失败。");
  }
});

elements.cropSlider.addEventListener("input", (event) => {
  state.cropOffset = Number(event.target.value);
  state.cropAdjusted = true;
  renderPreview();
  updateActionState();
});

elements.previewImage.addEventListener("click", async () => {
  if (!state.selectedItem) {
    return;
  }

  try {
    await window.desktopAPI.openExternalViewer(state.selectedItem.assetPath);
  } catch (error) {
    setStatus(getReadableErrorMessage(error, "打开图片失败。"), true);
  }
});

elements.pathPrefixInput.addEventListener("input", async (event) => {
  state.pathPrefix = sanitizePrefixInput(event.target.value);
  renderPathPreview();
  await window.desktopAPI.setPathPrefix(state.pathPrefix);
});

async function copyCurrentPath({ appendPipe = false } = {}) {
  try {
    if (!state.outputFolderPath) {
      window.alert("请先选择导出文件夹。");
      return;
    }

    const selectedItems = getSelectedItems();
    if (selectedItems.length >= 1) {
      const itemToCrop = selectedItems.find((item) => item.width !== item.height);
      if (itemToCrop) {
        const selectionNumber = getSelectionIndex(itemToCrop.id) + 1;
        if (state.selectedItem?.id !== itemToCrop.id) {
          await selectItem(itemToCrop);
          window.alert(`第 ${selectionNumber} 张图片需要裁剪：${itemToCrop.filename}`);
          return;
        }

        if (!state.cropAdjusted) {
          window.alert(`第 ${selectionNumber} 张图片需要裁剪：${itemToCrop.filename}。请先移动裁剪滑块确认裁剪位置。`);
          renderPreview();
          return;
        }

        await cropSelectedImage();
        await prepareImageForExport(state.selectedItem);
        const nextItemToCrop = getSelectedItems().find((item) => item.width !== item.height);
        if (nextItemToCrop) {
          const nextSelectionNumber = getSelectionIndex(nextItemToCrop.id) + 1;
          await selectItem(nextItemToCrop);
          window.alert(`第 ${nextSelectionNumber} 张图片需要裁剪：${nextItemToCrop.filename}`);
          return;
        }
      }

      const exportItems = getSelectedItems();
      await prepareImagesForExport(exportItems);
      const outputResult = await copyItemsToOutputFolder(exportItems);
      const selectedCopyText =
        appendPipe && exportItems.length === 1 ? `${buildPathForItem(exportItems[0])}|` : buildBatchCopyText();
      await window.desktopAPI.copyText(selectedCopyText);
      clearSelectedItems();
      setStatus("");
      showToast(
        appendPipe && exportItems.length === 1
          ? "副图路径已复制，图片已导出"
          : `已复制 ${exportItems.length} 张图片路径，导出 ${outputResult.savedCount} 张图片`
      );
      return;
    }

    if (!state.selectedItem || !state.selectedDimensions) {
      return;
    }

    if (state.selectedDimensions.width !== state.selectedDimensions.height) {
      if (!state.cropAdjusted) {
        window.alert("图片需裁剪，请先移动裁剪滑块确认裁剪位置。");
        renderPreview();
        return;
      }

      await cropSelectedImage();
      await prepareImageForExport(state.selectedItem);
    } else {
      await prepareImageForExport(state.selectedItem);
    }

    await copyItemsToOutputFolder([state.selectedItem]);
    await window.desktopAPI.copyText(buildCopyText({ appendPipe }));
    clearSelectedItems();
    setStatus("");
    showToast(appendPipe ? "副图路径已复制，图片已导出" : "路径已复制，图片已导出");
  } catch (error) {
    setStatus(getReadableErrorMessage(error, "获取路径失败。"), true);
  } finally {
    updateActionState();
  }
}

async function prepareImageForExport(item) {
  if (!item) {
    return;
  }

  const result = await window.desktopAPI.replaceTransparentBackground({
    sourcePath: item.assetPath
  });

  if (!result.changed) {
    return;
  }

  if (state.selectedItem?.id === item.id) {
    state.selectedHasTransparentFirstPixel = false;
    state.whitePreviewEnabled = false;
  }
  updateItemAfterFileChange(item, result);
  filterLibrary(elements.searchInput.value, { preserveScroll: true });
  if (state.selectedItem?.id === item.id) {
    renderWhitePreviewState();
    renderPreview();
  }
}

async function prepareImagesForExport(items) {
  for (const item of items) {
    await prepareImageForExport(item);
  }
}

async function cropSelectedImage() {
  elements.copyPathButton.disabled = true;
  elements.copySubPathButton.disabled = true;
  const updatedDimensions = await window.desktopAPI.replaceWithCrop({
    sourcePath: state.selectedItem.assetPath,
    cropRect: getSquareCropRect()
  });
  state.cropAdjusted = false;
  state.selectedHasTransparentFirstPixel = false;
  state.whitePreviewEnabled = false;
  updateItemAfterFileChange(state.selectedItem, updatedDimensions);
  filterLibrary(elements.searchInput.value, { preserveScroll: true });
  renderWhitePreviewState();
  renderPreview();
}

elements.copyPathButton.addEventListener("click", () => {
  copyCurrentPath();
});

elements.copySubPathButton.addEventListener("click", () => {
  copyCurrentPath({ appendPipe: true });
});

elements.whitePreviewButton.addEventListener("click", () => {
  if (!state.selectedHasTransparentFirstPixel) {
    return;
  }

  state.whitePreviewEnabled = !state.whitePreviewEnabled;
  renderWhitePreviewState();
});

const previewResizeObserver = new ResizeObserver(() => {
  renderPreview();
});

previewResizeObserver.observe(elements.previewFrame);

bootstrap();
