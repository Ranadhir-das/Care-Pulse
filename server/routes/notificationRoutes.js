const express = require('express');
const {
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} = require('../controllers/notificationController');
const { verifyToken } = require('../middleware/authMiddleware');
const validate = require('../middleware/validate');
const { idParamSchema } = require('../validation/schemas');

const router = express.Router();

router.use(verifyToken);

router.get('/', getNotifications);
router.patch('/read-all', markAllNotificationsRead);
router.patch('/:id/read', validate({ params: idParamSchema }), markNotificationRead);

module.exports = router;
