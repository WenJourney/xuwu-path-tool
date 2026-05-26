const path = require("path");
const fs = require("fs/promises");
const sharp = require("sharp");
const { SUPPORTED_EXTENSIONS } = require("./image-constants");
const { readSettings, writeSettings } = require("./settings-service");

function toDisplayPath(filePath) {
  return filePath.split(path.sep).join("/");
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

async function scanAndRememberFolder(app, folderPath) {
  const stats = await fs.stat(folderPath);
  if (!stats.isDirectory()) {
    throw new Error("请选择一个图片文件夹。");
  }

  const settings = await readSettings(app);
  const folderData = await scanFolder(folderPath);
  await writeSettings(app, {
    ...settings,
    folderPath
  });

  return {
    folderPath: folderData.folderPath,
    folderName: folderData.folderName,
    items: folderData.items
  };
}

module.exports = {
  scanAndRememberFolder,
  scanFolder,
  toDisplayPath,
  walkImages
};
