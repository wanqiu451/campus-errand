'use strict';

// 异常与权限测试：验证归属校验、重复接单、脱敏、越权访问和参数化查询。
// 用法：node scripts/negative-test.js [baseUrl]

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

async function login(username) {
  const res = await request('POST', '/api/auth/login', null, { username, password: '123456' });
  if (res.json.code !== 0) throw new Error('登录失败：' + username);
  return res.json.data.token;
}

async function main() {
  console.log('接口地址：' + baseUrl);
  const student1 = await login('student1');
  const student2 = await login('student2');
  const student3 = await login('student3');
  const admin = await login('admin');

  // 选一条 student1 发布的待接单任务
  const list = await request('GET', '/api/tasks?status=pending&page=1&page_size=50', student1);
  // 选一条带取件码的快递代取任务，便于验证接单后的取件码可见性
  const target = list.json.data.items.find(
    (item) => item.publisher_real_name === '甲同学' && item.type_name === '快递代取'
  );
  if (!target) throw new Error('没有可用测试任务，请先执行 npm run init-db');

  const selfAccept = await request('POST', `/api/tasks/${target.id}/accept`, student1, {});
  assert(selfAccept.status === 400, '发布者不能接取自己发布的任务');

  const outsider = await request('GET', `/api/tasks/${target.id}`, student3);
  assert(
    outsider.json.data.task.pickup_code === null && outsider.json.data.task.contact_phone === null,
    '无关用户查看任务详情时取件码与联系电话被脱敏'
  );

  const accept = await request('POST', `/api/tasks/${target.id}/accept`, student2, {});
  assert(accept.json.code === 0, 'student2 接单成功');
  const detail = await request('GET', `/api/tasks/${target.id}`, student2);
  const orderId = detail.json.data.order.id;
  assert(detail.json.data.task.pickup_code !== null, '接单人可以看到取件码');

  const duplicate = await request('POST', `/api/tasks/${target.id}/accept`, student3, {});
  assert(duplicate.status === 409, '同一任务重复接单返回 409');

  const prematureReview = await request('POST', `/api/orders/${orderId}/review`, student1, { rating: 5 });
  assert(prematureReview.status === 400, '订单未完成时不能评价');

  const wrongComplete = await request('POST', `/api/orders/${orderId}/complete`, student2, {});
  assert(wrongComplete.status === 403, '非发布者不能确认完成');

  const cancel = await request('POST', `/api/orders/${orderId}/cancel`, student1, { reason: '测试取消' });
  assert(cancel.json.code === 0, '发布者可以取消已接单订单');

  const afterCancel = await request('GET', `/api/tasks/${target.id}`, student2);
  assert(
    afterCancel.json.data.task.pickup_code === null && afterCancel.json.data.task.contact_phone === null,
    '取消订单后原接单人不再看到取件码和联系电话'
  );

  const released = await request('GET', '/api/tasks?status=pending&page=1&page_size=50', student1);
  assert(
    released.json.data.items.some((item) => item.id === target.id),
    '取消订单后任务重新回到任务大厅'
  );

  const acceptAgain = await request('POST', `/api/tasks/${target.id}/accept`, student3, {});
  assert(acceptAgain.json.code === 0, '回到大厅的任务可以被再次接单');
  const reorderId = acceptAgain.json.data.order_id;
  assert(reorderId === orderId, '再次接单复用原订单记录，保持一个任务一条订单');

  const reDetail = await request('GET', `/api/tasks/${target.id}`, student3);
  assert(reDetail.json.data.task.pickup_code !== null, '再次接单后可以看到取件码');

  const recancel = await request('POST', `/api/orders/${reorderId}/cancel`, student3, {
    reason: '测试再次取消'
  });
  assert(recancel.json.code === 0, '再次接单后仍然可以取消订单');

  const releasedAgain = await request('GET', '/api/tasks?status=pending&page=1&page_size=50', student1);
  assert(
    releasedAgain.json.data.items.some((item) => item.id === target.id),
    '再次取消后任务仍保留在任务大厅'
  );

  const duplicateReview = await request('POST', '/api/orders/4/review', student2, { rating: 4 });
  assert(duplicateReview.status === 409, '同一订单不能重复评价');

  const forbiddenAdmin = await request('GET', '/api/admin/stats', student1);
  assert(forbiddenAdmin.status === 403, '普通用户访问管理接口返回 403');

  const adminStats = await request('GET', '/api/admin/stats', admin);
  assert(adminStats.json.code === 0, '管理员可以访问统计接口');

  const badTask = await request('POST', '/api/tasks', student1, {
    type_id: 1,
    title: 'x',
    description: '短',
    pickup_location: '',
    delivery_location: '',
    contact_name: '',
    contact_phone: '123',
    reward: -1,
    deadline: '2000-01-01 00:00:00'
  });
  assert(badTask.status === 400, '非法任务参数被服务端拒绝');

  const injection = await request('GET', '/api/tasks?status=pending&keyword=' + encodeURIComponent("' OR 1=1 --"));
  assert(injection.json.code === 0 && injection.json.data.items.length === 0, '关键词参数化查询不会触发注入');

  const missing = await request('GET', '/api/tasks/999999');
  assert(missing.status === 404, '不存在的任务返回 404');

  console.log('\n全部异常与权限测试通过。');
}

main().catch((err) => {
  console.error('\n测试失败：' + err.message);
  process.exit(1);
});
