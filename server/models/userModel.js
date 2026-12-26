'use strict';

const db = require('../config/db');

const PUBLIC_FIELDS = 'id, username, real_name, phone, student_no, role, avatar, status, created_at';

async function findByUsername(username, executor = db) {
  const [rows] = await executor.query('SELECT * FROM users WHERE username = ? LIMIT 1', [username]);
  return rows[0] || null;
}

async function findByPhone(phone, executor = db) {
  const [rows] = await executor.query('SELECT id FROM users WHERE phone = ? LIMIT 1', [phone]);
  return rows[0] || null;
}

async function findByStudentNo(studentNo, executor = db) {
  const [rows] = await executor.query(
    'SELECT id FROM users WHERE student_no = ? LIMIT 1',
    [studentNo]
  );
  return rows[0] || null;
}

// 登录账号可以是用户名或手机号；优先按用户名匹配，同时返回账号是否处于冻结期。
async function findByIdentifier(identifier, executor = db) {
  const [rows] = await executor.query(
    `SELECT *,
            (locked_until IS NOT NULL AND locked_until > NOW()) AS is_locked,
            TIMESTAMPDIFF(SECOND, NOW(), locked_until) AS lock_seconds
     FROM users
     WHERE username = ? OR phone = ?
     ORDER BY (username = ?) DESC
     LIMIT 1`,
    [identifier, identifier, identifier]
  );
  return rows[0] || null;
}

async function findById(id, executor = db) {
  const [rows] = await executor.query(
    `SELECT ${PUBLIC_FIELDS} FROM users WHERE id = ? LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

async function findByIdWithPassword(id, executor = db) {
  const [rows] = await executor.query('SELECT * FROM users WHERE id = ? LIMIT 1', [id]);
  return rows[0] || null;
}

async function create(data, executor = db) {
  const [result] = await executor.query(
    `INSERT INTO users (username, password_hash, real_name, phone, student_no, role, status)
     VALUES (?, ?, ?, ?, ?, 'student', 1)`,
    [data.username, data.password_hash, data.real_name, data.phone, data.student_no]
  );
  return result.insertId;
}

async function updateProfile(id, data, executor = db) {
  await executor.query(
    'UPDATE users SET real_name = ?, phone = ?, student_no = ? WHERE id = ?',
    [data.real_name, data.phone, data.student_no, id]
  );
}

async function updatePassword(id, passwordHash, executor = db) {
  await executor.query('UPDATE users SET password_hash = ? WHERE id = ?', [passwordHash, id]);
}

async function setLoginFailCount(id, count, executor = db) {
  await executor.query('UPDATE users SET login_fail_count = ? WHERE id = ?', [count, id]);
}

async function freezeAccount(id, executor = db) {
  await executor.query(
    `UPDATE users
     SET login_fail_count = 0,
         locked_until = DATE_ADD(NOW(), INTERVAL 15 MINUTE)
     WHERE id = ?`,
    [id]
  );
}

async function resetLoginSecurity(id, executor = db) {
  await executor.query(
    'UPDATE users SET login_fail_count = 0, locked_until = NULL WHERE id = ?',
    [id]
  );
}

async function setStatus(id, status, executor = db) {
  await executor.query('UPDATE users SET status = ? WHERE id = ?', [status, id]);
}

async function listWithStats(keyword, executor = db) {
  const like = `%${keyword || ''}%`;
  const [rows] = await executor.query(
    `SELECT u.id, u.username, u.real_name, u.phone, u.student_no, u.role, u.status, u.created_at,
            (SELECT COUNT(*) FROM tasks t WHERE t.publisher_id = u.id) AS published_count,
            (SELECT COUNT(*) FROM orders o WHERE o.runner_id = u.id) AS accepted_count,
            (SELECT ROUND(AVG(r.rating), 1) FROM reviews r WHERE r.reviewee_id = u.id) AS rating
     FROM users u
     WHERE (? = '' OR u.username LIKE ? OR u.real_name LIKE ? OR u.phone LIKE ? OR u.student_no LIKE ?)
     ORDER BY u.id ASC`,
    [keyword || '', like, like, like, like]
  );
  return rows;
}

async function deleteById(id, executor = db) {
  const [result] = await executor.query('DELETE FROM users WHERE id = ?', [id]);
  return result.affectedRows;
}

module.exports = {
  PUBLIC_FIELDS,
  findByUsername,
  findByPhone,
  findByStudentNo,
  findByIdentifier,
  findById,
  findByIdWithPassword,
  create,
  updateProfile,
  updatePassword,
  setLoginFailCount,
  freezeAccount,
  resetLoginSecurity,
  setStatus,
  listWithStats,
  deleteById
};
