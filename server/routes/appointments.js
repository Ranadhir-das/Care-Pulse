const express = require('express');
const crypto = require('crypto');
const pool = require('../db');
const { requireRole, verifyToken } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { bookAppointmentSchema, idParamSchema, reviewSchema } = require('../validation/schemas');
const {
  normalizeTime,
  formatTime12h,
  toDateISO,
  getUpcomingAvailableDates,
  generateTimeSlots,
} = require('../services/slotService');
const { buildGoogleMapsDirectionsUrl } = require('../services/geoService');
const { createNotification, notifyAllAdmins } = require('../services/notificationService');

const router = express.Router();

// Book slot & confirm atomically — notifies Patient + Respected Clinic + ALL Admins!
router.post('/book', verifyToken, validate({ body: bookAppointmentSchema }), async (req, res, next) => {
  const client = await pool.connect();
  try {
    const d = req.validated.body;
    const slotStart = normalizeTime(d.slot_start_time);

    await client.query('BEGIN');

    const docRes = await client.query(
      `SELECT d.*, c.id AS clinic_id, c.name AS clinic_name, c.owner_id AS clinic_owner_id,
              c.address AS clinic_address, c.phone AS clinic_phone, c.latitude, c.longitude
       FROM doctors d
       JOIN clinics c ON c.id = d.clinic_id
       WHERE d.id = $1 AND d.is_active = true AND c.status = 'active'`,
      [d.doctor_id]
    );
    if (docRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Selected doctor or clinic is no longer active' });
    }

    const doc = docRes.rows[0];
    const openDates = getUpcomingAvailableDates(doc, 60);
    const targetDay = openDates.find((day) => day.date === d.appointment_date);
    if (!targetDay) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Doctor is not visiting on the selected date' });
    }

    const allSlots = generateTimeSlots(
      targetDay.start_time,
      targetDay.end_time,
      doc.slot_duration_mins,
      doc.max_patients
    );
    const slotIndex = allSlots.findIndex((s) => s.start_time === slotStart);
    if (slotIndex === -1) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Invalid time slot selected' });
    }

    const slot = allSlots[slotIndex];
    const tokenNumber = slotIndex + 1;
    const consultFee = Number(doc.consultation_fee || 0);
    const bookingFee = Math.min(consultFee, Number(doc.booking_fee || 0));
    const dueAtClinic = Math.max(0, consultFee - bookingFee);
    const bookingCode = `CP-${new Date().getFullYear()}-${crypto.randomInt(10000, 99999)}`;
    const paymentRef = `PAY_${crypto.randomBytes(5).toString('hex').toUpperCase()}`;

    const inserted = await client.query(
      `INSERT INTO appointments (
         booking_code, patient_id, clinic_id, doctor_id, appointment_date,
         slot_start_time, slot_end_time, token_number,
         patient_name, patient_phone, patient_age, patient_gender, symptoms_note,
         consultation_fee, booking_fee_paid, due_at_clinic,
         payment_status, payment_method, payment_ref, status
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,'paid',$17,$18,'confirmed')
       RETURNING *`,
      [
        bookingCode,
        req.user.id,
        doc.clinic_id,
        doc.id,
        d.appointment_date,
        slot.start_time,
        slot.end_time,
        tokenNumber,
        d.patient_name,
        d.patient_phone,
        d.patient_age ?? null,
        d.patient_gender || null,
        d.symptoms_note || null,
        consultFee,
        bookingFee,
        dueAtClinic,
        d.payment_method || 'upi',
        paymentRef,
      ]
    );

    // If the patient had an upcoming follow-up with this doctor, automatically mark it 'booked'
    await client.query(
      `UPDATE follow_ups
       SET status = 'booked', updated_at = NOW()
       WHERE patient_id = $1 AND doctor_id = $2 AND status = 'upcoming'`,
      [req.user.id, doc.id]
    );

    await client.query('COMMIT');

    const appt = inserted.rows[0];
    const slotLabel = `${formatTime12h(slot.start_time)} – ${formatTime12h(slot.end_time)}`;

    // Notify ALL 3 parties: Patient + Respected Clinic + ALL Admins!
    await Promise.all([
      createNotification(pool, {
        userId: req.user.id,
        type: 'booking_confirmed',
        title: `Booking Confirmed · Token #${tokenNumber}`,
        message: `Dr. ${doc.name} (${doc.room_label || 'Chamber 1'}) at ${doc.clinic_name} on ${d.appointment_date} at ${slotLabel}.`,
        link: '/dashboard',
      }),
      createNotification(pool, {
        userId: doc.clinic_owner_id,
        type: 'new_booking',
        title: `New Booking · Token #${tokenNumber}`,
        message: `${d.patient_name} booked Dr. ${doc.name} (${doc.room_label || 'Chamber 1'}) on ${d.appointment_date} (${slotLabel}). Paid ₹${bookingFee}.`,
        link: '/clinic/bookings',
      }),
      notifyAllAdmins(pool, {
        type: 'admin_booking',
        title: `New Slot Booked at ${doc.clinic_name}`,
        message: `${d.patient_name} booked Dr. ${doc.name} · ${d.appointment_date} ${slotLabel} (Token #${tokenNumber}, Paid ₹${bookingFee}).`,
        link: '/admin/bookings',
      }),
    ]);

    return res.status(201).json({
      appointment: {
        ...appt,
        appointment_date: toDateISO(appt.appointment_date),
        slot_start_time: normalizeTime(appt.slot_start_time),
        slot_end_time: normalizeTime(appt.slot_end_time),
        slot_label: slotLabel,
        consultation_fee: consultFee,
        booking_fee_paid: bookingFee,
        due_at_clinic: dueAtClinic,
        doctor_name: doc.name,
        specialization: doc.specialization,
        room_label: doc.room_label || 'Chamber 1',
        clinic_name: doc.clinic_name,
        clinic_address: doc.clinic_address,
        clinic_phone: doc.clinic_phone,
        latitude: doc.latitude,
        longitude: doc.longitude,
        directions_url: buildGoogleMapsDirectionsUrl(doc.latitude, doc.longitude, doc.clinic_address),
      },
      message: `Slot confirmed! Token #${tokenNumber} sent to ${doc.clinic_name}.`,
    });
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23505') {
      return res.status(409).json({
        error: 'This time slot was just booked by another patient. Please pick another slot.',
      });
    }
    return next(err);
  } finally {
    client.release();
  }
});

