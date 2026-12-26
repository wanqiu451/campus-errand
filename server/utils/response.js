'use strict';

// 统一响应格式：{ code, message, data }，code=0 表示成功。
function ok(res, data = null, message = '操作成功') {
  return res.json({ code: 0, message, data });
}

function fail(res, status, message) {
  return res.status(status).json({ code: status, message, data: null });
}

module.exports = { ok, fail };
