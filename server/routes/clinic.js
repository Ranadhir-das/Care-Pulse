const express = require('express');
const crypto = require('crypto');
const pool = require('../db');
const { requireRole } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  idParamSchema,
  clinicProfileUpdateSchema,
  doctorPayloadSchema,
  bookingStatusSchema,
  prescriptionSchema,
  followUpSchema,
} = require('../validation/schemas');
const {
  normalizeTime,
  formatTime12h,
  toDateISO,
  buildScheduleSummary,
} = require('../services/slotService');
const { createNotification } = require('../services/notificationService');

const router = express.Router();
router.use(requireRole('clinic', 'admin'));

const getOwnedClinic = async (user, requestedClinicId = null) => {
  if (user.role === 'admin' && requestedClinicId) {
    const r = await pool.query('SELECT * FROM clinics WHERE id = $1', [requestedClinicId]);
    return r.rows[0] || null;
  }
  const r = await pool.query('SELECT * FROM clinics WHERE owner_id = $1 LIMIT 1', [user.id]);
  return r.rows[0] || null;
};

// Clinic Dashboard summary + live queue + doctors
router.get('/dashboard', async (req, res, next) => {
  try {
    const clinic = await getOwnedClinic(req.user, req.query.clinicId);
    if (!clinic) {
      return res.status(404).json({ error: 'No clinic linked to this account' });
    }

    const [statsRes, queueRes, docsRes] = await Promise.all([
      pool.query(
        `SELECT
           (SELECT COUNT(*)::int FROM doctors WHERE clinic_id = $1 AND is_active = true) AS doctors,
           (SELECT COUNT(*)::int FROM appointments WHERE clinic_id = $1 AND appointment_date = CURRENT_DATE AND status IN ('confirmed', 'checked_in', 'completed')) AS today_bookings,
           (SELECT COUNT(*)::int FROM appointments WHERE clinic_id = $1 AND appointment_date >= CURRENT_DATE AND status IN ('confirmed', 'checked_in')) AS upcoming_bookings,
           (SELECT COUNT(*)::int FROM prescriptions WHERE clinic_id = $1) AS prescriptions,
           (SELECT COUNT(*)::int FROM follow_ups WHERE clinic_id = $1 AND status = 'upcoming') AS upcoming_follow_ups,
           (SELECT COALESCE(SUM(booking_fee_paid), 0)::numeric(10,2) FROM appointments WHERE clinic_id = $1 AND payment_status = 'paid') AS revenue`,
        [clinic.id]
      ),
      pool.query(
        `SELECT a.id, a.booking_code, a.appointment_date, a.slot_start_time, a.slot_end_time,
                a.token_number, a.patient_name, a.patient_phone, a.status, a.due_at_clinic,
                d.name AS doctor_name, d.specialization, d.room_label,
                p.rx_number, f.follow_up_date
         FROM appointments a
         JOIN doctors d ON d.id = a.doctor_id
         LEFT JOIN prescriptions p ON p.appointment_id = a.id
         LEFT JOIN follow_ups f ON f.appointment_id = a.id
         WHERE a.clinic_id = $1 AND a.status IN ('confirmed', 'checked_in', 'completed')
         ORDER BY CASE WHEN a.status IN ('confirmed', 'checked_in') THEN 0 ELSE 1 END,
                  a.appointment_date ASC, a.slot_start_time ASC
         LIMIT 8`,
        [clinic.id]
      ),
      pool.query(
        `SELECT id, name, qualification, specialization, room_label, consultation_fee, booking_fee,
                weekdays, start_time, end_time, available_days, rating_avg, rating_count, is_active
         FROM doctors
         WHERE clinic_id = $1 AND is_active = true
         ORDER BY start_time ASC, name ASC`,
        [clinic.id]
      ),
    ]);

    const s = statsRes.rows[0];
    return res.status(200).json({
      clinic,
      stats: {
        doctors: s.doctors,
        todayBookings: s.today_bookings,
        upcomingBookings: s.upcoming_bookings,
        prescriptions: s.prescriptions,
        upcomingFollowUps: s.upcoming_follow_ups,
        revenue: Number(s.revenue || 0),
      },
      queue: queueRes.rows.map((r) => ({
        ...r,
        appointment_date: toDateISO(r.appointment_date),
        slot_start_time: normalizeTime(r.slot_start_time),
        slot_end_time: normalizeTime(r.slot_end_time),
        slot_label: `${formatTime12h(r.slot_start_time)} – ${formatTime12h(r.slot_end_time)}`,
        follow_up_date: toDateISO(r.follow_up_date),
        due_at_clinic: Number(r.due_at_clinic || 0),
      })),
      doctors: docsRes.rows.map((d) => ({
        ...d,
        consultation_fee: Number(d.consultation_fee),
        booking_fee: Number(d.booking_fee),
        rating_avg: Number(d.rating_avg || 0),
        start_time: normalizeTime(d.start_time),
        end_time: normalizeTime(d.end_time),
        time_range: `${formatTime12h(d.start_time)} – ${formatTime12h(d.end_time)}`,
      })),
    });
  } catch (err) {
    return next(err);
  }
});

