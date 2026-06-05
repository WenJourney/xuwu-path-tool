const { contextBridge, ipcRenderer, webUtils } = require("electron");

function serializeForLog(value, depth = 0) {
  if (depth > 4) {
    return "[MaxDepth]";
  }

  if (value instanceof Error) {
    return serializeError(value);
  }

  if (Array.isArray(value)) {
    return value.map((item) => serializeForLog(item, depth + 1));
  }

  if (value && typeof value === "object") {
    const output = {};
    for (const [key, item] of Object.entries(value)) {
      output[key] = serializeForLog(item, depth + 1);
    }
    return output;
  }

  if (typeof value === "string" && value.length > 4000) {
    return `${value.slice(0, 4000)}...[truncated:${value.length}]`;
  }

  return value;
}

function serializeError(error) {
  return {
    code: error?.code,
    message: error?.message,
    name: error?.name,
    stack: error?.stack
  };
}

async function invokeLogged(channel, ...args) {
  try {
    return await ipcRenderer.invoke(channel, ...args);
  } catch (error) {
    if (!channel.startsWith("log:")) {
      await ipcRenderer.invoke("log:rendererError", {
        args: serializeForLog(args),
        channel,
        error: serializeError(error),
        location: "preload.invokeLogged",
        timestamp: new Date().toISOString()
      }).catch(() => {});
    }
    throw error;
  }
}

contextBridge.exposeInMainWorld("desktopAPI", {
  bootstrap: () => invokeLogged("app:bootstrap"),
  selectImageFolder: () => invokeLogged("dialog:selectImageFolder"),
  selectContentExcel: () => invokeLogged("dialog:selectContentExcel"),
  selectOutputFolder: () => invokeLogged("dialog:selectOutputFolder"),
  scanFolderPath: (folderPath) => invokeLogged("folder:scanPath", folderPath),
  getDroppedFilePath: (file) => webUtils.getPathForFile(file),
  copyText: (text) => invokeLogged("clipboard:copyText", text),
  setPathPrefix: (pathPrefix) => invokeLogged("settings:setPathPrefix", pathPrefix),
  clearFolderPath: () => invokeLogged("settings:clearFolderPath"),
  openExternalViewer: (assetPath) => invokeLogged("image:openExternalViewer", assetPath),
  probeImage: (assetPath) => invokeLogged("image:probe", assetPath),
  hasTransparentFirstPixel: (assetPath) => invokeLogged("image:hasTransparentFirstPixel", assetPath),
  replaceWithCrop: (payload) => invokeLogged("image:replaceWithCrop", payload),
  replaceTransparentBackground: (payload) => invokeLogged("image:replaceTransparentBackground", payload),
  sampleImageColor: (payload) => invokeLogged("image:sampleColor", payload),
  saveDraggedToThirdFolder: (payload) => invokeLogged("image:saveDraggedToThirdFolder", payload),
  copyImagesToOutputFolder: (payload) => invokeLogged("export:copyImagesToOutputFolder", payload),
  exportDebugLog: () => invokeLogged("log:export"),
  writeDebugLog: (payload) => invokeLogged("log:event", payload)
});
