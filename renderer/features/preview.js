(function initPreviewFeature(globalScope) {
  function createPreviewFeature({
    buildSquareCropRect,
    elements,
    escapeHtml,
    fileUrlFromPath,
    getFilenameTag,
    getOriginalContentForItem,
    state
  }) {
    function renderPreviewFilenameTag() {
      const filenameTag = getFilenameTag(state.selectedItem?.filename);
      elements.previewFilenameTagRow.innerHTML = filenameTag
        ? `<span class="preview-filename-tag">${escapeHtml(filenameTag)}</span>`
        : "";
      elements.previewFilenameTagRow.classList.toggle("hidden", !filenameTag);
    }

    function renderPreviewOriginalContent() {
      const originalContent = getOriginalContentForItem(state.selectedItem);
      elements.previewOriginalText.textContent = originalContent;
      elements.previewOriginalText.classList.toggle("hidden", !originalContent);
    }

    function renderPreviewHeaderInfo() {
      renderPreviewFilenameTag();
      renderPreviewOriginalContent();
    }

    function renderWhitePreviewState() {
      elements.whitePreviewButton.classList.toggle("hidden", !state.selectedHasTransparentFirstPixel);
      elements.whitePreviewButton.textContent = state.whitePreviewEnabled ? "关闭白底预览" : "预览白底图效果";
      elements.cropViewport.classList.toggle(
        "white-background-preview",
        state.selectedHasTransparentFirstPixel && state.whitePreviewEnabled
      );
    }

    function getSquareCropRect() {
      if (!state.selectedDimensions) {
        return null;
      }

      return buildSquareCropRect(state.selectedDimensions, state.cropOffset);
    }

    function getCropViewportSize() {
      const maxSize = parseFloat(window.getComputedStyle(document.documentElement).getPropertyValue("--preview-box"));
      const frameRect = elements.previewFrame.getBoundingClientRect();
      const frameStyle = window.getComputedStyle(elements.previewFrame);
      const horizontalPadding = parseFloat(frameStyle.paddingLeft) + parseFloat(frameStyle.paddingRight);
      const verticalPadding = parseFloat(frameStyle.paddingTop) + parseFloat(frameStyle.paddingBottom);
      const availableWidth = frameRect.width - horizontalPadding;
      const availableHeight = frameRect.height - verticalPadding;
      const size = Math.floor(Math.min(availableWidth, availableHeight, maxSize));

      return Math.max(1, size);
    }

    function updateCropViewportSize() {
      const viewportSize = getCropViewportSize();
      elements.cropViewport.style.width = `${viewportSize}px`;
      elements.cropViewport.style.height = `${viewportSize}px`;
      return viewportSize;
    }

    function renderPreview() {
      if (!state.selectedItem || !state.selectedDimensions) {
        return;
      }

      const { width, height } = state.selectedDimensions;
      const viewportSize = updateCropViewportSize();
      elements.previewImage.src = fileUrlFromPath(state.selectedItem.assetPath, state.selectedItem.cacheKey);
      elements.cropViewport.classList.toggle("crop-required", width !== height && !state.cropAdjusted);

      if (width === height) {
        elements.cropControlPanel.classList.add("inactive");
        elements.previewImage.style.width = `${viewportSize}px`;
        elements.previewImage.style.height = `${viewportSize}px`;
        elements.previewImage.style.left = "0px";
        elements.previewImage.style.top = "0px";
        return;
      }

      elements.cropControlPanel.classList.remove("inactive");

      if (width > height) {
        const scale = viewportSize / height;
        const renderedWidth = width * scale;
        const overflow = renderedWidth - viewportSize;
        const offsetPx = (state.cropOffset / 100) * overflow;

        elements.sliderLabel.textContent = "左右调整裁剪位置";
        elements.previewImage.style.height = `${viewportSize}px`;
        elements.previewImage.style.width = `${renderedWidth}px`;
        elements.previewImage.style.left = `${-offsetPx}px`;
        elements.previewImage.style.top = "0px";
      } else {
        const scale = viewportSize / width;
        const renderedHeight = height * scale;
        const overflow = renderedHeight - viewportSize;
        const offsetPx = (state.cropOffset / 100) * overflow;

        elements.sliderLabel.textContent = "上下调整裁剪位置";
        elements.previewImage.style.width = `${viewportSize}px`;
        elements.previewImage.style.height = `${renderedHeight}px`;
        elements.previewImage.style.left = "0px";
        elements.previewImage.style.top = `${-offsetPx}px`;
      }
    }

    return {
      getSquareCropRect,
      renderPreview,
      renderPreviewHeaderInfo,
      renderPreviewOriginalContent,
      renderWhitePreviewState
    };
  }

  globalScope.XuwuPreviewFeature = {
    createPreviewFeature
  };
})(window);
