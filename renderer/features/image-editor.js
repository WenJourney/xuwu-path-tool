export function createImageEditorFeature({
  elements,
  getReadableErrorMessage,
  onActionStateChange,
  onPreviewRender,
  setStatus,
  state
}) {
  let dragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let startPanX = 0;
  let startPanY = 0;

  function resetEditorState() {
    state.cropScale = 1;
    state.cropPanX = 0;
    state.cropPanY = 0;
    state.cropBackgroundColor = "#ffffff";
    state.eyedropperActive = false;
    state.whiteBackgroundOverlayEnabled = false;
    state.cropAdjusted = false;
  }

  function normalizeCommittedCropState() {
    state.cropScale = 1;
    state.cropPanX = 0;
    state.cropPanY = 0;
    state.cropAdjusted = false;
  }

  function getOutputSize() {
    if (!state.selectedDimensions) {
      return 1;
    }

    return Math.max(1, Math.min(state.selectedDimensions.width, state.selectedDimensions.height));
  }

  function getViewportSize() {
    return Math.max(1, elements.cropViewport.getBoundingClientRect().width);
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function normalizeHexColor(value) {
    const color = String(value || "").trim();
    const normalized = color.startsWith("#") ? color : `#${color}`;
    return /^#[0-9a-f]{6}$/i.test(normalized) ? normalized.toLowerCase() : "";
  }

  function getRenderedImageRect() {
    if (!state.selectedDimensions) {
      return null;
    }

    const viewportSize = getViewportSize();
    const outputSize = getOutputSize();
    const scale = (viewportSize / outputSize) * state.cropScale;
    const width = state.selectedDimensions.width * scale;
    const height = state.selectedDimensions.height * scale;

    return {
      height,
      left: (viewportSize - width) / 2 + state.cropPanX,
      scale,
      top: (viewportSize - height) / 2 + state.cropPanY,
      width
    };
  }

  function getRenderedOverlayRect() {
    if (!state.selectedDimensions) {
      return null;
    }

    const viewportSize = getViewportSize();
    const overlaySize = Math.min(viewportSize, viewportSize * state.cropScale);
    const maxOffset = Math.max(0, viewportSize - overlaySize);

    return {
      height: overlaySize,
      left: clamp((viewportSize - overlaySize) / 2 + state.cropPanX, 0, maxOffset),
      top: clamp((viewportSize - overlaySize) / 2 + state.cropPanY, 0, maxOffset),
      width: overlaySize
    };
  }

  function getCropTransform() {
    const viewportSize = getViewportSize();
    const outputSize = getOutputSize();
    const viewportToOutputScale = outputSize / viewportSize;

    return {
      backgroundColor: state.cropBackgroundColor,
      offsetX: state.cropPanX * viewportToOutputScale,
      offsetY: state.cropPanY * viewportToOutputScale,
      outputSize,
      scale: state.cropScale
    };
  }

  function syncEditorChrome() {
    elements.cropViewport.style.backgroundColor = state.cropBackgroundColor;
    elements.backgroundColorSwatch.style.backgroundColor = state.cropBackgroundColor;
    elements.backgroundColorInput.value = state.cropBackgroundColor;
    elements.eyedropperButton.classList.toggle("active", state.eyedropperActive);
    elements.whiteBackgroundOverlayButton.classList.toggle("active", state.whiteBackgroundOverlayEnabled);
    elements.cropViewport.classList.toggle("eyedropper-active", state.eyedropperActive);
  }

  function zoomByWheel(event) {
    if (!state.selectedItem || !state.selectedDimensions) {
      return;
    }

    event.preventDefault();
    const previousScale = state.cropScale;
    const zoomFactor = event.deltaY < 0 ? 1.025 : 0.975;
    const nextScale = Math.min(4, Math.max(0.25, previousScale * zoomFactor));

    if (nextScale === previousScale) {
      return;
    }

    const viewportRect = elements.cropViewport.getBoundingClientRect();
    const pointerX = event.clientX - viewportRect.left;
    const pointerY = event.clientY - viewportRect.top;
    const center = getViewportSize() / 2;
    const ratio = nextScale / previousScale;

    state.cropPanX = pointerX - center - (pointerX - center - state.cropPanX) * ratio;
    state.cropPanY = pointerY - center - (pointerY - center - state.cropPanY) * ratio;
    state.cropScale = nextScale;
    state.cropAdjusted = true;
    onPreviewRender();
    onActionStateChange();
  }

  function startDrag(event) {
    if (!state.selectedItem || !state.selectedDimensions || state.eyedropperActive) {
      return;
    }

    event.preventDefault();
    dragging = true;
    dragStartX = event.clientX;
    dragStartY = event.clientY;
    startPanX = state.cropPanX;
    startPanY = state.cropPanY;
    elements.cropViewport.setPointerCapture(event.pointerId);
    elements.cropViewport.classList.add("dragging");
  }

  function drag(event) {
    if (!dragging) {
      return;
    }

    state.cropPanX = startPanX + event.clientX - dragStartX;
    state.cropPanY = startPanY + event.clientY - dragStartY;
    state.cropAdjusted = true;
    onPreviewRender();
    onActionStateChange();
  }

  function stopDrag(event) {
    if (!dragging) {
      return;
    }

    dragging = false;
    elements.cropViewport.releasePointerCapture(event.pointerId);
    elements.cropViewport.classList.remove("dragging");
  }

  function getEyedropperTipPoint(event) {
    return {
      clientX: event.clientX,
      clientY: event.clientY
    };
  }

  function getOriginalPointFromPointer(event) {
    const imageRect = getRenderedImageRect();
    if (!imageRect || !state.selectedDimensions) {
      return null;
    }

    const viewportRect = elements.cropViewport.getBoundingClientRect();
    const tipPoint = getEyedropperTipPoint(event);
    const x = (tipPoint.clientX - viewportRect.left - imageRect.left) / imageRect.scale;
    const y = (tipPoint.clientY - viewportRect.top - imageRect.top) / imageRect.scale;

    if (x < 0 || y < 0 || x >= state.selectedDimensions.width || y >= state.selectedDimensions.height) {
      return null;
    }

    return {
      x: Math.floor(x),
      y: Math.floor(y)
    };
  }

  async function pickBackgroundColor(event) {
    if (!state.eyedropperActive || !state.selectedItem) {
      return false;
    }

    event.preventDefault();
    event.stopPropagation();
    const point = getOriginalPointFromPointer(event);
    if (!point) {
      setStatus("请在图片区域内吸取颜色。", true);
      return true;
    }

    try {
      const result = await window.desktopAPI.sampleImageColor({
        sourcePath: state.selectedItem.assetPath,
        ...point
      });
      state.cropBackgroundColor = result.hex || "#ffffff";
      state.eyedropperActive = false;
      state.cropAdjusted = true;
      syncEditorChrome();
      onPreviewRender();
      onActionStateChange();
      setStatus("");
    } catch (error) {
      setStatus(getReadableErrorMessage(error, "吸取颜色失败。"), true);
    }

    return true;
  }

  function toggleEyedropper() {
    if (!state.selectedItem) {
      return;
    }

    state.eyedropperActive = !state.eyedropperActive;
    syncEditorChrome();
  }

  function toggleWhiteBackgroundOverlay() {
    if (!state.selectedItem) {
      return;
    }

    state.whiteBackgroundOverlayEnabled = !state.whiteBackgroundOverlayEnabled;
    syncEditorChrome();
    onPreviewRender();
  }

  function updateBackgroundColorFromInput(event) {
    const color = normalizeHexColor(event.target.value);
    if (!color) {
      return;
    }

    state.cropBackgroundColor = color;
    state.cropAdjusted = true;
    syncEditorChrome();
    onPreviewRender();
    onActionStateChange();
  }

  function registerEditorEvents() {
    elements.cropViewport.addEventListener("wheel", zoomByWheel, { passive: false });
    elements.cropViewport.addEventListener("pointerdown", async (event) => {
      if (await pickBackgroundColor(event)) {
        return;
      }
      startDrag(event);
    });
    elements.cropViewport.addEventListener("pointermove", drag);
    elements.cropViewport.addEventListener("pointerup", stopDrag);
    elements.cropViewport.addEventListener("pointercancel", stopDrag);
    elements.eyedropperButton.addEventListener("click", toggleEyedropper);
    elements.backgroundColorInput.addEventListener("input", updateBackgroundColorFromInput);
  }

  return {
    getCropTransform,
    getRenderedImageRect,
    getRenderedOverlayRect,
    normalizeCommittedCropState,
    registerEditorEvents,
    resetEditorState,
    syncEditorChrome,
    toggleWhiteBackgroundOverlay
  };
}
