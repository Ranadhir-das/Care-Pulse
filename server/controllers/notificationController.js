const pool = require('../db');

const getNotifications = async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT id, type, title, message, link, is_read, created_at
       FROM notifications
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 25`,
      [req.user.id]
    );
    const unreadCount = result.rows.filter((n) => !n.is_read).length;
    return res.status(200).json({ notifications: result.rows, unreadCount });
  } catch (err) {
    return next(err);
  }
};

const markNotificationRead = async (req, res, next) => {
  try {
    const { id } = req.validated.params;
    await pool.query('UPDATE notifications SET is_read = true WHERE id = $1 AND user_id = $2', [
      id,
      req.user.id,
    ]);
    return res.status(200).json({ message: 'Marked as read' });
  } catch (err) {
    return next(err);
  }
};

const markAllNotificationsRead = async (req, res, next) => {
  try {
    await pool.query('UPDATE notifications SET is_read = true WHERE user_id = $1', [req.user.id]);
    return res.status(200).json({ message: 'All notifications marked as read' });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
};
