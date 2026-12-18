const pool = require('../db');

const getLinks = async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT
         sd.id,
         sd.doctor_id,
         d.name AS doctor_name,
         d.specialization,
         sd.store_id,
         s.store_name,
         s.address,
         sd.consultation_fee,
         sd.available_days
       FROM store_doctors sd
       JOIN doctors d ON d.id = sd.doctor_id
       JOIN medical_stores s ON s.id = sd.store_id
       ORDER BY d.name ASC, s.store_name ASC`
    );
    return res.status(200).json(result.rows);
  } catch (err) {
    return next(err);
  }
};

const linkDoctor = async (req, res, next) => {
  try {
    const { doctor_id, store_id, consultation_fee, available_days } = req.validated.body;

    const [doctorRes, storeRes, existingRes] = await Promise.all([
      pool.query('SELECT id FROM doctors WHERE id = $1', [doctor_id]),
      pool.query('SELECT id FROM medical_stores WHERE id = $1', [store_id]),
      pool.query(
        'SELECT id FROM store_doctors WHERE doctor_id = $1 AND store_id = $2',
        [doctor_id, store_id]
      ),
    ]);

    if (doctorRes.rows.length === 0) {
      return res.status(404).json({ error: 'Selected doctor not found' });
    }
    if (storeRes.rows.length === 0) {
      return res.status(404).json({ error: 'Selected medical store not found' });
    }
    if (existingRes.rows.length > 0) {
      return res.status(409).json({ error: 'This doctor is already linked to the selected store' });
    }

    const result = await pool.query(
      `INSERT INTO store_doctors (doctor_id, store_id, consultation_fee, available_days)
       VALUES ($1, $2, $3, $4)
       RETURNING id, doctor_id, store_id, consultation_fee, available_days`,
      [doctor_id, store_id, consultation_fee, available_days.trim()]
    );

    return res.status(201).json(result.rows[0]);
  } catch (err) {
    return next(err);
  }
};

const unlinkDoctor = async (req, res, next) => {
  try {
    const { id } = req.validated.params;
    const result = await pool.query('DELETE FROM store_doctors WHERE id = $1 RETURNING id', [id]);

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Assignment not found' });
    }

    return res.status(200).json({ message: 'Doctor unlinked from store successfully' });
  } catch (err) {
    if (err.code === '23503') {
      return res.status(409).json({
        error: 'Cannot unlink this assignment because existing appointments reference it.',
      });
    }
    return next(err);
  }
};

module.exports = {
  getLinks,
  linkDoctor,
  unlinkDoctor,
};
