'use strict';

const db = require('../config/db');
const taskModel = require('../models/taskModel');
const orderModel = require('../models/orderModel');
const { validateTask } = require('../utils/validate');
const { ok, fail } = require('../utils/response');
const { maskTaskForGuest, maskOrderForGuest } = require('../utils/desensitize');

async function listTypes(req, res) {
  const rows = await taskModel.listTypes();
  return ok(res, rows);
}

async function list(req, res) {
  const status = req.query.status ? String(req.query.status) : '';
  if (status && !taskModel.STATUSES.includes(status)) {
    return fail(res, 400, '任务状态参数不正确');
  }
  const typeId = req.query.type_id ? Number(req.query.type_id) : undefined;
  if (typeId !== undefined && (!Number.isInteger(typeId) || typeId <= 0)) {
    return fail(res, 400, '任务类型参数不正确');
  }
  const keyword = req.query.keyword ? String(req.query.keyword).trim().slice(0, 50) : '';

  const data = await taskModel.list({
    status,
    type_id: typeId,
    keyword,
    page: req.query.page,
    pageSize: req.query.page_size || req.query.pageSize
  });
  // 未登录游客只拿得到脱敏后的公开数据；登录用户才返回真实发布者姓名。
  if (!req.user) {
    data.items = data.items.map(maskTaskForGuest);
  }
  return ok(res, data);
}

async function detail(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return fail(res, 400, '任务编号不正确');

  const task = await taskModel.findTaskRow(id);
  if (!task) return fail(res, 404, '任务不存在');

  await taskModel.incrementView(id);
  task.view_count = Number(task.view_count) + 1;

  const images = await taskModel.findImages(id);
  const order = await taskModel.findOrderByTaskId(id);
  // 已取消的订单仍保留在订单表和“我的接单”中，但任务已回到大厅，
  // 详情页只展示当前有效的接单信息。
  const activeOrder = order && order.status !== 'cancelled' ? order : null;
  const review = activeOrder ? await orderModel.findReviewByOrder(activeOrder.id) : null;

  const user = req.user;
  const isPublisher = !!user && Number(user.id) === Number(task.publisher_id);
  const isRunner = !!user && !!activeOrder && Number(user.id) === Number(activeOrder.runner_id);
  const isAdmin = !!user && user.role === 'admin';
  const involved = isPublisher || isRunner || isAdmin;

  // 取件码与联系电话只对发布者、接单人、管理员可见，防止被无关用户获取。
  const taskView = {
    ...task,
    pickup_code: involved ? task.pickup_code : null,
    contact_phone: involved ? task.contact_phone : null
  };

  let orderView = activeOrder
    ? {
        id: activeOrder.id,
        status: activeOrder.status,
        runner_id: activeOrder.runner_id,
        runner_real_name: activeOrder.runner_real_name,
        accepted_at: activeOrder.accepted_at,
        delivered_at: activeOrder.delivered_at,
        completed_at: activeOrder.completed_at,
        cancelled_at: activeOrder.cancelled_at,
        cancel_reason: activeOrder.cancel_reason,
        runner_remark: activeOrder.runner_remark
      }
    : null;

  // 游客视图进一步隐藏姓名、门牌号和正文中的取件码等敏感信息。
  if (!user) {
    Object.assign(taskView, maskTaskForGuest(taskView));
    orderView = maskOrderForGuest(orderView);
  }

  const permissions = {
    can_edit: isPublisher && task.status === 'pending',
    can_cancel_task: isPublisher && task.status === 'pending',
    can_accept: !!user && user.role !== 'admin' && task.status === 'pending' && !isPublisher,
    can_deliver: isRunner && !!activeOrder && activeOrder.status === 'accepted',
    can_complete: isPublisher && !!activeOrder && activeOrder.status === 'delivered',
    can_cancel_order: !!activeOrder && (isPublisher || isRunner) && activeOrder.status === 'accepted',
    can_review: isPublisher && !!activeOrder && activeOrder.status === 'completed' && !review
  };

  return ok(res, {
    task: taskView,
    images: user ? images : [],
    images_hidden: !user && images.length > 0,
    order: orderView,
    review: review || null,
    is_publisher: isPublisher,
    is_runner: isRunner,
    permissions
  });
}

