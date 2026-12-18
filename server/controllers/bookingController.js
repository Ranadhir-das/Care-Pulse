const crypto = require('crypto');
const pool = require('../db');
const {
  normalizeTime,
  toDateISO,
  getUpcomingAvailableDates,
  generateTimeSlots,
  expireStaleHolds,
  formatTime12h,
} = require('../services/slotService');
const { buildGoogleMapsDirectionsUrl } = require('../services/geoService');
const { createPaymentOrder, verifyPaymentCapture } = require('../services/paymentService');
const { createNotification } = require('../services/notificationService');

const generateBookingCode = () => {
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `CP-${stamp}-${rand}`;
};

const holdBookingSlot = async (req, res, next) => {
  const client = await pool.connect();
  try {
    const {
      schedule_id,
      appointment_date,
      slot_start_time,
      patient_name,
      patient_phone,
      patient_age,
      patient_gender,
      patient_notes,
    } = req.validated.body;

    const normalizedSlot = normalizeTime(slot_start_time);

    await client.query('BEGIN');
    await expireStaleHolds(client);

    const schedRes = await client.query(
      `SELECT sd.*, d.name AS doctor_name, d.specialization,
              s.store_name AS pharmacy_name, s.owner_id AS pharmacy_owner_id,
              s.address AS pharmacy_address, s.latitude, s.longitude, s.contact_info AS pharmacy_phone
       FROM store_doctors sd
       JOIN doctors d ON d.id = sd.doctor_id
       JOIN medical_stores s ON s.id = sd.store_id
       WHERE sd.id = $1 AND sd.is_active = true AND s.approval_status = 'approved'`,
      [schedule_id]
    );

    if (schedRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Selected doctor chamber is unavailable' });
    }

    const schedule = schedRes.rows[0];
    const datesRes = await client.query(
      'SELECT visit_date, start_time, end_time, max_patients, is_cancelled, note FROM schedule_dates WHERE schedule_id = $1',
      [schedule_id]
    );

    const openDates = getUpcomingAvailableDates(schedule, datesRes.rows, 60);
    const matchingDay = openDates.find((d) => d.date === appointment_date);
    if (!matchingDay) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'The doctor is not visiting on the selected date' });
    }

    const validSlots = generateTimeSlots(
      matchingDay.start_time,
      matchingDay.end_time,
      schedule.slot_duration_mins,
      matchingDay.max_patients
    );
    const matchedSlot = validSlots.find((s) => s.start_time === normalizedSlot);
    if (!matchedSlot) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Selected time slot is outside the doctor schedule' });
    }

    const consultationFee = Number(schedule.consultation_fee || 0);
    const bookingFee = Math.min(consultationFee, Number(schedule.booking_fee || 0));
    const dueAtPharmacy = Math.max(0, consultationFee - bookingFee);
    const bookingCode = generateBookingCode();
    const holdExpiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10-minute payment window

    let appt;
    try {
      const insertRes = await client.query(
        `INSERT INTO appointments (
           booking_code, user_id, pharmacy_id, doctor_id, store_doctor_id,
           appointment_date, slot_start_time, slot_end_time,
           patient_name, patient_phone, patient_age, patient_gender, patient_notes,
           consultation_fee_snapshot, booking_fee_paid, due_at_pharmacy,
           payment_status, status, hold_expires_at
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,'pending','pending_payment',$17)
         RETURNING *`,
        [
          bookingCode,
          req.user.id,
          schedule.store_id,
          schedule.doctor_id,
          schedule.id,
          appointment_date,
          matchedSlot.start_time,
          matchedSlot.end_time,
          patient_name.trim(),
          patient_phone.trim(),
          patient_age ?? null,
          patient_gender || null,
          patient_notes?.trim() || null,
          consultationFee,
          0,
          dueAtPharmacy,
          holdExpiresAt,
        ]
      );
      appt = insertRes.rows[0];
    } catch (err) {
      await client.query('ROLLBACK');
      if (err.code === '23505') {
        return res.status(409).json({
          error: 'This time slot was just reserved by another patient. Please pick another slot.',
        });
      }
      throw err;
    }

    const paymentOrder = await createPaymentOrder({
      amount: bookingFee,
      currency: 'INR',
      receipt: bookingCode,
    });

    await client.query(
      `INSERT INTO payments (appointment_id, user_id, amount, currency, gateway, gateway_order_id, status)
       VALUES ($1,$2,$3,$4,$5,$6,'created')`,
      [
        appt.id,
        req.user.id,
        bookingFee,
        paymentOrder.currency,
        paymentOrder.gateway,
        paymentOrder.orderId,
      ]
    );

    await client.query('COMMIT');

    return res.status(201).json({
      appointment: {
        ...appt,
        appointment_date: toDateISO(appt.appointment_date),
        slot_start_time: normalizeTime(appt.slot_start_time),
        slot_end_time: normalizeTime(appt.slot_end_time),
        slot_label: matchedSlot.label,
        consultation_fee_snapshot: consultationFee,
        booking_fee: bookingFee,
        due_at_pharmacy: dueAtPharmacy,
        doctor_name: schedule.doctor_name,
        specialization: schedule.specialization,
        pharmacy_name: schedule.pharmacy_name,
        pharmacy_address: schedule.pharmacy_address,
        pharmacy_phone: schedule.pharmacy_phone,
      },
      paymentOrder,
    });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
};