// Clinic profile, GPS pin & PDF prescription letterhead
router.get('/profile', async (req, res, next) => {
  try {
    const clinic = await getOwnedClinic(req.user, req.query.clinicId);
    if (!clinic) return res.status(404).json({ error: 'Clinic profile not found' });
    return res.status(200).json({ clinic });
  } catch (err) {
    return next(err);
  }
});

router.put('/profile', validate({ body: clinicProfileUpdateSchema }), async (req, res, next) => {
  try {
    const clinic = await getOwnedClinic(req.user, req.query.clinicId);
    if (!clinic) return res.status(404).json({ error: 'Clinic profile not found' });
    const d = req.validated.body;

    const updated = await pool.query(
      `UPDATE clinics
       SET name = $1,
           clinic_type = COALESCE($2, clinic_type),
           license_no = $3,
           phone = $4,
           address = $5,
           city = $6,
           pincode = $7,
           latitude = $8,
           longitude = $9,
           opening_hours = $10,
           rx_tagline = $11,
           rx_header_note = $12,
           rx_footer_note = $13,
           rx_accent_color = $14
       WHERE id = $15
       RETURNING *`,
      [
        d.name,
        d.clinic_type || clinic.clinic_type,
        d.license_no || null,
        d.phone,
        d.address,
        d.city || null,
        d.pincode || null,
        d.latitude ?? clinic.latitude,
        d.longitude ?? clinic.longitude,
        d.opening_hours || clinic.opening_hours,
        d.rx_tagline || clinic.rx_tagline,
        d.rx_header_note || null,
        d.rx_footer_note || clinic.rx_footer_note,
        d.rx_accent_color || clinic.rx_accent_color || '#2563eb',
        clinic.id,
      ]
    );

    return res.status(200).json({
      clinic: updated.rows[0],
      message: 'Clinic location and PDF letterhead saved.',
    });
  } catch (err) {
    return next(err);
  }
});

// Clinic Doctors CRUD (supports multiple doctors consulting at the same time in different chambers/rooms)
router.get('/doctors', async (req, res, next) => {
  try {
    const clinic = await getOwnedClinic(req.user, req.query.clinicId);
    if (!clinic) return res.status(200).json([]);

    const result = await pool.query(
      `SELECT d.*,
              (SELECT COUNT(*)::int FROM appointments a WHERE a.doctor_id = d.id AND a.status IN ('confirmed', 'checked_in')) AS active_bookings
       FROM doctors d
       WHERE d.clinic_id = $1
       ORDER BY d.is_active DESC, d.start_time ASC, d.name ASC`,
      [clinic.id]
    );

    return res.status(200).json(
      result.rows.map((row) => ({
        ...row,
        consultation_fee: Number(row.consultation_fee),
        booking_fee: Number(row.booking_fee),
        rating_avg: Number(row.rating_avg || 0),
        weekdays: (row.weekdays || []).map(Number),
        start_time: normalizeTime(row.start_time),
        end_time: normalizeTime(row.end_time),
        time_range: `${formatTime12h(row.start_time)} – ${formatTime12h(row.end_time)}`,
      }))
    );
  } catch (err) {
    return next(err);
  }
});

