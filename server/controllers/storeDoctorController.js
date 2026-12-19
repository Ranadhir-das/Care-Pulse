const pool = require('../db');
const { buildScheduleSummary, normalizeTime } = require('../services/slotService');

const getLinks = async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT
         sd.id,
         sd.doctor_id,
         d.name AS doctor_name,
         d.qualification,
         d.specialization,
         sd.store_id,
         s.store_name,
         s.address,
         s.city,
         sd.consultation_fee,
         sd.booking_fee,
         sd.schedule_type,
         COALESCE(sd.weekdays, '{}') AS weekdays,
         sd.start_time,
         sd.end_time,
         sd.slot_duration_mins,
         sd.max_patients,
         sd.available_days,
         sd.is_active,
         (SELECT COUNT(*)::int FROM appointments a
          WHERE a.store_doctor_id = sd.id AND a.status <> 'expired') AS booking_count
       FROM store_doctors sd
       JOIN doctors d ON d.id = sd.doctor_id
       JOIN medical_stores s ON s.id = sd.store_id
       ORDER BY d.name ASC, s.store_name ASC`
    );

    const rows = result.rows.map((r) => ({
      ...r,
      consultation_fee: Number(r.consultation_fee || 0),
      booking_fee: Number(r.booking_fee || 0),
      weekdays: (r.weekdays || []).map(Number),
      start_time: normalizeTime(r.start_time),
      end_time: normalizeTime(r.end_time),
    }));

    return res.status(200).json(rows);
  } catch (err) {
    return next(err);
  }
};

const linkDoctor = async (req, res, next) => {
  try {
    const {
      doctor_id,
      store_id,
      consultation_fee,
      booking_fee,
      available_days,
      weekdays,
      start_time,
      end_time,
      slot_duration_mins,
      max_patients,
    } = req.validated.body;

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

    const cleanWeekdays =
      Array.isArray(weekdays) && weekdays.length > 0
        ? [...new Set(weekdays.map(Number))].sort()
        : [1, 3, 5];
    const cleanStart = start_time || '10:30';
    const cleanEnd = end_time || '14:00';
    const cleanBookingFee =
      booking_fee !== undefined ? Math.min(consultation_fee, booking_fee) : Math.min(100, consultation_fee);
    const cleanDuration = slot_duration_mins || 15;
    const cleanMax = max_patients || 16;
    const summaryText =
      available_days?.trim() || buildScheduleSummary(cleanWeekdays, 'weekly', []);

    const result = await pool.query(
      `INSERT INTO store_doctors (
         doctor_id, store_id, consultation_fee, booking_fee, schedule_type,
         weekdays, start_time, end_time, slot_duration_mins, max_patients,
         available_days, is_active
       )
       VALUES ($1, $2, $3, $4, 'weekly', $5, $6, $7, $8, $9, $10, true)
       RETURNING id, doctor_id, store_id, consultation_fee, booking_fee,
                 weekdays, start_time, end_time, slot_duration_mins, max_patients, available_days`,
      [
        doctor_id,
        store_id,
        consultation_fee,
        cleanBookingFee,
        cleanWeekdays,
        cleanStart,
        cleanEnd,
        cleanDuration,
        cleanMax,
        summaryText,
      ]
    );

    const row = result.rows[0];
    return res.status(201).json({
      ...row,
      consultation_fee: Number(row.consultation_fee),
      booking_fee: Number(row.booking_fee),
      start_time: normalizeTime(row.start_time),
      end_time: normalizeTime(row.end_time),
    });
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
