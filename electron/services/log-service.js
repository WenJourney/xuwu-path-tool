const fs = require("fs/promises");
const path = require("path");

function getLogPath(app) {
  return path.join(app.getPath("userData"), "debug-log.txt");
}

function toSafeJson(value) {
  try {
    return JSON.stringify(value, null, 2);
  } catch (error) {
    return JSON.stringify({
      serializationError: error?.message || "Unable to serialize log payload."
    }, null, 2);
  }
}

function getRuntimeSnapshot() {
  return {
    arch: process.arch,
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node,
    platform: process.platform,
    versions: process.versions
  };
}

async function appendLog(app, eventName, payload = {}) {
  const logPath = getLogPath(app);
  const entry = {
    event: eventName,
    payload,
    runtime: getRuntimeSnapshot(),
    timestamp: new Date().toISOString()
  };

  await fs.mkdir(path.dirname(logPath), { recursive: true });
  await fs.appendFile(logPath, `${toSafeJson(entry)}\n\n`, "utf8");

  return {
    logPath
  };
}

async function readLog(app) {
  const logPath = getLogPath(app);
  try {
    return await fs.readFile(logPath, "utf8");
  } catch (error) {
    if (error?.code === "ENOENT") {
      return "";
    }
    throw error;
  }
}

async function exportLog(app, targetPath) {
  await appendLog(app, "debug-log-export-requested", {
    targetPath
  });

  const content = await readLog(app);
  const header = [
    "Xuwu Path Tool Debug Log",
    `Exported At: ${new Date().toISOString()}`,
    `Platform: ${process.platform}`,
    `Arch: ${process.arch}`,
    `Electron: ${process.versions.electron}`,
    `Chrome: ${process.versions.chrome}`,
    `Node: ${process.versions.node}`,
    ""
  ].join("\n");

  await fs.writeFile(targetPath, `${header}${content}`, "utf8");

  return {
    targetPath
  };
}

module.exports = {
  appendLog,
  exportLog,
  getLogPath,
  getRuntimeSnapshot
};
