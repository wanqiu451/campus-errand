'use strict';

const fs = require('fs');
const path = require('path');

const ROSTER_PATH = path.join(__dirname, '..', 'data', 'students.json');

function normalizeStudentNo(value) {
  return String(value || '').replace(/\s+/g, '').trim();
}

function normalizeName(value) {
  return String(value || '').replace(/\s+/g, '').trim();
}

let roster = [];
try {
  const data = JSON.parse(fs.readFileSync(ROSTER_PATH, 'utf8'));
  if (Array.isArray(data)) roster = data;
} catch (err) {
  console.error('[roster] 读取学生名册失败：', ROSTER_PATH, err.message);
}

const byStudentNo = new Map(
  roster.map((item) => [normalizeStudentNo(item.student_no), item])
);

function findByStudentNo(studentNo) {
  return byStudentNo.get(normalizeStudentNo(studentNo)) || null;
}

// 校验学号与姓名是否与演示名册一致。
function verify(studentNo, realName) {
  const no = normalizeStudentNo(studentNo);
  const name = normalizeName(realName);
  const record = byStudentNo.get(no);
  if (!record) {
    return { ok: false, message: '学号不在演示名册中，请核对后再注册' };
  }
  if (normalizeName(record.name) !== name) {
    return { ok: false, message: '学号与姓名不匹配，请填写与演示名册一致的姓名' };
  }
  return { ok: true, record };
}

module.exports = {
  ROSTER_PATH,
  normalizeStudentNo,
  normalizeName,
  findByStudentNo,
  verify,
  count: roster.length
};
