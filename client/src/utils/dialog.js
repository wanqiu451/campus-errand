import { ElMessageBox } from 'element-plus';

// ElMessageBox 在点击事件处理函数中同步打开时，可能被当前点击事件立即关闭；
// 推迟到下一个事件循环再打开，确保确认框和输入框稳定显示。
function deferOpen(factory) {
  return new Promise((resolve, reject) => {
    window.setTimeout(() => {
      factory().then(resolve, reject);
    }, 0);
  });
}

export function confirmDialog(message, title, options) {
  return deferOpen(() => ElMessageBox.confirm(message, title, options));
}

export function promptDialog(message, title, options) {
  return deferOpen(() => ElMessageBox.prompt(message, title, options));
}
