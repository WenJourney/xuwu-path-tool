const path = require("path");
const fs = require("fs/promises");
const { readOriginalContentByBarcodeFromExcel } = require("./excel-utils");
const { readSettings, writeSettings } = require("./services/settings-service");
const { scanAndRememberFolder, scanFolder } = require("./services/folder-service");
const {
  hasTransparentFirstPixel,
  probeImage,
  replaceImageWithSquareCrop,
  replaceTransparentBackgroundWithWhite
} = require("./services/image-service");
const { copyImagesToOutputFolder } = require("./services/export-service");
const { saveDraggedImageToThirdFolder } = require("./services/quick-save-service");

function registerIpcHandlers({ app, clipboard, dialog, ipcMain, shell }) {
  ipcMain.handle("app:bootstrap", async () => {
    const settings = await readSettings(app);
    let folderData = {
      folderPath: settings.folderPath,
      folderName: settings.folderPath ? path.basename(settings.folderPath) : "",
      items: []
    };

    try {
      folderData = await scanFolder(settings.folderPath);
    } catch {
      folderData.folderPath = "";
      folderData.folderName = "";
    }

    let originalContentByBarcode = {};
    let contentExcelFileName = "";
    if (settings.contentExcelPath) {
      try {
        originalContentByBarcode = readOriginalContentByBarcodeFromExcel(settings.contentExcelPath);
        contentExcelFileName = path.basename(settings.contentExcelPath);
      } catch {
        originalContentByBarcode = {};
        contentExcelFileName = "";
      }
    }

    return {
      config: {
        folderPath: folderData.folderPath,
        folderName: folderData.folderName,
        pathPrefix: settings.pathPrefix,
        outputFolderPath: settings.outputFolderPath,
        contentExcelFileName,
        originalContentByBarcode
      },
      folderItems: folderData.items
    };
  });

  ipcMain.handle("settings:setPathPrefix", async (_event, pathPrefix) => {
    const settings = await readSettings(app);
    const nextPathPrefix = String(pathPrefix || "").trim();
    await writeSettings(app, {
      ...settings,
      pathPrefix: nextPathPrefix
    });
    return { pathPrefix: nextPathPrefix };
  });

  ipcMain.handle("dialog:selectOutputFolder", async () => {
    const settings = await readSettings(app);
    const result = await dialog.showOpenDialog({
      properties: ["openDirectory", "createDirectory"],
      defaultPath: settings.outputFolderPath || settings.folderPath || undefined
    });

    if (result.canceled || result.filePaths.length === 0) {
      return { canceled: true };
    }

    const outputFolderPath = result.filePaths[0];
    const stats = await fs.stat(outputFolderPath);
    if (!stats.isDirectory()) {
      throw new Error("请选择一个导出文件夹。");
    }

    await writeSettings(app, {
      ...settings,
      outputFolderPath
    });

    return {
      canceled: false,
      outputFolderPath
    };
  });

  ipcMain.handle("settings:clearFolderPath", async () => {
    const settings = await readSettings(app);
    await writeSettings(app, {
      ...settings,
      folderPath: "",
      contentExcelPath: ""
    });
    return { ok: true };
  });

  ipcMain.handle("clipboard:copyText", async (_event, text) => {
    clipboard.writeText(String(text || ""));
    return { ok: true };
  });

  ipcMain.handle("image:openExternalViewer", async (_event, assetPath) => {
    const result = await shell.openPath(String(assetPath || ""));
    if (result) {
      throw new Error(result);
    }

    return { ok: true };
  });

  ipcMain.handle("dialog:selectImageFolder", async () => {
    const settings = await readSettings(app);
    const result = await dialog.showOpenDialog({
      properties: ["openDirectory"],
      defaultPath: settings.folderPath || undefined
    });

    if (result.canceled || result.filePaths.length === 0) {
      return { canceled: true };
    }

    const folderPath = result.filePaths[0];
    const folderData = await scanAndRememberFolder(app, folderPath);

    return {
      canceled: false,
      folderPath: folderData.folderPath,
      folderName: folderData.folderName,
      items: folderData.items
    };
  });

  ipcMain.handle("dialog:selectContentExcel", async () => {
    const result = await dialog.showOpenDialog({
      properties: ["openFile"],
      filters: [
        {
          name: "Excel",
          extensions: ["xlsx"]
        }
      ]
    });

    if (result.canceled || result.filePaths.length === 0) {
      return { canceled: true };
    }

    const contentExcelPath = result.filePaths[0];
    const originalContentByBarcode = readOriginalContentByBarcodeFromExcel(contentExcelPath);
    const settings = await readSettings(app);
    await writeSettings(app, {
      ...settings,
      contentExcelPath
    });
    return {
      canceled: false,
      contentExcelPath,
      filename: path.basename(contentExcelPath),
      originalContentByBarcode
    };
  });

  ipcMain.handle("folder:scanPath", async (_event, folderPath) => {
    const folderData = await scanAndRememberFolder(app, folderPath);
    return {
      folderPath: folderData.folderPath,
      folderName: folderData.folderName,
      items: folderData.items
    };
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

  ipcMain.handle("export:copyImagesToOutputFolder", async (_event, payload) => {
    const { outputFolderPath, items } = payload;
    return copyImagesToOutputFolder(outputFolderPath, Array.isArray(items) ? items : []);
  });

  ipcMain.handle("image:saveDraggedToThirdFolder", async (_event, payload) => {
    return saveDraggedImageToThirdFolder(payload);
  });
}

module.exports = {
  registerIpcHandlers
};
