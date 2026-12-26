'use strict';

// 部分 Node 版本（如 Windows 上的 Node 24）调用 fs.rmSync(..., { recursive: true })
// 时会异常退出，这里改为逐层删除文件后再删除目录，保证构建前能稳定清理 dist。
const fs = require('fs');
const path = require('path');

const distDir = path.resolve(__dirname, '..', 'dist');

function removeDir(target) {
  if (!fs.existsSync(target)) return;
  for (const entry of fs.readdirSync(target, { withFileTypes: true })) {
    const fullPath = path.join(target, entry.name);
    if (entry.isDirectory()) removeDir(fullPath);
    else fs.unlinkSync(fullPath);
  }
  fs.rmdirSync(target);
}

removeDir(distDir);
