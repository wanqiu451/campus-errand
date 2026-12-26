'use strict';

const db = require('../config/db');

async function findById(id, executor = db) {
  const [rows] = await executor.query(
    `SELECT o.*, t.title, t.description, t.type_id, tt.name AS type_name, t.publisher_id,
            t.pickup_location, t.pickup_code, t.delivery_location, t.contact_name, t.contact_phone,
            t.reward, t.deadline, t.status AS task_status,
            p.real_name AS publisher_real_name, p.phone AS publisher_phone,
            r.real_name AS runner_real_name, r.phone AS runner_phone
     FROM orders o
     JOIN tasks t ON t.id = o.task_id
     JOIN task_types tt ON tt.id = t.type_id
     JOIN users p ON p.id = t.publisher_id
     JOIN users r ON r.id = o.runner_id
     WHERE o.id = ? LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

async function create(data, executor = db) {
  const [result] = await executor.query(
    `INSERT INTO orders (task_id, runner_id, status)
     VALUES (?, ?, 'accepted')`,
    [data.task_id, data.runner_id]
  );
  return result.insertId;
}

async function markDelivered(id, remark, executor = db) {
  await executor.query(
    `UPDATE orders SET status = 'delivered', delivered_at = NOW(), runner_remark = ? WHERE id = ?`,
    [remark || null, id]
  );
}

async function markCompleted(id, executor = db) {
  await executor.query(
    `UPDATE orders SET status = 'completed', completed_at = NOW() WHERE id = ?`,
    [id]
  );
}

async function markCancelled(id, reason, executor = db) {
  await executor.query(
    `UPDATE orders SET status = 'cancelled', cancelled_at = NOW(), cancel_reason = ? WHERE id = ?`,
    [reason || null, id]
  );
}

// 已取消的订单在任务重新被接单时复用，清空上一轮接单产生的状态字段。
async function reopenCancelled(id, runnerId, executor = db) {
  await executor.query(
    `UPDATE orders
     SET runner_id = ?, status = 'accepted', accepted_at = NOW(),
         delivered_at = NULL, completed_at = NULL, cancelled_at = NULL,
         cancel_reason = NULL, runner_remark = NULL
     WHERE id = ? AND status = 'cancelled'`,
    [runnerId, id]
  );
  return id;
}

async function listByRunner(runnerId, executor = db) {
  const [rows] = await executor.query(
    `SELECT o.id AS order_id, o.status AS order_status, o.accepted_at, o.delivered_at, o.completed_at,
            o.cancelled_at, o.cancel_reason, o.runner_remark,
            t.id AS task_id, t.title, t.description, t.reward, t.deadline, t.status AS task_status,
            t.type_id, tt.name AS type_name, t.pickup_location, t.pickup_code, t.delivery_location,
            t.contact_name, t.contact_phone, t.publisher_id,
            p.real_name AS publisher_real_name, p.phone AS publisher_phone,
            rv.id AS review_id, rv.rating AS review_rating, rv.content AS review_content
     FROM orders o
     JOIN tasks t ON t.id = o.task_id
     JOIN task_types tt ON tt.id = t.type_id
     JOIN users p ON p.id = t.publisher_id
     LEFT JOIN reviews rv ON rv.order_id = o.id
     WHERE o.runner_id = ?
     ORDER BY o.accepted_at DESC, o.id DESC`,
    [runnerId]
  );
  return rows;
}

async function findReviewByOrder(orderId, executor = db) {
  const [rows] = await executor.query(
    'SELECT * FROM reviews WHERE order_id = ? LIMIT 1',
    [orderId]
  );
  return rows[0] || null;
}

async function createReview(data, executor = db) {
  const [result] = await executor.query(
    `INSERT INTO reviews (order_id, task_id, reviewer_id, reviewee_id, rating, content)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [data.order_id, data.task_id, data.reviewer_id, data.reviewee_id, data.rating, data.content]
  );
  return result.insertId;
}

async function listAdmin(options = {}, executor = db) {
  const where = [];
  const params = [];
  if (options.status) {
    where.push('o.status = ?');
    params.push(options.status);
  }
  if (options.keyword) {
    where.push('(t.title LIKE ? OR p.real_name LIKE ? OR r.real_name LIKE ?)');
    const like = `%${options.keyword}%`;
    params.push(like, like, like);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [rows] = await executor.query(
    `SELECT o.id AS order_id, o.status AS order_status, o.accepted_at, o.delivered_at, o.completed_at,
            o.cancelled_at, o.cancel_reason, o.runner_remark,
            t.id AS task_id, t.title, t.reward,
            p.real_name AS publisher_real_name, r.real_name AS runner_real_name
     FROM orders o
     JOIN tasks t ON t.id = o.task_id
     JOIN users p ON p.id = t.publisher_id
     JOIN users r ON r.id = o.runner_id
     ${whereSql}
     ORDER BY o.accepted_at DESC, o.id DESC
     LIMIT 200`,
    params
  );
  return rows;
}

async function deleteById(id, executor = db) {
  const [result] = await executor.query('DELETE FROM orders WHERE id = ?', [id]);
  return result.affectedRows;
}

async function deleteReviewsByUser(userId, executor = db) {
  const [result] = await executor.query(
    'DELETE FROM reviews WHERE reviewer_id = ? OR reviewee_id = ?',
    [userId, userId]
  );
  return result.affectedRows;
}

async function listTaskIdsByRunner(runnerId, executor = db) {
  const [rows] = await executor.query(
    'SELECT DISTINCT task_id FROM orders WHERE runner_id = ?',
    [runnerId]
  );
  return rows.map((row) => row.task_id);
}

async function deleteByRunner(runnerId, executor = db) {
  const [result] = await executor.query('DELETE FROM orders WHERE runner_id = ?', [runnerId]);
  return result.affectedRows;
}

module.exports = {
  findById,
  create,
  markDelivered,
  markCompleted,
  markCancelled,
  reopenCancelled,
  listByRunner,
  findReviewByOrder,
  createReview,
  listAdmin,
  deleteById,
  deleteReviewsByUser,
  listTaskIdsByRunner,
  deleteByRunner
};
