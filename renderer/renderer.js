const state = {
  folderItems: [],
  filteredItems: [],
  selectedItem: null,
  selectedDimensions: null,
  selectedFolderPath: "",
  selectedFolderName: "",
  pathPrefix: "",
  hongmallBarcodes: [],
  excelFileName: "",
  cropAxis: "none",
  cropOffset: 0,
  cropAdjusted: false
};

const elements = {
  searchInput: document.getElementById("searchInput"),
  libraryList: document.getElementById("libraryList"),
  selectFolderButton: document.getElementById("selectFolderButton"),
  importExcelButton: document.getElementById("importExcelButton"),
  previewPanel: document.getElementById("previewPanel"),
  previewBadgeRow: document.getElementById("previewBadgeRow"),
  imageMeta: document.getElementById("imageMeta"),
  emptyState: document.getElementById("emptyState"),
  editorSection: document.getElementById("editorSection"),
  warningBanner: document.getElementById("warningBanner"),
  previewImage: document.getElementById("previewImage"),
  cropViewport: document.getElementById("cropViewport"),
  cropControlPanel: document.getElementById("cropControlPanel"),
  cropSlider: document.getElementById("cropSlider"),
  sliderLabel: document.getElementById("sliderLabel"),
  pathPrefixInput: document.getElementById("pathPrefixInput"),
  selectedFolderInput: document.getElementById("selectedFolderInput"),
  pathPreviewText: document.getElementById("pathPreviewText"),
  clearFolderButton: document.getElementById("clearFolderButton"),
  copyPathButton: document.getElementById("copyPathButton"),
  copySubPathButton: document.getElementById("copySubPathButton"),
  statusMessage: document.getElementById("statusMessage"),
  toast: document.getElementById("toast")
};

let toastTimer = null;

function fileUrlFromPath(assetPath, cacheKey = "") {
  const normalized = assetPath.replace(/\\/g, "/");
  const url = `file://${encodeURI(normalized)}`;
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

function sanitizePrefixInput(value) {
  return String(value || "").trim().replace(/^\/+|\/+$/g, "");
}

function buildCombinedPath() {
  if (!state.selectedItem) {
    return "";
  }

  const prefix = sanitizePrefixInput(elements.pathPrefixInput.value);
  const relativePath = state.selectedItem.relativePath;
  return prefix ? `${prefix}/${relativePath}` : relativePath;
}

function buildCopyText({ appendPipe = false } = {}) {
  const combinedPath = buildCombinedPath();
  return appendPipe ? `${combinedPath}|` : combinedPath;
}

function renderPathPreview() {
  const combinedPath = buildCombinedPath();
  elements.pathPreviewText.textContent = combinedPath || "等待选择图片";
}

function setDragActive(active) {
  elements.previewPanel.classList.toggle("drag-active", active);
  elements.emptyState.classList.toggle("drag-active", active);
}

function itemMatchesHongmallBarcode(item) {
  const filename = String(item.filename || "").toLowerCase();
  return state.hongmallBarcodes.some((barcode) => barcode && filename.includes(String(barcode).toLowerCase()));
}

function applyHongmallMatches() {
  state.folderItems = state.folderItems.map((item) => ({
    ...item,
    isHongmall: itemMatchesHongmallBarcode(item)
  }));
  state.filteredItems = state.filteredItems.map((item) => ({
    ...item,
    isHongmall: itemMatchesHongmallBarcode(item)
  }));

  if (state.selectedItem) {
    state.selectedItem = {
      ...state.selectedItem,
      isHongmall: itemMatchesHongmallBarcode(state.selectedItem)
    };
  }
}

function buildBadgeHtml(item, className) {
  const badges = [];
  if (item?.requiresReview) {
    badges.push(`<span class="${className}">需检查</span>`);
  }
  if (item?.isHongmall) {
    badges.push(`<span class="${className}">hongmall</span>`);
  }
  return badges.join("");
}

function renderPreviewBadges() {
  const badgeHtml = buildBadgeHtml(state.selectedItem, "preview-badge");
  elements.previewBadgeRow.innerHTML = badgeHtml;
  elements.previewBadgeRow.classList.toggle("hidden", !badgeHtml);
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
    card.className = `library-card${state.selectedItem?.id === item.id ? " selected" : ""}`;

    const badgeHtml = buildBadgeHtml(item, "review-badge");
    const flag = badgeHtml ? `<div class="thumbnail-badge-row">${badgeHtml}</div>` : "";
    card.innerHTML = `
      <img src="${fileUrlFromPath(item.thumbnailPath, item.cacheKey)}" alt="${item.filename}" />
      <div>
        <strong>${item.filename}</strong>
        <span class="muted">${item.width} × ${item.height}</span>
        ${flag}
      </div>
    `;
    card.addEventListener("click", () => {
      selectItem(item);
    });
    elements.libraryList.appendChild(card);
  }
  elements.libraryList.scrollTop = previousScrollTop;
}

