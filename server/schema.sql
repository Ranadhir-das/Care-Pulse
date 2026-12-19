-- ============================================================================
-- CarePulse v3 — Clean Centralized Clinic, Pharmacy, Doctor & Patient Schema
-- Single source of truth: 9 normalized tables with targeted indexes
-- ============================================================================

DROP TABLE IF EXISTS notifications CASCADE;
DROP TABLE IF EXISTS reviews CASCADE;
DROP TABLE IF EXISTS follow_ups CASCADE;
DROP TABLE IF EXISTS prescriptions CASCADE;
DROP TABLE IF EXISTS payments CASCADE;
DROP TABLE IF EXISTS appointments CASCADE;
DROP TABLE IF EXISTS schedule_dates CASCADE;
DROP TABLE IF EXISTS store_doctors CASCADE;
DROP TABLE IF EXISTS doctors CASCADE;
DROP TABLE IF EXISTS clinics CASCADE;
DROP TABLE IF EXISTS medical_stores CASCADE;
DROP TABLE IF EXISTS contact_inquiries CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- 1. Users (3 clean roles: admin, clinic, patient)
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password TEXT NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'patient' CHECK (role IN ('admin', 'clinic', 'patient')),
  phone VARCHAR(30),
  gender VARCHAR(20),
  dob DATE,
  blood_group VARCHAR(10),
  address TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_email_lower ON users(LOWER(email));