// Patient's own appointments list
router.get('/my', verifyToken, async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT a.*,
              d.name AS doctor_name, d.qualification, d.specialization, d.room_label,
              c.name AS clinic_name, c.address AS clinic_address, c.city, c.phone AS clinic_phone,
              c.latitude, c.longitude,
              p.id AS prescription_id, p.rx_number,
              r.id AS review_id, r.rating AS my_rating, r.comment AS my_review
       FROM appointments a
       JOIN doctors d ON d.id = a.doctor_id
       JOIN clinics c ON c.id = a.clinic_id
       LEFT JOIN prescriptions p ON p.appointment_id = a.id
       LEFT JOIN reviews r ON r.appointment_id = a.id
       WHERE a.patient_id = $1
       ORDER BY a.appointment_date DESC, a.slot_start_time DESC`,
      [req.user.id]
    );

    const items = result.rows.map((row) => {
      const s = normalizeTime(row.slot_start_time);
      const e = normalizeTime(row.slot_end_time);
      return {
        ...row,
        appointment_date: toDateISO(row.appointment_date),
        slot_start_time: s,
        slot_end_time: e,
        slot_label: `${formatTime12h(s)} – ${formatTime12h(e)}`,
        consultation_fee: Number(row.consultation_fee),
        booking_fee_paid: Number(row.booking_fee_paid),
        due_at_clinic: Number(row.due_at_clinic),
        directions_url: buildGoogleMapsDirectionsUrl(row.latitude, row.longitude, row.clinic_address),
      };
    });

    return res.status(200).json(items);
  } catch (err) {
    return next(err);
  }
});

// Cancel appointment (patient)
router.patch('/:id/cancel', verifyToken, validate({ params: idParamSchema }), async (req, res, next) => {
  try {
    const { id } = req.validated.params;
    const apptRes = await pool.query(
      `SELECT a.*, c.owner_id AS clinic_owner_id, c.name AS clinic_name, d.name AS doctor_name
       FROM appointments a
       JOIN clinics c ON c.id = a.clinic_id
       JOIN doctors d ON d.id = a.doctor_id
       WHERE a.id = $1 AND a.patient_id = $2`,
      [id, req.user.id]
    );

    if (apptRes.rows.length === 0) {
      return res.status(404).json({ error: 'Appointment not found' });
    }
    const appt = apptRes.rows[0];
    if (!['confirmed'].includes(appt.status)) {
      return res.status(400).json({ error: `Cannot cancel an appointment that is ${appt.status}` });
    }

    await pool.query(
      `UPDATE appointments
       SET status = 'cancelled', payment_status = CASE WHEN payment_status = 'paid' THEN 'refunded' ELSE payment_status END
       WHERE id = $1`,
      [id]
    );

    await createNotification(pool, {
      userId: appt.clinic_owner_id,
      type: 'booking_cancelled',
      title: `Booking Cancelled · Token #${appt.token_number}`,
      message: `${appt.patient_name} cancelled Dr. ${appt.doctor_name} (${toDateISO(appt.appointment_date)}). Slot reopened.`,
      link: '/clinic/bookings',
    });

    return res.status(200).json({ message: 'Appointment cancelled and slot reopened.' });
  } catch (err) {
    return next(err);
  }
});

