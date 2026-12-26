'use strict';

const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const controller = require('../controllers/taskController');

const router = express.Router();

router.get('/', asyncHandler(controller.listTypes));

module.exports = router;