const confirmBookingPayment = async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { id } = req.validated.params;
    const { payment_method, razorpay_order_id, razorpay_payment_id, razorpay_signature } =
      req.validated.body;

    await client.query('BEGIN');
    await expireStaleHolds(client);

    const apptRes = await client.query(
      `SELECT a.*, d.name AS doctor_name, d.specialization,
              s.store_name AS pharmacy_name, s.owner_id AS pharmacy_owner_id,
              s.address AS pharmacy_address, s.latitude, s.longitude, s.contact_info AS pharmacy_phone
       FROM appointments a
       JOIN doctors d ON d.id = a.doctor_id
       JOIN medical_stores s ON s.id = a.pharmacy_id
       WHERE a.id = $1 AND a.user_id = $2
       FOR UPDATE OF a`,
      [id, req.user.id]
    );

    if (apptRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Booking not found' });
    }

    const appt = apptRes.rows[0];
    if (appt.status === 'confirmed') {
      await client.query('COMMIT');
      return res.status(200).json({ appointment: appt, message: 'Booking already confirmed' });
    }
    if (appt.status !== 'pending_payment') {
      await client.query('ROLLBACK');
      return res.status(400).json({
        error: 'This slot hold has expired or been cancelled. Please select a slot again.',
      });
    }

    const paymentRes = await client.query(
      'SELECT * FROM payments WHERE appointment_id = $1 ORDER BY id DESC LIMIT 1',
      [appt.id]
    );
    const payment = paymentRes.rows[0];
    if (!payment) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Payment order not found for this booking' });
    }

    const verification = verifyPaymentCapture({
      gateway: payment.gateway,
      orderId: razorpay_order_id || payment.gateway_order_id,
      paymentId: razorpay_payment_id,
      signature: razorpay_signature,
    });

    if (!verification.verified) {
      await client.query("UPDATE payments SET status = 'failed' WHERE id = $1", [payment.id]);
      await client.query('COMMIT');
      return res.status(400).json({ error: verification.error || 'Payment verification failed' });
    }

    // Assign sequential token number for this doctor+pharmacy+date
    const tokenRes = await client.query(
      `SELECT COALESCE(MAX(token_number), 0)::int + 1 AS next_token
       FROM appointments
       WHERE store_doctor_id = $1
         AND appointment_date = $2
         AND status IN ('confirmed', 'checked_in', 'in_consultation', 'completed')`,
      [appt.store_doctor_id, appt.appointment_date]
    );
    const tokenNumber = tokenRes.rows[0].next_token;

    await client.query(
      `UPDATE payments
       SET status = 'captured',
           gateway_payment_id = $1,
           payment_method = $2,
           paid_at = NOW()
       WHERE id = $3`,
      [verification.gatewayPaymentId, payment_method || 'upi', payment.id]
    );

    const paidAmount = Number(payment.amount || 0);
    const dueAtPharmacy = Math.max(0, Number(appt.consultation_fee_snapshot || 0) - paidAmount);

    const confirmedRes = await client.query(
      `UPDATE appointments
       SET status = 'confirmed',
           payment_status = 'paid',
           booking_fee_paid = $1,
           due_at_pharmacy = $2,
           token_number = $3,
           hold_expires_at = NULL
       WHERE id = $4
       RETURNING *`,
      [paidAmount, dueAtPharmacy, tokenNumber, appt.id]
    );

    const confirmed = confirmedRes.rows[0];
    const dateISO = toDateISO(confirmed.appointment_date);
    const slotLabel = formatTime12h(confirmed.slot_start_time);

    // Notify Pharmacy Owner immediately about the new paid slot booking
    await createNotification(client, {
      userId: appt.pharmacy_owner_id,
      type: 'new_booking',
      title: `New Booking #${tokenNumber} — Dr. ${appt.doctor_name}`,
      message: `${confirmed.patient_name} booked ${dateISO} at ${slotLabel} (₹${paidAmount} booking fee paid).`,
      link: '/pharmacy/bookings',
    });

    // Notify Patient with booking confirmation
    await createNotification(client, {
      userId: req.user.id,
      type: 'booking_confirmed',
      title: `Booking confirmed — Token #${tokenNumber}`,
      message: `Your slot with Dr. ${appt.doctor_name} at ${appt.pharmacy_name} on ${dateISO} (${slotLabel}) is confirmed.`,
      link: '/dashboard',
    });

    await client.query('COMMIT');

    return res.status(200).json({
      appointment: {
        ...confirmed,
        appointment_date: dateISO,
        slot_start_time: normalizeTime(confirmed.slot_start_time),
        slot_end_time: normalizeTime(confirmed.slot_end_time),
        consultation_fee_snapshot: Number(confirmed.consultation_fee_snapshot),
        booking_fee_paid: paidAmount,
        due_at_pharmacy: dueAtPharmacy,
        doctor_name: appt.doctor_name,
        specialization: appt.specialization,
        pharmacy_name: appt.pharmacy_name,
        pharmacy_address: appt.pharmacy_address,
        pharmacy_phone: appt.pharmacy_phone,
        latitude: appt.latitude,
        longitude: appt.longitude,
        directions_url: buildGoogleMapsDirectionsUrl(
          appt.latitude,
          appt.longitude,
          appt.pharmacy_address
        ),
        gateway_payment_id: verification.gatewayPaymentId,
      },
      message: `Slot confirmed! Your Token Number is #${tokenNumber}.`,
    });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
};

