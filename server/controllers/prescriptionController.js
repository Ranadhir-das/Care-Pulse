const crypto = require('crypto');
const pool = require('../db');
const { resolveOwnedPharmacy } = require('./pharmacyController');
const { toDateISO } = require('../services/slotService');
const { createNotification } = require('../services/notificationService');

const generateRxNumber = () => {
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `RX-${stamp}-${rand}`;
};

const createOrUpdatePrescription = async (req, res, next) => {
  const client = await pool.connect();
  try {
    const data = req.validated.body;
    const pharmacy = await resolveOwnedPharmacy(req.user, req.query.pharmacyId);
    if (!pharmacy && req.user.role !== 'super_admin') {
      return res.status(404).json({ error: 'Pharmacy profile not found' });
    }

    await client.query('BEGIN');

    // Fetch booking + auto-attach doctor & pharmacy branding details
    const apptQuery =
      req.user.role === 'super_admin'
        ? `SELECT a.*,
                  u.name AS account_name, u.email AS patient_email, u.phone AS account_phone,
                  u.gender AS account_gender, u.dob AS account_dob,
                  d.name AS doctor_name, d.qualification AS doctor_qualification,
                  d.registration_no AS doctor_registration_no, d.specialization AS doctor_specialization,
                  s.store_name, s.license_no, s.address AS store_address, s.city, s.pincode,
                  s.contact_info AS store_phone, s.opening_hours,
                  s.rx_tagline, s.rx_header_note, s.rx_footer_note, s.rx_accent_color
           FROM appointments a
           JOIN users u ON u.id = a.user_id
           JOIN doctors d ON d.id = a.doctor_id
           JOIN medical_stores s ON s.id = a.pharmacy_id
           WHERE a.id = $1`
        : `SELECT a.*,
                  u.name AS account_name, u.email AS patient_email, u.phone AS account_phone,
                  u.gender AS account_gender, u.dob AS account_dob,
                  d.name AS doctor_name, d.qualification AS doctor_qualification,
                  d.registration_no AS doctor_registration_no, d.specialization AS doctor_specialization,
                  s.store_name, s.license_no, s.address AS store_address, s.city, s.pincode,
                  s.contact_info AS store_phone, s.opening_hours,
                  s.rx_tagline, s.rx_header_note, s.rx_footer_note, s.rx_accent_color
           FROM appointments a
           JOIN users u ON u.id = a.user_id
           JOIN doctors d ON d.id = a.doctor_id
           JOIN medical_stores s ON s.id = a.pharmacy_id
           WHERE a.id = $1 AND a.pharmacy_id = $2`;

    const apptParams =
      req.user.role === 'super_admin' ? [data.appointment_id] : [data.appointment_id, pharmacy.id];

    const apptRes = await client.query(apptQuery, apptParams);
    if (apptRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Booked patient appointment not found for your pharmacy' });
    }

    const appt = apptRes.rows[0];

    // Compute age from DOB if not manually provided
    let computedAge = appt.patient_age;
    if (!computedAge && appt.account_dob) {
      const dob = new Date(appt.account_dob);
      const diffMs = Date.now() - dob.getTime();
      computedAge = Math.max(0, Math.floor(diffMs / (365.25 * 24 * 60 * 60 * 1000)));
    }

    const patientSnapshot = {
      name: appt.patient_name || appt.account_name,
      age: computedAge ?? null,
      gender: appt.patient_gender || appt.account_gender || null,
      phone: appt.patient_phone || appt.account_phone || null,
      email: appt.patient_email,
      booking_code: appt.booking_code,
      visit_date: toDateISO(appt.appointment_date),
      token_number: appt.token_number,
    };

    // Auto-populated from the patient's booked doctor record
    const doctorSnapshot = {
      name: appt.doctor_name,
      qualification: appt.doctor_qualification || 'MBBS',
      registration_no: appt.doctor_registration_no || null,
      specialization: appt.doctor_specialization,
    };

    // Auto-populated from this pharmacy's custom prescription PDF format
    const pharmacySnapshot = {
      store_name: appt.store_name,
      license_no: appt.license_no || null,
      address: appt.store_address,
      city: appt.city || null,
      pincode: appt.pincode || null,
      contact_info: appt.store_phone,
      opening_hours: appt.opening_hours || null,
      rx_tagline: appt.rx_tagline || 'Community Pharmacy & Visiting Specialist Chamber',
      rx_header_note: appt.rx_header_note || null,
      rx_footer_note:
        appt.rx_footer_note ||
        'Please bring this prescription on your follow-up visit.',
      rx_accent_color: appt.rx_accent_color || '#2563eb',
    };

    const existingRx = await client.query(
      'SELECT id, rx_number FROM prescriptions WHERE appointment_id = $1',
      [appt.id]
    );

    let rxRow;
    if (existingRx.rows.length > 0) {
      const updated = await client.query(
        `UPDATE prescriptions
         SET patient_snapshot = $1,
             doctor_snapshot = $2,
             pharmacy_snapshot = $3,
             vitals = $4,
             chief_complaints = $5,
             diagnosis = $6,
             medications = $7,
             lab_tests = $8,
             advice = $9,
             follow_up_date = $10,
             updated_at = NOW()
         WHERE id = $11
         RETURNING *`,
        [
          JSON.stringify(patientSnapshot),
          JSON.stringify(doctorSnapshot),
          JSON.stringify(pharmacySnapshot),
          JSON.stringify(data.vitals || {}),
          data.chief_complaints || null,
          data.diagnosis,
          JSON.stringify(data.medications),
          data.lab_tests || null,
          data.advice || null,
          data.follow_up_date || null,
          existingRx.rows[0].id,
        ]
      );
      rxRow = updated.rows[0];
    } else {
      const rxNumber = generateRxNumber();
      const inserted = await client.query(
        `INSERT INTO prescriptions (
           rx_number, appointment_id, pharmacy_id, doctor_id, patient_id, issued_by_user_id,
           patient_snapshot, doctor_snapshot, pharmacy_snapshot,
           vitals, chief_complaints, diagnosis, medications, lab_tests, advice, follow_up_date
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
         RETURNING *`,
        [
          rxNumber,
          appt.id,
          appt.pharmacy_id,
          appt.doctor_id,
          appt.user_id,
          req.user.id,
          JSON.stringify(patientSnapshot),
          JSON.stringify(doctorSnapshot),
          JSON.stringify(pharmacySnapshot),
          JSON.stringify(data.vitals || {}),
          data.chief_complaints || null,
          data.diagnosis,
          JSON.stringify(data.medications),
          data.lab_tests || null,
          data.advice || null,
          data.follow_up_date || null,
        ]
      );
      rxRow = inserted.rows[0];
    }

    // Automatically mark appointment as completed when prescription is generated
    await client.query(
      `UPDATE appointments
       SET status = 'completed'
       WHERE id = $1 AND status IN ('confirmed', 'checked_in', 'in_consultation')`,
      [appt.id]
    );

    await createNotification(client, {
      userId: appt.user_id,
      type: 'prescription_ready',
      title: `Prescription ${rxRow.rx_number} is ready`,
      message: `Your digital prescription from Dr. ${appt.doctor_name} (${appt.store_name}) is ready to view and download as PDF.`,
      link: '/dashboard/prescriptions',
    });

    await client.query('COMMIT');

    return res.status(existingRx.rows.length > 0 ? 200 : 201).json({
      prescription: {
        ...rxRow,
        follow_up_date: rxRow.follow_up_date ? toDateISO(rxRow.follow_up_date) : null,
      },
      message: 'Digital prescription saved and sent to patient account',
    });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
};

const getMyPrescriptions = async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT *
       FROM prescriptions
       WHERE patient_id = $1
       ORDER BY created_at DESC`,
      [req.user.id]
    );
    const rows = result.rows.map((r) => ({
      ...r,
      follow_up_date: r.follow_up_date ? toDateISO(r.follow_up_date) : null,
    }));
    return res.status(200).json(rows);
  } catch (err) {
    return next(err);
  }
};

const getPharmacyPrescriptions = async (req, res, next) => {
  try {
    const pharmacy = await resolveOwnedPharmacy(req.user, req.query.pharmacyId);
    if (!pharmacy) return res.status(200).json([]);

    const result = await pool.query(
      `SELECT *
       FROM prescriptions
       WHERE pharmacy_id = $1
       ORDER BY created_at DESC`,
      [pharmacy.id]
    );
    const rows = result.rows.map((r) => ({
      ...r,
      follow_up_date: r.follow_up_date ? toDateISO(r.follow_up_date) : null,
    }));
    return res.status(200).json(rows);
  } catch (err) {
    return next(err);
  }
};

const getPrescriptionById = async (req, res, next) => {
  try {
    const { id } = req.validated.params;
    const result = await pool.query(
      `SELECT p.*, s.owner_id AS pharmacy_owner_id
       FROM prescriptions p
       JOIN medical_stores s ON s.id = p.pharmacy_id
       WHERE p.id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Prescription not found' });
    }

    const rx = result.rows[0];
    const isAuthorized =
      req.user.role === 'super_admin' ||
      rx.patient_id === req.user.id ||
      rx.pharmacy_owner_id === req.user.id;

    if (!isAuthorized) {
      return res.status(403).json({ error: 'Forbidden: cannot access this prescription' });
    }

    const { pharmacy_owner_id, ...cleanRx } = rx;
    return res.status(200).json({
      ...cleanRx,
      follow_up_date: cleanRx.follow_up_date ? toDateISO(cleanRx.follow_up_date) : null,
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  createOrUpdatePrescription,
  getMyPrescriptions,
  getPharmacyPrescriptions,
  getPrescriptionById,
};
