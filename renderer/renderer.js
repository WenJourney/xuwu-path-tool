const state = {
  folderItems: [],
  filteredItems: [],
  selectedItem: null,
  selectedDimensions: null,
  selectedOrder: [],
  selectedFolderPath: "",
  selectedFolderName: "",
  outputFolderPath: "",
  pathPrefix: "",
  originalContentByBarcode: {},
  contentExcelFileName: "",
  cropOffset: 0,
  cropAdjusted: false,
  selectedHasTransparentFirstPixel: false,
  whitePreviewEnabled: false,
  selectedQuickFolderPath: "",
  pendingQuickImages: []
};

const elements = {
  searchInput: document.getElementById("searchInput"),
  selectionSummary: document.getElementById("selectionSummary"),
  libraryList: document.getElementById("libraryList"),
  selectFolderButton: document.getElementById("selectFolderButton"),
  importContentExcelButton: document.getElementById("importContentExcelButton"),
  openQuickSaveButton: document.getElementById("openQuickSaveButton"),
  previewPanel: document.getElementById("previewPanel"),
  previewFilenameTagRow: document.getElementById("previewFilenameTagRow"),
  previewOriginalText: document.getElementById("previewOriginalText"),
  imageMeta: document.getElementById("imageMeta"),
  emptyState: document.getElementById("emptyState"),
  editorSection: document.getElementById("editorSection"),
  whitePreviewButton: document.getElementById("whitePreviewButton"),
  previewImage: document.getElementById("previewImage"),
  previewFrame: document.querySelector(".preview-frame"),
  cropViewport: document.getElementById("cropViewport"),
  cropControlPanel: document.getElementById("cropControlPanel"),
  cropSlider: document.getElementById("cropSlider"),
  sliderLabel: document.getElementById("sliderLabel"),
  pathPrefixInput: document.getElementById("pathPrefixInput"),
  selectedFolderLabel: document.getElementById("selectedFolderLabel"),
  outputFolderInput: document.getElementById("outputFolderInput"),
  selectOutputFolderButton: document.getElementById("selectOutputFolderButton"),
  pathPreviewText: document.getElementById("pathPreviewText"),
  clearFolderButton: document.getElementById("clearFolderButton"),
  clearSelectionButton: document.getElementById("clearSelectionButton"),
  copyPathButton: document.getElementById("copyPathButton"),
  copySubPathButton: document.getElementById("copySubPathButton"),
  statusMessage: document.getElementById("statusMessage"),
  toast: document.getElementById("toast"),
  quickSaveModal: document.getElementById("quickSaveModal"),
  closeQuickSaveButton: document.getElementById("closeQuickSaveButton"),
  quickFolderSearchInput: document.getElementById("quickFolderSearchInput"),
  quickFolderList: document.getElementById("quickFolderList"),
  quickPendingCount: document.getElementById("quickPendingCount"),
  quickPendingList: document.getElementById("quickPendingList"),
  quickSaveStatus: document.getElementById("quickSaveStatus"),
  saveQuickImagesButton: document.getElementById("saveQuickImagesButton")
};

let toastTimer = null;

function fileUrlFromPath(assetPath, cacheKey = "") {
  const normalized = String(assetPath || "").replace(/\\/g, "/");
  const encodedPath = normalized
    .split("/")
    .map((segment, index) => {
      if (index === 0 && /^[A-Za-z]:$/.test(segment)) {
        return segment;
      }

      return encodeURIComponent(segment);
    })
    .join("/");
  const url = `${normalized.startsWith("/") ? "file://" : "file:///"}${encodedPath}`;
  return cacheKey ? `${url}?v=${encodeURIComponent(cacheKey)}` : url;
}

function setStatus(message, isError = false) {
  elements.statusMessage.textContent = message;
  elements.statusMessage.style.color = isError ? "#a6391f" : "";
}

function showToast(message) {
  if (toastTimer) {
    window.clearTimeout(toastTimer);
  }

  elements.toast.textContent = message;
  elements.toast.classList.remove("hidden");

  toastTimer = window.setTimeout(() => {
    elements.toast.classList.add("hidden");
  }, 2200);
}

function getReadableErrorMessage(error, fallback) {
  const message = String(error?.message || fallback || "操作失败。");
  return message
    .replace(/^Error invoking remote method '[^']+': Error:\s*/i, "")
    .replace(/^Error invoking remote method '[^']+':\s*/i, "");
}

function isMissingImageError(error) {
  const message = String(error?.message || "");
  return message.includes("图片文件不存在") || message.includes("Input file is missing") || message.includes("ENOENT");
}

function sanitizePrefixInput(value) {
  return String(value || "").trim().replace(/^\/+|\/+$/g, "");
}

function buildCombinedPath() {
  if (!state.selectedItem) {
    return "";
  }

  return buildPathForItem(state.selectedItem);
}

function getOutputFolderName() {
  return String(state.outputFolderPath || "")
    .split(/[\\/]+/)
    .filter(Boolean)
    .pop() || "";
}

