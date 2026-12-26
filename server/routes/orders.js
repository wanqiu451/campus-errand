'use strict';

const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const { authRequired } = require('../middlewares/auth');
const controller = require('../controllers/orderController');

const router = express.Router();

// 接单人查看“我的接单”
router.get('/my', authRequired, asyncHandler(controller.myOrders));
router.get('/:id', authRequired, asyncHandler(controller.detail));
router.post('/:id/deliver', authRequired, asyncHandler(controller.deliver));
router.post('/:id/complete', authRequired, asyncHandler(controller.complete));
router.post('/:id/cancel', authRequired, asyncHandler(controller.cancel));
router.post('/:id/review', authRequired, asyncHandler(controller.review));

module.exports = router;