router.post('/doctors', validate({ body: doctorPayloadSchema }), async (req, res, next) => {
  try {
    const clinic = await getOwnedClinic(req.user, req.query.clinicId);
    if (!clinic) return res.status(400).json({ error: 'Clinic profile is required first' });
    const d = req.validated.body;
    const summary = buildScheduleSummary(d.weekdays);

    const inserted = await pool.query(
      `INSERT INTO doctors (
         clinic_id, name, qualification, registration_no, specialization, diseases,
         experience_years, room_label, consultation_fee, booking_fee, weekdays,
         start_time, end_time, slot_duration_mins, max_patients, specific_dates,
         available_days, is_active
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16::jsonb,$17,$18)
       RETURNING *`,
      [
        clinic.id,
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
        JSON.stringify(d.specific_dates || []),
        summary,
        d.is_active ?? true,
      ]
    );

    return res.status(201).json({
      doctor: inserted.rows[0],
      message: `Dr. ${d.name} added to ${clinic.name} (${d.room_label || 'Chamber 1'}).`,
    });
  } catch (err) {
    return next(err);
  }
});

router.put(
  '/doctors/:id',
  validate({ params: idParamSchema, body: doctorPayloadSchema }),
  async (req, res, next) => {
    try {
      const clinic = await getOwnedClinic(req.user, req.query.clinicId);
      if (!clinic) return res.status(404).json({ error: 'Clinic not found' });
      const { id } = req.validated.params;
      const d = req.validated.body;
      const summary = buildScheduleSummary(d.weekdays);

      const updated = await pool.query(
        `UPDATE doctors
         SET name = $1, qualification = $2, registration_no = $3, specialization = $4,
             diseases = $5, experience_years = $6, room_label = $7,
             consultation_fee = $8, booking_fee = $9, weekdays = $10,
             start_time = $11, end_time = $12, slot_duration_mins = $13,
             max_patients = $14, specific_dates = $15::jsonb, available_days = $16,
             is_active = $17
         WHERE id = $18 AND clinic_id = $19
         RETURNING *`,
        [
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
          JSON.stringify(d.specific_dates || []),
          summary,
          d.is_active ?? true,
          id,
          clinic.id,
        ]
      );

      if (updated.rows.length === 0) {
        return res.status(404).json({ error: 'Doctor not found in your clinic' });
      }
      return res.status(200).json({ doctor: updated.rows[0], message: `Dr. ${d.name} updated.` });
    } catch (err) {
      return next(err);
    }
  }
);

router.delete('/doctors/:id', validate({ params: idParamSchema }), async (req, res, next) => {
  try {
    const clinic = await getOwnedClinic(req.user, req.query.clinicId);
    if (!clinic) return res.status(404).json({ error: 'Clinic not found' });
    const { id } = req.validated.params;

    const appts = await pool.query(
      'SELECT COUNT(*)::int AS count FROM appointments WHERE doctor_id = $1',
      [id]
    );
    if (appts.rows[0].count > 0) {
      const archived = await pool.query(
        'UPDATE doctors SET is_active = false WHERE id = $1 AND clinic_id = $2 RETURNING id',
        [id, clinic.id]
      );
      if (archived.rowCount === 0) return res.status(404).json({ error: 'Doctor not found' });
      return res.status(200).json({
        archived: true,
        message: 'Doctor deactivated (kept archived because past appointments exist).',
      });
    }

    const del = await pool.query('DELETE FROM doctors WHERE id = $1 AND clinic_id = $2 RETURNING id', [
      id,
      clinic.id,
    ]);
    if (del.rowCount === 0) return res.status(404).json({ error: 'Doctor not found' });
    return res.status(200).json({ message: 'Doctor removed successfully.' });
  } catch (err) {
    return next(err);
  }
});

