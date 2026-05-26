const {
  hasTransparentFirstPixel,
  probeImage,
  replaceImageWithSquareCrop,
  replaceTransparentBackgroundWithWhite
} = require("../services/image-service");
const { saveDraggedImageToThirdFolder } = require("../services/quick-save-service");

function registerImageIpc({ ipcMain, shell }) {
  ipcMain.handle("image:openExternalViewer", async (_event, assetPath) => {
    const result = await shell.openPath(String(assetPath || ""));
    if (result) {
      throw new Error(result);
    }

    return { ok: true };
  });

  ipcMain.handle("image:probe", async (_event, assetPath) => {
    return probeImage(assetPath);
  });

  ipcMain.handle("image:hasTransparentFirstPixel", async (_event, assetPath) => {
    return hasTransparentFirstPixel(assetPath);
  });

  ipcMain.handle("image:replaceWithCrop", async (_event, payload) => {
    const { sourcePath, cropRect } = payload;
    return replaceImageWithSquareCrop(sourcePath, cropRect);
  });

  ipcMain.handle("image:replaceTransparentBackground", async (_event, payload) => {
    const { sourcePath } = payload;
    return replaceTransparentBackgroundWithWhite(sourcePath);
  });

  ipcMain.handle("image:saveDraggedToThirdFolder", async (_event, payload) => {
    return saveDraggedImageToThirdFolder(payload);
  });
}

module.exports = {
  registerImageIpc
};
