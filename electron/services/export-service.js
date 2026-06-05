const path = require("path");
const fs = require("fs/promises");

function getOutputFilename(relativePath) {
  const filename = String(relativePath || "")
    .split(/[\\/]+/)
    .filter(Boolean)
    .pop() || "";

  if (!filename || filename === "." || filename === "..") {
    throw new Error("图片相对路径无效，无法保存。");
  }

  return filename;
}

function resolveOutputImagePath(outputFolderPath, relativePath) {
  const filename = getOutputFilename(relativePath);
  const outputRoot = path.resolve(outputFolderPath);
  const targetPath = path.resolve(outputRoot, filename);
  if (targetPath !== outputRoot && !targetPath.startsWith(`${outputRoot}${path.sep}`)) {
    throw new Error("图片保存路径超出目标文件夹。");
  }

  return targetPath;
}

async function makeFileWritable(filePath) {
  await fs.chmod(filePath, 0o666).catch((error) => {
    if (error?.code !== "ENOENT") {
      throw error;
    }
  });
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

    await makeFileWritable(targetPath);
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
  getOutputFilename,
  resolveOutputImagePath
};
