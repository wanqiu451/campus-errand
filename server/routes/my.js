'use strict';

const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const { authRequired } = require('../middlewares/auth');
const taskController = require('../controllers/taskController');

const router = express.Router();

router.get('/tasks', authRequired, asyncHandler(taskController.myPublished));

module.exports = router;
