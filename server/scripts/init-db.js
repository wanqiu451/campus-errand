'use strict';

// 初始化数据库：执行 sql/schema.sql 与 sql/seed.sql
// 用法：npm run init-db

const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

async function main() {
  const schemaSql = fs.readFileSync(path.join(__dirname, '..', 'sql', 'schema.sql'), 'utf8');
  const seedSql = fs.readFileSync(path.join(__dirname, '..', 'sql', 'seed.sql'), 'utf8');

  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASS || '',
    charset: 'utf8mb4',
    multipleStatements: true
  });

  try {
    console.log('正在执行 schema.sql ...');
    await conn.query(schemaSql);
    console.log('正在导入 seed.sql ...');
    await conn.query(seedSql);
    console.log('数据库初始化完成：' + (process.env.DB_NAME || 'campus_errand'));
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error('数据库初始化失败：', err.message);
  process.exit(1);
});
