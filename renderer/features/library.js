(function initLibraryFeature(globalScope) {
  function createLibraryFeature({
    elements,
    escapeHtml,
    fileUrlFromPath,
    getFilenameTag,
    getSelectionIndex,
    onSelectItem,
    onToggleSelection,
    state
  }) {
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
          ? `<span class="thumbnail-filename-tag">${escapeHtml(filenameTag)}</span>`
          : "";

        card.innerHTML = `
          <label class="thumbnail-check" aria-label="选择图片">
            <input type="checkbox" ${isChecked ? "checked" : ""} />
            <span>${isChecked ? selectionIndex + 1 : ""}</span>
          </label>
          <img src="${fileUrlFromPath(item.thumbnailPath, item.cacheKey)}" alt="" />
          <div>
            <strong></strong>
            <span class="thumbnail-meta-row">
              <span class="muted">${item.width} × ${item.height}</span>
              ${filenameTagHtml}
            </span>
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
          onToggleSelection(item.id, event.target.checked);
        });
        card.addEventListener("click", () => {
          onSelectItem(item);
        });
        elements.libraryList.appendChild(card);
      }
      elements.libraryList.scrollTop = previousScrollTop;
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

    return {
      filterLibrary,
      renderLibraryList,
      updateLibrarySelection
    };
  }

  globalScope.XuwuLibraryFeature = {
    createLibraryFeature
  };
})(window);
