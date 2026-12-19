const createNotification = async (db, { userId, type, title, message, link = null }) => {
  if (!userId) return;
  try {
    await db.query(
      `INSERT INTO notifications (user_id, type, title, message, link)
       VALUES ($1, $2, $3, $4, $5)`,
      [userId, type, title, message, link]
    );
  } catch (err) {
    console.error('Notification insert failed:', err.message);
  }
};

const notifyAllAdmins = async (db, { type, title, message, link = '/admin/bookings' }) => {
  try {
    await db.query(
      `INSERT INTO notifications (user_id, type, title, message, link)
       SELECT id, $1, $2, $3, $4
       FROM users
       WHERE role = 'admin' AND is_active = true`,
      [type, title, message, link]
    );
  } catch (err) {
    console.error('Admin broadcast notification failed:', err.message);
  }
};

module.exports = {
  createNotification,
  notifyAllAdmins,
};
