const fs = require("fs/promises");
const { readSettings, writeSettings } = require("../services/settings-service");
const { copyImagesToOutputFolder } = require("../services/export-service");
const { appendLog } = require("../services/log-service");

function registerExportIpc({ app, clipboard, dialog, ipcMain }) {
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

  ipcMain.handle("clipboard:copyText", async (_event, text) => {
    clipboard.writeText(String(text || ""));
    return { ok: true };
  });

  ipcMain.handle("export:copyImagesToOutputFolder", async (_event, payload) => {
    try {
      const { outputFolderPath, items } = payload;
      return await copyImagesToOutputFolder(outputFolderPath, Array.isArray(items) ? items : []);
    } catch (error) {
      await appendLog(app, "main-ipc-error", {
        channel: "export:copyImagesToOutputFolder",
        error: {
          code: error?.code,
          message: error?.message,
          name: error?.name,
          stack: error?.stack
        },
        payload
      }).catch(() => {});
      throw error;
    }
  });
}

module.exports = {
  registerExportIpc
};
