'use strict';

const db = require('../config/db');
const { verifyToken } = require('../utils/jwt');
const { fail } = require('../utils/response');

function readToken(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

async function loadUser(req) {
  const token = readToken(req);
  if (!token) return null;
  try {
    const payload = verifyToken(token);
    const [rows] = await db.query(
      'SELECT id, username, real_name, phone, student_no, role, avatar, status, created_at FROM users WHERE id = ? LIMIT 1',
      [payload.sub]
    );
    return rows[0] || null;
  } catch (err) {
    return null;
  }
}

// 必须登录：未登录或账号被禁用时返回 401 / 403。
async function authRequired(req, res, next) {
  try {
    const user = await loadUser(req);
    if (!user) return fail(res, 401, '请先登录');
    if (Number(user.status) !== 1) return fail(res, 403, '账号已被禁用');
    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

// 可选登录：有合法令牌就挂载 req.user，没有也放行。
async function optionalAuth(req, res, next) {
  try {
    const user = await loadUser(req);
    if (user && Number(user.status) === 1) req.user = user;
    else req.user = null;
    return next();
  } catch (err) {
    return next(err);
  }
}

// 管理员校验：必须在 authRequired 之后使用。
function adminRequired(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return fail(res, 403, '无管理员权限');
  }
  return next();
}

module.exports = { authRequired, optionalAuth, adminRequired };