// Submit doctor rating & review after consultation
router.post(
  '/:id/review',
  requireRole('patient', 'admin'),
  validate({ params: idParamSchema, body: reviewSchema }),
  async (req, res, next) => {
    const client = await pool.connect();
    try {
      const { id } = req.validated.params;
      const { rating, comment } = req.validated.body;

      await client.query('BEGIN');
      const apptRes = await client.query(
        `SELECT a.*, c.owner_id AS clinic_owner_id, d.name AS doctor_name
         FROM appointments a
         JOIN clinics c ON c.id = a.clinic_id
         JOIN doctors d ON d.id = a.doctor_id
         WHERE a.id = $1 AND a.patient_id = $2`,
        [id, req.user.id]
      );
      if (apptRes.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'Appointment not found' });
      }
      const appt = apptRes.rows[0];
      if (!['completed', 'checked_in', 'confirmed'].includes(appt.status)) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: 'Cannot review a cancelled appointment' });
      }

      await client.query(
        `INSERT INTO reviews (appointment_id, patient_id, doctor_id, clinic_id, rating, comment)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (appointment_id) DO UPDATE
           SET rating = EXCLUDED.rating, comment = EXCLUDED.comment, created_at = NOW()`,
        [id, req.user.id, appt.doctor_id, appt.clinic_id, rating, comment || null]
      );

      // Recompute doctor rating cleanly
      const statsRes = await client.query(
        `SELECT ROUND(AVG(rating)::numeric, 1) AS avg_rating, COUNT(*)::int AS total_reviews
         FROM reviews WHERE doctor_id = $1`,
        [appt.doctor_id]
      );
      await client.query(
        `UPDATE doctors SET rating_avg = $1, rating_count = $2 WHERE id = $3`,
        [statsRes.rows[0].avg_rating || rating, statsRes.rows[0].total_reviews || 1, appt.doctor_id]
      );

      await client.query('COMMIT');

      await createNotification(pool, {
        userId: appt.clinic_owner_id,
        type: 'review',
        title: `New ${rating}★ Review for Dr. ${appt.doctor_name}`,
        message: comment ? `"${comment.slice(0, 120)}"` : `${appt.patient_name} rated Dr. ${appt.doctor_name} ${rating}/5 stars.`,
        link: '/clinic/doctors',
      });

      return res.status(201).json({
        rating,
        rating_avg: Number(statsRes.rows[0].avg_rating),
        rating_count: statsRes.rows[0].total_reviews,
        message: 'Thank you for rating your consultation!',
      });
    } catch (err) {
      await client.query('ROLLBACK');
      return next(err);
    } finally {
      client.release();
    }
  }
);

module.exports = router;
