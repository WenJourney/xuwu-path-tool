const path = require("path");
const fs = require("fs/promises");

const DEFAULT_SETTINGS = {
  folderPath: "",
  contentExcelPath: "",
  outputFolderPath: "",
  pathPrefix: ""
};

function getSettingsPath(app) {
  return path.join(app.getPath("userData"), "settings.json");
}

async function readSettings(app) {
  try {
    const raw = await fs.readFile(getSettingsPath(app), "utf8");
    const parsed = JSON.parse(raw);
    return {
      folderPath: typeof parsed.folderPath === "string" ? parsed.folderPath : "",
      contentExcelPath: typeof parsed.contentExcelPath === "string" ? parsed.contentExcelPath : "",
      outputFolderPath: typeof parsed.outputFolderPath === "string" ? parsed.outputFolderPath : "",
      pathPrefix: typeof parsed.pathPrefix === "string" ? parsed.pathPrefix : ""
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

async function writeSettings(app, nextSettings) {
  await fs.mkdir(path.dirname(getSettingsPath(app)), { recursive: true });
  await fs.writeFile(getSettingsPath(app), JSON.stringify(nextSettings, null, 2), "utf8");
}

module.exports = {
  readSettings,
  writeSettings
};
