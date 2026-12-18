const pool = require('../db');

const getDoctorCount = async (req, res, next) => {
  try {
    const result = await pool.query('SELECT COUNT(*)::int AS count FROM doctors');
    return res.status(200).json({ count: result.rows[0].count });
  } catch (err) {
    return next(err);
  }
};

const getAllDoctors = async (req, res, next) => {
  try {
    const result = await pool.query(
      'SELECT id, name, specialization, disease_expertise FROM doctors ORDER BY name ASC'
    );
    return res.status(200).json(result.rows);
  } catch (err) {
    return next(err);
  }
};

const searchDoctors = async (req, res, next) => {
  try {
    const q = req.validated?.query?.q?.trim();

    const baseQuery = `
      SELECT
        sd.id AS assignment_id,
        d.id AS doctor_id,
        d.name,
        d.specialization,
        COALESCE(d.disease_expertise, '{}') AS disease_expertise,
        s.id AS store_id,
        s.store_name,
        s.address,
        s.contact_info,
        sd.consultation_fee,
        sd.available_days
      FROM doctors d
      JOIN store_doctors sd ON d.id = sd.doctor_id
      JOIN medical_stores s ON s.id = sd.store_id
    `;

    if (q) {
      const pattern = `%${q}%`;
      const result = await pool.query(
        `${baseQuery}
         WHERE d.name ILIKE $1
            OR d.specialization ILIKE $1
            OR array_to_string(COALESCE(d.disease_expertise, '{}'), ' ') ILIKE $1
            OR s.store_name ILIKE $1
            OR s.address ILIKE $1
         ORDER BY d.name ASC`,
        [pattern]
      );
      return res.status(200).json(result.rows);
    }

    const result = await pool.query(`${baseQuery} ORDER BY d.name ASC`);
    return res.status(200).json(result.rows);
  } catch (err) {
    return next(err);
  }
};

const addDoctor = async (req, res, next) => {
  try {
    const { name, specialization, disease_expertise } = req.validated.body;
    const cleanedExpertise = disease_expertise
      .map((item) => item.trim())
      .filter(Boolean);

    const result = await pool.query(
      `INSERT INTO doctors (name, specialization, disease_expertise)
       VALUES ($1, $2, $3)
       RETURNING id, name, specialization, disease_expertise`,
      [name.trim(), specialization.trim(), cleanedExpertise]
    );

    return res.status(201).json(result.rows[0]);
  } catch (err) {
    return next(err);
  }
};

const updateDoctor = async (req, res, next) => {
  try {
    const { id } = req.validated.params;
    const { name, specialization, disease_expertise } = req.validated.body;
    const cleanedExpertise = disease_expertise
      .map((item) => item.trim())
      .filter(Boolean);

    const result = await pool.query(
      `UPDATE doctors
       SET name = $1, specialization = $2, disease_expertise = $3
       WHERE id = $4
       RETURNING id, name, specialization, disease_expertise`,
      [name.trim(), specialization.trim(), cleanedExpertise, id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Doctor not found' });
    }

    return res.status(200).json(result.rows[0]);
  } catch (err) {
    return next(err);
  }
};

const deleteDoctor = async (req, res, next) => {
  try {
    const { id } = req.validated.params;
    const result = await pool.query('DELETE FROM doctors WHERE id = $1 RETURNING id', [id]);

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Doctor not found' });
    }

    return res.status(200).json({ message: 'Doctor deleted successfully' });
  } catch (err) {
    if (err.code === '23503') {
      return res.status(409).json({
        error: 'Cannot delete this doctor while assigned to a medical store. Unlink them first.',
      });
    }
    return next(err);
  }
};

module.exports = {
  getDoctorCount,
  getAllDoctors,
  searchDoctors,
  addDoctor,
  updateDoctor,
  deleteDoctor,
};
