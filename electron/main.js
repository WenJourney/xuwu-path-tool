const { app, BrowserWindow, clipboard, dialog, ipcMain, protocol, shell } = require("electron");
const path = require("path");
const { registerIpcHandlers } = require("./ipc");
const {
  registerImageProtocol,
  registerImageProtocolScheme
} = require("./services/image-protocol-service");

registerImageProtocolScheme(protocol);

function getAppIconPath() {
  return path.join(app.getAppPath(), "app-assets", "ui", "app-icon.png");
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1480,
    height: 860,
    minWidth: 1400,
    minHeight: 760,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  win.loadFile(path.join(__dirname, "..", "renderer", "index.html"));
}

registerIpcHandlers({
  app,
  clipboard,
  dialog,
  ipcMain,
  shell
});

app.whenReady().then(() => {
  registerImageProtocol(protocol);

  if (process.platform === "darwin" && app.dock) {
    app.dock.setIcon(getAppIconPath());
  }

  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
