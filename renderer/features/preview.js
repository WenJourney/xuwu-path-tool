export function createPreviewFeature({
  buildSquareCropRect,
  elements,
  escapeHtml,
  fileUrlFromPath,
  getRenderedImageRect,
  getRenderedOverlayRect,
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

    function getSelectedPreviewSource() {
      if (!state.selectedItem) {
        return "";
      }

      return fileUrlFromPath(state.selectedItem.assetPath, state.selectedItem.cacheKey);
    }

    function waitForImageLoad(image) {
      return new Promise((resolve, reject) => {
        image.addEventListener("load", resolve, { once: true });
        image.addEventListener("error", reject, { once: true });
      });
    }

    async function preloadSelectedPreviewImage() {
      const src = getSelectedPreviewSource();
      if (!src) {
        return;
      }

      const image = new Image();
      image.src = src;

      if (image.decode) {
        try {
          await image.decode();
          return;
        } catch (_error) {
          if (image.complete && image.naturalWidth > 0) {
            return;
          }
        }
      }

      await waitForImageLoad(image);
    }

    function renderPreview() {
      if (!state.selectedItem || !state.selectedDimensions) {
        return;
      }

      const viewportSize = updateCropViewportSize();
      const imageRect = getRenderedImageRect();
      const overlayRect = getRenderedOverlayRect();
      elements.previewImage.src = getSelectedPreviewSource();
      elements.whiteBackgroundOverlayButton.classList.toggle("active", state.whiteBackgroundOverlayEnabled);
      elements.whiteBackgroundOverlayImage.classList.toggle("hidden", !state.whiteBackgroundOverlayEnabled);
      elements.cropViewport.style.backgroundColor = state.cropBackgroundColor;
      elements.backgroundColorSwatch.style.backgroundColor = state.cropBackgroundColor;
      elements.backgroundColorInput.value = state.cropBackgroundColor;
      elements.cropViewport.classList.remove("crop-required");
      elements.cropControlPanel.classList.add("inactive");
      elements.sliderLabel.textContent = "滚轮缩放，拖拽移动图片";

      if (!imageRect) {
        elements.previewImage.style.width = `${viewportSize}px`;
        elements.previewImage.style.height = `${viewportSize}px`;
        elements.previewImage.style.left = "0px";
        elements.previewImage.style.top = "0px";
        return;
      }

      elements.previewImage.style.width = `${imageRect.width}px`;
      elements.previewImage.style.height = `${imageRect.height}px`;
      elements.previewImage.style.left = `${imageRect.left}px`;
      elements.previewImage.style.top = `${imageRect.top}px`;

      if (overlayRect) {
        elements.whiteBackgroundOverlayImage.style.width = `${overlayRect.width}px`;
        elements.whiteBackgroundOverlayImage.style.height = `${overlayRect.height}px`;
        elements.whiteBackgroundOverlayImage.style.left = `${overlayRect.left}px`;
        elements.whiteBackgroundOverlayImage.style.top = `${overlayRect.top}px`;
      }
    }

  return {
    getSquareCropRect,
    preloadSelectedPreviewImage,
    renderPreview,
    renderPreviewHeaderInfo,
    renderPreviewOriginalContent,
    renderWhitePreviewState
  };
}
