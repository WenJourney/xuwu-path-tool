export function createQuickSaveFeature({
  elements,
  escapeHtml,
  fileUrlFromPath,
  getReadableErrorMessage,
  onCurrentFolderRefresh,
  showToast,
  state
}) {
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
        await onCurrentFolderRefresh();
        renderQuickFolderList();
        showToast(`已保存 ${result.savedCount} 张图片`);
      } catch (error) {
        elements.quickSaveStatus.textContent = getReadableErrorMessage(error, "保存图片失败。");
        renderQuickPendingList();
      }
    }

  return {
    closeQuickSaveModal,
    openQuickSaveModal,
    renderQuickFolderList,
    renderQuickPendingList,
    saveQuickImages
  };
}
