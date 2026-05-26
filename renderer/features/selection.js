(function initSelectionFeature(globalScope) {
  function createSelectionFeature({
    elements,
    onActionStateChange,
    onLibrarySelectionChange,
    state
  }) {
    function getSelectedItems() {
      return state.selectedOrder
        .map((id) => state.folderItems.find((item) => item.id === id))
        .filter(Boolean);
    }

    function getSelectionIndex(itemId) {
      return state.selectedOrder.indexOf(itemId);
    }

    function renderSelectionSummary() {
      elements.selectionSummary.textContent = `已选 ${state.selectedOrder.length} 个`;
    }

    function toggleItemSelection(itemId, checked) {
      if (checked && !state.selectedOrder.includes(itemId)) {
        state.selectedOrder.push(itemId);
      }
      if (!checked) {
        state.selectedOrder = state.selectedOrder.filter((id) => id !== itemId);
      }
      renderSelectionSummary();
      onActionStateChange();
      onLibrarySelectionChange();
    }

    function clearSelectedItems() {
      if (state.selectedOrder.length === 0) {
        return;
      }

      state.selectedOrder = [];
      renderSelectionSummary();
      onActionStateChange();
      onLibrarySelectionChange();
    }

    return {
      clearSelectedItems,
      getSelectedItems,
      getSelectionIndex,
      renderSelectionSummary,
      toggleItemSelection
    };
  }

  globalScope.XuwuSelectionFeature = {
    createSelectionFeature
  };
})(window);