async function create(req, res) {
  if (req.user.role === 'admin') return fail(res, 403, '管理员不能发布任务');
  const { error, value } = validateTask(req.body);
  if (error) return fail(res, 400, error);

  const [typeRows] = await db.query(
    'SELECT id FROM task_types WHERE id = ? AND status = 1 LIMIT 1',
    [value.type_id]
  );
  if (!typeRows[0]) return fail(res, 400, '任务类型不存在');

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const taskId = await taskModel.create(
      { ...value, publisher_id: req.user.id },
      conn
    );
    await conn.commit();
    return ok(res, { id: taskId }, '任务发布成功');
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

async function update(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return fail(res, 400, '任务编号不正确');
  const { error, value } = validateTask(req.body);
  if (error) return fail(res, 400, error);

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query('SELECT * FROM tasks WHERE id = ? FOR UPDATE', [id]);
    const task = rows[0];
    if (!task) {
      await conn.rollback();
      return fail(res, 404, '任务不存在');
    }
    if (Number(task.publisher_id) !== Number(req.user.id)) {
      await conn.rollback();
      return fail(res, 403, '只能编辑自己发布的任务');
    }
    if (task.status !== 'pending') {
      await conn.rollback();
      return fail(res, 400, '只有待接单的任务可以编辑');
    }
    const [typeRows] = await conn.query(
      'SELECT id FROM task_types WHERE id = ? AND status = 1 LIMIT 1',
      [value.type_id]
    );
    if (!typeRows[0]) {
      await conn.rollback();
      return fail(res, 400, '任务类型不存在');
    }
    await taskModel.update(id, value, conn);
    await conn.commit();
    return ok(res, { id }, '任务修改成功');
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

async function cancelTask(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return fail(res, 400, '任务编号不正确');

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query('SELECT * FROM tasks WHERE id = ? FOR UPDATE', [id]);
    const task = rows[0];
    if (!task) {
      await conn.rollback();
      return fail(res, 404, '任务不存在');
    }
    if (Number(task.publisher_id) !== Number(req.user.id)) {
      await conn.rollback();
      return fail(res, 403, '只能取消自己发布的任务');
    }
    if (task.status !== 'pending') {
      await conn.rollback();
      return fail(res, 400, '只有待接单的任务可以取消');
    }
    await taskModel.updateStatus(id, 'cancelled', conn);
    await conn.commit();
    return ok(res, null, '任务已取消');
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

async function accept(req, res) {
  if (req.user.role === 'admin') return fail(res, 403, '管理员不能接单');
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return fail(res, 400, '任务编号不正确');

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    // 锁定任务行，避免两个跑腿员同时接单
    const [rows] = await conn.query('SELECT * FROM tasks WHERE id = ? FOR UPDATE', [id]);
    const task = rows[0];
    if (!task) {
      await conn.rollback();
      return fail(res, 404, '任务不存在');
    }
    if (Number(task.publisher_id) === Number(req.user.id)) {
      await conn.rollback();
      return fail(res, 400, '不能接自己发布的任务');
    }
    if (task.status !== 'pending') {
      await conn.rollback();
      return fail(res, 409, '该任务已被接单或已取消');
    }
    const [existing] = await conn.query(
      'SELECT id, status FROM orders WHERE task_id = ? LIMIT 1',
      [id]
    );
    let orderId;
    if (existing[0]) {
      if (existing[0].status !== 'cancelled') {
        await conn.rollback();
        return fail(res, 409, '该任务已被接单');
      }
      // 任务取消订单后回到大厅，再次接单时复用原订单记录，
      // 既保留 orders.task_id 唯一约束，也避免同一任务产生多条订单。
      orderId = await orderModel.reopenCancelled(existing[0].id, req.user.id, conn);
    } else {
      orderId = await orderModel.create({ task_id: id, runner_id: req.user.id }, conn);
    }
    await taskModel.updateStatus(id, 'accepted', conn);
    await conn.commit();
    return ok(res, { order_id: orderId }, '接单成功');
  } catch (err) {
    await conn.rollback();
    if (err && err.code === 'ER_DUP_ENTRY') {
      return fail(res, 409, '该任务已被接单');
    }
    throw err;
  } finally {
    conn.release();
  }
}

async function myPublished(req, res) {
  const rows = await taskModel.listPublished(req.user.id);
  return ok(res, rows);
}

module.exports = {
  listTypes,
  list,
  detail,
  create,
  update,
  cancelTask,
  accept,
  myPublished
};
