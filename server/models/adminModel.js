'use strict';

const db = require('../config/db');

async function stats(executor = db) {
  const [[users]] = await executor.query(
    `SELECT COUNT(*) AS total,
            SUM(CASE WHEN status = 1 THEN 1 ELSE 0 END) AS active
     FROM users`
  );
  const [[tasks]] = await executor.query(
    `SELECT COUNT(*) AS total,
            SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
            SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed,
            SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled
     FROM tasks`
  );
  const [[orders]] = await executor.query(
    `SELECT COUNT(*) AS total,
            SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed,
            SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled
     FROM orders`
  );
  const [[reviews]] = await executor.query(
    'SELECT COUNT(*) AS total, ROUND(AVG(rating), 2) AS avg_rating FROM reviews'
  );
  const [[today]] = await executor.query(
    `SELECT
       (SELECT COUNT(*) FROM tasks WHERE DATE(created_at) = CURDATE()) AS tasks,
       (SELECT COUNT(*) FROM orders WHERE DATE(accepted_at) = CURDATE()) AS orders`
  );
  const [dailyRows] = await executor.query(
    `SELECT DATE(created_at) AS date, COUNT(*) AS count
     FROM tasks
     WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
     GROUP BY DATE(created_at)
     ORDER BY date ASC`
  );

  return {
    users: {
      total: Number(users.total),
      active: Number(users.active || 0)
    },
    tasks: {
      total: Number(tasks.total),
      pending: Number(tasks.pending || 0),
      completed: Number(tasks.completed || 0),
      cancelled: Number(tasks.cancelled || 0)
    },
    orders: {
      total: Number(orders.total),
      completed: Number(orders.completed || 0),
      cancelled: Number(orders.cancelled || 0)
    },
    reviews: {
      total: Number(reviews.total),
      avgRating: reviews.avg_rating === null ? 0 : Number(reviews.avg_rating)
    },
    today: {
      tasks: Number(today.tasks),
      orders: Number(today.orders)
    },
    dailyTasks: dailyRows.map((row) => ({ date: row.date, count: Number(row.count) }))
  };
}

module.exports = { stats };
