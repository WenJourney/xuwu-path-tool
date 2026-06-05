import {
  buildBatchCopyText as buildBatchCopyTextFromItems,
  buildCopyText as buildCopyTextFromItem,
  buildOutputItems,
  buildPathForItem as buildPathForItemFromItem
} from "../../shared/path-utils.mjs";

export function createPathExportFeature({
  clearSelectedItems,
  elements,
  filterLibrary,
  getReadableErrorMessage,
  getSelectedItems,
  getSelectionIndex,
  getCropTransform,
  normalizeCommittedCropState,
  getSquareCropRect,
  onItemFileChange,
  preloadSelectedPreviewImage,
  renderPreview,
  renderWhitePreviewState,
  selectItem,
  setStatus,
  showToast,
  state
}) {

    function buildCombinedPath() {
      if (!state.selectedItem) {
        return "";
      }

      return buildPathForItem(state.selectedItem);
    }

    function buildPathForItem(item) {
      return buildPathForItemFromItem(item, {
        pathPrefix: elements.pathPrefixInput.value
      });
    }

    function buildCopyText({ appendPipe = false } = {}) {
      return buildCopyTextFromItem(state.selectedItem, {
        appendPipe,
        pathPrefix: elements.pathPrefixInput.value
      });
    }

    function buildBatchCopyText() {
      return buildBatchCopyTextFromItems(getSelectedItems(), {
        pathPrefix: elements.pathPrefixInput.value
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

    function updateActionState() {
      const selectedCount = state.selectedOrder.length;
      const ready = selectedCount >= 1 || Boolean(state.selectedItem && state.selectedDimensions);
      elements.copyPathButton.disabled = !ready;
      elements.copySubPathButton.disabled = selectedCount >= 2 || !ready;
      renderPathPreview();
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
      onItemFileChange(item, result);
      if (state.selectedItem?.id === item.id) {
        await preloadSelectedPreviewImage();
      }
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

    function getDefaultCropTransform(item) {
      const outputSize = Math.max(1, Math.min(item.width, item.height));
      return {
        backgroundColor: "#ffffff",
        offsetX: 0,
        offsetY: 0,
        outputSize,
        scale: 1
      };
    }

    async function cropImage(item, cropTransform) {
      elements.copyPathButton.disabled = true;
      elements.copySubPathButton.disabled = true;
      const updatedDimensions = await window.desktopAPI.replaceWithCrop({
        cropRect: getSquareCropRect(),
        cropTransform,
        sourcePath: item.assetPath
      });
      onItemFileChange(item, updatedDimensions);
      if (state.selectedItem?.id === item.id) {
        await preloadSelectedPreviewImage();
        normalizeCommittedCropState();
        state.whiteBackgroundOverlayEnabled = false;
        state.selectedHasTransparentFirstPixel = false;
        state.whitePreviewEnabled = false;
      }
      filterLibrary(elements.searchInput.value, { preserveScroll: true });
      if (state.selectedItem?.id === item.id) {
        renderWhitePreviewState();
        renderPreview();
      }
    }

    async function cropSelectedImage() {
      await cropImage(state.selectedItem, {
        ...getCropTransform(),
        applyWhiteBackgroundOverlay: state.whiteBackgroundOverlayEnabled
      });
    }

    async function cropImagesForExport(items) {
      const applyWhiteBackgroundOverlay = state.whiteBackgroundOverlayEnabled;
      for (const item of items) {
        if (state.selectedItem?.id === item.id) {
          await cropImage(item, {
            ...getCropTransform(),
            applyWhiteBackgroundOverlay
          });
        } else {
          await cropImage(item, {
            ...getDefaultCropTransform(item),
            applyWhiteBackgroundOverlay
          });
        }
      }
    }

    async function copyCurrentPath({ appendPipe = false } = {}) {
      try {
        if (!state.outputFolderPath) {
          window.alert("请先选择导出文件夹。");
          return;
        }

        const selectedItems = getSelectedItems();
        if (selectedItems.length >= 1) {
          await cropImagesForExport(selectedItems);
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

        await cropSelectedImage();
        await prepareImageForExport(state.selectedItem);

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

  return {
    copyCurrentPath,
    renderPathPreview,
    selectOutputFolder,
    updateActionState
  };
}
