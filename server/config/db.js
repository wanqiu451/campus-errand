'use strict';

const mysql = require('mysql2/promise');
require('dotenv').config();

// 连接池：所有业务查询都通过连接池执行，避免每次请求重新建立连接。
const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASS || '',
  database: process.env.DB_NAME || 'campus_errand',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8mb4',
  // 日期字段以字符串返回，前端无需再做时区换算
  dateStrings: true
});

module.exports = pool;
