const { contextBridge, ipcRenderer, webUtils } = require("electron");

contextBridge.exposeInMainWorld("desktopAPI", {
  bootstrap: () => ipcRenderer.invoke("app:bootstrap"),
  selectImageFolder: () => ipcRenderer.invoke("dialog:selectImageFolder"),
  selectContentExcel: () => ipcRenderer.invoke("dialog:selectContentExcel"),
  selectOutputFolder: () => ipcRenderer.invoke("dialog:selectOutputFolder"),
  scanFolderPath: (folderPath) => ipcRenderer.invoke("folder:scanPath", folderPath),
  getDroppedFilePath: (file) => webUtils.getPathForFile(file),
  copyText: (text) => ipcRenderer.invoke("clipboard:copyText", text),
  setPathPrefix: (pathPrefix) => ipcRenderer.invoke("settings:setPathPrefix", pathPrefix),
  clearFolderPath: () => ipcRenderer.invoke("settings:clearFolderPath"),
  openExternalViewer: (assetPath) => ipcRenderer.invoke("image:openExternalViewer", assetPath),
  probeImage: (assetPath) => ipcRenderer.invoke("image:probe", assetPath),
  hasTransparentFirstPixel: (assetPath) => ipcRenderer.invoke("image:hasTransparentFirstPixel", assetPath),
  replaceWithCrop: (payload) => ipcRenderer.invoke("image:replaceWithCrop", payload),
  replaceTransparentBackground: (payload) => ipcRenderer.invoke("image:replaceTransparentBackground", payload),
  saveDraggedToThirdFolder: (payload) => ipcRenderer.invoke("image:saveDraggedToThirdFolder", payload),
  copyImagesToOutputFolder: (payload) => ipcRenderer.invoke("export:copyImagesToOutputFolder", payload)
});
