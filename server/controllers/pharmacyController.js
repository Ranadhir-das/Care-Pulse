const pool = require('../db');
const {
  buildScheduleSummary,
  normalizeTime,
  toDateISO,
  expireStaleHolds,
} = require('../services/slotService');
const { createNotification } = require('../services/notificationService');

const resolveOwnedPharmacy = async (user, requestedPharmacyId = null) => {
  if (user.role === 'super_admin' && requestedPharmacyId) {
    const res = await pool.query('SELECT * FROM medical_stores WHERE id = $1', [requestedPharmacyId]);
    return res.rows[0] || null;
  }
  const res = await pool.query(
    'SELECT * FROM medical_stores WHERE owner_id = $1 ORDER BY id ASC LIMIT 1',
    [user.id]
  );
  return res.rows[0] || null;
};

const getPharmacyDashboard = async (req, res, next) => {
  try {
    const pharmacy = await resolveOwnedPharmacy(req.user, req.query.pharmacyId);
    if (!pharmacy) {
      return res.status(200).json({
        pharmacy: null,
        stats: { doctors: 0, todayBookings: 0, upcomingBookings: 0, prescriptions: 0, revenue: 0 },
      });
    }

    await expireStaleHolds(pool);

    const statsRes = await pool.query(
      `SELECT
         (SELECT COUNT(*)::int FROM store_doctors WHERE store_id = $1 AND is_active = true) AS doctors,
         (SELECT COUNT(*)::int FROM appointments
          WHERE pharmacy_id = $1
            AND appointment_date = CURRENT_DATE
            AND status IN ('confirmed', 'checked_in', 'in_consultation', 'completed')) AS today_bookings,
         (SELECT COUNT(*)::int FROM appointments
          WHERE pharmacy_id = $1
            AND appointment_date >= CURRENT_DATE
            AND status IN ('confirmed', 'checked_in', 'in_consultation')) AS upcoming_bookings,
         (SELECT COUNT(*)::int FROM prescriptions WHERE pharmacy_id = $1) AS prescriptions,
         (SELECT COALESCE(SUM(booking_fee_paid), 0)::numeric(10,2)
          FROM appointments
          WHERE pharmacy_id = $1 AND payment_status = 'paid') AS revenue`,
      [pharmacy.id]
    );

    const row = statsRes.rows[0];
    return res.status(200).json({
      pharmacy,
      stats: {
        doctors: row.doctors,
        todayBookings: row.today_bookings,
        upcomingBookings: row.upcoming_bookings,
        prescriptions: row.prescriptions,
        revenue: Number(row.revenue || 0),
      },
    });
  } catch (err) {
    return next(err);
  }
};

const upsertPharmacyProfile = async (req, res, next) => {
  try {
    const data = req.validated.body;
    const existing = await resolveOwnedPharmacy(req.user, req.query.pharmacyId);

    if (existing) {
      const updated = await pool.query(
        `UPDATE medical_stores
         SET store_name = $1,
             license_no = $2,
             address = $3,
             city = $4,
             pincode = $5,
             latitude = $6,
             longitude = $7,
             contact_info = $8,
             opening_hours = $9,
             rx_tagline = $10,
             rx_header_note = $11,
             rx_footer_note = $12,
             rx_accent_color = $13
         WHERE id = $14
         RETURNING *`,
        [
          data.store_name,
          data.license_no || null,
          data.address,
          data.city || null,
          data.pincode || null,
          data.latitude ?? existing.latitude,
          data.longitude ?? existing.longitude,
          data.contact_info,
          data.opening_hours || existing.opening_hours,
          data.rx_tagline || existing.rx_tagline,
          data.rx_header_note || null,
          data.rx_footer_note || existing.rx_footer_note,
          data.rx_accent_color || existing.rx_accent_color || '#2563eb',
          existing.id,
        ]
      );
      return res.status(200).json({
        pharmacy: updated.rows[0],
        message: 'Pharmacy profile, location, and prescription format saved',
      });
    }

    const created = await pool.query(
      `INSERT INTO medical_stores (
         owner_id, store_name, license_no, address, city, pincode,
         latitude, longitude, contact_info, opening_hours, approval_status,
         rx_tagline, rx_header_note, rx_footer_note, rx_accent_color
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'approved',$11,$12,$13,$14)
       RETURNING *`,
      [
        req.user.id,
        data.store_name,
        data.license_no || null,
        data.address,
        data.city || null,
        data.pincode || null,
        data.latitude ?? null,
        data.longitude ?? null,
        data.contact_info,
        data.opening_hours || '09:00 AM - 09:00 PM',
        data.rx_tagline || 'Community Pharmacy & Visiting Specialist Chamber',
        data.rx_header_note || null,
        data.rx_footer_note || 'Please bring this prescription on your follow-up visit.',
        data.rx_accent_color || '#2563eb',
      ]
    );

    return res.status(201).json({
      pharmacy: created.rows[0],
      message: 'Pharmacy profile created successfully',
    });
  } catch (err) {
    return next(err);
  }
};

