import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  plugins: [vue()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    proxy: {
      '/api': 'http://127.0.0.1:3000',
      '/uploads': 'http://127.0.0.1:3000'
    }
  },
  build: {
    outDir: 'dist',
    target: 'es2018',
    // 保留 top/right/bottom/left 等旧浏览器可识别的定位写法，
    // 避免 CSS 压缩器将其合并为 inset 后导致 Chrome 81 等旧内核弹窗错位。
    cssTarget: 'chrome81',
    // dist 目录由 scripts/clean-dist.cjs 在构建前清理，
    // 避免部分 Node 版本在 Windows 上递归删除目录时异常退出。
    emptyOutDir: false
  }
});