function updateLibrarySelection() {
  for (const card of elements.libraryList.querySelectorAll(".library-card")) {
    card.classList.toggle("selected", card.dataset.itemId === state.selectedItem?.id);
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

function renderPreview() {
  if (!state.selectedItem || !state.selectedDimensions) {
    return;
  }

  const { width, height } = state.selectedDimensions;
  const viewportSize = elements.cropViewport.clientWidth || 560;
  elements.previewImage.src = fileUrlFromPath(state.selectedItem.assetPath, state.selectedItem.cacheKey);
  elements.cropViewport.classList.toggle("crop-required", width !== height && !state.cropAdjusted);

  if (width === height) {
    state.cropAxis = "none";
    elements.warningBanner.classList.add("hidden");
    elements.cropControlPanel.classList.add("hidden");
    elements.previewImage.style.width = `${viewportSize}px`;
    elements.previewImage.style.height = `${viewportSize}px`;
    elements.previewImage.style.left = "0px";
    elements.previewImage.style.top = "0px";
    return;
  }

  elements.warningBanner.classList.add("hidden");
  elements.cropControlPanel.classList.remove("hidden");

  if (width > height) {
    state.cropAxis = "x";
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
    state.cropAxis = "y";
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
  const ready = Boolean(state.selectedItem && state.selectedDimensions);
  elements.copyPathButton.disabled = !ready;
  elements.copySubPathButton.disabled = !ready;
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
  applyHongmallMatches();
  state.filteredItems = [...state.folderItems];
  state.selectedItem = null;
  state.selectedDimensions = null;
  state.cropOffset = 50;
  state.cropAdjusted = false;

  elements.selectedFolderInput.value = state.selectedFolderName || state.selectedFolderPath;
  elements.imageMeta.textContent = state.selectedFolderPath
    ? `${state.folderItems.length} 张图片`
    : "未选择图片";
  elements.emptyState.classList.remove("hidden");
  elements.editorSection.classList.add("hidden");
  elements.previewBadgeRow.classList.add("hidden");
  elements.previewBadgeRow.innerHTML = "";
  elements.searchInput.value = "";
  renderLibraryList();
  updateActionState();
}

async function selectItem(item) {
  try {
    setStatus("");
    state.selectedItem = item;
    state.cropOffset = 50;
    state.cropAdjusted = false;
    state.selectedDimensions = await window.desktopAPI.probeImage(item.assetPath);

    elements.imageMeta.textContent = `${item.relativePath} / ${state.selectedDimensions.width} × ${state.selectedDimensions.height}`;
    renderPreviewBadges();
    elements.emptyState.classList.add("hidden");
    elements.editorSection.classList.remove("hidden");
    elements.cropSlider.value = "50";
    renderPreview();
    updateActionState();
    updateLibrarySelection();
  } catch (error) {
    setStatus(error.message || "读取图片失败。", true);
  }
}

async function bootstrap() {
  try {
    const data = await window.desktopAPI.bootstrap();
    state.pathPrefix = data.config.pathPrefix || "";
    state.hongmallBarcodes = data.config.hongmallBarcodes || [];
    state.excelFileName = data.config.excelFileName || "";
    elements.pathPrefixInput.value = state.pathPrefix;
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

async function importExcel() {
  try {
    setStatus("正在读取 Excel...");
    const result = await window.desktopAPI.selectExcel();
    if (result.canceled) {
      setStatus("");
      return;
    }

    state.hongmallBarcodes = result.hongmallBarcodes || [];
    state.excelFileName = result.filename || "";
    applyHongmallMatches();
    filterLibrary(elements.searchInput.value, { preserveScroll: true });
    renderPreviewBadges();
    updateLibrarySelection();
    setStatus(`已导入 ${state.excelFileName}，匹配 ${state.hongmallBarcodes.length} 个 hongmall barcode。`);
  } catch (error) {
    setStatus(error.message || "读取 Excel 失败。", true);
  }
}

elements.searchInput.addEventListener("input", (event) => {
  filterLibrary(event.target.value);
});

elements.selectFolderButton.addEventListener("click", selectImageFolder);
elements.importExcelButton.addEventListener("click", importExcel);
elements.clearFolderButton.addEventListener("click", async () => {
  await window.desktopAPI.clearFolderPath();
  state.hongmallBarcodes = [];
  state.excelFileName = "";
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

elements.cropSlider.addEventListener("input", (event) => {
  state.cropOffset = Number(event.target.value);
  state.cropAdjusted = true;
  renderPreview();
  updateActionState();
});

elements.pathPrefixInput.addEventListener("input", async (event) => {
  state.pathPrefix = sanitizePrefixInput(event.target.value);
  renderPathPreview();
  await window.desktopAPI.setPathPrefix(state.pathPrefix);
});

async function copyCurrentPath({ appendPipe = false } = {}) {
  try {
    if (!state.selectedItem || !state.selectedDimensions) {
      return;
    }

    if (state.selectedDimensions.width !== state.selectedDimensions.height) {
      if (!state.cropAdjusted) {
        window.alert("图片需裁剪，请先移动裁剪滑块确认裁剪位置。");
        renderPreview();
        return;
      }

      elements.copyPathButton.disabled = true;
      elements.copySubPathButton.disabled = true;
      const updatedDimensions = await window.desktopAPI.replaceWithCrop({
        sourcePath: state.selectedItem.assetPath,
        cropRect: getSquareCropRect()
      });
      const cacheKey = String(Date.now());
      state.selectedDimensions = updatedDimensions;
      state.cropAdjusted = false;
      state.selectedItem.width = updatedDimensions.width;
      state.selectedItem.height = updatedDimensions.height;
      state.selectedItem.cacheKey = cacheKey;
      const itemIndex = state.folderItems.findIndex((item) => item.id === state.selectedItem.id);
      if (itemIndex !== -1) {
        state.folderItems[itemIndex] = {
          ...state.folderItems[itemIndex],
          width: updatedDimensions.width,
          height: updatedDimensions.height,
          cacheKey
        };
      }
      filterLibrary(elements.searchInput.value, { preserveScroll: true });
      renderPreview();
    }

    await window.desktopAPI.copyText(buildCopyText({ appendPipe }));
    setStatus("");
    showToast(appendPipe ? "副图路径已复制" : "路径已复制");
  } catch (error) {
    setStatus(error.message || "获取路径失败。", true);
  } finally {
    updateActionState();
  }
}

elements.copyPathButton.addEventListener("click", () => {
  copyCurrentPath();
});

elements.copySubPathButton.addEventListener("click", () => {
  copyCurrentPath({ appendPipe: true });
});

bootstrap();
