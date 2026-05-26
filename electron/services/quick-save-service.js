const path = require("path");
const fs = require("fs/promises");
const { SUPPORTED_EXTENSIONS } = require("./image-constants");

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

module.exports = {
  getUniqueImagePath,
  resolveFolderPathFromRelativePath,
  saveDraggedImageToThirdFolder
};
