const { registerAppIpc } = require("./app-ipc");
const { registerExcelIpc } = require("./excel-ipc");
const { registerExportIpc } = require("./export-ipc");
const { registerFolderIpc } = require("./folder-ipc");
const { registerImageIpc } = require("./image-ipc");
const { registerSettingsIpc } = require("./settings-ipc");

function registerIpcHandlers(dependencies) {
  registerAppIpc(dependencies);
  registerSettingsIpc(dependencies);
  registerFolderIpc(dependencies);
  registerExcelIpc(dependencies);
  registerImageIpc(dependencies);
  registerExportIpc(dependencies);
}

module.exports = {
  registerIpcHandlers
};
