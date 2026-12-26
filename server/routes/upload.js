'use strict';

const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const { authRequired } = require('../middlewares/auth');
const { upload } = require('../middlewares/upload');
const controller = require('../controllers/uploadController');

const router = express.Router();

router.post('/', authRequired, upload.single('file'), asyncHandler(controller.uploadImage));

module.exports = router;
