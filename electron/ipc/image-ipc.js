const {
  hasTransparentFirstPixel,
  probeImage,
  replaceImageWithEditorCrop,
  replaceImageWithSquareCrop,
  replaceTransparentBackgroundWithWhite,
  sampleImageColor
} = require("../services/image-service");
const { saveDraggedImageToThirdFolder } = require("../services/quick-save-service");
const { appendLog } = require("../services/log-service");

async function logImageIpcError(app, channel, payload, error) {
  await appendLog(app, "main-ipc-error", {
    channel,
    error: {
      code: error?.code,
      message: error?.message,
      name: error?.name,
      stack: error?.stack
    },
    payload
  }).catch(() => {});
}

function registerImageIpc({ app, ipcMain, shell }) {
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
    try {
      const { cropTransform, sourcePath, cropRect } = payload;
      if (cropTransform) {
        return await replaceImageWithEditorCrop(sourcePath, cropTransform);
      }
      return await replaceImageWithSquareCrop(sourcePath, cropRect);
    } catch (error) {
      await logImageIpcError(app, "image:replaceWithCrop", payload, error);
      throw error;
    }
  });

  ipcMain.handle("image:sampleColor", async (_event, payload) => {
    const { sourcePath, x, y } = payload;
    return sampleImageColor(sourcePath, { x, y });
  });

  ipcMain.handle("image:replaceTransparentBackground", async (_event, payload) => {
    try {
      const { sourcePath } = payload;
      return await replaceTransparentBackgroundWithWhite(sourcePath);
    } catch (error) {
      await logImageIpcError(app, "image:replaceTransparentBackground", payload, error);
      throw error;
    }
  });

  ipcMain.handle("image:saveDraggedToThirdFolder", async (_event, payload) => {
    return saveDraggedImageToThirdFolder(payload);
  });
}

module.exports = {
  registerImageIpc
};
