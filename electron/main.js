const { app, BrowserWindow, clipboard, dialog, ipcMain, shell } = require("electron");
const path = require("path");
const fs = require("fs/promises");
const sharp = require("sharp");
const { readOriginalContentByBarcodeFromExcel } = require("./excel-utils");
const { resolveSquareCropRect } = require("./export-utils");

const SUPPORTED_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".tif", ".tiff"]);

function getAppIconPath() {
  return path.join(app.getAppPath(), "app-assets", "ui", "app-icon.png");
}

function getSettingsPath() {
  return path.join(app.getPath("userData"), "settings.json");
}

async function readSettings() {
  try {
    const raw = await fs.readFile(getSettingsPath(), "utf8");
    const parsed = JSON.parse(raw);
    return {
      folderPath: typeof parsed.folderPath === "string" ? parsed.folderPath : "",
      contentExcelPath: typeof parsed.contentExcelPath === "string" ? parsed.contentExcelPath : "",
      outputFolderPath: typeof parsed.outputFolderPath === "string" ? parsed.outputFolderPath : "",
      pathPrefix: typeof parsed.pathPrefix === "string" ? parsed.pathPrefix : ""
    };
  } catch {
    return {
      folderPath: "",
      contentExcelPath: "",
      outputFolderPath: "",
      pathPrefix: ""
    };
  }
}

async function writeSettings(nextSettings) {
  await fs.mkdir(path.dirname(getSettingsPath()), { recursive: true });
  await fs.writeFile(getSettingsPath(), JSON.stringify(nextSettings, null, 2), "utf8");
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

function toDisplayPath(filePath) {
  return filePath.split(path.sep).join("/");
}

function resolveOutputImagePath(outputFolderPath, relativePath) {
  const parts = String(relativePath || "")
    .split("/")
    .filter(Boolean);

  if (parts.length === 0 || parts.some((part) => part === "." || part === ".." || path.isAbsolute(part))) {
    throw new Error("图片相对路径无效，无法保存。");
  }

  const outputRoot = path.resolve(outputFolderPath);
  const targetPath = path.resolve(outputRoot, ...parts);
  if (targetPath !== outputRoot && !targetPath.startsWith(`${outputRoot}${path.sep}`)) {
    throw new Error("图片保存路径超出目标文件夹。");
  }

  return targetPath;
}

function resolveFolderPathFromRelativePath(rootFolderPath, relativeFolderPath) {
  const parts = String(relativeFolderPath || "")
    .split("/")
    .filter(Boolean);

  if (parts.length < 3 || parts.some((part) => part === "." || part === ".." || path.isAbsolute(part))) {
    throw new Error("请选择一个有效的三级文件夹。");
  }

  const rootPath = path.resolve(rootFolderPath);
  const targetPath = path.resolve(rootPath, ...parts.slice(1));
  if (targetPath !== rootPath && !targetPath.startsWith(`${rootPath}${path.sep}`)) {
    throw new Error("目标文件夹超出当前图片文件夹。");
  }

  return targetPath;
}

async function getExistingFileNameStems(targetFolderPath) {
  const entries = await fs.readdir(targetFolderPath, { withFileTypes: true });
  return new Set(
    entries
      .filter((entry) => entry.isFile())
      .map((entry) => path.parse(entry.name).name)
  );
}

async function getUniqueImagePath(targetFolderPath, folderName, extension, reservedStems = new Set()) {
  const cleanExtension = extension.toLowerCase();
  const existingStems = await getExistingFileNameStems(targetFolderPath);
  let index = 0;

  while (true) {
    const suffix = index === 0 ? "" : `_${index}`;
    const candidateStem = `${folderName}${suffix}`;
    if (!existingStems.has(candidateStem) && !reservedStems.has(candidateStem)) {
      reservedStems.add(candidateStem);
      return path.join(targetFolderPath, `${candidateStem}${cleanExtension}`);
    }
    index += 1;
  }
}

async function walkImages(rootPath, currentPath = rootPath) {
  const entries = await fs.readdir(currentPath, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const entryPath = path.join(currentPath, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walkImages(rootPath, entryPath)));
      continue;
    }

    if (entry.isFile() && SUPPORTED_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
      files.push(entryPath);
    }
  }

  return files;
}

async function scanFolder(folderPath) {
  if (!folderPath) {
    return {
      folderPath: "",
      folderName: "",
      items: []
    };
  }

  const folderName = path.basename(folderPath);
  const files = await walkImages(folderPath);
  const items = [];

  for (const filePath of files) {
    try {
      const metadata = await sharp(filePath).metadata();
      if (!metadata.width || !metadata.height) {
        continue;
      }

      const relativePath = toDisplayPath(path.join(folderName, path.relative(folderPath, filePath)));
      const filename = path.basename(filePath);
      items.push({
        id: relativePath,
        filename,
        width: metadata.width,
        height: metadata.height,
        assetPath: filePath,
        thumbnailPath: filePath,
        relativePath
      });
    } catch {
      // Ignore files that look like images by extension but cannot be decoded.
    }
  }

  items.sort((a, b) => a.relativePath.localeCompare(b.relativePath, "zh-CN"));
  return {
    folderPath,
    folderName,
    items
  };
}

