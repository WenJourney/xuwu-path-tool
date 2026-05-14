const { contextBridge, ipcRenderer, webUtils } = require("electron");

contextBridge.exposeInMainWorld("desktopAPI", {
  bootstrap: () => ipcRenderer.invoke("app:bootstrap"),
  selectImageFolder: () => ipcRenderer.invoke("dialog:selectImageFolder"),
  selectExcel: () => ipcRenderer.invoke("dialog:selectExcel"),
  selectContentExcel: () => ipcRenderer.invoke("dialog:selectContentExcel"),
  scanFolderPath: (folderPath) => ipcRenderer.invoke("folder:scanPath", folderPath),
  getDroppedFilePath: (file) => webUtils.getPathForFile(file),
  copyText: (text) => ipcRenderer.invoke("clipboard:copyText", text),
  setPathPrefix: (pathPrefix) => ipcRenderer.invoke("settings:setPathPrefix", pathPrefix),
  clearFolderPath: () => ipcRenderer.invoke("settings:clearFolderPath"),
  probeImage: (assetPath) => ipcRenderer.invoke("image:probe", assetPath),
  hasTransparentFirstPixel: (assetPath) => ipcRenderer.invoke("image:hasTransparentFirstPixel", assetPath),
  replaceWithCrop: (payload) => ipcRenderer.invoke("image:replaceWithCrop", payload),
  replaceTransparentBackground: (payload) => ipcRenderer.invoke("image:replaceTransparentBackground", payload)
});
