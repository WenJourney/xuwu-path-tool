const path = require("path");
const fs = require("fs/promises");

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

module.exports = {
  copyImagesToOutputFolder,
  resolveOutputImagePath
};
