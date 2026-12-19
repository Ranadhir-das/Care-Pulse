const express = require('express');
const pool = require('../db');
const { verifyToken } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { idParamSchema, followUpStatusSchema } = require('../validation/schemas');
const { toDateISO } = require('../services/slotService');
const { buildGoogleMapsDirectionsUrl } = require('../services/geoService');

const router = express.Router();
router.use(verifyToken);

const computeDaysUntil = (dateISO) => {
  if (!dateISO) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const target = new Date(`${dateISO}T00:00:00`);
  return Math.round((target.getTime() - now.getTime()) / (24 * 60 * 60 * 1000));
};

// Patient's digital prescriptions
router.get('/prescriptions', async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT p.*, a.booking_code, a.token_number
       FROM prescriptions p
       JOIN appointments a ON a.id = p.appointment_id
       WHERE p.patient_id = $1
       ORDER BY p.created_at DESC`,
      [req.user.id]
    );
    return res.status(200).json(
      result.rows.map((r) => ({ ...r, follow_up_date: toDateISO(r.follow_up_date) }))
    );
  } catch (err) {
    return next(err);
  }
});

// Patient's follow-up reminders (with live days_until countdown)
router.get('/follow-ups', async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT f.*,
              d.name AS doctor_name, d.specialization, d.room_label, d.consultation_fee,
              c.name AS clinic_name, c.address AS clinic_address, c.phone AS clinic_phone,
              c.latitude, c.longitude,
              a.appointment_date AS previous_visit_date
       FROM follow_ups f
       JOIN doctors d ON d.id = f.doctor_id
       JOIN clinics c ON c.id = f.clinic_id
       JOIN appointments a ON a.id = f.appointment_id
       WHERE f.patient_id = $1
       ORDER BY CASE WHEN f.status = 'upcoming' THEN 0 ELSE 1 END, f.follow_up_date ASC`,
      [req.user.id]
    );

    const rows = result.rows.map((r) => {
      const followDate = toDateISO(r.follow_up_date);
      return {
        ...r,
        follow_up_date: followDate,
        previous_visit_date: toDateISO(r.previous_visit_date),
        days_until: computeDaysUntil(followDate),
        consultation_fee: Number(r.consultation_fee || 0),
        directions_url: buildGoogleMapsDirectionsUrl(r.latitude, r.longitude, r.clinic_address),
      };
    });

    return res.status(200).json(rows);
  } catch (err) {
    return next(err);
  }
});

router.patch(
  '/follow-ups/:id',
  validate({ params: idParamSchema, body: followUpStatusSchema }),
  async (req, res, next) => {
    try {
      const { id } = req.validated.params;
      const { status } = req.validated.body;
      const updated = await pool.query(
        `UPDATE follow_ups SET status = $1, updated_at = NOW()
         WHERE id = $2 AND patient_id = $3
         RETURNING *`,
        [status, id, req.user.id]
      );
      if (updated.rows.length === 0) return res.status(404).json({ error: 'Follow-up reminder not found' });
      return res.status(200).json({ followUp: updated.rows[0], message: 'Follow-up updated' });
    } catch (err) {
      return next(err);
    }
  }
);

module.exports = router;
