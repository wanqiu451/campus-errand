'use strict';

const { fail } = require('../utils/response');

function notFound(req, res) {
  return fail(res, 404, '接口不存在');
}

function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err && err.code === 'LIMIT_FILE_SIZE') {
    return fail(res, 400, '图片大小不能超过5MB');
  }
  if (err && err.type === 'entity.parse.failed') {
    return fail(res, 400, '请求数据格式错误');
  }
  if (err && err.status && err.status < 500) {
    return fail(res, err.status, err.message);
  }
  console.error('[server error]', err);
  return fail(res, 500, '服务器内部错误');
}

module.exports = { notFound, errorHandler };
