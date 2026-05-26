const { readSettings, writeSettings } = require("../services/settings-service");

function registerSettingsIpc({ app, ipcMain }) {
  ipcMain.handle("settings:setPathPrefix", async (_event, pathPrefix) => {
    const settings = await readSettings(app);
    const nextPathPrefix = String(pathPrefix || "").trim();
    await writeSettings(app, {
      ...settings,
      pathPrefix: nextPathPrefix
    });
    return { pathPrefix: nextPathPrefix };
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
}

module.exports = {
  registerSettingsIpc
};
