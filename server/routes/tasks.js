'use strict';

const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const { authRequired, optionalAuth } = require('../middlewares/auth');
const controller = require('../controllers/taskController');

const router = express.Router();

router.get('/', optionalAuth, asyncHandler(controller.list));
router.get('/:id', optionalAuth, asyncHandler(controller.detail));
router.post('/', authRequired, asyncHandler(controller.create));
router.put('/:id', authRequired, asyncHandler(controller.update));
router.post('/:id/cancel', authRequired, asyncHandler(controller.cancelTask));
router.post('/:id/accept', authRequired, asyncHandler(controller.accept));

module.exports = router;
