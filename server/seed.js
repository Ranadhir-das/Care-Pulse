const fs = require('fs');
const path = require('path');
const bcrypt = require('bcrypt');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const pool = require('./db');

async function seed() {
  const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  console.log('Applying clean CarePulse v3 schema...');
  await pool.query(schemaSql);

  const [adminHash, clinicHash, patientHash] = await Promise.all([
    bcrypt.hash('Admin@1234', 10),
    bcrypt.hash('Clinic@1234', 10),
    bcrypt.hash('Patient@1234', 10),
  ]);

  // 1. Admin Account
  const adminRes = await pool.query(
    `INSERT INTO users (name, email, password, role, phone, gender)
     VALUES ('Ranadhir Das', 'ranadhir2043@gmail.com', $1, 'admin', '+91 8927121713', 'male')
     RETURNING id`,
    [adminHash]
  );

  // 2. Three Partner Clinics / Pharmacies (Atomic owner user + clinic)
  const clinicSeeds = [
    {
      ownerName: 'Apollo Medical Desk',
      email: 'store1@gmail.com',
      phone: '+91 9832104411',
      name: 'Apollo Medical & Clinic',
      clinic_type: 'pharmacy',
      license_no: 'WB-GHT-2026-011',
      address: 'Kushpata Main Road, Near Bus Stand, Ghatal',
      city: 'Ghatal',
      pincode: '721212',
      latitude: 22.666,
      longitude: 87.7429,
      opening_hours: '08:00 AM - 10:00 PM',
      rx_tagline: 'Trusted Neighborhood Pharmacy & Multi-Specialist Chamber',
      rx_accent_color: '#2563eb',
    },
    {
      ownerName: 'MedPlus Health Desk',
      email: 'clinic2@carepulse.com',
      phone: '+91 9832104422',
      name: 'MedPlus Care Pharmacy',
      clinic_type: 'pharmacy',
      license_no: 'WB-GHT-2026-024',
      address: 'College More, Vidyasagar Road, Ghatal',
      city: 'Ghatal',
      pincode: '721212',
      latitude: 22.6718,
      longitude: 87.7342,
      opening_hours: '08:30 AM - 09:30 PM',
      rx_tagline: '24/7 Diagnostics, Pharmacy & Specialist Consultations',
      rx_accent_color: '#059669',
    },
    {
      ownerName: 'LifeLine Polyclinic Desk',
      email: 'clinic3@carepulse.com',
      phone: '+91 9832104433',
      name: 'LifeLine Polyclinic & Pharmacy',
      clinic_type: 'polyclinic',
      license_no: 'WB-MDN-2026-089',
      address: 'Station Road, Chandrakona Town, Paschim Medinipur',
      city: 'Chandrakona',
      pincode: '721201',
      latitude: 22.7355,
      longitude: 87.5175,
      opening_hours: '09:00 AM - 09:00 PM',
      rx_tagline: 'Multi-Specialty Polyclinic & Digital Prescription Center',
      rx_accent_color: '#0284c7',
    },
  ];

  const clinicIds = [];
  for (const c of clinicSeeds) {
    const u = await pool.query(
      `INSERT INTO users (name, email, password, role, phone)
       VALUES ($1, $2, $3, 'clinic', $4) RETURNING id`,
      [c.ownerName, c.email, clinicHash, c.phone]
    );
    const cl = await pool.query(
      `INSERT INTO clinics (
         owner_id, name, clinic_type, license_no, phone, address, city, pincode,
         latitude, longitude, opening_hours, rx_tagline, rx_accent_color, status
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'active')
       RETURNING id`,
      [
        u.rows[0].id,
        c.name,
        c.clinic_type,
        c.license_no,
        c.phone,
        c.address,
        c.city,
        c.pincode,
        c.latitude,
        c.longitude,
        c.opening_hours,
        c.rx_tagline,
        c.rx_accent_color,
      ]
    );
    clinicIds.push(cl.rows[0].id);
  }

  // 3. Visiting Doctors — demonstrating multiple doctors at the SAME clinic at the SAME time!
  const doctorSeeds = [
    // Apollo Medical & Clinic (Clinic 1) — Dr. Abir Das & Dr. Priya Banerjee consult SIMULTANEOUSLY in Chamber 1 & Chamber 2!
    {
      clinic_id: clinicIds[0],
      name: 'Abir Das',
      qualification: 'MBBS, MD (Cardiology)',
      registration_no: 'WBMC-48219',
      specialization: 'Cardiology',
      diseases: ['Chest Pain', 'Hypertension', 'Heart Palpitations', 'ECG Review', 'Blood Pressure'],
      experience_years: 12,
      room_label: 'Chamber 1',
      consultation_fee: 600,
      booking_fee: 100,
      weekdays: [1, 3, 5, 6],
      start_time: '10:30',
      end_time: '14:00',
      slot_duration_mins: 15,
      max_patients: 14,
      available_days: 'Mon, Wed, Fri, Sat',
      rating_avg: 4.8,
      rating_count: 14,
    },
    {
      clinic_id: clinicIds[0],
      name: 'Priya Banerjee',
      qualification: 'MBBS, MD (Pediatrics)',
      registration_no: 'WBMC-51904',
      specialization: 'Pediatrics',
      diseases: ['Child Fever', 'Cough & Cold', 'Vaccination', 'Child Nutrition', 'Ear Infection'],
      experience_years: 9,
      room_label: 'Chamber 2',
      consultation_fee: 450,
      booking_fee: 100,
      weekdays: [1, 3, 5, 6], // Same days & overlapping morning hours as Dr. Abir Das!
      start_time: '10:30',
      end_time: '13:30',
      slot_duration_mins: 15,
      max_patients: 12,
      available_days: 'Mon, Wed, Fri, Sat',
      rating_avg: 4.9,
      rating_count: 22,
    },
    {
      clinic_id: clinicIds[0],
      name: 'Subhajit Roy',
      qualification: 'MBBS, MD (General Medicine)',
      registration_no: 'WBMC-44012',
      specialization: 'General Medicine',
      diseases: ['Fever', 'Diabetes', 'Thyroid', 'Acidity', 'Viral Infection', 'Weakness'],
      experience_years: 14,
      room_label: 'Chamber 1',
      consultation_fee: 350,
      booking_fee: 50,
      weekdays: [0, 1, 2, 3, 4, 5, 6],
      start_time: '17:00',
      end_time: '20:30',
      slot_duration_mins: 15,
      max_patients: 16,
      available_days: 'Daily (Evening)',
      rating_avg: 4.6,
      rating_count: 31,
    },
    // MedPlus Care Pharmacy (Clinic 2) — Morning Ortho + Evening Dermatology
    {
      clinic_id: clinicIds[1],
      name: 'Debashis Mondal',
      qualification: 'MBBS, MS (Orthopedics)',
      registration_no: 'WBMC-39021',
      specialization: 'Orthopedics',
      diseases: ['Knee Pain', 'Back Pain', 'Joint Arthritis', 'Fracture', 'Sports Injury'],
      experience_years: 11,
      room_label: 'Ortho Suite',
      consultation_fee: 500,
      booking_fee: 100,
      weekdays: [2, 4, 6],
      start_time: '09:30',
      end_time: '13:00',
      slot_duration_mins: 15,
      max_patients: 14,
      available_days: 'Tue, Thu, Sat',
      rating_avg: 4.7,
      rating_count: 18,
    },
    {
      clinic_id: clinicIds[1],
      name: 'Ananya Chatterjee',
      qualification: 'MBBS, MD (Dermatology)',
      registration_no: 'WBMC-55108',
      specialization: 'Dermatology',
      diseases: ['Skin Allergy', 'Acne', 'Eczema', 'Hair Fall', 'Fungal Infection', 'Rashes'],
      experience_years: 7,
      room_label: 'Skin Room',
      consultation_fee: 400,
      booking_fee: 100,
      weekdays: [1, 2, 4, 6],
      start_time: '16:30',
      end_time: '19:30',
      slot_duration_mins: 15,
      max_patients: 12,
      available_days: 'Mon, Tue, Thu, Sat',
      rating_avg: 4.5,
      rating_count: 11,
    },
    // LifeLine Polyclinic & Pharmacy (Clinic 3) — Simultaneous Afternoon Specialists
    {
      clinic_id: clinicIds[2],
      name: 'Ritu Sen',
      qualification: 'MBBS, MS (OB-GYN)',
      registration_no: 'WBMC-47812',
      specialization: 'Gynecology',
      diseases: ['Pregnancy Care', 'PCOS', 'Thyroid', 'Anemia', 'Women Health'],
      experience_years: 10,
      room_label: 'Room A',
      consultation_fee: 550,
      booking_fee: 100,
      weekdays: [1, 2, 4, 5],
      start_time: '13:00',
      end_time: '16:30',
      slot_duration_mins: 15,
      max_patients: 14,
      available_days: 'Mon, Tue, Thu, Fri',
      rating_avg: 4.8,
      rating_count: 19,
    },
    {
      clinic_id: clinicIds[2],
      name: 'Suman Mukherjee',
      qualification: 'MBBS, DNB (Internal Medicine)',
      registration_no: 'WBMC-49980',
      specialization: 'Internal Medicine',
      diseases: ['Fever', 'Asthma', 'Diabetes', 'Migraine', 'Gastritis', 'Blood Pressure'],
      experience_years: 8,
      room_label: 'Room B',
      consultation_fee: 300,
      booking_fee: 50,
      weekdays: [1, 2, 4, 5], // Simultaneous afternoon slots alongside Dr. Ritu Sen!
      start_time: '13:00',
      end_time: '16:30',
      slot_duration_mins: 15,
      max_patients: 14,
      available_days: 'Mon, Tue, Thu, Fri',
      rating_avg: 4.3,
      rating_count: 9,
    },
  ];

  const doctorIds = [];
  for (const d of doctorSeeds) {
    const res = await pool.query(
      `INSERT INTO doctors (
         clinic_id, name, qualification, registration_no, specialization, diseases,
         experience_years, room_label, consultation_fee, booking_fee, weekdays,
         start_time, end_time, slot_duration_mins, max_patients, available_days,
         rating_avg, rating_count, is_active
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,true)
       RETURNING id`,
      [
        d.clinic_id,
        d.name,
        d.qualification,
        d.registration_no,
        d.specialization,
        d.diseases,
        d.experience_years,
        d.room_label,
        d.consultation_fee,
        d.booking_fee,
        d.weekdays,
        d.start_time,
        d.end_time,
        d.slot_duration_mins,
        d.max_patients,
        d.available_days,
        d.rating_avg,
        d.rating_count,
      ]
    );
    doctorIds.push(res.rows[0].id);
  }

  // 4. Demo Patient Account + 1 Completed Visit with Prescription, Review & 7-Day Follow-Up Reminder!
  const patientRes = await pool.query(
    `INSERT INTO users (name, email, password, role, phone, gender, dob, blood_group, address)
     VALUES ('Arjun Ghosh', 'user1@gmail.com', $1, 'patient', '+91 9876543210', 'male', '1996-05-14', 'O+', 'Ghatal, Paschim Medinipur')
     RETURNING id`,
    [patientHash]
  );
  const patientId = patientRes.rows[0].id;

  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const in7Days = new Date(today);
  in7Days.setDate(today.getDate() + 7);
  const iso = (dt) => dt.toISOString().slice(0, 10);

  const apptRes = await pool.query(
    `INSERT INTO appointments (
       booking_code, patient_id, clinic_id, doctor_id, appointment_date,
       slot_start_time, slot_end_time, token_number, patient_name, patient_phone,
       patient_age, patient_gender, symptoms_note, consultation_fee, booking_fee_paid,
       due_at_clinic, payment_status, payment_method, payment_ref, status
     )
     VALUES (
       'CP-2026-1001', $1, $2, $3, $4,
       '10:30', '10:45', 1, 'Arjun Ghosh', '+91 9876543210',
       30, 'male', 'Mild chest tightness and elevated BP readings', 600, 100,
       500, 'paid', 'upi', 'DEMO_SEED_1001', 'completed'
     )
     RETURNING id`,
    [patientId, clinicIds[0], doctorIds[0], iso(yesterday)]
  );
  const apptId = apptRes.rows[0].id;

  const rxRes = await pool.query(
    `INSERT INTO prescriptions (
       rx_number, appointment_id, patient_id, clinic_id, doctor_id,
       clinic_snapshot, doctor_snapshot, patient_snapshot,
       vitals, symptoms, diagnosis, medications, lab_tests, advice, follow_up_date, follow_up_note
     )
     VALUES (
       'RX-2026-1001', $1, $2, $3, $4,
       $5::jsonb, $6::jsonb, $7::jsonb,
       $8::jsonb, 'Mild chest tightness, occasional headache', 'Stage 1 Hypertension — monitor BP daily',
       $9::jsonb, 'ECG (12-Lead), Fasting Lipid Profile', 'Reduce salt intake, 30 min brisk walk daily.',
       $10, 'Bring 7-day morning/evening BP chart and ECG report for 2nd check-up.'
     )
     RETURNING id`,
    [
      apptId,
      patientId,
      clinicIds[0],
      doctorIds[0],
      JSON.stringify({
        name: 'Apollo Medical & Clinic',
        address: 'Kushpata Main Road, Near Bus Stand, Ghatal',
        city: 'Ghatal',
        phone: '+91 9832104411',
        license_no: 'WB-GHT-2026-011',
        rx_tagline: 'Trusted Neighborhood Pharmacy & Multi-Specialist Chamber',
        rx_footer_note: 'Please bring this prescription on your follow-up visit.',
        rx_accent_color: '#2563eb',
      }),
      JSON.stringify({
        name: 'Abir Das',
        qualification: 'MBBS, MD (Cardiology)',
        registration_no: 'WBMC-48219',
        specialization: 'Cardiology',
        room_label: 'Chamber 1',
      }),
      JSON.stringify({
        name: 'Arjun Ghosh',
        phone: '+91 9876543210',
        age: 30,
        gender: 'male',
        visit_date: iso(yesterday),
      }),
      JSON.stringify({ bp: '142/90', pulse: '78 bpm', temp: '98.4 F', weight: '72 kg', spo2: '99%' }),
      JSON.stringify([
        { name: 'Tab. Telmisartan 40mg', dosage: '40 mg', frequency: '1-0-0', duration: '14 days', timing: 'Morning after breakfast' },
        { name: 'Tab. Pantoprazole 40mg', dosage: '40 mg', frequency: '1-0-0', duration: '7 days', timing: 'Before breakfast' },
      ]),
      iso(in7Days),
    ]
  );

  await pool.query(
    `INSERT INTO follow_ups (
       appointment_id, prescription_id, patient_id, clinic_id, doctor_id, follow_up_date, reason, status
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, 'upcoming')`,
    [
      apptId,
      rxRes.rows[0].id,
      patientId,
      clinicIds[0],
      doctorIds[0],
      iso(in7Days),
      'Dr. Abir Das called you for a 2nd check-up with your 7-day BP chart and ECG report.',
    ]
  );

  await pool.query(
    `INSERT INTO reviews (appointment_id, patient_id, doctor_id, clinic_id, rating, comment)
     VALUES ($1, $2, $3, $4, 5, 'Very attentive doctor, explained blood pressure management clearly. Zero waiting with slot token.')`,
    [apptId, patientId, doctorIds[0], clinicIds[0]]
  );

  await pool.query(
    `INSERT INTO notifications (user_id, type, title, message, link)
     VALUES
       ($1, 'follow_up', 'Follow-Up Check-Up Reminder (in 7 days)', 'Dr. Abir Das scheduled your 2nd check-up on ${iso(in7Days)} at Apollo Medical & Clinic.', '/dashboard'),
       ($2, 'system', 'CarePulse v3 Ready', 'All 3 clinics and 7 visiting doctors are active and accepting online slot bookings.', '/admin')`,
    [patientId, adminRes.rows[0].id]
  );

  console.log('Seed complete: 1 Admin, 3 Clinics, 7 Doctors (including same-time chambers), 1 Patient + sample Rx & 7-day Follow-Up!');
  await pool.end();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
