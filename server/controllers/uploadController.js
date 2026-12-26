'use strict';

const { ok, fail } = require('../utils/response');

async function uploadImage(req, res) {
  if (!req.file) return fail(res, 400, '请选择要上传的图片');
  return ok(res, { url: `/uploads/${req.file.filename}` }, '上传成功');
}

module.exports = { uploadImage };
