const express = require('express');
const bcrypt = require('bcrypt');
const pool = require('../db');
const { requireRole } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  idParamSchema,
  adminCreateClinicSchema,
  clinicStatusSchema,
  doctorPayloadSchema,
  adminUserUpdateSchema,
  inquiryStatusSchema,
} = require('../validation/schemas');
const {
  normalizeTime,
  formatTime12h,
  toDateISO,
  buildScheduleSummary,
} = require('../services/slotService');

const router = express.Router();
router.use(requireRole('admin'));

// Admin Dashboard Overview
router.get('/overview', async (req, res, next) => {
  try {
    const [countsRes, recentBookingsRes, recentClinicsRes] = await Promise.all([
      pool.query(`
        SELECT
          (SELECT COUNT(*)::int FROM clinics) AS clinics,
          (SELECT COUNT(*)::int FROM clinics WHERE status = 'pending') AS pending_clinics,
          (SELECT COUNT(*)::int FROM doctors WHERE is_active = true) AS doctors,
          (SELECT COUNT(*)::int FROM users WHERE role = 'patient') AS patients,
          (SELECT COUNT(*)::int FROM appointments) AS appointments,
          (SELECT COUNT(*)::int FROM prescriptions) AS prescriptions,
          (SELECT COUNT(*)::int FROM follow_ups WHERE status = 'upcoming') AS follow_ups,
          (SELECT COALESCE(SUM(booking_fee_paid), 0)::numeric(10,2) FROM appointments WHERE payment_status = 'paid') AS revenue,
          (SELECT COUNT(*)::int FROM contact_inquiries WHERE status = 'open') AS open_inquiries
      `),
      pool.query(`
        SELECT a.id, a.booking_code, a.appointment_date, a.slot_start_time, a.token_number,
               a.status, a.booking_fee_paid, a.patient_name,
               d.name AS doctor_name, d.room_label, c.name AS clinic_name
        FROM appointments a
        JOIN doctors d ON d.id = a.doctor_id
        JOIN clinics c ON c.id = a.clinic_id
        ORDER BY a.created_at DESC
        LIMIT 8
      `),
      pool.query(`
        SELECT c.id, c.name, c.clinic_type, c.city, c.status,
               (SELECT COUNT(*)::int FROM doctors d WHERE d.clinic_id = c.id AND d.is_active = true) AS doctor_count
        FROM clinics c
        ORDER BY c.id DESC
        LIMIT 5
      `),
    ]);

    const c = countsRes.rows[0];
    return res.status(200).json({
      counts: { ...c, revenue: Number(c.revenue || 0) },
      recentBookings: recentBookingsRes.rows.map((r) => ({
        ...r,
        appointment_date: toDateISO(r.appointment_date),
        slot_start_time: formatTime12h(r.slot_start_time),
        booking_fee_paid: Number(r.booking_fee_paid || 0),
      })),
      recentClinics: recentClinicsRes.rows,
    });
  } catch (err) {
    return next(err);
  }
});

// List all Clinics / Pharmacies with owner login, doctor count, booking count, Rx & revenue
router.get('/clinics', async (req, res, next) => {
  try {
    const result = await pool.query(`
      SELECT c.*,
             u.name AS owner_name, u.email AS owner_email, u.is_active AS owner_active,
             (SELECT COUNT(*)::int FROM doctors d WHERE d.clinic_id = c.id AND d.is_active = true) AS doctor_count,
             (SELECT COUNT(*)::int FROM appointments a WHERE a.clinic_id = c.id) AS booking_count,
             (SELECT COUNT(*)::int FROM prescriptions p WHERE p.clinic_id = c.id) AS rx_count,
             (SELECT COALESCE(SUM(a.booking_fee_paid), 0)::numeric(10,2)
              FROM appointments a WHERE a.clinic_id = c.id AND a.payment_status = 'paid') AS revenue
      FROM clinics c
      LEFT JOIN users u ON u.id = c.owner_id
      ORDER BY c.created_at DESC, c.id DESC
    `);

    return res.status(200).json(
      result.rows.map((r) => ({ ...r, revenue: Number(r.revenue || 0) }))
    );
  } catch (err) {
    return next(err);
  }
});