function getPathWithoutSourceFolder(item) {
  return String(item?.relativePath || "").split("/").slice(1).join("/");
}

function buildCopyRelativePath(item) {
  const outputFolderName = getOutputFolderName();
  const exportedRelativePath = getPathWithoutSourceFolder(item);
  return outputFolderName && exportedRelativePath ? `${outputFolderName}/${exportedRelativePath}` : item.relativePath;
}

function buildPathForItem(item) {
  const prefix = sanitizePrefixInput(elements.pathPrefixInput.value);
  const relativePath = buildCopyRelativePath(item);
  return prefix ? `${prefix}/${relativePath}` : relativePath;
}

function buildCopyText({ appendPipe = false } = {}) {
  const combinedPath = buildCombinedPath();
  return appendPipe ? `${combinedPath}|` : combinedPath;
}

function buildBatchCopyText() {
  return getSelectedItems().map(buildPathForItem).join("|");
}

function buildOutputItems(items) {
  return items.map((item) => ({
    sourcePath: item.assetPath,
    relativePath: getPathWithoutSourceFolder(item)
  }));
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

function getThirdLevelFolders() {
  const foldersByPath = new Map();

  for (const item of state.folderItems) {
    const parts = item.relativePath.split("/");
    if (parts.length < 4) {
      continue;
    }

    const folderParts = parts.slice(0, 3);
    const relativePath = folderParts.join("/");
    if (!foldersByPath.has(relativePath)) {
      foldersByPath.set(relativePath, {
        name: folderParts[2],
        secondLevelName: folderParts[1],
        relativePath
      });
    }
  }

  return [...foldersByPath.values()].sort((a, b) => a.relativePath.localeCompare(b.relativePath, "zh-CN"));
}

function getSelectionIndex(itemId) {
  return state.selectedOrder.indexOf(itemId);
}

function renderSelectionSummary() {
  elements.selectionSummary.textContent = `已选 ${state.selectedOrder.length} 个`;
}

function extractBarcodeFromFilename(filename) {
  const match = String(filename || "").match(/\d{13}/);
  return match ? match[0] : "";
}

function getOriginalContentForItem(item) {
  const barcode = extractBarcodeFromFilename(item?.filename);
  return barcode ? state.originalContentByBarcode[barcode] || "" : "";
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getFilenameTag(filename) {
  const baseName = String(filename || "").replace(/\.[^.]+$/, "");
  const lastUnderscoreIndex = baseName.lastIndexOf("_");
  if (lastUnderscoreIndex <= 0) {
    return "";
  }

  const beforeLastUnderscore = baseName.slice(0, lastUnderscoreIndex);
  const previousUnderscoreIndex = beforeLastUnderscore.lastIndexOf("_");
  return beforeLastUnderscore.slice(previousUnderscoreIndex + 1).trim();
}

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

function renderLibraryList({ preserveScroll = false } = {}) {
  const previousScrollTop = preserveScroll ? elements.libraryList.scrollTop : 0;
  elements.libraryList.innerHTML = "";

  if (!state.selectedFolderPath) {
    const empty = document.createElement("p");
    empty.className = "muted";
    empty.textContent = "请选择图片文件夹。";
    elements.libraryList.appendChild(empty);
    return;
  }

  if (state.filteredItems.length === 0) {
    const empty = document.createElement("p");
    empty.className = "muted";
    empty.textContent = "没有匹配结果。";
    elements.libraryList.appendChild(empty);
    return;
  }

  for (const item of state.filteredItems) {
    const card = document.createElement("button");
    card.type = "button";
    card.dataset.itemId = item.id;
    const selectionIndex = getSelectionIndex(item.id);
    const isChecked = selectionIndex !== -1;
    card.className = `library-card${state.selectedItem?.id === item.id ? " selected" : ""}${isChecked ? " checked" : ""}`;
    const filenameTag = getFilenameTag(item.filename);
    const filenameTagHtml = filenameTag
      ? `<div class="thumbnail-tag-row"><span class="thumbnail-filename-tag">${escapeHtml(filenameTag)}</span></div>`
      : "";

    card.innerHTML = `
      <label class="thumbnail-check" aria-label="选择图片">
        <input type="checkbox" ${isChecked ? "checked" : ""} />
        <span>${isChecked ? selectionIndex + 1 : ""}</span>
      </label>
      <img src="${fileUrlFromPath(item.thumbnailPath, item.cacheKey)}" alt="" />
      <div>
        <strong></strong>
        <span class="muted">${item.width} × ${item.height}</span>
        ${filenameTagHtml}
      </div>
    `;
    card.querySelector("img").alt = item.filename;
    card.querySelector("strong").textContent = item.filename;
    const checkbox = card.querySelector('input[type="checkbox"]');
    const checkboxLabel = card.querySelector(".thumbnail-check");
    checkboxLabel.addEventListener("click", (event) => {
      event.stopPropagation();
    });
    checkbox.addEventListener("click", (event) => {
      event.stopPropagation();
    });
    checkbox.addEventListener("change", (event) => {
      event.stopPropagation();
      toggleItemSelection(item.id, event.target.checked);
    });
    card.addEventListener("click", () => {
      selectItem(item);
    });
    elements.libraryList.appendChild(card);
  }
  elements.libraryList.scrollTop = previousScrollTop;
}

function renderQuickFolderList() {
  const query = elements.quickFolderSearchInput.value.trim().toLowerCase();
  const folders = getThirdLevelFolders().filter((folder) => {
    if (!query) {
      return true;
    }

    return (
      folder.name.toLowerCase().includes(query) ||
      folder.secondLevelName.toLowerCase().includes(query) ||
      folder.relativePath.toLowerCase().includes(query)
    );
  });

  elements.quickFolderList.innerHTML = "";
  if (!state.selectedFolderPath) {
    elements.quickFolderList.innerHTML = '<p class="muted">请先选择图片文件夹。</p>';
    return;
  }

  if (folders.length === 0) {
    elements.quickFolderList.innerHTML = '<p class="muted">没有匹配的三级文件夹。</p>';
    return;
  }

  for (const folder of folders) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `quick-folder-option${state.selectedQuickFolderPath === folder.relativePath ? " selected" : ""}`;
    button.innerHTML = `
      <strong>${escapeHtml(folder.name)}</strong>
      <span>${escapeHtml(folder.secondLevelName)}</span>
    `;
    button.addEventListener("click", () => {
      state.selectedQuickFolderPath = folder.relativePath;
      elements.quickSaveStatus.textContent = `已选择：${folder.name}`;
      renderQuickFolderList();
    });
    elements.quickFolderList.appendChild(button);
  }
}

function renderQuickPendingList() {
  elements.quickPendingCount.textContent = `${state.pendingQuickImages.length} 张`;
  elements.quickPendingList.innerHTML = "";

  if (state.pendingQuickImages.length === 0) {
    elements.quickPendingList.innerHTML = '<p class="muted">拖入一张或多张图片</p>';
    elements.saveQuickImagesButton.disabled = true;
    return;
  }

  elements.saveQuickImagesButton.disabled = false;
  state.pendingQuickImages.forEach((image, index) => {
    const card = document.createElement("div");
    card.className = "quick-pending-card";
    card.innerHTML = `
      <img src="${fileUrlFromPath(image.path)}" alt="${escapeHtml(image.name)}" />
      <span>${escapeHtml(image.name)}</span>
      <button type="button" aria-label="删除 ${escapeHtml(image.name)}">删除</button>
    `;
    card.querySelector("button").addEventListener("click", () => {
      state.pendingQuickImages.splice(index, 1);
      renderQuickPendingList();
    });
    elements.quickPendingList.appendChild(card);
  });
}

function openQuickSaveModal() {
  state.selectedQuickFolderPath = "";
  state.pendingQuickImages = [];
  elements.quickSaveStatus.textContent = "";
  elements.quickFolderSearchInput.value = "";
  renderQuickFolderList();
  renderQuickPendingList();
  elements.quickSaveModal.classList.remove("hidden");
  elements.quickFolderSearchInput.focus();
}

function closeQuickSaveModal() {
  elements.quickSaveModal.classList.add("hidden");
  elements.quickPendingList.classList.remove("drag-active");
  state.pendingQuickImages = [];
  renderQuickPendingList();
}

function updateLibrarySelection() {
  for (const card of elements.libraryList.querySelectorAll(".library-card")) {
    const selectionIndex = getSelectionIndex(card.dataset.itemId);
    const checkbox = card.querySelector('input[type="checkbox"]');
    const number = card.querySelector(".thumbnail-check span");
    card.classList.toggle("selected", card.dataset.itemId === state.selectedItem?.id);
    card.classList.toggle("checked", selectionIndex !== -1);
    if (checkbox) {
      checkbox.checked = selectionIndex !== -1;
    }
    if (number) {
      number.textContent = selectionIndex !== -1 ? String(selectionIndex + 1) : "";
    }
  }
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

function filterLibrary(query, { preserveScroll = false } = {}) {
  const normalized = query.trim().toLowerCase();
  state.filteredItems = state.folderItems.filter((item) => {
    if (!normalized) {
      return true;
    }
    return item.filename.toLowerCase().includes(normalized) || item.relativePath.toLowerCase().includes(normalized);
  });
  renderLibraryList({ preserveScroll });
}

function getSquareCropRect() {
  if (!state.selectedDimensions) {
    return null;
  }

  const { width, height } = state.selectedDimensions;
  if (width === height) {
    return {
      left: 0,
      top: 0,
      width,
      height
    };
  }

  if (width > height) {
    const maxOffset = width - height;
    return {
      left: Math.round((state.cropOffset / 100) * maxOffset),
      top: 0,
      width: height,
      height
    };
  }

  const maxOffset = height - width;
  return {
    left: 0,
    top: Math.round((state.cropOffset / 100) * maxOffset),
    width,
    height: width
  };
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

    elements.imageMeta.textContent = `${item.relativePath} / ${state.selectedDimensions.width} × ${state.selectedDimensions.height}`;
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
