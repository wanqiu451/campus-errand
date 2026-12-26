'use strict';

const db = require('../config/db');
const orderModel = require('../models/orderModel');
const taskModel = require('../models/taskModel');
const { validateCancel, validateReview } = require('../utils/validate');
const { ok, fail } = require('../utils/response');

async function myOrders(req, res) {
  const rows = await orderModel.listByRunner(req.user.id);
  return ok(res, rows);
}

async function detail(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return fail(res, 400, '订单编号不正确');
  const order = await orderModel.findById(id);
  if (!order) return fail(res, 404, '订单不存在');

  const isRunner = Number(order.runner_id) === Number(req.user.id);
  const isPublisher = Number(order.publisher_id) === Number(req.user.id);
  if (!isRunner && !isPublisher && req.user.role !== 'admin') {
    return fail(res, 403, '无权查看该订单');
  }
  const review = await orderModel.findReviewByOrder(id);
  return ok(res, { order, review: review || null });
}

async function lockOrder(conn, id) {
  const [rows] = await conn.query(
    `SELECT o.*, t.publisher_id, t.status AS task_status
     FROM orders o JOIN tasks t ON t.id = o.task_id
     WHERE o.id = ? FOR UPDATE`,
    [id]
  );
  return rows[0] || null;
}

async function deliver(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return fail(res, 400, '订单编号不正确');
  const remark = typeof req.body.remark === 'string' ? req.body.remark.trim() : '';
  if (remark.length > 200) return fail(res, 400, '备注长度不能超过200位');

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const order = await lockOrder(conn, id);
    if (!order) {
      await conn.rollback();
      return fail(res, 404, '订单不存在');
    }
    if (Number(order.runner_id) !== Number(req.user.id)) {
      await conn.rollback();
      return fail(res, 403, '只有接单人才能标记送达');
    }
    if (order.status !== 'accepted') {
      await conn.rollback();
      return fail(res, 400, '当前订单状态不能标记送达');
    }
    await orderModel.markDelivered(id, remark, conn);
    await taskModel.updateStatus(order.task_id, 'delivered', conn);
    await conn.commit();
    return ok(res, null, '已标记送达，等待发布者确认');
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

async function complete(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return fail(res, 400, '订单编号不正确');

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const order = await lockOrder(conn, id);
    if (!order) {
      await conn.rollback();
      return fail(res, 404, '订单不存在');
    }
    if (Number(order.publisher_id) !== Number(req.user.id)) {
      await conn.rollback();
      return fail(res, 403, '只有发布者才能确认完成');
    }
    if (order.status !== 'delivered') {
      await conn.rollback();
      return fail(res, 400, '当前订单状态不能确认完成');
    }
    await orderModel.markCompleted(id, conn);
    await taskModel.updateStatus(order.task_id, 'completed', conn);
    await conn.commit();
    return ok(res, null, '订单已完成');
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

async function cancel(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return fail(res, 400, '订单编号不正确');
  const { error, value } = validateCancel(req.body);
  if (error) return fail(res, 400, error);

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const order = await lockOrder(conn, id);
    if (!order) {
      await conn.rollback();
      return fail(res, 404, '订单不存在');
    }
    const isRunner = Number(order.runner_id) === Number(req.user.id);
    const isPublisher = Number(order.publisher_id) === Number(req.user.id);
    if (!isRunner && !isPublisher) {
      await conn.rollback();
      return fail(res, 403, '无权取消该订单');
    }
    if (order.status !== 'accepted') {
      await conn.rollback();
      return fail(res, 400, '只有已接单的订单可以取消');
    }
    await orderModel.markCancelled(id, value.reason, conn);
    // 订单取消后任务重新回到待接单状态，继续留在任务大厅等待其他同学接单。
    await taskModel.updateStatus(order.task_id, 'pending', conn);
    await conn.commit();
    return ok(res, null, '订单已取消，任务已重新回到任务大厅');
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

async function review(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return fail(res, 400, '订单编号不正确');
  const { error, value } = validateReview(req.body);
  if (error) return fail(res, 400, error);

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const order = await lockOrder(conn, id);
    if (!order) {
      await conn.rollback();
      return fail(res, 404, '订单不存在');
    }
    if (Number(order.publisher_id) !== Number(req.user.id)) {
      await conn.rollback();
      return fail(res, 403, '只有发布者才能评价');
    }
    if (order.status !== 'completed') {
      await conn.rollback();
      return fail(res, 400, '订单完成后才能评价');
    }
    const existing = await orderModel.findReviewByOrder(id, conn);
    if (existing) {
      await conn.rollback();
      return fail(res, 409, '该订单已经评价过了');
    }
    const reviewId = await orderModel.createReview(
      {
        order_id: id,
        task_id: order.task_id,
        reviewer_id: req.user.id,
        reviewee_id: order.runner_id,
        rating: value.rating,
        content: value.content
      },
      conn
    );
    await conn.commit();
    return ok(res, { id: reviewId }, '评价成功');
  } catch (err) {
    await conn.rollback();
    if (err && err.code === 'ER_DUP_ENTRY') {
      return fail(res, 409, '该订单已经评价过了');
    }
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = { myOrders, detail, deliver, complete, cancel, review };
