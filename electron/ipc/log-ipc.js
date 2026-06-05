const path = require("path");
const { appendLog, exportLog } = require("../services/log-service");

function getDefaultLogName() {
  const stamp = new Date()
    .toISOString()
    .replace(/[:.]/g, "-")
    .replace("T", "_")
    .slice(0, 19);
  return `xuwu-path-tool-debug-log-${stamp}.txt`;
}

function registerLogIpc({ app, dialog, ipcMain }) {
  ipcMain.handle("log:rendererError", async (_event, payload) => {
    return appendLog(app, "renderer-error", payload);
  });

  ipcMain.handle("log:event", async (_event, payload) => {
    return appendLog(app, "renderer-event", payload);
  });

  ipcMain.handle("log:export", async () => {
    const result = await dialog.showSaveDialog({
      defaultPath: path.join(app.getPath("desktop"), getDefaultLogName()),
      filters: [
        {
          extensions: ["txt"],
          name: "Text Log"
        }
      ],
      title: "导出详细日志"
    });

    if (result.canceled || !result.filePath) {
      return { canceled: true };
    }

    const exportResult = await exportLog(app, result.filePath);
    return {
      canceled: false,
      ...exportResult
    };
  });

  process.on("uncaughtException", (error) => {
    appendLog(app, "main-uncaught-exception", {
      code: error?.code,
      message: error?.message,
      name: error?.name,
      stack: error?.stack
    }).catch(() => {});
  });

  process.on("unhandledRejection", (reason) => {
    appendLog(app, "main-unhandled-rejection", {
      message: reason?.message || String(reason),
      name: reason?.name,
      stack: reason?.stack
    }).catch(() => {});
  });
}

module.exports = {
  registerLogIpc
};
