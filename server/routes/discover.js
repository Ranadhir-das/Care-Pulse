const express = require('express');
const crypto = require('crypto');
const { rateLimit } = require('express-rate-limit');
const pool = require('../db');
const validate = require('../middleware/validate');
const {
  discoverQuerySchema,
  idParamSchema,
  slotDateQuerySchema,
  contactSchema,
} = require('../validation/schemas');
const {
  normalizeTime,
  formatTime12h,
  formatDateISO,
  parseTimeToMinutes,
  getTimeBuckets,
  getUpcomingAvailableDates,
  generateTimeSlots,
} = require('../services/slotService');
const { haversineDistanceKm, buildGoogleMapsDirectionsUrl } = require('../services/geoService');
const { notifyAllAdmins } = require('../services/notificationService');

const router = express.Router();

const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many messages submitted. Please wait a few minutes.' },
});

const DAY_NAME_TO_INDEX = {
  sun: 0, sunday: 0,
  mon: 1, monday: 1,
  tue: 2, tuesday: 2,
  wed: 3, wednesday: 3,
  thu: 4, thursday: 4,
  fri: 5, friday: 5,
  sat: 6, saturday: 6,
};

// Public landing overview stats + specialties
router.get('/overview', async (req, res, next) => {
  try {
    const [countsRes, specsRes] = await Promise.all([
      pool.query(`
        SELECT
          (SELECT COUNT(*)::int FROM clinics WHERE status = 'active') AS clinics,
          (SELECT COUNT(*)::int FROM doctors d JOIN clinics c ON c.id = d.clinic_id WHERE d.is_active = true AND c.status = 'active') AS doctors,
          (SELECT COUNT(*)::int FROM appointments WHERE status IN ('confirmed', 'checked_in', 'completed')) AS bookings,
          (SELECT COUNT(*)::int FROM reviews) AS reviews
      `),
      pool.query(`
        SELECT d.specialization, COUNT(*)::int AS doctor_count
        FROM doctors d
        JOIN clinics c ON c.id = d.clinic_id
        WHERE d.is_active = true AND c.status = 'active'
        GROUP BY d.specialization
        ORDER BY doctor_count DESC, d.specialization ASC
      `),
    ]);

    return res.status(200).json({
      counts: countsRes.rows[0],
      specialties: specsRes.rows,
    });
  } catch (err) {
    return next(err);
  }
});

