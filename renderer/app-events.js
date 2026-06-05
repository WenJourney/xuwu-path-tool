import { sanitizePrefixInput } from "../shared/path-utils.mjs";

export function registerAppEvents({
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
  toggleWhiteBackgroundOverlay,
  updateActionState
}) {

    function setDragActive(active) {
      elements.previewPanel.classList.toggle("drag-active", active);
      elements.emptyState.classList.toggle("drag-active", active);
    }

    elements.searchInput.addEventListener("input", (event) => {
      filterLibrary(event.target.value);
    });

    elements.selectFolderButton.addEventListener("click", selectImageFolder);
    elements.importContentExcelButton.addEventListener("click", importContentExcel);
    elements.openQuickSaveButton.addEventListener("click", openQuickSaveModal);
    elements.exportDebugLogButton.addEventListener("click", async () => {
      try {
        await window.desktopAPI.writeDebugLog({
          action: "export-debug-log-clicked",
          selectedFolderPath: state.selectedFolderPath,
          selectedItem: state.selectedItem
            ? {
                assetPath: state.selectedItem.assetPath,
                filename: state.selectedItem.filename,
                height: state.selectedItem.height,
                id: state.selectedItem.id,
                relativePath: state.selectedItem.relativePath,
                width: state.selectedItem.width
              }
            : null,
          selectedOrder: state.selectedOrder,
          outputFolderPath: state.outputFolderPath
        });
        const result = await window.desktopAPI.exportDebugLog();
        if (result.canceled) {
          return;
        }
        setStatus(`详细日志已导出：${result.targetPath}`);
      } catch (error) {
        setStatus(getReadableErrorMessage(error, "导出日志失败。"), true);
      }
    });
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

    elements.previewImage.addEventListener("dblclick", async () => {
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

    elements.whiteBackgroundOverlayButton.addEventListener("click", toggleWhiteBackgroundOverlay);

    const previewResizeObserver = new ResizeObserver(() => {
      renderPreview();
    });

    previewResizeObserver.observe(elements.previewFrame);
}
