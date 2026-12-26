'use strict';

const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const { authRequired } = require('../middlewares/auth');
const controller = require('../controllers/authController');

const router = express.Router();

router.post('/register', asyncHandler(controller.register));
router.post('/login', asyncHandler(controller.login));
router.get('/me', authRequired, asyncHandler(controller.me));
router.put('/profile', authRequired, asyncHandler(controller.updateProfile));
router.post('/change-password', authRequired, asyncHandler(controller.changePassword));

module.exports = router;
