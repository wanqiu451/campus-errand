'use strict';

// 将 async 控制器抛出的异常交给统一错误处理中间件
module.exports = function asyncHandler(fn) {
  return function (req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};
