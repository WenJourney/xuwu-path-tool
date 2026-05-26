(function initState(globalScope) {
  globalScope.XuwuState = {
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
})(window);