const getMyBookings = async (req, res, next) => {
  try {
    await expireStaleHolds(pool);

    const result = await pool.query(
      `SELECT
         a.id,
         a.booking_code,
         a.appointment_date,
         a.slot_start_time,
         a.slot_end_time,
         a.token_number,
         a.patient_name,
         a.patient_phone,
         a.patient_age,
         a.patient_gender,
         a.patient_notes,
         a.consultation_fee_snapshot,
         a.booking_fee_paid,
         a.due_at_pharmacy,
         a.payment_status,
         a.status,
         a.hold_expires_at,
         a.created_at,
         d.id AS doctor_id,
         d.name AS doctor_name,
         d.qualification AS doctor_qualification,
         d.specialization,
         s.id AS pharmacy_id,
         s.store_name AS pharmacy_name,
         s.address AS pharmacy_address,
         s.city,
         s.pincode,
         s.latitude,
         s.longitude,
         s.contact_info AS pharmacy_phone,
         p.id AS prescription_id,
         p.rx_number,
         pay.gateway_payment_id,
         pay.payment_method
       FROM appointments a
       JOIN doctors d ON d.id = a.doctor_id
       JOIN medical_stores s ON s.id = a.pharmacy_id
       LEFT JOIN prescriptions p ON p.appointment_id = a.id
       LEFT JOIN LATERAL (
         SELECT gateway_payment_id, payment_method
         FROM payments
         WHERE appointment_id = a.id
         ORDER BY id DESC
         LIMIT 1
       ) pay ON true
       WHERE a.user_id = $1 AND a.status <> 'expired'
       ORDER BY a.appointment_date DESC, a.slot_start_time DESC, a.id DESC`,
      [req.user.id]
    );

    const rows = result.rows.map((r) => ({
      ...r,
      appointment_date: toDateISO(r.appointment_date),
      slot_start_time: normalizeTime(r.slot_start_time),
      slot_end_time: normalizeTime(r.slot_end_time),
      slot_label: `${formatTime12h(r.slot_start_time)} – ${formatTime12h(r.slot_end_time)}`,
      consultation_fee_snapshot: Number(r.consultation_fee_snapshot),
      booking_fee_paid: Number(r.booking_fee_paid),
      due_at_pharmacy: Number(r.due_at_pharmacy),
      directions_url: buildGoogleMapsDirectionsUrl(r.latitude, r.longitude, r.pharmacy_address),
    }));

    return res.status(200).json(rows);
  } catch (err) {
    return next(err);
  }
};

const cancelMyBooking = async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { id } = req.validated.params;
    await client.query('BEGIN');

    const apptRes = await client.query(
      `SELECT a.*, s.owner_id AS pharmacy_owner_id, d.name AS doctor_name
       FROM appointments a
       JOIN medical_stores s ON s.id = a.pharmacy_id
       JOIN doctors d ON d.id = a.doctor_id
       WHERE a.id = $1 AND a.user_id = $2
       FOR UPDATE OF a`,
      [id, req.user.id]
    );

    if (apptRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Booking not found' });
    }

    const appt = apptRes.rows[0];
    if (!['pending_payment', 'confirmed'].includes(appt.status)) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Only upcoming confirmed or pending bookings can be cancelled' });
    }

    const nextPaymentStatus = appt.payment_status === 'paid' ? 'refunded' : appt.payment_status;

    await client.query(
      `UPDATE appointments
       SET status = 'cancelled', payment_status = $1
       WHERE id = $2`,
      [nextPaymentStatus, appt.id]
    );

    if (appt.payment_status === 'paid') {
      await client.query(
        "UPDATE payments SET status = 'refunded' WHERE appointment_id = $1 AND status = 'captured'",
        [appt.id]
      );
      await createNotification(client, {
        userId: appt.pharmacy_owner_id,
        type: 'booking_cancelled',
        title: `Booking ${appt.booking_code} cancelled`,
        message: `${appt.patient_name} cancelled their slot with Dr. ${appt.doctor_name}.`,
        link: '/pharmacy/bookings',
      });
    }

    await client.query('COMMIT');
    return res.status(200).json({
      message:
        appt.payment_status === 'paid'
          ? 'Booking cancelled and booking fee marked for refund.'
          : 'Booking hold cancelled.',
    });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
};

module.exports = {
  holdBookingSlot,
  confirmBookingPayment,
  getMyBookings,
  cancelMyBooking,
};
