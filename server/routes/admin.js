'use strict';

const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const { authRequired, adminRequired } = require('../middlewares/auth');
const controller = require('../controllers/adminController');

const router = express.Router();

router.use(authRequired, adminRequired);
router.get('/stats', asyncHandler(controller.stats));
router.get('/users', asyncHandler(controller.users));
router.put('/users/:id/status', asyncHandler(controller.setUserStatus));
router.delete('/users/:id', asyncHandler(controller.deleteUser));
router.get('/tasks', asyncHandler(controller.tasks));
router.delete('/tasks/:id', asyncHandler(controller.deleteTask));
router.get('/orders', asyncHandler(controller.orders));
router.delete('/orders/:id', asyncHandler(controller.deleteOrder));

module.exports = router;