// Clinic Incoming Bookings Queue
router.get('/bookings', async (req, res, next) => {
  try {
    const clinic = await getOwnedClinic(req.user, req.query.clinicId);
    if (!clinic) return res.status(200).json([]);

    const { status, date } = req.query;
    const conds = ['a.clinic_id = $1'];
    const params = [clinic.id];

    if (status && status !== 'all') {
      params.push(status);
      conds.push(`a.status = $${params.length}`);
    }
    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
      params.push(date);
      conds.push(`a.appointment_date = $${params.length}`);
    }

    const result = await pool.query(
      `SELECT a.*,
              d.name AS doctor_name, d.qualification AS doctor_qualification,
              d.specialization AS doctor_specialization, d.room_label,
              u.email AS patient_email,
              p.id AS prescription_id, p.rx_number,
              f.id AS follow_up_id, f.follow_up_date, f.reason AS follow_up_reason, f.status AS follow_up_status
       FROM appointments a
       JOIN doctors d ON d.id = a.doctor_id
       JOIN users u ON u.id = a.patient_id
       LEFT JOIN prescriptions p ON p.appointment_id = a.id
       LEFT JOIN follow_ups f ON f.appointment_id = a.id
       WHERE ${conds.join(' AND ')}
       ORDER BY a.appointment_date DESC, a.slot_start_time ASC`,
      params
    );

    return res.status(200).json(
      result.rows.map((r) => ({
        ...r,
        appointment_date: toDateISO(r.appointment_date),
        slot_start_time: normalizeTime(r.slot_start_time),
        slot_end_time: normalizeTime(r.slot_end_time),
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

router.patch(
  '/bookings/:id/status',
  validate({ params: idParamSchema, body: bookingStatusSchema }),
  async (req, res, next) => {
    try {
      const clinic = await getOwnedClinic(req.user, req.query.clinicId);
      if (!clinic) return res.status(404).json({ error: 'Clinic not found' });
      const { id } = req.validated.params;
      const { status } = req.validated.body;

      const updated = await pool.query(
        `UPDATE appointments SET status = $1 WHERE id = $2 AND clinic_id = $3 RETURNING *`,
        [status, id, clinic.id]
      );
      if (updated.rows.length === 0) return res.status(404).json({ error: 'Booking not found' });

      const appt = updated.rows[0];
      if (status === 'completed') {
        await createNotification(pool, {
          userId: appt.patient_id,
          type: 'visit_completed',
          title: 'Consultation Completed',
          message: `Your visit (${appt.booking_code}) at ${clinic.name} is complete. Rate your doctor or view your PDF prescription.`,
          link: '/dashboard',
        });
      }

      return res.status(200).json({ appointment: appt, message: `Status updated to ${status.replace('_', ' ')}.` });
    } catch (err) {
      return next(err);
    }
  }
);

// Clinic Prescriptions (Issue / Edit PDF Rx + Auto-Sync Follow-Up Reminder + Patient Notification)
router.get('/prescriptions', async (req, res, next) => {
  try {
    const clinic = await getOwnedClinic(req.user, req.query.clinicId);
    if (!clinic) return res.status(200).json([]);

    const result = await pool.query(
      `SELECT p.*, a.booking_code, a.token_number
       FROM prescriptions p
       JOIN appointments a ON a.id = p.appointment_id
       WHERE p.clinic_id = $1
       ORDER BY p.updated_at DESC`,
      [clinic.id]
    );
    return res.status(200).json(
      result.rows.map((r) => ({ ...r, follow_up_date: toDateISO(r.follow_up_date) }))
    );
  } catch (err) {
    return next(err);
  }
});

router.post('/prescriptions', validate({ body: prescriptionSchema }), async (req, res, next) => {
  const client = await pool.connect();
  try {
    const clinic = await getOwnedClinic(req.user, req.query.clinicId);
    if (!clinic) return res.status(404).json({ error: 'Clinic not found' });
    const d = req.validated.body;

    await client.query('BEGIN');

    const apptRes = await client.query(
      `SELECT a.*, doc.name AS doctor_name, doc.qualification, doc.registration_no,
              doc.specialization, doc.room_label
       FROM appointments a
       JOIN doctors doc ON doc.id = a.doctor_id
       WHERE a.id = $1 AND a.clinic_id = $2`,
      [d.appointment_id, clinic.id]
    );
    if (apptRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Appointment not found for your clinic' });
    }
    const appt = apptRes.rows[0];

    const clinicSnapshot = {
      name: clinic.name,
      address: clinic.address,
      city: clinic.city,
      pincode: clinic.pincode,
      phone: clinic.phone,
      license_no: clinic.license_no,
      rx_tagline: clinic.rx_tagline,
      rx_header_note: clinic.rx_header_note,
      rx_footer_note: clinic.rx_footer_note,
      rx_accent_color: clinic.rx_accent_color || '#2563eb',
    };
    const doctorSnapshot = {
      name: appt.doctor_name,
      qualification: appt.qualification,
      registration_no: appt.registration_no,
      specialization: appt.specialization,
      room_label: appt.room_label || 'Chamber 1',
    };
    const patientSnapshot = {
      name: appt.patient_name,
      phone: appt.patient_phone,
      age: appt.patient_age,
      gender: appt.patient_gender,
      visit_date: toDateISO(appt.appointment_date),
      booking_code: appt.booking_code,
      token_number: appt.token_number,
    };

    const existingRx = await client.query(
      'SELECT id, rx_number FROM prescriptions WHERE appointment_id = $1',
      [appt.id]
    );
    const rxNumber =
      existingRx.rows[0]?.rx_number ||
      `RX-${new Date().getFullYear()}-${crypto.randomInt(10000, 99999)}`;

    const rxResult = await client.query(
      `INSERT INTO prescriptions (
         rx_number, appointment_id, patient_id, clinic_id, doctor_id,
         clinic_snapshot, doctor_snapshot, patient_snapshot,
         vitals, symptoms, diagnosis, medications, lab_tests, advice,
         follow_up_date, follow_up_note
       )
       VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb,$8::jsonb,$9::jsonb,$10,$11,$12::jsonb,$13,$14,$15,$16)
       ON CONFLICT (appointment_id) DO UPDATE SET
         clinic_snapshot = EXCLUDED.clinic_snapshot,
         doctor_snapshot = EXCLUDED.doctor_snapshot,
         patient_snapshot = EXCLUDED.patient_snapshot,
         vitals = EXCLUDED.vitals,
         symptoms = EXCLUDED.symptoms,
         diagnosis = EXCLUDED.diagnosis,
         medications = EXCLUDED.medications,
         lab_tests = EXCLUDED.lab_tests,
         advice = EXCLUDED.advice,
         follow_up_date = EXCLUDED.follow_up_date,
         follow_up_note = EXCLUDED.follow_up_note,
         updated_at = NOW()
       RETURNING *`,
      [
        rxNumber,
        appt.id,
        appt.patient_id,
        clinic.id,
        appt.doctor_id,
        JSON.stringify(clinicSnapshot),
        JSON.stringify(doctorSnapshot),
        JSON.stringify(patientSnapshot),
        JSON.stringify(d.vitals || {}),
        d.symptoms || null,
        d.diagnosis,
        JSON.stringify(d.medications),
        d.lab_tests || null,
        d.advice || null,
        d.follow_up_date || null,
        d.follow_up_note || null,
      ]
    );

    const savedRx = rxResult.rows[0];

    // Mark appointment completed automatically
    await client.query(`UPDATE appointments SET status = 'completed' WHERE id = $1`, [appt.id]);

    // If a follow-up date was included, sync into follow_ups table so patient gets dashboard reminder!
    if (d.follow_up_date) {
      const reason =
        d.follow_up_note?.trim() ||
        `Dr. ${appt.doctor_name} called you for a follow-up check-up (${d.diagnosis}).`;
      await client.query(
        `INSERT INTO follow_ups (
           appointment_id, prescription_id, patient_id, clinic_id, doctor_id, follow_up_date, reason, status
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'upcoming')
         ON CONFLICT (appointment_id) DO UPDATE SET
           prescription_id = EXCLUDED.prescription_id,
           follow_up_date = EXCLUDED.follow_up_date,
           reason = EXCLUDED.reason,
           status = 'upcoming',
           updated_at = NOW()`,
        [appt.id, savedRx.id, appt.patient_id, clinic.id, appt.doctor_id, d.follow_up_date, reason]
      );
    }

    await client.query('COMMIT');

    // Notify Patient (Rx + Follow-Up if set)
    await createNotification(pool, {
      userId: appt.patient_id,
      type: 'prescription_ready',
      title: `PDF Prescription Ready · ${rxNumber}`,
      message: d.follow_up_date
        ? `Dr. ${appt.doctor_name} (${clinic.name}) issued your prescription and set a follow-up check-up for ${d.follow_up_date}.`
        : `Dr. ${appt.doctor_name} (${clinic.name}) issued your digital PDF prescription.`,
      link: '/dashboard/prescriptions',
    });

    return res.status(201).json({
      prescription: { ...savedRx, follow_up_date: toDateISO(savedRx.follow_up_date) },
      message: `Prescription ${rxNumber} saved and sent to patient account.`,
    });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
});

// Dedicated Follow-Up Reminder Scheduling (from Clinic Bookings Queue OR Dashboard)
router.get('/follow-ups', async (req, res, next) => {
  try {
    const clinic = await getOwnedClinic(req.user, req.query.clinicId);
    if (!clinic) return res.status(200).json([]);

    const result = await pool.query(
      `SELECT f.*, a.booking_code, a.patient_name, a.patient_phone,
              d.name AS doctor_name, d.specialization
       FROM follow_ups f
       JOIN appointments a ON a.id = f.appointment_id
       JOIN doctors d ON d.id = f.doctor_id
       WHERE f.clinic_id = $1
       ORDER BY f.follow_up_date ASC`,
      [clinic.id]
    );
    return res.status(200).json(
      result.rows.map((r) => ({ ...r, follow_up_date: toDateISO(r.follow_up_date) }))
    );
  } catch (err) {
    return next(err);
  }
});

router.post('/follow-ups', validate({ body: followUpSchema }), async (req, res, next) => {
  try {
    const clinic = await getOwnedClinic(req.user, req.query.clinicId);
    if (!clinic) return res.status(404).json({ error: 'Clinic not found' });
    const { appointment_id, follow_up_date, reason } = req.validated.body;

    const apptRes = await pool.query(
      `SELECT a.*, d.name AS doctor_name
       FROM appointments a
       JOIN doctors d ON d.id = a.doctor_id
       WHERE a.id = $1 AND a.clinic_id = $2`,
      [appointment_id, clinic.id]
    );
    if (apptRes.rows.length === 0) {
      return res.status(404).json({ error: 'Appointment not found for your clinic' });
    }
    const appt = apptRes.rows[0];

    const saved = await pool.query(
      `INSERT INTO follow_ups (
         appointment_id, patient_id, clinic_id, doctor_id, follow_up_date, reason, status
       )
       VALUES ($1, $2, $3, $4, $5, $6, 'upcoming')
       ON CONFLICT (appointment_id) DO UPDATE SET
         follow_up_date = EXCLUDED.follow_up_date,
         reason = EXCLUDED.reason,
         status = 'upcoming',
         updated_at = NOW()
       RETURNING *`,
      [appt.id, appt.patient_id, clinic.id, appt.doctor_id, follow_up_date, reason]
    );

    // Also update follow_up_date on prescription if one exists
    await pool.query(
      `UPDATE prescriptions SET follow_up_date = $1, follow_up_note = $2, updated_at = NOW()
       WHERE appointment_id = $3`,
      [follow_up_date, reason, appt.id]
    );

    await createNotification(pool, {
      userId: appt.patient_id,
      type: 'follow_up',
      title: `Follow-Up Check-Up Reminder · ${follow_up_date}`,
      message: `Dr. ${appt.doctor_name} at ${clinic.name} called you for a follow-up on ${follow_up_date}: ${reason}`,
      link: '/dashboard',
    });

    return res.status(201).json({
      followUp: { ...saved.rows[0], follow_up_date: toDateISO(saved.rows[0].follow_up_date) },
      message: `Follow-up reminder set for ${follow_up_date} and sent to patient dashboard.`,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
