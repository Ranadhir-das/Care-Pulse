const express = require('express');
const { getDashboardStats } = require('../controllers/adminController');
const { verifyAdmin } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/stats', verifyAdmin, getDashboardStats);

module.exports = router;
