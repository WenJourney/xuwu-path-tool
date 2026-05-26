(function initFolderDataFeature(globalScope) {
  function createFolderDataFeature({
    elements,
    onActionStateChange,
    onRenderLibrary,
    onRenderSelectionSummary,
    onRenderWhitePreview,
    state
  }) {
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
      onRenderWhitePreview();
      elements.searchInput.value = "";
      onRenderLibrary();
      onRenderSelectionSummary();
      onActionStateChange();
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

    return {
      setFolderData,
      updateItemAfterFileChange
    };
  }

  globalScope.XuwuFolderDataFeature = {
    createFolderDataFeature
  };
})(window);