-- 2. Clinics / Pharmacies (1-to-1 atomic login via owner_id)
CREATE TABLE clinics (
  id SERIAL PRIMARY KEY,
  owner_id INTEGER UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  clinic_type VARCHAR(30) NOT NULL DEFAULT 'pharmacy' CHECK (clinic_type IN ('pharmacy', 'clinic', 'polyclinic')),
  license_no VARCHAR(100),
  phone VARCHAR(30) NOT NULL,
  address TEXT NOT NULL,
  city VARCHAR(120),
  pincode VARCHAR(20),
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  opening_hours VARCHAR(120) DEFAULT '09:00 AM - 09:00 PM',
  rx_tagline VARCHAR(255) DEFAULT 'Community Pharmacy & Visiting Specialist Clinic',
  rx_header_note VARCHAR(255),
  rx_footer_note VARCHAR(500) DEFAULT 'Please bring this prescription on your follow-up visit.',
  rx_accent_color VARCHAR(20) DEFAULT '#2563eb',
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'pending', 'suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_clinics_status ON clinics(status);
CREATE INDEX idx_clinics_coords ON clinics(latitude, longitude);

-- 3. Visiting Doctors (belong directly to a clinic; multiple doctors can consult at the same time in different chambers/rooms)
CREATE TABLE doctors (
  id SERIAL PRIMARY KEY,
  clinic_id INTEGER NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  qualification VARCHAR(255) NOT NULL DEFAULT 'MBBS',
  registration_no VARCHAR(100),
  specialization VARCHAR(255) NOT NULL,
  diseases TEXT[] NOT NULL DEFAULT '{}',
  experience_years INTEGER NOT NULL DEFAULT 5,
  room_label VARCHAR(80) DEFAULT 'Chamber 1',
  consultation_fee NUMERIC(10, 2) NOT NULL DEFAULT 500 CHECK (consultation_fee >= 0),
  booking_fee NUMERIC(10, 2) NOT NULL DEFAULT 100 CHECK (booking_fee >= 0),
  weekdays SMALLINT[] NOT NULL DEFAULT '{1,3,5}', -- 0=Sun..6=Sat
  start_time TIME NOT NULL DEFAULT '10:30:00',
  end_time TIME NOT NULL DEFAULT '14:00:00',
  slot_duration_mins SMALLINT NOT NULL DEFAULT 15 CHECK (slot_duration_mins BETWEEN 5 AND 120),
  max_patients SMALLINT NOT NULL DEFAULT 16 CHECK (max_patients BETWEEN 1 AND 200),
  specific_dates JSONB NOT NULL DEFAULT '[]'::jsonb, -- [{ date, is_cancelled, note }]
  available_days VARCHAR(160),
  rating_avg NUMERIC(2, 1) NOT NULL DEFAULT 0.0,
  rating_count INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_doctors_clinic ON doctors(clinic_id);
CREATE INDEX idx_doctors_active_spec ON doctors(is_active, specialization);
CREATE INDEX idx_doctors_diseases_gin ON doctors USING GIN(diseases);
CREATE INDEX idx_doctors_fee_rating ON doctors(consultation_fee, rating_avg DESC);

-- 4. Appointments (unique active slot PER DOCTOR so 2+ doctors at the same clinic can consult simultaneously)
CREATE TABLE appointments (
  id SERIAL PRIMARY KEY,
  booking_code VARCHAR(32) NOT NULL UNIQUE,
  patient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  clinic_id INTEGER NOT NULL REFERENCES clinics(id) ON DELETE RESTRICT,
  doctor_id INTEGER NOT NULL REFERENCES doctors(id) ON DELETE RESTRICT,
  appointment_date DATE NOT NULL,
  slot_start_time TIME NOT NULL,
  slot_end_time TIME NOT NULL,
  token_number INTEGER NOT NULL,
  patient_name VARCHAR(255) NOT NULL,
  patient_phone VARCHAR(30) NOT NULL,
  patient_age INTEGER,
  patient_gender VARCHAR(20),
  symptoms_note TEXT,
  consultation_fee NUMERIC(10, 2) NOT NULL,
  booking_fee_paid NUMERIC(10, 2) NOT NULL DEFAULT 0,
  due_at_clinic NUMERIC(10, 2) NOT NULL DEFAULT 0,
  payment_status VARCHAR(20) NOT NULL DEFAULT 'paid' CHECK (payment_status IN ('pending', 'paid', 'refunded')),
  payment_method VARCHAR(30) DEFAULT 'upi',
  payment_ref VARCHAR(120),
  status VARCHAR(24) NOT NULL DEFAULT 'confirmed'
    CHECK (status IN ('confirmed', 'checked_in', 'completed', 'cancelled', 'no_show')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX idx_appointments_unique_doctor_slot
  ON appointments(doctor_id, appointment_date, slot_start_time)
  WHERE status IN ('confirmed', 'checked_in');

CREATE INDEX idx_appointments_patient ON appointments(patient_id, appointment_date DESC);
CREATE INDEX idx_appointments_clinic ON appointments(clinic_id, appointment_date DESC);
CREATE INDEX idx_appointments_doctor_date ON appointments(doctor_id, appointment_date);

-- 5. Prescriptions / PDF Reports
CREATE TABLE prescriptions (
  id SERIAL PRIMARY KEY,
  rx_number VARCHAR(32) NOT NULL UNIQUE,
  appointment_id INTEGER NOT NULL UNIQUE REFERENCES appointments(id) ON DELETE CASCADE,
  patient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  clinic_id INTEGER NOT NULL REFERENCES clinics(id) ON DELETE RESTRICT,
  doctor_id INTEGER NOT NULL REFERENCES doctors(id) ON DELETE RESTRICT,
  clinic_snapshot JSONB NOT NULL,
  doctor_snapshot JSONB NOT NULL,
  patient_snapshot JSONB NOT NULL,
  vitals JSONB NOT NULL DEFAULT '{}'::jsonb,
  symptoms TEXT,
  diagnosis TEXT NOT NULL,
  medications JSONB NOT NULL DEFAULT '[]'::jsonb,
  lab_tests TEXT,
  advice TEXT,
  follow_up_date DATE,
  follow_up_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_prescriptions_patient ON prescriptions(patient_id, created_at DESC);
CREATE INDEX idx_prescriptions_clinic ON prescriptions(clinic_id, created_at DESC);

-- 6. Follow-Up Reminders (standalone or synced from prescription; reminds patient on dashboard)
CREATE TABLE follow_ups (
  id SERIAL PRIMARY KEY,
  appointment_id INTEGER NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
  prescription_id INTEGER REFERENCES prescriptions(id) ON DELETE SET NULL,
  patient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  clinic_id INTEGER NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  doctor_id INTEGER NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  follow_up_date DATE NOT NULL,
  reason TEXT NOT NULL DEFAULT 'Second check-up & progress review',
  status VARCHAR(20) NOT NULL DEFAULT 'upcoming' CHECK (status IN ('upcoming', 'booked', 'completed', 'dismissed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (appointment_id)
);

CREATE INDEX idx_follow_ups_patient ON follow_ups(patient_id, status, follow_up_date ASC);
CREATE INDEX idx_follow_ups_clinic ON follow_ups(clinic_id, follow_up_date ASC);

-- 7. Doctor Reviews (patient ratings after consultation -> updates doctors.rating_avg & rating_count)
CREATE TABLE reviews (
  id SERIAL PRIMARY KEY,
  appointment_id INTEGER NOT NULL UNIQUE REFERENCES appointments(id) ON DELETE CASCADE,
  patient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  doctor_id INTEGER NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  clinic_id INTEGER NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_reviews_doctor ON reviews(doctor_id, created_at DESC);

-- 8. Notifications (real-time bell alerts for Patient, Clinic, and Admin)
CREATE TABLE notifications (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type VARCHAR(40) NOT NULL,
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  link VARCHAR(255),
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_user ON notifications(user_id, is_read, created_at DESC);

-- 9. Contact & Clinic Onboarding Inquiries
CREATE TABLE contact_inquiries (
  id SERIAL PRIMARY KEY,
  reference_id VARCHAR(32) NOT NULL UNIQUE,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL,
  phone VARCHAR(30),
  topic VARCHAR(60) NOT NULL,
  message TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
