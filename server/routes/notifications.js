const express = require('express');
const pool = require('../db');
const { verifyToken } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { idParamSchema } = require('../validation/schemas');

const router = express.Router();

router.get('/', verifyToken, async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT id, type, title, message, link, is_read, created_at
       FROM notifications
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 30`,
      [req.user.id]
    );
    const unreadCount = result.rows.filter((n) => !n.is_read).length;
    return res.status(200).json({ unreadCount, items: result.rows });
  } catch (err) {
    return next(err);
  }
});

router.patch('/read-all', verifyToken, async (req, res, next) => {
  try {
    await pool.query('UPDATE notifications SET is_read = true WHERE user_id = $1 AND is_read = false', [
      req.user.id,
    ]);
    return res.status(200).json({ message: 'All notifications marked as read' });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id/read', verifyToken, validate({ params: idParamSchema }), async (req, res, next) => {
  try {
    await pool.query('UPDATE notifications SET is_read = true WHERE id = $1 AND user_id = $2', [
      req.validated.params.id,
      req.user.id,
    ]);
    return res.status(200).json({ message: 'Notification marked as read' });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
