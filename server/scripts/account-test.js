'use strict';

// 账号与权限测试：学号必填、名册校验、一人一账号、手机号/用户名登录、登录失败冻结、管理员限制。
// 用法：node scripts/account-test.js [baseUrl]

const path = require('path');
const fs = require('fs');
const mysql = require('mysql2/promise');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const baseUrl = (process.argv[2] || 'http://127.0.0.1:3000').replace(/\/$/, '');

async function request(method, url, token, body) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(baseUrl + url, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  return { status: res.status, json: await res.json() };
}

function assert(condition, message) {
  if (!condition) throw new Error('断言失败：' + message);
  assertionCount += 1;
  console.log('  ✓ ' + message);
}

let assertionCount = 0;

async function login(identifier, password = '123456') {
  const res = await request('POST', '/api/auth/login', null, { account: identifier, password });
  if (res.json.code !== 0) throw new Error('登录失败：' + identifier + ' ' + res.json.message);
  return res.json.data;
}

async function main() {
  console.log('接口地址：' + baseUrl);
  const suffix = String(Date.now()).slice(-8);
  const username = 'qa' + suffix;
  const phone = '139' + suffix;
  const username2 = 'qb' + suffix;
  const phone2 = '138' + suffix;
  const deadlineDate = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  const deadline = `${deadlineDate.getFullYear()}-${pad(deadlineDate.getMonth() + 1)}-${pad(deadlineDate.getDate())} ${pad(deadlineDate.getHours())}:${pad(deadlineDate.getMinutes())}:00`;

  let tempUserId = null;
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASS || '',
    database: process.env.DB_NAME || 'campus_errand'
  });
  try {
    const roster = JSON.parse(
      fs.readFileSync(path.join(__dirname, '..', 'data', 'students.json'), 'utf8')
    );
    const [registered] = await conn.query('SELECT student_no FROM users WHERE student_no IS NOT NULL');
    const usedNos = new Set(registered.map((item) => String(item.student_no)));
    const testStudent = roster.find((item) => !usedNos.has(String(item.student_no)));
    if (!testStudent) throw new Error('演示名册中已经没有可用于测试的学号');

    const noStudent = await request('POST', '/api/auth/register', null, {
      username: username2,
      real_name: '无学号测试',
      phone: phone2,
      password: '123456'
    });
    assert(noStudent.status === 400, '注册时不填写学号会被拒绝');

    const notInRoster = await request('POST', '/api/auth/register', null, {
      username,
      real_name: '名册外测试用户',
      phone,
      student_no: 'NOT-IN-DEMO-ROSTER',
      password: '123456'
    });
    assert(notInRoster.status === 400 && notInRoster.json.message.includes('不在演示名册'), '学号不在演示名册中会被拒绝');

    const mismatch = await request('POST', '/api/auth/register', null, {
      username,
      real_name: '错误姓名',
      phone,
      student_no: testStudent.student_no,
      password: '123456'
    });
    assert(mismatch.status === 400 && mismatch.json.message.includes('不匹配'), '学号与真实姓名不匹配会被拒绝');

    const reg = await request('POST', '/api/auth/register', null, {
      username,
      real_name: testStudent.name,
      phone,
      student_no: testStudent.student_no,
      password: '123456'
    });
    assert(reg.json.code === 0, '演示名册中的学号与姓名一致时可以注册');
    tempUserId = reg.json.data.user.id;

    const phoneLogin = await request('POST', '/api/auth/login', null, { account: phone, password: '123456' });
    assert(phoneLogin.json.code === 0, '可以使用手机号登录');

    const nameLogin = await request('POST', '/api/auth/login', null, { account: username, password: '123456' });
    assert(nameLogin.json.code === 0, '可以使用用户名登录');

    const profile = await request('PUT', '/api/auth/profile', reg.json.data.token, {
      real_name: '学号测试用户',
      phone,
      student_no: ''
    });
    assert(profile.status === 400, '学生修改资料时学号不能为空');

    const profileMismatch = await request('PUT', '/api/auth/profile', reg.json.data.token, {
      real_name: '错误姓名',
      phone,
      student_no: testStudent.student_no
    });
    assert(profileMismatch.status === 400 && profileMismatch.json.message.includes('不匹配'), '修改资料时也会校验学号与真实姓名');

    const duplicateNo = await request('POST', '/api/auth/register', null, {
      username: username2,
      real_name: testStudent.name,
      phone: phone2,
      student_no: testStudent.student_no,
      password: '123456'
    });
    assert(duplicateNo.status === 409 && duplicateNo.json.message.includes('一个人只能注册一个账号'), '同一学号不能重复注册，一个人只能注册一个账号');

    const admin = await login('admin');
    const adminTask = {
      type_id: 1,
      title: '管理员发布任务测试',
      description: '管理员不能发布任务测试',
      pickup_location: '测试取件点',
      delivery_location: '测试送达点',
      contact_name: '测试',
      contact_phone: phone,
      reward: 1,
      deadline,
      images: []
    };
    const adminPublish = await request('POST', '/api/tasks', admin.token, adminTask);
    assert(adminPublish.status === 403, '管理员不能发布任务');

    const list = await request('GET', '/api/tasks?status=pending&page=1&page_size=1');
    if (!list.json.data.items.length) throw new Error('没有待接单任务，无法验证管理员接单限制');
    const pendingId = list.json.data.items[0].id;
    const adminAccept = await request('POST', `/api/tasks/${pendingId}/accept`, admin.token, {});
    assert(adminAccept.status === 403, '管理员不能接单');

    const adminDetail = await request('GET', `/api/tasks/${pendingId}`, admin.token);
    assert(adminDetail.json.data.permissions.can_accept === false, '管理员查看任务详情时没有接单权限');

    const fail1 = await request('POST', '/api/auth/login', null, { account: username, password: 'wrong-pass' });
    assert(fail1.status === 401 && fail1.json.message.includes('还可尝试2次'), '第1次密码错误提示剩余尝试次数');

    const fail2 = await request('POST', '/api/auth/login', null, { account: username, password: 'wrong-pass' });
    assert(fail2.status === 401 && fail2.json.message.includes('还可尝试1次'), '第2次密码错误提示剩余尝试次数');

    const fail3 = await request('POST', '/api/auth/login', null, { account: username, password: 'wrong-pass' });
    assert(fail3.status === 401 && fail3.json.message.includes('冻结15分钟'), '第3次密码错误后账号被冻结');

    const lockedLogin = await request('POST', '/api/auth/login', null, { account: username, password: '123456' });
    assert(lockedLogin.status === 423, '冻结期内即使密码正确也不能登录');

    console.log(`\n全部账号与权限测试通过（共 ${assertionCount} 项断言）。`);
  } finally {
    if (tempUserId) {
      try {
        await conn.query('DELETE FROM users WHERE id = ?', [tempUserId]);
      } finally {
        await conn.end();
      }
    } else {
      await conn.end();
    }
  }
}

main().catch((err) => {
  console.error('\n测试失败：' + err.message);
  process.exit(1);
});
