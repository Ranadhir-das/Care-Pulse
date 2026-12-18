const pool = require('../db');
const {
  normalizeTime,
  formatTime12h,
  getUpcomingAvailableDates,
  generateTimeSlots,
  expireStaleHolds,
  toDateISO,
  formatDateISO,
  parseTimeToMinutes,
} = require('../services/slotService');
const { haversineDistanceKm, buildGoogleMapsDirectionsUrl } = require('../services/geoService');

const DAY_NAME_TO_INDEX = {
  sun: 0,
  sunday: 0,
  mon: 1,
  monday: 1,
  tue: 2,
  tuesday: 2,
  wed: 3,
  wednesday: 3,
  thu: 4,
  thursday: 4,
  fri: 5,
  friday: 5,
  sat: 6,
  saturday: 6,
};

const searchChambers = async (req, res, next) => {
  try {
    const {
      q = '',
      specialty = '',
      day = '',
      lat,
      lng,
      maxFee,
      maxDistanceKm,
      sort = 'soonest',
    } = req.validated.query;

    const schedulesRes = await pool.query(
      `SELECT
         sd.id AS schedule_id,
         sd.store_id AS pharmacy_id,
         sd.doctor_id,
         d.name AS doctor_name,
         d.qualification,
         d.registration_no,
         d.specialization,
         COALESCE(d.disease_expertise, '{}') AS disease_expertise,
         d.experience_years,
         d.bio,
         s.store_name AS pharmacy_name,
         s.address AS pharmacy_address,
         s.city,
         s.pincode,
         s.latitude,
         s.longitude,
         s.contact_info AS pharmacy_phone,
         s.opening_hours,
         sd.consultation_fee,
         sd.booking_fee,
         sd.schedule_type,
         COALESCE(sd.weekdays, '{}') AS weekdays,
         sd.start_time,
         sd.end_time,
         sd.slot_duration_mins,
         sd.max_patients,
         sd.available_days
       FROM store_doctors sd
       JOIN doctors d ON d.id = sd.doctor_id
       JOIN medical_stores s ON s.id = sd.store_id
       WHERE sd.is_active = true
         AND d.is_active = true
         AND s.approval_status = 'approved'
       ORDER BY d.name ASC`
    );

    const scheduleIds = schedulesRes.rows.map((r) => r.schedule_id);
    const overridesBySchedule = new Map();

    if (scheduleIds.length > 0) {
      const datesRes = await pool.query(
        `SELECT schedule_id, visit_date, start_time, end_time, max_patients, is_cancelled, note
         FROM schedule_dates
         WHERE schedule_id = ANY($1::int[])
           AND visit_date >= CURRENT_DATE
         ORDER BY visit_date ASC`,
        [scheduleIds]
      );
      datesRes.rows.forEach((row) => {
        if (!overridesBySchedule.has(row.schedule_id)) overridesBySchedule.set(row.schedule_id, []);
        overridesBySchedule.get(row.schedule_id).push(row);
      });
    }

    const searchTerm = q.trim().toLowerCase();
    const specTerm = specialty.trim().toLowerCase();
    const dayFilter = day.trim().toLowerCase();
    const targetDayIndex =
      dayFilter === '' || dayFilter === 'all'
        ? null
        : /^\d$/.test(dayFilter)
          ? Number(dayFilter)
          : DAY_NAME_TO_INDEX[dayFilter] ?? null;

    let enriched = schedulesRes.rows.map((row) => {
      const overrides = overridesBySchedule.get(row.schedule_id) || [];
      const upcomingDates = getUpcomingAvailableDates(row, overrides, 28);
      const consultationFee = Number(row.consultation_fee || 0);
      const bookingFee = Math.min(consultationFee, Number(row.booking_fee || 0));
      const distanceKm = haversineDistanceKm(lat, lng, row.latitude, row.longitude);
      const startTime = normalizeTime(row.start_time);
      const endTime = normalizeTime(row.end_time);

      return {
        schedule_id: row.schedule_id,
        doctor_id: row.doctor_id,
        pharmacy_id: row.pharmacy_id,
        doctor_name: row.doctor_name,
        qualification: row.qualification || 'MBBS',
        registration_no: row.registration_no,
        specialization: row.specialization,
        disease_expertise: Array.isArray(row.disease_expertise) ? row.disease_expertise : [],
        experience_years: row.experience_years || 5,
        bio: row.bio,
        pharmacy_name: row.pharmacy_name,
        pharmacy_address: row.pharmacy_address,
        city: row.city,
        pincode: row.pincode,
        latitude: row.latitude,
        longitude: row.longitude,
        pharmacy_phone: row.pharmacy_phone,
        opening_hours: row.opening_hours,
        consultation_fee: consultationFee,
        booking_fee: bookingFee,
        due_at_pharmacy: Math.max(0, consultationFee - bookingFee),
        schedule_type: row.schedule_type,
        weekdays: (row.weekdays || []).map(Number),
        start_time: startTime,
        end_time: endTime,
        time_range: `${formatTime12h(startTime)} – ${formatTime12h(endTime)}`,
        slot_duration_mins: row.slot_duration_mins,
        max_patients: row.max_patients,
        available_days: row.available_days,
        distance_km: distanceKm,
        directions_url: buildGoogleMapsDirectionsUrl(row.latitude, row.longitude, row.pharmacy_address),
        next_available_date: upcomingDates[0] || null,
        upcoming_dates: upcomingDates.slice(0, 7),
      };
    });

    // Apply search, specialty, weekday, maxFee & maxDistance filters
    enriched = enriched.filter((item) => {
      if (specTerm && specTerm !== 'all' && item.specialization.toLowerCase() !== specTerm) {
        return false;
      }

      if (targetDayIndex !== null) {
        const matchesWeekday = item.weekdays.includes(targetDayIndex);
        const matchesUpcoming = item.upcoming_dates.some(
          (d) => new Date(`${d.date}T00:00:00`).getDay() === targetDayIndex
        );
        if (!matchesWeekday && !matchesUpcoming) return false;
      }

      if (maxFee !== undefined && item.consultation_fee > maxFee) {
        return false;
      }

      if (maxDistanceKm !== undefined && item.distance_km !== null && item.distance_km > maxDistanceKm) {
        return false;
      }

      if (searchTerm) {
        const haystack = [
          item.doctor_name,
          item.qualification,
          item.specialization,
          item.pharmacy_name,
          item.pharmacy_address,
          item.city,
          item.pincode,
          ...item.disease_expertise,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();

        // Multi-word disease search (every token should appear somewhere in doctor/disease/store)
        const tokens = searchTerm.split(/\s+/).filter(Boolean);
        const allMatch = tokens.every((tok) => haystack.includes(tok));
        if (!allMatch) return false;
      }

      return true;
    });

    // Sort results
    enriched.sort((a, b) => {
      if (sort === 'distance') {
        const da = a.distance_km ?? 999999;
        const db = b.distance_km ?? 999999;
        if (da !== db) return da - db;
        return a.consultation_fee - b.consultation_fee;
      }
      if (sort === 'fee_asc') {
        return a.consultation_fee - b.consultation_fee;
      }
      if (sort === 'fee_desc') {
        return b.consultation_fee - a.consultation_fee;
      }
      if (sort === 'soonest') {
        const da = a.next_available_date?.date || '9999-12-31';
        const db = b.next_available_date?.date || '9999-12-31';
        if (da !== db) return da.localeCompare(db);
        return a.consultation_fee - b.consultation_fee;
      }
      return a.doctor_name.localeCompare(b.doctor_name);
    });

    return res.status(200).json(enriched);
  } catch (err) {
    return next(err);
  }
};

const getChamberDetail = async (req, res, next) => {
  try {
    const { scheduleId } = req.validated.params;
    const resSchedule = await pool.query(
      `SELECT
         sd.id AS schedule_id,
         sd.store_id AS pharmacy_id,
         sd.doctor_id,
         d.name AS doctor_name,
         d.qualification,
         d.registration_no,
         d.specialization,
         COALESCE(d.disease_expertise, '{}') AS disease_expertise,
         d.experience_years,
         d.bio,
         s.store_name AS pharmacy_name,
         s.address AS pharmacy_address,
         s.city,
         s.pincode,
         s.latitude,
         s.longitude,
         s.contact_info AS pharmacy_phone,
         s.opening_hours,
         sd.consultation_fee,
         sd.booking_fee,
         sd.schedule_type,
         COALESCE(sd.weekdays, '{}') AS weekdays,
         sd.start_time,
         sd.end_time,
         sd.slot_duration_mins,
         sd.max_patients,
         sd.available_days
       FROM store_doctors sd
       JOIN doctors d ON d.id = sd.doctor_id
       JOIN medical_stores s ON s.id = sd.store_id
       WHERE sd.id = $1 AND sd.is_active = true AND s.approval_status = 'approved'`,
      [scheduleId]
    );

    if (resSchedule.rows.length === 0) {
      return res.status(404).json({ error: 'Chamber schedule not found' });
    }

    const row = resSchedule.rows[0];
    const datesRes = await pool.query(
      `SELECT visit_date, start_time, end_time, max_patients, is_cancelled, note
       FROM schedule_dates
       WHERE schedule_id = $1 AND visit_date >= CURRENT_DATE
       ORDER BY visit_date ASC`,
      [scheduleId]
    );

    const upcomingDates = getUpcomingAvailableDates(row, datesRes.rows, 28);
    const consultationFee = Number(row.consultation_fee || 0);
    const bookingFee = Math.min(consultationFee, Number(row.booking_fee || 0));
    const startTime = normalizeTime(row.start_time);
    const endTime = normalizeTime(row.end_time);

    return res.status(200).json({
      ...row,
      consultation_fee: consultationFee,
      booking_fee: bookingFee,
      due_at_pharmacy: Math.max(0, consultationFee - bookingFee),
      start_time: startTime,
      end_time: endTime,
      time_range: `${formatTime12h(startTime)} – ${formatTime12h(endTime)}`,
      weekdays: (row.weekdays || []).map(Number),
      directions_url: buildGoogleMapsDirectionsUrl(row.latitude, row.longitude, row.pharmacy_address),
      upcoming_dates: upcomingDates,
    });
  } catch (err) {
    return next(err);
  }
};

const getChamberSlots = async (req, res, next) => {
  try {
    const { scheduleId } = req.validated.params;
    const { date } = req.validated.query;

    await expireStaleHolds(pool);

    const schedRes = await pool.query(
      `SELECT sd.*
       FROM store_doctors sd
       JOIN medical_stores s ON s.id = sd.store_id
       WHERE sd.id = $1 AND sd.is_active = true AND s.approval_status = 'approved'`,
      [scheduleId]
    );

    if (schedRes.rows.length === 0) {
      return res.status(404).json({ error: 'Chamber schedule not found' });
    }

    const schedule = schedRes.rows[0];
    const datesRes = await pool.query(
      `SELECT visit_date, start_time, end_time, max_patients, is_cancelled, note
       FROM schedule_dates
       WHERE schedule_id = $1`,
      [scheduleId]
    );

    const openDates = getUpcomingAvailableDates(schedule, datesRes.rows, 60);
    const targetDay = openDates.find((d) => d.date === date);

    if (!targetDay) {
      return res.status(200).json({
        date,
        is_visiting_day: false,
        slots: [],
        message: 'Doctor is not scheduled to visit on this date',
      });
    }

    const allSlots = generateTimeSlots(
      targetDay.start_time,
      targetDay.end_time,
      schedule.slot_duration_mins,
      targetDay.max_patients
    );

    const bookedRes = await pool.query(
      `SELECT slot_start_time, status
       FROM appointments
       WHERE store_doctor_id = $1
         AND appointment_date = $2
         AND status IN ('pending_payment', 'confirmed', 'checked_in', 'in_consultation')`,
      [scheduleId, date]
    );

    const takenTimes = new Set(bookedRes.rows.map((r) => normalizeTime(r.slot_start_time)));

    const now = new Date();
    const todayISO = formatDateISO(now);
    const nowMinutes = now.getHours() * 60 + now.getMinutes();

    const slots = allSlots.map((slot, index) => {
      const isPast = date === todayISO && parseTimeToMinutes(slot.start_time) <= nowMinutes;
      const isTaken = takenTimes.has(slot.start_time);
      return {
        ...slot,
        token_preview: index + 1,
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
};

module.exports = {
  searchChambers,
  getChamberDetail,
  getChamberSlots,
};
