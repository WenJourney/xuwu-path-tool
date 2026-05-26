(function initPathExportFeature(globalScope) {
  function createPathExportFeature({
    clearSelectedItems,
    elements,
    filterLibrary,
    getReadableErrorMessage,
    getSelectedItems,
    getSelectionIndex,
    getSquareCropRect,
    onItemFileChange,
    renderPreview,
    renderWhitePreviewState,
    selectItem,
    setStatus,
    showToast,
    state
  }) {
    const {
      buildBatchCopyText: buildBatchCopyTextFromItems,
      buildCopyText: buildCopyTextFromItem,
      buildOutputItems,
      buildPathForItem: buildPathForItemFromItem
    } = globalScope.XuwuPathUtils;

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
      return globalScope.desktopAPI.copyImagesToOutputFolder({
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
        const result = await globalScope.desktopAPI.selectOutputFolder();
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

      const result = await globalScope.desktopAPI.replaceTransparentBackground({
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
      const updatedDimensions = await globalScope.desktopAPI.replaceWithCrop({
        sourcePath: state.selectedItem.assetPath,
        cropRect: getSquareCropRect()
      });
      state.cropAdjusted = false;
      state.selectedHasTransparentFirstPixel = false;
      state.whitePreviewEnabled = false;
      onItemFileChange(state.selectedItem, updatedDimensions);
      filterLibrary(elements.searchInput.value, { preserveScroll: true });
      renderWhitePreviewState();
      renderPreview();
    }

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
          await globalScope.desktopAPI.copyText(selectedCopyText);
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
        await globalScope.desktopAPI.copyText(buildCopyText({ appendPipe }));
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

  globalScope.XuwuPathExportFeature = {
    createPathExportFeature
  };
})(window);
