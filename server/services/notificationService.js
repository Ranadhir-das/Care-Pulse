const createNotification = async (dbClient, { userId, type, title, message, link = null }) => {
  if (!userId) return null;
  try {
    const res = await dbClient.query(
      `INSERT INTO notifications (user_id, type, title, message, link)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, user_id, type, title, message, link, is_read, created_at`,
      [userId, type, title, message, link]
    );
    return res.rows[0];
  } catch (err) {
    console.error('Notification write failed:', err.message);
    return null;
  }
};

module.exports = { createNotification };