async function scanAndRememberFolder(folderPath) {
  const stats = await fs.stat(folderPath);
  if (!stats.isDirectory()) {
    throw new Error("请选择一个图片文件夹。");
  }

  const settings = await readSettings();
  const folderData = await scanFolder(folderPath);
  await writeSettings({
    ...settings,
    folderPath
  });

  return {
    folderPath: folderData.folderPath,
    folderName: folderData.folderName,
    items: folderData.items
  };
}

function getSharpWriter(pipeline, extension) {
  if (extension === ".png") {
    return pipeline.png({
      compressionLevel: 9,
      adaptiveFiltering: true,
      palette: false
    });
  }

  if (extension === ".webp") {
    return pipeline.webp({
      quality: 95,
      lossless: false,
      smartSubsample: true
    });
  }

  if (extension === ".tif" || extension === ".tiff") {
    return pipeline.tiff({
      quality: 95,
      compression: "lzw"
    });
  }

  return pipeline.jpeg({
    quality: 95,
    mozjpeg: true,
    chromaSubsampling: "4:4:4"
  });
}

function wait(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function replaceFileWithRetry(tempPath, targetPath) {
  const retryDelays = [0, 80, 180, 360, 700];
  let lastError = null;

  for (const delay of retryDelays) {
    if (delay > 0) {
      await wait(delay);
    }

    try {
      await fs.rename(tempPath, targetPath);
      return;
    } catch (error) {
      lastError = error;
      if (!["EACCES", "EPERM", "EBUSY"].includes(error.code)) {
        throw error;
      }
    }
  }

  try {
    await fs.copyFile(tempPath, targetPath);
    await fs.unlink(tempPath);
    return;
  } catch (error) {
    lastError = error;
  }

  throw new Error(`无法覆盖原图，可能图片正在被占用或文件夹没有写入权限：${lastError?.message || "未知错误"}`);
}

async function replaceImageWithSquareCrop(sourcePath, cropRect) {
  const metadata = await sharp(sourcePath).metadata();
  if (!metadata.width || !metadata.height) {
    throw new Error("无法读取原图尺寸。");
  }

  const squareCropRect = resolveSquareCropRect(metadata, cropRect);
  const extension = path.extname(sourcePath).toLowerCase();
  const tempPath = path.join(
    path.dirname(sourcePath),
    `.${path.basename(sourcePath)}.${Date.now()}.tmp${extension || ".jpg"}`
  );

  const pipeline = sharp(sourcePath)
    .flatten({
      background: "#ffffff"
    })
    .extract({
      left: squareCropRect.left,
      top: squareCropRect.top,
      width: squareCropRect.width,
      height: squareCropRect.height
    });

  await getSharpWriter(pipeline, extension).toFile(tempPath);
  await replaceFileWithRetry(tempPath, sourcePath);

  return {
    width: squareCropRect.width,
    height: squareCropRect.height
  };
}

async function hasTransparentFirstPixel(sourcePath) {
  const firstPixel = await sharp(sourcePath)
    .ensureAlpha()
    .extract({
      left: 0,
      top: 0,
      width: 1,
      height: 1
    })
    .raw()
    .toBuffer();

  return firstPixel.length >= 4 && firstPixel[3] < 255;
}

async function replaceTransparentBackgroundWithWhite(sourcePath) {
  const metadata = await sharp(sourcePath).metadata();
  if (!metadata.width || !metadata.height) {
    throw new Error("无法读取原图尺寸。");
  }

  if (!(await hasTransparentFirstPixel(sourcePath))) {
    return {
      width: metadata.width,
      height: metadata.height,
      changed: false
    };
  }

  const extension = path.extname(sourcePath).toLowerCase();
  const tempPath = path.join(
    path.dirname(sourcePath),
    `.${path.basename(sourcePath)}.${Date.now()}.tmp${extension || ".jpg"}`
  );
  const pipeline = sharp(sourcePath).flatten({
    background: "#ffffff"
  });

  await getSharpWriter(pipeline, extension).toFile(tempPath);
  await replaceFileWithRetry(tempPath, sourcePath);

  return {
    width: metadata.width,
    height: metadata.height,
    changed: true
  };
}

async function copyImagesToOutputFolder(outputFolderPath, items) {
  const stats = await fs.stat(outputFolderPath);
  if (!stats.isDirectory()) {
    throw new Error("请选择一个有效的导出文件夹。");
  }

  let savedCount = 0;
  for (const item of items) {
    const sourcePath = item?.sourcePath;
    const relativePath = item?.relativePath;
    if (!sourcePath || !relativePath) {
      continue;
    }

    const targetPath = resolveOutputImagePath(outputFolderPath, relativePath);
    if (path.resolve(sourcePath) === targetPath) {
      continue;
    }

    await fs.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.copyFile(sourcePath, targetPath);
    savedCount += 1;
  }

  return {
    savedCount,
    outputFolderPath
  };
}

async function saveDraggedImageToThirdFolder(payload) {
  const sourcePaths = Array.isArray(payload?.sourcePaths) ? payload.sourcePaths : [payload?.sourcePath].filter(Boolean);
  const rootFolderPath = payload?.rootFolderPath;
  const targetRelativeFolderPath = payload?.targetRelativeFolderPath;

  if (sourcePaths.length === 0) {
    throw new Error("请先拖入图片。");
  }

  const targetFolderPath = resolveFolderPathFromRelativePath(rootFolderPath, targetRelativeFolderPath);
  const folderName = path.basename(targetFolderPath);
  const reservedStems = new Set();
  const savedItems = [];

  for (const sourcePath of sourcePaths) {
    const extension = path.extname(sourcePath || "").toLowerCase();
    if (!sourcePath || !SUPPORTED_EXTENSIONS.has(extension)) {
      throw new Error("请拖入 jpg、png、webp 或 tiff 图片。");
    }

    const sourceStats = await fs.stat(sourcePath);
    if (!sourceStats.isFile()) {
      throw new Error("请拖入图片文件。");
    }

    const targetPath = await getUniqueImagePath(targetFolderPath, folderName, extension, reservedStems);
    await fs.copyFile(sourcePath, targetPath);
    savedItems.push({
      targetPath,
      filename: path.basename(targetPath)
    });
  }

  return {
    savedItems,
    savedCount: savedItems.length
  };
}

ipcMain.handle("app:bootstrap", async () => {
  const settings = await readSettings();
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

ipcMain.handle("settings:setPathPrefix", async (_event, pathPrefix) => {
  const settings = await readSettings();
  const nextPathPrefix = String(pathPrefix || "").trim();
  await writeSettings({
    ...settings,
    pathPrefix: nextPathPrefix
  });
  return { pathPrefix: nextPathPrefix };
});

ipcMain.handle("dialog:selectOutputFolder", async () => {
  const settings = await readSettings();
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

  await writeSettings({
    ...settings,
    outputFolderPath
  });

  return {
    canceled: false,
    outputFolderPath
  };
});

ipcMain.handle("settings:clearFolderPath", async () => {
  const settings = await readSettings();
  await writeSettings({
    ...settings,
    folderPath: "",
    contentExcelPath: ""
  });
  return { ok: true };
});

ipcMain.handle("clipboard:copyText", async (_event, text) => {
  clipboard.writeText(String(text || ""));
  return { ok: true };
});

ipcMain.handle("image:openExternalViewer", async (_event, assetPath) => {
  const result = await shell.openPath(String(assetPath || ""));
  if (result) {
    throw new Error(result);
  }

  return { ok: true };
});

ipcMain.handle("dialog:selectImageFolder", async () => {
  const settings = await readSettings();
  const result = await dialog.showOpenDialog({
    properties: ["openDirectory"],
    defaultPath: settings.folderPath || undefined
  });

  if (result.canceled || result.filePaths.length === 0) {
    return { canceled: true };
  }

  const folderPath = result.filePaths[0];
  const folderData = await scanAndRememberFolder(folderPath);

  return {
    canceled: false,
    folderPath: folderData.folderPath,
    folderName: folderData.folderName,
    items: folderData.items
  };
});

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
  const settings = await readSettings();
  await writeSettings({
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

ipcMain.handle("folder:scanPath", async (_event, folderPath) => {
  const folderData = await scanAndRememberFolder(folderPath);
  return {
    folderPath: folderData.folderPath,
    folderName: folderData.folderName,
    items: folderData.items
  };
});

ipcMain.handle("image:probe", async (_event, assetPath) => {
  const metadata = await sharp(assetPath).metadata();
  if (!metadata.width || !metadata.height) {
    throw new Error("无法读取图片尺寸。");
  }
  return {
    width: metadata.width,
    height: metadata.height
  };
});

ipcMain.handle("image:hasTransparentFirstPixel", async (_event, assetPath) => {
  return hasTransparentFirstPixel(assetPath);
});

ipcMain.handle("image:replaceWithCrop", async (_event, payload) => {
  const { sourcePath, cropRect } = payload;
  return replaceImageWithSquareCrop(sourcePath, cropRect);
});

ipcMain.handle("image:replaceTransparentBackground", async (_event, payload) => {
  const { sourcePath } = payload;
  return replaceTransparentBackgroundWithWhite(sourcePath);
});

ipcMain.handle("export:copyImagesToOutputFolder", async (_event, payload) => {
  const { outputFolderPath, items } = payload;
  return copyImagesToOutputFolder(outputFolderPath, Array.isArray(items) ? items : []);
});

ipcMain.handle("image:saveDraggedToThirdFolder", async (_event, payload) => {
  return saveDraggedImageToThirdFolder(payload);
});

app.whenReady().then(() => {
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