// 1-STEP ATOMIC Create Clinic / Pharmacy + Login Account (No juggling Users & Roles!)
router.post('/clinics', validate({ body: adminCreateClinicSchema }), async (req, res, next) => {
  const client = await pool.connect();
  try {
    const d = req.validated.body;
    const email = d.email.trim().toLowerCase();

    await client.query('BEGIN');

    const exists = await client.query('SELECT id FROM users WHERE LOWER(email) = $1', [email]);
    if (exists.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'A login account with this email already exists' });
    }

    const hash = await bcrypt.hash(d.password, 10);
    const userRes = await client.query(
      `INSERT INTO users (name, email, password, role, phone)
       VALUES ($1, $2, $3, 'clinic', $4)
       RETURNING id, name, email, role`,
      [d.owner_name?.trim() || `${d.name} Desk`, email, hash, d.phone]
    );

    const clinicRes = await client.query(
      `INSERT INTO clinics (
         owner_id, name, clinic_type, license_no, phone, address, city, pincode,
         latitude, longitude, opening_hours, status
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'active')
       RETURNING *`,
      [
        userRes.rows[0].id,
        d.name,
        d.clinic_type || 'pharmacy',
        d.license_no || null,
        d.phone,
        d.address,
        d.city || null,
        d.pincode || null,
        d.latitude ?? null,
        d.longitude ?? null,
        d.opening_hours || '09:00 AM - 09:00 PM',
      ]
    );

    await client.query('COMMIT');
    return res.status(201).json({
      clinic: { ...clinicRes.rows[0], owner_email: email },
      message: `${d.name} created with clinic login ${email}.`,
    });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
});

router.patch(
  '/clinics/:id/status',
  validate({ params: idParamSchema, body: clinicStatusSchema }),
  async (req, res, next) => {
    try {
      const { id } = req.validated.params;
      const { status } = req.validated.body;
      const updated = await pool.query(
        'UPDATE clinics SET status = $1 WHERE id = $2 RETURNING id, name, status',
        [status, id]
      );
      if (updated.rows.length === 0) return res.status(404).json({ error: 'Clinic not found' });
      return res.status(200).json({ clinic: updated.rows[0], message: `Clinic marked ${status}.` });
    } catch (err) {
      return next(err);
    }
  }
);

router.delete('/clinics/:id', validate({ params: idParamSchema }), async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { id } = req.validated.params;
    const appts = await client.query(
      'SELECT COUNT(*)::int AS count FROM appointments WHERE clinic_id = $1',
      [id]
    );
    if (appts.rows[0].count > 0) {
      return res.status(409).json({
        error: 'Cannot delete a clinic that has existing bookings. Suspend it instead.',
      });
    }

    await client.query('BEGIN');
    const cl = await client.query('DELETE FROM clinics WHERE id = $1 RETURNING owner_id', [id]);
    if (cl.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Clinic not found' });
    }
    if (cl.rows[0].owner_id) {
      await client.query("DELETE FROM users WHERE id = $1 AND role = 'clinic'", [
        cl.rows[0].owner_id,
      ]);
    }
    await client.query('COMMIT');
    return res.status(200).json({ message: 'Clinic and its login account removed.' });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
});

// Admin All Doctors across ALL Clinics
router.get('/doctors', async (req, res, next) => {
  try {
    const result = await pool.query(`
      SELECT d.*, c.name AS clinic_name, c.city,
             (SELECT COUNT(*)::int FROM appointments a WHERE a.doctor_id = d.id) AS booking_count
      FROM doctors d
      JOIN clinics c ON c.id = d.clinic_id
      ORDER BY c.name ASC, d.start_time ASC, d.name ASC
    `);
    return res.status(200).json(
      result.rows.map((r) => ({
        ...r,
        consultation_fee: Number(r.consultation_fee),
        booking_fee: Number(r.booking_fee),
        rating_avg: Number(r.rating_avg || 0),
        weekdays: (r.weekdays || []).map(Number),
        start_time: normalizeTime(r.start_time),
        end_time: normalizeTime(r.end_time),
        time_range: `${formatTime12h(r.start_time)} – ${formatTime12h(r.end_time)}`,
      }))
    );
  } catch (err) {
    return next(err);
  }
});

router.post('/doctors', validate({ body: doctorPayloadSchema }), async (req, res, next) => {
  try {
    const d = req.validated.body;
    if (!d.clinic_id) return res.status(400).json({ error: 'Please select a clinic/pharmacy' });
    const summary = buildScheduleSummary(d.weekdays);

    const inserted = await pool.query(
      `INSERT INTO doctors (
         clinic_id, name, qualification, registration_no, specialization, diseases,
         experience_years, room_label, consultation_fee, booking_fee, weekdays,
         start_time, end_time, slot_duration_mins, max_patients, available_days, is_active
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,true)
       RETURNING *`,
      [
        d.clinic_id,
        d.name,
        d.qualification || 'MBBS',
        d.registration_no || null,
        d.specialization,
        d.diseases,
        d.experience_years ?? 5,
        d.room_label || 'Chamber 1',
        d.consultation_fee,
        d.booking_fee,
        d.weekdays,
        d.start_time,
        d.end_time,
        d.slot_duration_mins ?? 15,
        d.max_patients ?? 16,
        summary,
      ]
    );
    return res.status(201).json({ doctor: inserted.rows[0], message: `Dr. ${d.name} added.` });
  } catch (err) {
    return next(err);
  }
});

