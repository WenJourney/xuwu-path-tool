const path = require("path");
const { readOriginalContentByBarcodeFromExcel } = require("../excel-utils");
const { readSettings, writeSettings } = require("../services/settings-service");

function registerExcelIpc({ app, dialog, ipcMain }) {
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
}

module.exports = {
  registerExcelIpc
};
