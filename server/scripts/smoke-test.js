'use strict';

// 接口冒烟测试：按“登录 → 接单 → 送达 → 确认完成 → 评价 → 后台统计”走一遍核心流程。
// 用法：node scripts/smoke-test.js [baseUrl]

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
  const json = await res.json();
  return { status: res.status, json };
}

function assert(condition, message) {
  if (!condition) throw new Error('断言失败：' + message);
  console.log('  ✓ ' + message);
}

async function login(username, password) {
  const res = await request('POST', '/api/auth/login', null, { username, password });
  assert(res.json.code === 0, `账号 ${username} 登录成功`);
  return res.json.data.token;
}

async function main() {
  console.log('接口地址：' + baseUrl);

  const health = await request('GET', '/api/health');
  assert(health.json.code === 0, '服务健康检查通过');

  const runnerToken = await login('student2', '123456');
  const publisherToken = await login('student1', '123456');
  const adminToken = await login('admin', '123456');

  const types = await request('GET', '/api/task-types');
  assert(types.json.code === 0 && types.json.data.length >= 4, '任务类型列表正常');

  const list = await request('GET', '/api/tasks?status=pending&page=1&page_size=5', publisherToken);
  assert(list.json.code === 0 && Array.isArray(list.json.data.items), '任务列表分页正常');
  // 选一条 student1 发布、student2 尚未接单的任务，后续由 student1 确认完成
  const target = list.json.data.items.find((item) => item.publisher_real_name === '甲同学');
  if (!target) throw new Error('没有可供测试的演示任务，请先执行 npm run init-db');

  const detail = await request('GET', `/api/tasks/${target.id}`, runnerToken);
  assert(detail.json.code === 0 && detail.json.data.permissions.can_accept === true, '任务详情返回可接单权限');

  const accept = await request('POST', `/api/tasks/${target.id}/accept`, runnerToken, {});
  assert(accept.json.code === 0, 'student2 接单成功');
  const taskDetail = await request('GET', `/api/tasks/${target.id}`, runnerToken);
  const orderId = taskDetail.json.data.order.id;
  assert(taskDetail.json.data.order.status === 'accepted', '接单后订单状态为 accepted');

  const deliver = await request('POST', `/api/orders/${orderId}/deliver`, runnerToken, { remark: '冒烟测试送达' });
  assert(deliver.json.code === 0, '接单人标记送达成功');

  const complete = await request('POST', `/api/orders/${orderId}/complete`, publisherToken, {});
  assert(complete.json.code === 0, '发布者确认完成成功');

  const review = await request('POST', `/api/orders/${orderId}/review`, publisherToken, { rating: 5, content: '冒烟测试评价' });
  assert(review.json.code === 0, '发布者评价成功');

  const stats = await request('GET', '/api/admin/stats', adminToken);
  assert(stats.json.code === 0 && stats.json.data.tasks.total >= 10, '管理员统计接口正常');

  const myTasks = await request('GET', '/api/my/tasks', publisherToken);
  assert(myTasks.json.code === 0 && Array.isArray(myTasks.json.data), '我的发布列表正常');

  const myOrders = await request('GET', '/api/orders/my', runnerToken);
  assert(myOrders.json.code === 0 && Array.isArray(myOrders.json.data), '我的接单列表正常');

  const adminDelete = await request('DELETE', `/api/admin/orders/${orderId}`, adminToken);
  assert(adminDelete.json.code === 0, '管理员删除订单成功');

  const afterDelete = await request('GET', `/api/tasks/${target.id}`, adminToken);
  assert(
    afterDelete.json.code === 0 &&
      afterDelete.json.data.order === null &&
      afterDelete.json.data.task.status === 'pending',
    '删除订单后任务恢复为待接单'
  );

  const removedOrder = await request('GET', `/api/orders/${orderId}`, adminToken);
  assert(removedOrder.status === 404, '删除后订单不可再查询');

  console.log('\n全部冒烟测试通过。');
}

main().catch((err) => {
  console.error('\n测试失败：' + err.message);
  process.exit(1);
});