router.delete('/doctors/:id', validate({ params: idParamSchema }), async (req, res, next) => {
  try {
    const { id } = req.validated.params;
    const appts = await pool.query('SELECT COUNT(*)::int AS count FROM appointments WHERE doctor_id = $1', [id]);
    if (appts.rows[0].count > 0) {
      await pool.query('UPDATE doctors SET is_active = false WHERE id = $1', [id]);
      return res.status(200).json({ message: 'Doctor deactivated (past bookings exist).' });
    }
    const del = await pool.query('DELETE FROM doctors WHERE id = $1 RETURNING id', [id]);
    if (del.rowCount === 0) return res.status(404).json({ error: 'Doctor not found' });
    return res.status(200).json({ message: 'Doctor deleted.' });
  } catch (err) {
    return next(err);
  }
});

// Admin Global Bookings & Contact Inquiries
router.get('/bookings', async (req, res, next) => {
  try {
    const result = await pool.query(`
      SELECT a.*,
             u.email AS patient_email,
             d.name AS doctor_name, d.specialization, d.room_label,
             c.name AS clinic_name,
             p.rx_number,
             f.follow_up_date
      FROM appointments a
      JOIN users u ON u.id = a.patient_id
      JOIN doctors d ON d.id = a.doctor_id
      JOIN clinics c ON c.id = a.clinic_id
      LEFT JOIN prescriptions p ON p.appointment_id = a.id
      LEFT JOIN follow_ups f ON f.appointment_id = a.id
      ORDER BY a.created_at DESC
      LIMIT 150
    `);
    return res.status(200).json(
      result.rows.map((r) => ({
        ...r,
        appointment_date: toDateISO(r.appointment_date),
        slot_label: `${formatTime12h(r.slot_start_time)} – ${formatTime12h(r.slot_end_time)}`,
        follow_up_date: toDateISO(r.follow_up_date),
        consultation_fee: Number(r.consultation_fee),
        booking_fee_paid: Number(r.booking_fee_paid),
        due_at_clinic: Number(r.due_at_clinic),
      }))
    );
  } catch (err) {
    return next(err);
  }
});

router.get('/inquiries', async (req, res, next) => {
  try {
    const result = await pool.query('SELECT * FROM contact_inquiries ORDER BY created_at DESC LIMIT 100');
    return res.status(200).json(result.rows);
  } catch (err) {
    return next(err);
  }
});

router.patch(
  '/inquiries/:id',
  validate({ params: idParamSchema, body: inquiryStatusSchema }),
  async (req, res, next) => {
    try {
      const updated = await pool.query(
        'UPDATE contact_inquiries SET status = $1 WHERE id = $2 RETURNING *',
        [req.validated.body.status, req.validated.params.id]
      );
      if (updated.rows.length === 0) return res.status(404).json({ error: 'Inquiry not found' });
      return res.status(200).json({ inquiry: updated.rows[0], message: 'Inquiry updated.' });
    } catch (err) {
      return next(err);
    }
  }
);

// Clean Users Directory (Admins, Clinics, Patients — read & toggle active/suspended)
router.get('/users', async (req, res, next) => {
  try {
    const result = await pool.query(`
      SELECT u.id, u.name, u.email, u.role, u.phone, u.gender, u.blood_group, u.is_active, u.created_at,
             c.name AS clinic_name,
             (SELECT COUNT(*)::int FROM appointments a WHERE a.patient_id = u.id) AS booking_count,
             (SELECT COUNT(*)::int FROM prescriptions p WHERE p.patient_id = u.id) AS rx_count
      FROM users u
      LEFT JOIN clinics c ON c.owner_id = u.id
      ORDER BY u.id DESC
    `);
    return res.status(200).json(result.rows);
  } catch (err) {
    return next(err);
  }
});

router.patch(
  '/users/:id',
  validate({ params: idParamSchema, body: adminUserUpdateSchema }),
  async (req, res, next) => {
    try {
      const { id } = req.validated.params;
      if (id === req.user.id && req.validated.body.is_active === false) {
        return res.status(400).json({ error: 'You cannot suspend your own Admin account' });
      }
      const updated = await pool.query(
        'UPDATE users SET is_active = $1 WHERE id = $2 RETURNING id, name, email, role, is_active',
        [req.validated.body.is_active, id]
      );
      if (updated.rows.length === 0) return res.status(404).json({ error: 'User not found' });
      return res.status(200).json({ user: updated.rows[0], message: 'Account status updated.' });
    } catch (err) {
      return next(err);
    }
  }
);

module.exports = router;
