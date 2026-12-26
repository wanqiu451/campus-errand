'use strict';

const db = require('../config/db');
const adminModel = require('../models/adminModel');
const userModel = require('../models/userModel');
const taskModel = require('../models/taskModel');
const orderModel = require('../models/orderModel');
const { ok, fail } = require('../utils/response');

function formatDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

async function stats(req, res) {
  const data = await adminModel.stats();
  const map = new Map(data.dailyTasks.map((row) => [row.date, row.count]));
  const daily = [];
  for (let i = 6; i >= 0; i -= 1) {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - i);
    const key = formatDate(date);
    daily.push({ date: key, count: map.get(key) || 0 });
  }
  data.dailyTasks = daily;
  return ok(res, data);
}

async function users(req, res) {
  const keyword = req.query.keyword ? String(req.query.keyword).trim().slice(0, 50) : '';
  const rows = await userModel.listWithStats(keyword);
  return ok(res, rows);
}

async function setUserStatus(req, res) {
  const id = Number(req.params.id);
  const status = Number(req.body.status);
  if (!Number.isInteger(id) || id <= 0) return fail(res, 400, '用户编号不正确');
  if (status !== 0 && status !== 1) return fail(res, 400, '状态参数不正确');
  if (id === Number(req.user.id)) return fail(res, 400, '不能修改自己的账号状态');

  const target = await userModel.findById(id);
  if (!target) return fail(res, 404, '用户不存在');
  if (target.role === 'admin') return fail(res, 400, '不能禁用管理员账号');

  await userModel.setStatus(id, status);
  return ok(res, null, status === 1 ? '账号已启用' : '账号已禁用');
}

async function tasks(req, res) {
  const status = req.query.status ? String(req.query.status) : '';
  if (status && !taskModel.STATUSES.includes(status)) {
    return fail(res, 400, '任务状态参数不正确');
  }
  const keyword = req.query.keyword ? String(req.query.keyword).trim().slice(0, 50) : '';
  const rows = await taskModel.listAdmin({ status, keyword });
  return ok(res, rows);
}

async function orders(req, res) {
  const status = req.query.status ? String(req.query.status) : '';
  const allowed = ['accepted', 'delivered', 'completed', 'cancelled'];
  if (status && !allowed.includes(status)) {
    return fail(res, 400, '订单状态参数不正确');
  }
  const keyword = req.query.keyword ? String(req.query.keyword).trim().slice(0, 50) : '';
  const rows = await orderModel.listAdmin({ status, keyword });
  return ok(res, rows);
}

async function deleteOrder(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return fail(res, 400, '订单编号不正确');

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query('SELECT id, task_id FROM orders WHERE id = ? FOR UPDATE', [id]);
    const order = rows[0];
    if (!order) {
      await conn.rollback();
      return fail(res, 404, '订单不存在');
    }
    // 评价通过外键 ON DELETE CASCADE 随订单一并删除；任务恢复为待接单状态
    await orderModel.deleteById(id, conn);
    await taskModel.updateStatus(order.task_id, 'pending', conn);
    await conn.commit();
    return ok(res, null, '订单已删除');
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

async function deleteTask(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return fail(res, 400, '任务编号不正确');

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query('SELECT id FROM tasks WHERE id = ? FOR UPDATE', [id]);
    if (!rows[0]) {
      await conn.rollback();
      return fail(res, 404, '任务不存在');
    }
    // 任务图片、关联订单及评价通过外键 ON DELETE CASCADE 随任务一并删除
    await taskModel.deleteById(id, conn);
    await conn.commit();
    return ok(res, null, '任务已删除');
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

async function deleteUser(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return fail(res, 400, '用户编号不正确');
  if (id === Number(req.user.id)) return fail(res, 400, '不能删除自己的账号');

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query('SELECT id, role FROM users WHERE id = ? FOR UPDATE', [id]);
    const target = rows[0];
    if (!target) {
      await conn.rollback();
      return fail(res, 404, '用户不存在');
    }
    if (target.role === 'admin') {
      await conn.rollback();
      return fail(res, 400, '不能删除管理员账号');
    }

    // 1. 删除该用户作为评价人或被评价人的评价
    await orderModel.deleteReviewsByUser(id, conn);
    // 2. 删除该用户发布的任务（图片、关联订单和评价由外键级联删除）
    await taskModel.deleteByPublisher(id, conn);
    // 3. 删除该用户作为接单人的其他任务订单
    const taskIds = await orderModel.listTaskIdsByRunner(id, conn);
    await orderModel.deleteByRunner(id, conn);
    // 4. 被释放的任务恢复为待接单状态
    for (const taskId of taskIds) {
      await taskModel.updateStatus(taskId, 'pending', conn);
    }
    // 5. 删除用户
    await userModel.deleteById(id, conn);
    await conn.commit();
    return ok(res, null, '账号已删除');
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = { stats, users, setUserStatus, tasks, orders, deleteOrder, deleteTask, deleteUser };
