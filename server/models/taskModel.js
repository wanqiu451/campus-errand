'use strict';

const db = require('../config/db');

const STATUSES = ['pending', 'accepted', 'delivered', 'completed', 'cancelled'];

async function listTypes(executor = db) {
  const [rows] = await executor.query(
    'SELECT id, name, icon, sort_order FROM task_types WHERE status = 1 ORDER BY sort_order ASC, id ASC'
  );
  return rows;
}

function buildListWhere(options) {
  const where = [];
  const params = [];
  if (options.status) {
    where.push('t.status = ?');
    params.push(options.status);
  } else {
    // 公开大厅默认展示待接单任务
    where.push("t.status = 'pending'");
  }
  if (options.type_id) {
    where.push('t.type_id = ?');
    params.push(options.type_id);
  }
  if (options.publisher_id) {
    where.push('t.publisher_id = ?');
    params.push(options.publisher_id);
  }
  if (options.keyword) {
    where.push('(t.title LIKE ? OR t.description LIKE ? OR t.pickup_location LIKE ? OR t.delivery_location LIKE ?)');
    const like = `%${options.keyword}%`;
    params.push(like, like, like, like);
  }
  return { sql: where.length ? `WHERE ${where.join(' AND ')}` : '', params };
}

async function list(options, executor = db) {
  const page = Math.max(1, Number(options.page) || 1);
  const pageSize = Math.min(50, Math.max(1, Number(options.pageSize) || 10));
  const offset = (page - 1) * pageSize;
  const { sql: whereSql, params } = buildListWhere(options);

  const [countRows] = await executor.query(
    `SELECT COUNT(*) AS total FROM tasks t ${whereSql}`,
    params
  );

  const [rows] = await executor.query(
    `SELECT t.id, t.title, t.description, t.type_id, tt.name AS type_name, t.reward, t.deadline,
            t.status, t.pickup_location, t.delivery_location, t.created_at, t.view_count, t.publisher_id,
            u.real_name AS publisher_real_name,
            (SELECT ti.image_url FROM task_images ti WHERE ti.task_id = t.id
              ORDER BY ti.sort_order ASC, ti.id ASC LIMIT 1) AS cover_image
     FROM tasks t
     JOIN task_types tt ON tt.id = t.type_id
     JOIN users u ON u.id = t.publisher_id
     ${whereSql}
     ORDER BY t.created_at DESC, t.id DESC
     LIMIT ? OFFSET ?`,
    [...params, pageSize, offset]
  );

  return { items: rows, total: Number(countRows[0].total), page, pageSize };
}

