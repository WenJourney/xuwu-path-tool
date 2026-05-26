const path = require("path");
const { readOriginalContentByBarcodeFromExcel } = require("../excel-utils");
const { readSettings } = require("../services/settings-service");
const { scanFolder } = require("../services/folder-service");

function registerAppIpc({ app, ipcMain }) {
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
}

module.exports = {
  registerAppIpc
};