const getPharmacyDoctors = async (req, res, next) => {
  try {
    const pharmacy = await resolveOwnedPharmacy(req.user, req.query.pharmacyId);
    if (!pharmacy) return res.status(200).json([]);

    const schedulesRes = await pool.query(
      `SELECT
         sd.id AS schedule_id,
         sd.store_id AS pharmacy_id,
         sd.doctor_id,
         d.name,
         d.qualification,
         d.registration_no,
         d.specialization,
         COALESCE(d.disease_expertise, '{}') AS disease_expertise,
         d.experience_years,
         d.bio,
         sd.consultation_fee,
         sd.booking_fee,
         sd.schedule_type,
         COALESCE(sd.weekdays, '{}') AS weekdays,
         sd.start_time,
         sd.end_time,
         sd.slot_duration_mins,
         sd.max_patients,
         sd.available_days,
         sd.is_active
       FROM store_doctors sd
       JOIN doctors d ON d.id = sd.doctor_id
       WHERE sd.store_id = $1
       ORDER BY sd.is_active DESC, d.name ASC`,
      [pharmacy.id]
    );

    const scheduleIds = schedulesRes.rows.map((r) => r.schedule_id);
    const datesMap = new Map();

    if (scheduleIds.length > 0) {
      const datesRes = await pool.query(
        `SELECT id, schedule_id, visit_date, start_time, end_time, max_patients, is_cancelled, note
         FROM schedule_dates
         WHERE schedule_id = ANY($1::int[])
         ORDER BY visit_date ASC`,
        [scheduleIds]
      );
      datesRes.rows.forEach((row) => {
        const key = row.schedule_id;
        if (!datesMap.has(key)) datesMap.set(key, []);
        datesMap.get(key).push({
          ...row,
          visit_date: toDateISO(row.visit_date),
          start_time: row.start_time ? normalizeTime(row.start_time) : null,
          end_time: row.end_time ? normalizeTime(row.end_time) : null,
        });
      });
    }

    const items = schedulesRes.rows.map((row) => ({
      ...row,
      consultation_fee: Number(row.consultation_fee),
      booking_fee: Number(row.booking_fee),
      start_time: normalizeTime(row.start_time),
      end_time: normalizeTime(row.end_time),
      specific_dates: datesMap.get(row.schedule_id) || [],
    }));

    return res.status(200).json(items);
  } catch (err) {
    return next(err);
  }
};

