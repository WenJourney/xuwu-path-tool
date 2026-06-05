import { buildSquareCropRect } from "../shared/crop-utils.mjs";
import { getFilenameTag } from "../shared/filename-utils.mjs";
import { elements } from "./elements.js";
import { state } from "./state.js";
import { registerAppEvents } from "./app-events.js";
import {
  createStatusHelpers,
  escapeHtml,
  fileUrlFromPath,
  getReadableErrorMessage,
  isMissingImageError
} from "./ui-helpers.js";
import { createDataLoaderFeature } from "./features/data-loader.js";
import { createFolderDataFeature } from "./features/folder-data.js";
import { createImageEditorFeature } from "./features/image-editor.js";
import { createImageSelectionFeature } from "./features/image-selection.js";
import { createLibraryFeature } from "./features/library.js";
import { createPathExportFeature } from "./features/path-export.js";
import { createPreviewFeature } from "./features/preview.js";
import { createQuickSaveFeature } from "./features/quick-save.js";
import { createSelectionFeature } from "./features/selection.js";

window.addEventListener("error", (event) => {
  window.desktopAPI.writeDebugLog({
    error: {
      column: event.colno,
      filename: event.filename,
      line: event.lineno,
      message: event.message,
      stack: event.error?.stack
    },
    source: "renderer-window-error"
  }).catch(() => {});
});

window.addEventListener("unhandledrejection", (event) => {
  const reason = event.reason;
  window.desktopAPI.writeDebugLog({
    error: {
      message: reason?.message || String(reason),
      name: reason?.name,
      stack: reason?.stack
    },
    source: "renderer-unhandled-rejection"
  }).catch(() => {});
});

const { setStatus, showToast } = createStatusHelpers(elements);
let updateActionState = () => {};
let updateLibrarySelection = () => {};
let renderLibraryList = () => {};
let renderSelectionSummary = () => {};
let renderWhitePreviewState = () => {};
let renderPathPreview = () => {};
let renderPreview = () => {};
let renderPreviewHeaderInfo = () => {};
let refreshCurrentFolder = async () => {};
let setFolderData = () => {};
let getCropTransform = () => null;
const selectionFeature = createSelectionFeature({
  elements,
  onActionStateChange: () => updateActionState(),
  onLibrarySelectionChange: () => updateLibrarySelection(),
  state
});
const {
  clearSelectedItems,
  getSelectedItems,
  getSelectionIndex,
  toggleItemSelection
} = selectionFeature;
const imageEditorFeature = createImageEditorFeature({
  elements,
  getReadableErrorMessage,
  onActionStateChange: () => updateActionState(),
  onPreviewRender: () => renderPreview(),
  setStatus,
  state
});
getCropTransform = imageEditorFeature.getCropTransform;
const imageSelectionFeature = createImageSelectionFeature({
  elements,
  filterLibrary: (query) => filterLibrary(query),
  getReadableErrorMessage,
  isMissingImageError,
  onActionStateChange: () => updateActionState(),
  onFolderData: (...args) => setFolderData(...args),
  onLibrarySelectionChange: () => updateLibrarySelection(),
  onPreviewHeaderRender: () => renderPreviewHeaderInfo(),
  onPreviewRender: () => renderPreview(),
  onResetEditor: imageEditorFeature.resetEditorState,
  onWhitePreviewRender: () => renderWhitePreviewState(),
  setStatus,
  state
});
const { getOriginalContentForItem, selectItem } = imageSelectionFeature;
const libraryFeature = createLibraryFeature({
  elements,
  escapeHtml,
  fileUrlFromPath,
  getFilenameTag,
  getSelectionIndex,
  onSelectItem: selectItem,
  onToggleSelection: toggleItemSelection,
  state
});
const { filterLibrary } = libraryFeature;
renderLibraryList = libraryFeature.renderLibraryList;
updateLibrarySelection = libraryFeature.updateLibrarySelection;
const quickSaveFeature = createQuickSaveFeature({
  elements,
  escapeHtml,
  fileUrlFromPath,
  getReadableErrorMessage,
  onCurrentFolderRefresh: () => refreshCurrentFolder(),
  showToast,
  state
});
const {
  closeQuickSaveModal,
  openQuickSaveModal,
  renderQuickFolderList,
  renderQuickPendingList,
  saveQuickImages
} = quickSaveFeature;
const previewFeature = createPreviewFeature({
  buildSquareCropRect,
  elements,
  escapeHtml,
  fileUrlFromPath,
  getRenderedImageRect: imageEditorFeature.getRenderedImageRect,
  getRenderedOverlayRect: imageEditorFeature.getRenderedOverlayRect,
  getFilenameTag,
  getOriginalContentForItem,
  state
});
const {
  getSquareCropRect,
  renderPreview: renderPreviewFromFeature,
  renderPreviewHeaderInfo: renderPreviewHeaderInfoFromFeature,
  preloadSelectedPreviewImage,
  renderPreviewOriginalContent
} = previewFeature;
renderPreview = renderPreviewFromFeature;
renderPreviewHeaderInfo = renderPreviewHeaderInfoFromFeature;
renderWhitePreviewState = previewFeature.renderWhitePreviewState;
const folderDataFeature = createFolderDataFeature({
  elements,
  onActionStateChange: () => updateActionState(),
  onRenderLibrary: () => renderLibraryList(),
  onRenderSelectionSummary: () => renderSelectionSummary(),
  onRenderWhitePreview: () => renderWhitePreviewState(),
  onResetEditor: imageEditorFeature.resetEditorState,
  state
});
const { updateItemAfterFileChange } = folderDataFeature;
setFolderData = folderDataFeature.setFolderData;
renderSelectionSummary = selectionFeature.renderSelectionSummary;
const pathExportFeature = createPathExportFeature({
  clearSelectedItems,
  elements,
  filterLibrary,
  getReadableErrorMessage,
  getSelectedItems,
  getSelectionIndex,
  getCropTransform,
  normalizeCommittedCropState: imageEditorFeature.normalizeCommittedCropState,
  getSquareCropRect,
  onItemFileChange: updateItemAfterFileChange,
  preloadSelectedPreviewImage,
  renderPreview,
  renderWhitePreviewState,
  selectItem,
  setStatus,
  showToast,
  state
});
const { copyCurrentPath, selectOutputFolder } = pathExportFeature;
renderPathPreview = pathExportFeature.renderPathPreview;
updateActionState = pathExportFeature.updateActionState;
const dataLoaderFeature = createDataLoaderFeature({
  elements,
  filterLibrary,
  onFolderData: setFolderData,
  renderPreviewOriginalContent,
  setStatus,
  state
});
const {
  bootstrap,
  importContentExcel,
  refreshCurrentFolder: refreshCurrentFolderFromFeature,
  scanFolderPath,
  selectImageFolder
} = dataLoaderFeature;
refreshCurrentFolder = refreshCurrentFolderFromFeature;

registerAppEvents({
  clearSelectedItems,
  closeQuickSaveModal,
  copyCurrentPath,
  elements,
  filterLibrary,
  getReadableErrorMessage,
  importContentExcel,
  openQuickSaveModal,
  renderPathPreview,
  renderPreview,
  renderQuickFolderList,
  renderQuickPendingList,
  renderWhitePreviewState,
  saveQuickImages,
  scanFolderPath,
  selectImageFolder,
  selectOutputFolder,
  setFolderData,
  setStatus,
  state,
  toggleWhiteBackgroundOverlay: imageEditorFeature.toggleWhiteBackgroundOverlay,
  updateActionState
});

imageEditorFeature.registerEditorEvents();
bootstrap();
