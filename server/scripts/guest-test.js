'use strict';

// 游客脱敏测试：验证未登录访问只能看到脱敏数据，登录后恢复完整信息。
// 用法：node scripts/guest-test.js [baseUrl]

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

function isMaskedName(name) {
  return typeof name === 'string' && name.length > 0 && name.includes('*') && !name.startsWith('*');
}

async function main() {
  console.log('接口地址：' + baseUrl);
  const admin = await login('admin');
  const student3 = await login('student3');

  const guestList = await request('GET', '/api/tasks?status=pending&page=1&page_size=50');
  assert(guestList.status === 200 && guestList.json.code === 0, '游客可以浏览任务大厅');
  assert(guestList.json.data.items.length > 0, '游客列表存在演示任务');
  assert(
    guestList.json.data.items.every((item) => isMaskedName(item.publisher_real_name)),
    '游客列表中的发布者姓名全部脱敏'
  );
  assert(
    guestList.json.data.items.every(
      (item) => !/1[3-9]\d{9}/.test(item.description) && !/取件码[：:\s]*[A-Za-z0-9][A-Za-z0-9-]{2,}/.test(item.description)
    ),
    '游客列表正文中的手机号与取件码已脱敏'
  );
  assert(
    guestList.json.data.items.every((item) => item.cover_image === null),
    '游客列表不返回任务封面图'
  );

  const fullList = await request('GET', '/api/tasks?status=pending&page=1&page_size=50', admin);
  const fullMap = new Map(fullList.json.data.items.map((item) => [item.id, item]));
  const target = guestList.json.data.items.find((item) => {
    const full = fullMap.get(item.id);
    return full && /取件码[：:\s]*[A-Za-z0-9]/.test(full.description);
  }) || guestList.json.data.items[0];

  const guestDetail = await request('GET', `/api/tasks/${target.id}`);
  assert(guestDetail.status === 200 && guestDetail.json.code === 0, '游客可以查看任务详情');
  const guestTask = guestDetail.json.data.task;
  assert(guestTask.pickup_code === null && guestTask.contact_phone === null, '游客看不到取件码与联系电话');
  assert(isMaskedName(guestTask.contact_name), '游客详情中的联系人姓名已脱敏');
  assert(isMaskedName(guestTask.publisher_real_name), '游客详情中的发布者姓名已脱敏');
  assert(guestDetail.json.data.images.length === 0, '游客详情不返回任务图片');

  const fullDetail = await request('GET', `/api/tasks/${target.id}`, admin);
  const fullTask = fullDetail.json.data.task;
  assert(guestTask.contact_name !== fullTask.contact_name, '游客联系人与真实联系人不同');
  assert(guestTask.publisher_real_name !== fullTask.publisher_real_name, '游客发布者与真实发布者不同');
  assert(
    guestTask.pickup_location !== fullTask.pickup_location || guestTask.delivery_location !== fullTask.delivery_location,
    '游客详情中的门牌号已脱敏'
  );
  if (fullTask.pickup_code) {
    assert(!JSON.stringify(guestDetail.json).includes(fullTask.pickup_code), '游客详情响应中不含原始取件码');
  }
  assert(!/1[3-9]\d{9}/.test(JSON.stringify(guestDetail.json)), '游客详情响应中不含完整手机号');
  assert(!JSON.stringify(guestList.json).includes('/uploads/'), '游客列表响应中不含图片地址');
  assert(!JSON.stringify(guestDetail.json).includes('/uploads/'), '游客详情响应中不含图片地址');

  const loggedInDetail = await request('GET', `/api/tasks/${target.id}`, student3);
  assert(
    loggedInDetail.json.data.task.contact_name === fullTask.contact_name &&
      loggedInDetail.json.data.task.delivery_location === fullTask.delivery_location,
    '登录用户查看详情时恢复完整联系人与地址'
  );
  assert(loggedInDetail.json.data.images.length === fullDetail.json.data.images.length, '登录用户可以查看任务图片');

  const guestAccept = await request('POST', `/api/tasks/${target.id}/accept`, null, {});
  assert(guestAccept.status === 401, '游客不能接单，返回 401');

  console.log('\n全部游客脱敏测试通过。');
}

main().catch((err) => {
  console.error('\n测试失败：' + err.message);
  process.exit(1);
});