async function findTaskRow(id, executor = db) {
  const [rows] = await executor.query(
    `SELECT t.*, tt.name AS type_name, u.real_name AS publisher_real_name, u.avatar AS publisher_avatar
     FROM tasks t
     JOIN task_types tt ON tt.id = t.type_id
     JOIN users u ON u.id = t.publisher_id
     WHERE t.id = ? LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

async function findImages(taskId, executor = db) {
  const [rows] = await executor.query(
    'SELECT id, image_url, sort_order FROM task_images WHERE task_id = ? ORDER BY sort_order ASC, id ASC',
    [taskId]
  );
  return rows;
}

async function findOrderByTaskId(taskId, executor = db) {
  const [rows] = await executor.query(
    `SELECT o.*, r.real_name AS runner_real_name, r.phone AS runner_phone
     FROM orders o JOIN users r ON r.id = o.runner_id
     WHERE o.task_id = ? LIMIT 1`,
    [taskId]
  );
  return rows[0] || null;
}

async function create(data, executor = db) {
  const [result] = await executor.query(
    `INSERT INTO tasks
      (publisher_id, type_id, title, description, pickup_location, pickup_code, delivery_location,
       contact_name, contact_phone, reward, deadline, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
    [
      data.publisher_id,
      data.type_id,
      data.title,
      data.description,
      data.pickup_location,
      data.pickup_code,
      data.delivery_location,
      data.contact_name,
      data.contact_phone,
      data.reward,
      data.deadline
    ]
  );
  const taskId = result.insertId;
  for (let i = 0; i < (data.images || []).length; i += 1) {
    await executor.query(
      'INSERT INTO task_images (task_id, image_url, sort_order) VALUES (?, ?, ?)',
      [taskId, data.images[i], i]
    );
  }
  return taskId;
}

async function update(id, data, executor = db) {
  await executor.query(
    `UPDATE tasks
     SET type_id = ?, title = ?, description = ?, pickup_location = ?, pickup_code = ?,
         delivery_location = ?, contact_name = ?, contact_phone = ?, reward = ?, deadline = ?
     WHERE id = ?`,
    [
      data.type_id,
      data.title,
      data.description,
      data.pickup_location,
      data.pickup_code,
      data.delivery_location,
      data.contact_name,
      data.contact_phone,
      data.reward,
      data.deadline,
      id
    ]
  );
  await executor.query('DELETE FROM task_images WHERE task_id = ?', [id]);
  for (let i = 0; i < (data.images || []).length; i += 1) {
    await executor.query(
      'INSERT INTO task_images (task_id, image_url, sort_order) VALUES (?, ?, ?)',
      [id, data.images[i], i]
    );
  }
}

async function updateStatus(id, status, executor = db) {
  await executor.query('UPDATE tasks SET status = ? WHERE id = ?', [status, id]);
}

async function incrementView(id, executor = db) {
  await executor.query('UPDATE tasks SET view_count = view_count + 1 WHERE id = ?', [id]);
}

// “我的发布”：任务 + 接单人 + 评价信息
async function listPublished(publisherId, executor = db) {
  const [rows] = await executor.query(
    `SELECT t.id, t.title, t.type_id, tt.name AS type_name, t.reward, t.deadline, t.status,
            t.pickup_location, t.delivery_location, t.created_at, t.view_count,
            (SELECT ti.image_url FROM task_images ti WHERE ti.task_id = t.id
              ORDER BY ti.sort_order ASC, ti.id ASC LIMIT 1) AS cover_image,
            o.id AS order_id, o.status AS order_status, o.runner_id, o.accepted_at, o.delivered_at,
            o.completed_at, o.cancelled_at, o.cancel_reason,
            r.real_name AS runner_real_name,
            rv.id AS review_id, rv.rating AS review_rating, rv.content AS review_content
     FROM tasks t
     JOIN task_types tt ON tt.id = t.type_id
     LEFT JOIN orders o ON o.task_id = t.id AND o.status <> 'cancelled'
     LEFT JOIN users r ON r.id = o.runner_id
     LEFT JOIN reviews rv ON rv.order_id = o.id
     WHERE t.publisher_id = ?
     ORDER BY t.created_at DESC, t.id DESC`,
    [publisherId]
  );
  return rows;
}

async function listAdmin(options = {}, executor = db) {
  const where = [];
  const params = [];
  if (options.status) {
    where.push('t.status = ?');
    params.push(options.status);
  }
  if (options.keyword) {
    where.push('(t.title LIKE ? OR t.description LIKE ? OR u.real_name LIKE ?)');
    const like = `%${options.keyword}%`;
    params.push(like, like, like);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [rows] = await executor.query(
    `SELECT t.id, t.title, t.status, t.reward, t.deadline, t.created_at, t.publisher_id,
            tt.name AS type_name, u.real_name AS publisher_real_name,
            o.id AS order_id, o.status AS order_status, r.real_name AS runner_real_name
     FROM tasks t
     JOIN task_types tt ON tt.id = t.type_id
     JOIN users u ON u.id = t.publisher_id
     LEFT JOIN orders o ON o.task_id = t.id
     LEFT JOIN users r ON r.id = o.runner_id
     ${whereSql}
     ORDER BY t.created_at DESC, t.id DESC
     LIMIT 200`,
    params
  );
  return rows;
}

async function deleteById(id, executor = db) {
  const [result] = await executor.query('DELETE FROM tasks WHERE id = ?', [id]);
  return result.affectedRows;
}

async function deleteByPublisher(publisherId, executor = db) {
  const [result] = await executor.query('DELETE FROM tasks WHERE publisher_id = ?', [publisherId]);
  return result.affectedRows;
}

module.exports = {
  STATUSES,
  listTypes,
  list,
  findTaskRow,
  findImages,
  findOrderByTaskId,
  create,
  update,
  updateStatus,
  incrementView,
  listPublished,
  listAdmin,
  deleteById,
  deleteByPublisher
};
