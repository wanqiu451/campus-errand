'use strict';

require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const db = require('./config/db');
const { notFound, errorHandler } = require('./middlewares/error');

const authRoutes = require('./routes/auth');
const taskRoutes = require('./routes/tasks');
const orderRoutes = require('./routes/orders');
const myRoutes = require('./routes/my');
const adminRoutes = require('./routes/admin');
const taskTypeRoutes = require('./routes/taskTypes');
const uploadRoutes = require('./routes/upload');

const app = express();

app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false }));

// 上传的任务图片直接作为静态资源访问
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.get('/api/health', async (req, res, next) => {
  try {
    await db.query('SELECT 1');
    res.json({ code: 0, message: 'ok', data: { status: 'up' } });
  } catch (err) {
    next(err);
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/my', myRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/task-types', taskTypeRoutes);
app.use('/api/upload', uploadRoutes);

// 生产环境可把 client/dist 交给后端托管；开发环境用 Vite 访问
const clientDist = path.join(__dirname, '..', 'client', 'dist');
app.use(express.static(clientDist));

// 前端使用 history 路由，非接口请求统一返回 index.html
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) return next();
  return res.sendFile(path.join(clientDist, 'index.html'), (err) => {
    if (err) next(err);
  });
});

app.use('/api', notFound);
app.use(notFound);
app.use(errorHandler);

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '127.0.0.1';

if (require.main === module) {
  app.listen(PORT, HOST, () => {
    console.log(`校园快递代取与跑腿系统后端已启动：http://${HOST}:${PORT}`);
  });
}

module.exports = app;
