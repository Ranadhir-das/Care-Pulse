const pool = require('../db');

const getDashboardStats = async (req, res, next) => {
  try {
    const [countsResult, recentPatientsResult, recentDoctorsResult] = await Promise.all([
      pool.query(`
        SELECT
          (SELECT COUNT(*)::int FROM doctors) AS doctors,
          (SELECT COUNT(*)::int FROM users WHERE role = 'user') AS patients,
          (SELECT COUNT(*)::int FROM medical_stores) AS stores,
          (SELECT COUNT(*)::int FROM store_doctors) AS assignments,
          (SELECT COUNT(*)::int FROM appointments) AS appointments
      `),
      pool.query(`
        SELECT id, name, email, gender
        FROM users
        WHERE role = 'user'
        ORDER BY id DESC
        LIMIT 5
      `),
      pool.query(`
        SELECT id, name, specialization
        FROM doctors
        ORDER BY id DESC
        LIMIT 5
      `),
    ]);

    return res.status(200).json({
      counts: countsResult.rows[0],
      recentPatients: recentPatientsResult.rows,
      recentDoctors: recentDoctorsResult.rows,
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = { getDashboardStats };
