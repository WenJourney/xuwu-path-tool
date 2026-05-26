const { readSettings } = require("../services/settings-service");
const { scanAndRememberFolder } = require("../services/folder-service");

function toFolderPayload(folderData) {
  return {
    folderPath: folderData.folderPath,
    folderName: folderData.folderName,
    items: folderData.items
  };
}

function registerFolderIpc({ app, dialog, ipcMain }) {
  ipcMain.handle("dialog:selectImageFolder", async () => {
    const settings = await readSettings(app);
    const result = await dialog.showOpenDialog({
      properties: ["openDirectory"],
      defaultPath: settings.folderPath || undefined
    });

    if (result.canceled || result.filePaths.length === 0) {
      return { canceled: true };
    }

    const folderData = await scanAndRememberFolder(app, result.filePaths[0]);

    return {
      canceled: false,
      ...toFolderPayload(folderData)
    };
  });

  ipcMain.handle("folder:scanPath", async (_event, folderPath) => {
    const folderData = await scanAndRememberFolder(app, folderPath);
    return toFolderPayload(folderData);
  });
}

module.exports = {
  registerFolderIpc
};