// E-commerce style Doctor Discovery (search + specialty + timeOfDay + day + distance + fee + rating + sort)
router.get('/doctors', validate({ query: discoverQuerySchema }), async (req, res, next) => {
  try {
    const {
      q = '',
      specialty = '',
      timeOfDay = '',
      day = '',
      clinicId,
      maxFee,
      maxDistanceKm,
      minRating,
      lat,
      lng,
      sort = 'recommended',
    } = req.validated.query;

    const result = await pool.query(`
      SELECT
        d.id, d.clinic_id, d.name, d.qualification, d.registration_no,
        d.specialization, COALESCE(d.diseases, '{}') AS diseases,
        d.experience_years, d.room_label, d.consultation_fee, d.booking_fee,
        COALESCE(d.weekdays, '{}') AS weekdays, d.start_time, d.end_time,
        d.slot_duration_mins, d.max_patients, d.specific_dates, d.available_days,
        d.rating_avg, d.rating_count,
        c.name AS clinic_name, c.clinic_type, c.phone AS clinic_phone,
        c.address AS clinic_address, c.city, c.pincode,
        c.latitude, c.longitude, c.opening_hours
      FROM doctors d
      JOIN clinics c ON c.id = d.clinic_id
      WHERE d.is_active = true AND c.status = 'active'
      ORDER BY d.rating_avg DESC, d.name ASC
    `);

    const searchTerm = q.trim().toLowerCase();
    const specTerm = specialty.trim().toLowerCase();
    const dayFilter = day.trim().toLowerCase();
    const targetDay =
      dayFilter === '' || dayFilter === 'all'
        ? null
        : /^\d$/.test(dayFilter)
          ? Number(dayFilter)
          : DAY_NAME_TO_INDEX[dayFilter] ?? null;

    let items = result.rows.map((row) => {
      const startTime = normalizeTime(row.start_time);
      const endTime = normalizeTime(row.end_time);
      const upcomingDates = getUpcomingAvailableDates(row, 21);
      const consultationFee = Number(row.consultation_fee || 0);
      const bookingFee = Math.min(consultationFee, Number(row.booking_fee || 0));
      const distanceKm = haversineDistanceKm(lat, lng, row.latitude, row.longitude);
      const timeBuckets = getTimeBuckets(startTime, endTime);

      return {
        id: row.id,
        clinic_id: row.clinic_id,
        name: row.name,
        qualification: row.qualification,
        registration_no: row.registration_no,
        specialization: row.specialization,
        diseases: Array.isArray(row.diseases) ? row.diseases : [],
        experience_years: row.experience_years,
        room_label: row.room_label || 'Chamber 1',
        consultation_fee: consultationFee,
        booking_fee: bookingFee,
        due_at_clinic: Math.max(0, consultationFee - bookingFee),
        weekdays: (row.weekdays || []).map(Number),
        start_time: startTime,
        end_time: endTime,
        time_range: `${formatTime12h(startTime)} – ${formatTime12h(endTime)}`,
        time_buckets: timeBuckets,
        slot_duration_mins: row.slot_duration_mins,
        max_patients: row.max_patients,
        available_days: row.available_days,
        rating_avg: Number(row.rating_avg || 0),
        rating_count: Number(row.rating_count || 0),
        clinic_name: row.clinic_name,
        clinic_type: row.clinic_type,
        clinic_phone: row.clinic_phone,
        clinic_address: row.clinic_address,
        city: row.city,
        pincode: row.pincode,
        latitude: row.latitude,
        longitude: row.longitude,
        opening_hours: row.opening_hours,
        distance_km: distanceKm,
        directions_url: buildGoogleMapsDirectionsUrl(row.latitude, row.longitude, row.clinic_address),
        next_available_date: upcomingDates[0] || null,
        upcoming_dates: upcomingDates.slice(0, 7),
      };
    });

    items = items.filter((item) => {
      if (clinicId && item.clinic_id !== clinicId) return false;
      if (specTerm && specTerm !== 'all' && item.specialization.toLowerCase() !== specTerm) return false;
      if (timeOfDay && timeOfDay !== 'all' && !item.time_buckets.includes(timeOfDay)) return false;
      if (targetDay !== null && !item.weekdays.includes(targetDay)) return false;
      if (maxFee !== undefined && item.consultation_fee > maxFee) return false;
      if (minRating !== undefined && item.rating_avg < minRating) return false;
      if (maxDistanceKm !== undefined && item.distance_km !== null && item.distance_km > maxDistanceKm) {
        return false;
      }

      if (searchTerm) {
        const haystack = [
          item.name,
          item.qualification,
          item.specialization,
          item.clinic_name,
          item.clinic_address,
          item.city,
          item.room_label,
          ...item.diseases,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        const tokens = searchTerm.split(/\s+/).filter(Boolean);
        if (!tokens.every((t) => haystack.includes(t))) return false;
      }
      return true;
    });

    items.sort((a, b) => {
      if (sort === 'distance') {
        const da = a.distance_km ?? 999999;
        const db = b.distance_km ?? 999999;
        return da !== db ? da - db : b.rating_avg - a.rating_avg;
      }
      if (sort === 'rating') {
        return b.rating_avg !== a.rating_avg
          ? b.rating_avg - a.rating_avg
          : b.rating_count - a.rating_count;
      }
      if (sort === 'fee_asc') return a.consultation_fee - b.consultation_fee;
      if (sort === 'fee_desc') return b.consultation_fee - a.consultation_fee;
      if (sort === 'soonest') {
        const da = a.next_available_date?.date || '9999-12-31';
        const db = b.next_available_date?.date || '9999-12-31';
        return da !== db ? da.localeCompare(db) : a.consultation_fee - b.consultation_fee;
      }
      // recommended: balance rating, distance if known, and soonest availability
      if (a.distance_km !== null && b.distance_km !== null && Math.abs(a.distance_km - b.distance_km) > 3) {
        return a.distance_km - b.distance_km;
      }
      return b.rating_avg - a.rating_avg || a.consultation_fee - b.consultation_fee;
    });

    return res.status(200).json(items);
  } catch (err) {
    return next(err);
  }
});

// Single doctor detail + recent patient reviews + upcoming dates
router.get('/doctors/:id', validate({ params: idParamSchema }), async (req, res, next) => {
  try {
    const { id } = req.validated.params;
    const [docRes, reviewsRes] = await Promise.all([
      pool.query(
        `SELECT d.*, c.name AS clinic_name, c.clinic_type, c.phone AS clinic_phone,
                c.address AS clinic_address, c.city, c.pincode,
                c.latitude, c.longitude, c.opening_hours
         FROM doctors d
         JOIN clinics c ON c.id = d.clinic_id
         WHERE d.id = $1 AND d.is_active = true AND c.status = 'active'`,
        [id]
      ),
      pool.query(
        `SELECT r.id, r.rating, r.comment, r.created_at, u.name AS patient_name
         FROM reviews r
         JOIN users u ON u.id = r.patient_id
         WHERE r.doctor_id = $1
         ORDER BY r.created_at DESC
         LIMIT 10`,
        [id]
      ),
    ]);

    if (docRes.rows.length === 0) {
      return res.status(404).json({ error: 'Doctor not found or inactive' });
    }

    const row = docRes.rows[0];
    const startTime = normalizeTime(row.start_time);
    const endTime = normalizeTime(row.end_time);
    const consultationFee = Number(row.consultation_fee || 0);
    const bookingFee = Math.min(consultationFee, Number(row.booking_fee || 0));

    return res.status(200).json({
      id: row.id,
      clinic_id: row.clinic_id,
      name: row.name,
      qualification: row.qualification,
      registration_no: row.registration_no,
      specialization: row.specialization,
      diseases: row.diseases || [],
      experience_years: row.experience_years,
      room_label: row.room_label || 'Chamber 1',
      consultation_fee: consultationFee,
      booking_fee: bookingFee,
      due_at_clinic: Math.max(0, consultationFee - bookingFee),
      weekdays: (row.weekdays || []).map(Number),
      start_time: startTime,
      end_time: endTime,
      time_range: `${formatTime12h(startTime)} – ${formatTime12h(endTime)}`,
      slot_duration_mins: row.slot_duration_mins,
      max_patients: row.max_patients,
      available_days: row.available_days,
      rating_avg: Number(row.rating_avg || 0),
      rating_count: Number(row.rating_count || 0),
      clinic_name: row.clinic_name,
      clinic_type: row.clinic_type,
      clinic_phone: row.clinic_phone,
      clinic_address: row.clinic_address,
      city: row.city,
      pincode: row.pincode,
      latitude: row.latitude,
      longitude: row.longitude,
      opening_hours: row.opening_hours,
      directions_url: buildGoogleMapsDirectionsUrl(row.latitude, row.longitude, row.clinic_address),
      upcoming_dates: getUpcomingAvailableDates(row, 28),
      reviews: reviewsRes.rows,
    });
  } catch (err) {
    return next(err);
  }
});

// Live available slots for a doctor on a given date (independent per doctor so 2+ doctors at same clinic work simultaneously!)
router.get(
  '/doctors/:id/slots',
  validate({ params: idParamSchema, query: slotDateQuerySchema }),
  async (req, res, next) => {
    try {
      const { id } = req.validated.params;
      const { date } = req.validated.query;

      const docRes = await pool.query(
        `SELECT d.* FROM doctors d
         JOIN clinics c ON c.id = d.clinic_id
         WHERE d.id = $1 AND d.is_active = true AND c.status = 'active'`,
        [id]
      );
      if (docRes.rows.length === 0) {
        return res.status(404).json({ error: 'Doctor schedule not found' });
      }

      const doctor = docRes.rows[0];
      const openDates = getUpcomingAvailableDates(doctor, 60);
      const targetDay = openDates.find((d) => d.date === date);

      if (!targetDay) {
        return res.status(200).json({
          date,
          is_visiting_day: false,
          slots: [],
          message: 'Doctor does not visit on this date',
        });
      }

      const allSlots = generateTimeSlots(
        targetDay.start_time,
        targetDay.end_time,
        doctor.slot_duration_mins,
        doctor.max_patients
      );

      const bookedRes = await pool.query(
        `SELECT slot_start_time FROM appointments
         WHERE doctor_id = $1 AND appointment_date = $2
           AND status IN ('confirmed', 'checked_in')`,
        [id, date]
      );
      const taken = new Set(bookedRes.rows.map((r) => normalizeTime(r.slot_start_time)));

      const now = new Date();
      const todayISO = formatDateISO(now);
      const nowMins = now.getHours() * 60 + now.getMinutes();

      const slots = allSlots.map((slot, idx) => {
        const isPast = date === todayISO && parseTimeToMinutes(slot.start_time) <= nowMins;
        const isTaken = taken.has(slot.start_time);
        return {
          ...slot,
          token_preview: idx + 1,
          available: !isTaken && !isPast,
          reason: isTaken ? 'booked' : isPast ? 'past' : null,
        };
      });

      return res.status(200).json({
        date,
        is_visiting_day: true,
        time_range: targetDay.time_range,
        total_slots: slots.length,
        available_count: slots.filter((s) => s.available).length,
        slots,
      });
    } catch (err) {
      return next(err);
    }
  }
);

// Public Clinics / Pharmacies directory with visiting doctors roster
router.get('/clinics', async (req, res, next) => {
  try {
    const [clinicsRes, docsRes] = await Promise.all([
      pool.query(
        `SELECT id, name, clinic_type, phone, address, city, pincode,
                latitude, longitude, opening_hours, rx_tagline
         FROM clinics
         WHERE status = 'active'
         ORDER BY name ASC`
      ),
      pool.query(
        `SELECT id, clinic_id, name, qualification, specialization, room_label,
                consultation_fee, booking_fee, available_days, start_time, end_time,
                rating_avg, rating_count
         FROM doctors
         WHERE is_active = true
         ORDER BY start_time ASC, name ASC`
      ),
    ]);

    const docsByClinic = new Map();
    docsRes.rows.forEach((d) => {
      const start = normalizeTime(d.start_time);
      const end = normalizeTime(d.end_time);
      const entry = {
        ...d,
        consultation_fee: Number(d.consultation_fee),
        booking_fee: Number(d.booking_fee),
        rating_avg: Number(d.rating_avg || 0),
        time_range: `${formatTime12h(start)} – ${formatTime12h(end)}`,
      };
      if (!docsByClinic.has(d.clinic_id)) docsByClinic.set(d.clinic_id, []);
      docsByClinic.get(d.clinic_id).push(entry);
    });

    const payload = clinicsRes.rows.map((c) => ({
      ...c,
      directions_url: buildGoogleMapsDirectionsUrl(c.latitude, c.longitude, c.address),
      doctors: docsByClinic.get(c.id) || [],
    }));

    return res.status(200).json(payload);
  } catch (err) {
    return next(err);
  }
});

// Public Contact & Onboarding Inquiry
router.post('/contact', contactLimiter, validate({ body: contactSchema }), async (req, res, next) => {
  try {
    const { name, email, phone, topic, message } = req.validated.body;
    const reference_id = `CP-INQ-${crypto.randomInt(100000, 999999)}`;

    await pool.query(
      `INSERT INTO contact_inquiries (reference_id, name, email, phone, topic, message)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [reference_id, name, email, phone || null, topic, message]
    );

    await notifyAllAdmins(pool, {
      type: 'inquiry',
      title: `New Inquiry: ${topic}`,
      message: `${name} (${email}) submitted a message (${reference_id}).`,
      link: '/admin/bookings',
    });

    return res.status(201).json({
      referenceId: reference_id,
      message: 'Your inquiry has been received. Our team will respond soon.',
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