const createPharmacyDoctor = async (req, res, next) => {
  const client = await pool.connect();
  try {
    const pharmacy = await resolveOwnedPharmacy(req.user, req.query.pharmacyId);
    if (!pharmacy) {
      return res.status(400).json({
        error: 'Please set up your pharmacy profile and location first before adding doctors.',
      });
    }

    const data = req.validated.body;
    const cleanedExpertise = data.disease_expertise.map((s) => s.trim()).filter(Boolean);
    const sortedWeekdays = [...new Set(data.weekdays.map(Number))].sort((a, b) => a - b);
    const startTime = normalizeTime(data.start_time);
    const endTime = normalizeTime(data.end_time);
    const summary = buildScheduleSummary({
      schedule_type: data.schedule_type,
      weekdays: sortedWeekdays,
      start_time: startTime,
      end_time: endTime,
      specific_dates: data.specific_dates.filter((d) => !d.is_cancelled),
    });

    await client.query('BEGIN');

    const doctorRes = await client.query(
      `INSERT INTO doctors (
         pharmacy_id, name, qualification, registration_no,
         specialization, disease_expertise, experience_years, bio
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       RETURNING *`,
      [
        pharmacy.id,
        data.name,
        data.qualification || 'MBBS',
        data.registration_no || null,
        data.specialization,
        cleanedExpertise,
        data.experience_years ?? 5,
        data.bio || null,
      ]
    );
    const doctor = doctorRes.rows[0];

    const schedRes = await client.query(
      `INSERT INTO store_doctors (
         store_id, doctor_id, available_days, consultation_fee, booking_fee,
         schedule_type, weekdays, start_time, end_time, slot_duration_mins, max_patients, is_active
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       RETURNING *`,
      [
        pharmacy.id,
        doctor.id,
        summary,
        data.consultation_fee,
        data.booking_fee,
        data.schedule_type,
        sortedWeekdays,
        startTime,
        endTime,
        data.slot_duration_mins,
        data.max_patients,
        data.is_active ?? true,
      ]
    );
    const schedule = schedRes.rows[0];

    for (const entry of data.specific_dates || []) {
      await client.query(
        `INSERT INTO schedule_dates (schedule_id, visit_date, start_time, end_time, max_patients, is_cancelled, note)
         VALUES ($1,$2,$3,$4,$5,$6,$7)
         ON CONFLICT (schedule_id, visit_date) DO UPDATE
         SET start_time = EXCLUDED.start_time,
             end_time = EXCLUDED.end_time,
             max_patients = EXCLUDED.max_patients,
             is_cancelled = EXCLUDED.is_cancelled,
             note = EXCLUDED.note`,
        [
          schedule.id,
          entry.visit_date,
          entry.start_time ? normalizeTime(entry.start_time) : null,
          entry.end_time ? normalizeTime(entry.end_time) : null,
          entry.max_patients || null,
          Boolean(entry.is_cancelled),
          entry.note || null,
        ]
      );
    }

    await client.query('COMMIT');

    return res.status(201).json({
      schedule_id: schedule.id,
      doctor_id: doctor.id,
      message: `Dr. ${doctor.name} and chamber schedule added`,
    });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
};

const updatePharmacyDoctor = async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { scheduleId } = req.validated.params;
    const pharmacy = await resolveOwnedPharmacy(req.user, req.query.pharmacyId);
    if (!pharmacy) {
      return res.status(404).json({ error: 'Pharmacy profile not found' });
    }

    const existingRes = await client.query(
      'SELECT * FROM store_doctors WHERE id = $1 AND store_id = $2',
      [scheduleId, pharmacy.id]
    );
    if (existingRes.rows.length === 0) {
      return res.status(404).json({ error: 'Doctor schedule not found for your pharmacy' });
    }
    const existingSchedule = existingRes.rows[0];

    const data = req.validated.body;
    const cleanedExpertise = data.disease_expertise.map((s) => s.trim()).filter(Boolean);
    const sortedWeekdays = [...new Set(data.weekdays.map(Number))].sort((a, b) => a - b);
    const startTime = normalizeTime(data.start_time);
    const endTime = normalizeTime(data.end_time);
    const summary = buildScheduleSummary({
      schedule_type: data.schedule_type,
      weekdays: sortedWeekdays,
      start_time: startTime,
      end_time: endTime,
      specific_dates: data.specific_dates.filter((d) => !d.is_cancelled),
    });

    await client.query('BEGIN');

    await client.query(
      `UPDATE doctors
       SET name = $1,
           qualification = $2,
           registration_no = $3,
           specialization = $4,
           disease_expertise = $5,
           experience_years = $6,
           bio = $7
       WHERE id = $8`,
      [
        data.name,
        data.qualification || 'MBBS',
        data.registration_no || null,
        data.specialization,
        cleanedExpertise,
        data.experience_years ?? 5,
        data.bio || null,
        existingSchedule.doctor_id,
      ]
    );

    await client.query(
      `UPDATE store_doctors
       SET available_days = $1,
           consultation_fee = $2,
           booking_fee = $3,
           schedule_type = $4,
           weekdays = $5,
           start_time = $6,
           end_time = $7,
           slot_duration_mins = $8,
           max_patients = $9,
           is_active = $10
       WHERE id = $11`,
      [
        summary,
        data.consultation_fee,
        data.booking_fee,
        data.schedule_type,
        sortedWeekdays,
        startTime,
        endTime,
        data.slot_duration_mins,
        data.max_patients,
        data.is_active ?? true,
        scheduleId,
      ]
    );

    await client.query('DELETE FROM schedule_dates WHERE schedule_id = $1', [scheduleId]);
    for (const entry of data.specific_dates || []) {
      await client.query(
        `INSERT INTO schedule_dates (schedule_id, visit_date, start_time, end_time, max_patients, is_cancelled, note)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [
          scheduleId,
          entry.visit_date,
          entry.start_time ? normalizeTime(entry.start_time) : null,
          entry.end_time ? normalizeTime(entry.end_time) : null,
          entry.max_patients || null,
          Boolean(entry.is_cancelled),
          entry.note || null,
        ]
      );
    }

    await client.query('COMMIT');

    return res.status(200).json({ message: `Dr. ${data.name} updated successfully` });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
};

const deletePharmacyDoctor = async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { scheduleId } = req.validated.params;
    const pharmacy = await resolveOwnedPharmacy(req.user, req.query.pharmacyId);
    if (!pharmacy) {
      return res.status(404).json({ error: 'Pharmacy profile not found' });
    }

    const schedRes = await client.query(
      'SELECT * FROM store_doctors WHERE id = $1 AND store_id = $2',
      [scheduleId, pharmacy.id]
    );
    if (schedRes.rows.length === 0) {
      return res.status(404).json({ error: 'Doctor schedule not found for your pharmacy' });
    }
    const schedule = schedRes.rows[0];

    const apptsRes = await client.query(
      'SELECT COUNT(*)::int AS count FROM appointments WHERE store_doctor_id = $1',
      [scheduleId]
    );

    if (apptsRes.rows[0].count > 0) {
      await client.query('UPDATE store_doctors SET is_active = false WHERE id = $1', [scheduleId]);
      return res.status(200).json({
        archived: true,
        message: 'Doctor schedule deactivated (kept archived because historical bookings exist)',
      });
    }

    await client.query('BEGIN');
    await client.query('DELETE FROM store_doctors WHERE id = $1', [scheduleId]);
    // Remove doctor row only if no other schedules reference them
    const otherLinks = await client.query(
      'SELECT COUNT(*)::int AS count FROM store_doctors WHERE doctor_id = $1',
      [schedule.doctor_id]
    );
    if (otherLinks.rows[0].count === 0) {
      await client.query('DELETE FROM doctors WHERE id = $1', [schedule.doctor_id]);
    }
    await client.query('COMMIT');

    return res.status(200).json({ message: 'Doctor removed from your pharmacy' });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
};

const getPharmacyBookings = async (req, res, next) => {
  try {
    const pharmacy = await resolveOwnedPharmacy(req.user, req.query.pharmacyId);
    if (!pharmacy) return res.status(200).json([]);

    await expireStaleHolds(pool);

    const { date, status } = req.query;
    const conditions = ['a.pharmacy_id = $1', "a.status <> 'expired'"];
    const values = [pharmacy.id];

    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
      values.push(date);
      conditions.push(`a.appointment_date = $${values.length}`);
    }
    if (status && status !== 'all') {
      values.push(status);
      conditions.push(`a.status = $${values.length}`);
    }

    const result = await pool.query(
      `SELECT
         a.id,
         a.booking_code,
         a.user_id AS patient_id,
         a.appointment_date,
         a.slot_start_time,
         a.slot_end_time,
         a.token_number,
         COALESCE(a.patient_name, u.name) AS patient_name,
         COALESCE(a.patient_phone, u.phone) AS patient_phone,
         a.patient_age,
         COALESCE(a.patient_gender, u.gender) AS patient_gender,
         u.email AS patient_email,
         a.patient_notes,
         a.consultation_fee_snapshot,
         a.booking_fee_paid,
         a.due_at_pharmacy,
         a.payment_status,
         a.status,
         a.created_at,
         d.id AS doctor_id,
         d.name AS doctor_name,
         d.qualification AS doctor_qualification,
         d.registration_no AS doctor_registration_no,
         d.specialization AS doctor_specialization,
         p.id AS prescription_id,
         p.rx_number
       FROM appointments a
       JOIN users u ON u.id = a.user_id
       JOIN doctors d ON d.id = a.doctor_id
       LEFT JOIN prescriptions p ON p.appointment_id = a.id
       WHERE ${conditions.join(' AND ')}
       ORDER BY a.appointment_date DESC, a.slot_start_time ASC, a.token_number ASC`,
      values
    );

    const rows = result.rows.map((r) => ({
      ...r,
      appointment_date: toDateISO(r.appointment_date),
      slot_start_time: normalizeTime(r.slot_start_time),
      slot_end_time: normalizeTime(r.slot_end_time),
      consultation_fee_snapshot: Number(r.consultation_fee_snapshot),
      booking_fee_paid: Number(r.booking_fee_paid),
      due_at_pharmacy: Number(r.due_at_pharmacy),
    }));

    return res.status(200).json(rows);
  } catch (err) {
    return next(err);
  }
};

const updatePharmacyBookingStatus = async (req, res, next) => {
  try {
    const { id } = req.validated.params;
    const { status } = req.validated.body;
    const pharmacy = await resolveOwnedPharmacy(req.user, req.query.pharmacyId);
    if (!pharmacy) return res.status(404).json({ error: 'Pharmacy profile not found' });

    const updated = await pool.query(
      `UPDATE appointments
       SET status = $1
       WHERE id = $2 AND pharmacy_id = $3
       RETURNING id, user_id, booking_code, status`,
      [status, id, pharmacy.id]
    );

    if (updated.rows.length === 0) {
      return res.status(404).json({ error: 'Booking not found for your pharmacy' });
    }

    const appt = updated.rows[0];
    await createNotification(pool, {
      userId: appt.user_id,
      type: 'booking_status',
      title: `Booking ${appt.booking_code} updated`,
      message: `${pharmacy.store_name} updated your appointment status to "${status.replace('_', ' ')}".`,
      link: '/dashboard',
    });

    return res.status(200).json({ appointment: appt, message: 'Booking status updated' });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  resolveOwnedPharmacy,
  getPharmacyDashboard,
  upsertPharmacyProfile,
  getPharmacyDoctors,
  createPharmacyDoctor,
  updatePharmacyDoctor,
  deletePharmacyDoctor,
  getPharmacyBookings,
  updatePharmacyBookingStatus,
};
