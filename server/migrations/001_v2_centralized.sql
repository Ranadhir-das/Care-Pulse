-- CarePulse v2 Centralized Healthcare Platform — Idempotent Migration
-- Safely upgrades existing v1 tables without losing any data.

BEGIN;

-- 1. Upgrade users table & migrate roles ('admin' -> 'super_admin', 'store' -> 'pharmacy')
ALTER TABLE users ADD COLUMN IF NOT EXISTS blood_group VARCHAR(10);
ALTER TABLE users ADD COLUMN IF NOT EXISTS address TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE users ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
UPDATE users SET role = 'super_admin' WHERE role = 'admin';
UPDATE users SET role = 'pharmacy' WHERE role = 'store';
ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('super_admin', 'pharmacy', 'user'));

-- 2. Upgrade medical_stores (Pharmacies) with GPS location, approval & per-pharmacy PDF Rx branding
ALTER TABLE medical_stores ADD COLUMN IF NOT EXISTS license_no VARCHAR(100);
ALTER TABLE medical_stores ADD COLUMN IF NOT EXISTS city VARCHAR(120);
ALTER TABLE medical_stores ADD COLUMN IF NOT EXISTS pincode VARCHAR(20);
ALTER TABLE medical_stores ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION;
ALTER TABLE medical_stores ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION;
ALTER TABLE medical_stores ADD COLUMN IF NOT EXISTS opening_hours VARCHAR(120) DEFAULT '09:00 AM - 09:00 PM';
ALTER TABLE medical_stores ADD COLUMN IF NOT EXISTS approval_status VARCHAR(20) NOT NULL DEFAULT 'approved';
ALTER TABLE medical_stores ADD COLUMN IF NOT EXISTS rx_tagline VARCHAR(255) DEFAULT 'Community Pharmacy & Visiting Specialist Chamber';
ALTER TABLE medical_stores ADD COLUMN IF NOT EXISTS rx_header_note VARCHAR(255);
ALTER TABLE medical_stores ADD COLUMN IF NOT EXISTS rx_footer_note TEXT DEFAULT 'Please bring this prescription on your follow-up visit. Valid for dispensing at partner pharmacy counter.';
ALTER TABLE medical_stores ADD COLUMN IF NOT EXISTS rx_accent_color VARCHAR(20) DEFAULT '#2563eb';
ALTER TABLE medical_stores ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE medical_stores DROP CONSTRAINT IF EXISTS medical_stores_approval_status_check;
ALTER TABLE medical_stores ADD CONSTRAINT medical_stores_approval_status_check
  CHECK (approval_status IN ('pending', 'approved', 'suspended'));

-- Backfill Ghatal coordinates for existing sample store if missing
UPDATE medical_stores
SET city = COALESCE(city, 'Ghatal'),
    pincode = COALESCE(pincode, '721212'),
    latitude = COALESCE(latitude, 22.6660),
    longitude = COALESCE(longitude, 87.7429)
WHERE latitude IS NULL OR longitude IS NULL;

-- 3. Upgrade doctors table with pharmacy ownership, qualifications & medical registration
ALTER TABLE doctors ADD COLUMN IF NOT EXISTS pharmacy_id INTEGER REFERENCES medical_stores(id) ON DELETE SET NULL;
ALTER TABLE doctors ADD COLUMN IF NOT EXISTS qualification VARCHAR(255) DEFAULT 'MBBS';
ALTER TABLE doctors ADD COLUMN IF NOT EXISTS registration_no VARCHAR(100);
ALTER TABLE doctors ADD COLUMN IF NOT EXISTS experience_years INTEGER DEFAULT 5;
ALTER TABLE doctors ADD COLUMN IF NOT EXISTS bio TEXT;
ALTER TABLE doctors ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE doctors ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- Link existing sample doctors to existing pharmacy if unowned
UPDATE doctors d
SET pharmacy_id = sd.store_id
FROM store_doctors sd
WHERE d.id = sd.doctor_id AND d.pharmacy_id IS NULL;

-- 4. Upgrade store_doctors (Chamber Schedules) with booking fee, weekdays[], time range & slot size
ALTER TABLE store_doctors ADD COLUMN IF NOT EXISTS booking_fee NUMERIC(10, 2) NOT NULL DEFAULT 100.00;
ALTER TABLE store_doctors ADD COLUMN IF NOT EXISTS schedule_type VARCHAR(20) NOT NULL DEFAULT 'weekly';
ALTER TABLE store_doctors ADD COLUMN IF NOT EXISTS weekdays SMALLINT[] NOT NULL DEFAULT '{1,4,6}';
ALTER TABLE store_doctors ADD COLUMN IF NOT EXISTS start_time TIME NOT NULL DEFAULT '10:30';
ALTER TABLE store_doctors ADD COLUMN IF NOT EXISTS end_time TIME NOT NULL DEFAULT '14:00';
ALTER TABLE store_doctors ADD COLUMN IF NOT EXISTS slot_duration_mins INTEGER NOT NULL DEFAULT 15;
ALTER TABLE store_doctors ADD COLUMN IF NOT EXISTS max_patients INTEGER NOT NULL DEFAULT 16;
ALTER TABLE store_doctors ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE store_doctors ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE store_doctors DROP CONSTRAINT IF EXISTS store_doctors_booking_fee_check;
ALTER TABLE store_doctors ADD CONSTRAINT store_doctors_booking_fee_check CHECK (booking_fee >= 0);

ALTER TABLE store_doctors DROP CONSTRAINT IF EXISTS store_doctors_schedule_type_check;
ALTER TABLE store_doctors ADD CONSTRAINT store_doctors_schedule_type_check
  CHECK (schedule_type IN ('weekly', 'specific_dates', 'both'));

ALTER TABLE store_doctors DROP CONSTRAINT IF EXISTS store_doctors_slot_duration_check;
ALTER TABLE store_doctors ADD CONSTRAINT store_doctors_slot_duration_check
  CHECK (slot_duration_mins BETWEEN 5 AND 120);

-- Normalize existing schedule text nicely
UPDATE store_doctors
SET weekdays = '{1}',
    available_days = 'Mon · 10:30 AM - 2:00 PM',
    booking_fee = LEAST(COALESCE(consultation_fee, 500), 100)
WHERE LOWER(TRIM(COALESCE(available_days, ''))) = 'mon';

-- 5. Create schedule_dates for specific visiting dates & holiday/leave overrides
CREATE TABLE IF NOT EXISTS schedule_dates (
  id SERIAL PRIMARY KEY,
  schedule_id INTEGER NOT NULL REFERENCES store_doctors(id) ON DELETE CASCADE,
  visit_date DATE NOT NULL,
  start_time TIME,
  end_time TIME,
  max_patients INTEGER,
  is_cancelled BOOLEAN NOT NULL DEFAULT false,
  note VARCHAR(255),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (schedule_id, visit_date)
);

-- 6. Upgrade appointments table for slot locking, tokens, payment snapshots & queue status
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS booking_code VARCHAR(32);
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS pharmacy_id INTEGER REFERENCES medical_stores(id) ON DELETE RESTRICT;
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS doctor_id INTEGER REFERENCES doctors(id) ON DELETE RESTRICT;
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS slot_start_time TIME NOT NULL DEFAULT '10:30';
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS slot_end_time TIME NOT NULL DEFAULT '10:45';
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS token_number INTEGER;
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS patient_name VARCHAR(255);
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS patient_phone VARCHAR(20);
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS patient_age INTEGER;
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS patient_gender VARCHAR(20);
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS patient_notes TEXT;
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS consultation_fee_snapshot NUMERIC(10, 2) NOT NULL DEFAULT 0;
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS booking_fee_paid NUMERIC(10, 2) NOT NULL DEFAULT 0;
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS due_at_pharmacy NUMERIC(10, 2) NOT NULL DEFAULT 0;
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS payment_status VARCHAR(20) NOT NULL DEFAULT 'pending';
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS hold_expires_at TIMESTAMPTZ;
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE appointments DROP CONSTRAINT IF EXISTS appointments_status_check;
ALTER TABLE appointments ADD CONSTRAINT appointments_status_check
  CHECK (status IN ('pending', 'pending_payment', 'confirmed', 'checked_in', 'in_consultation', 'completed', 'cancelled', 'expired', 'no_show'));

ALTER TABLE appointments DROP CONSTRAINT IF EXISTS appointments_payment_status_check;
ALTER TABLE appointments ADD CONSTRAINT appointments_payment_status_check
  CHECK (payment_status IN ('pending', 'paid', 'refunded', 'failed'));

CREATE UNIQUE INDEX IF NOT EXISTS idx_appointments_booking_code
  ON appointments (booking_code) WHERE booking_code IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_appointments_unique_active_slot
  ON appointments (store_doctor_id, appointment_date, slot_start_time)
  WHERE status IN ('pending_payment', 'confirmed', 'checked_in', 'in_consultation');

-- 7. Create payments table (Razorpay-ready + built-in demo checkout)
CREATE TABLE IF NOT EXISTS payments (
  id SERIAL PRIMARY KEY,
  appointment_id INTEGER NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount NUMERIC(10, 2) NOT NULL CHECK (amount >= 0),
  currency VARCHAR(10) NOT NULL DEFAULT 'INR',
  gateway VARCHAR(30) NOT NULL DEFAULT 'demo',
  gateway_order_id VARCHAR(120) UNIQUE,
  gateway_payment_id VARCHAR(120),
  payment_method VARCHAR(50),
  status VARCHAR(20) NOT NULL DEFAULT 'created' CHECK (status IN ('created', 'captured', 'failed', 'refunded')),
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Create prescriptions table (issued from Pharmacy desk with doctor & pharmacy snapshots)
CREATE TABLE IF NOT EXISTS prescriptions (
  id SERIAL PRIMARY KEY,
  rx_number VARCHAR(40) NOT NULL UNIQUE,
  appointment_id INTEGER NOT NULL UNIQUE REFERENCES appointments(id) ON DELETE CASCADE,
  pharmacy_id INTEGER NOT NULL REFERENCES medical_stores(id) ON DELETE RESTRICT,
  doctor_id INTEGER NOT NULL REFERENCES doctors(id) ON DELETE RESTRICT,
  patient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  issued_by_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  patient_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  doctor_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  pharmacy_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  vitals JSONB NOT NULL DEFAULT '{}'::jsonb,
  chief_complaints TEXT,
  diagnosis TEXT NOT NULL,
  medications JSONB NOT NULL DEFAULT '[]'::jsonb,
  lab_tests TEXT,
  advice TEXT,
  follow_up_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Create notifications table
CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type VARCHAR(40) NOT NULL,
  title VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  link VARCHAR(255),
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Create contact_inquiries table
CREATE TABLE IF NOT EXISTS contact_inquiries (
  id SERIAL PRIMARY KEY,
  reference_id VARCHAR(40) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL,
  phone VARCHAR(20),
  topic VARCHAR(40) NOT NULL,
  message TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Helpful indexes
CREATE INDEX IF NOT EXISTS idx_users_role ON users (role);
CREATE INDEX IF NOT EXISTS idx_stores_owner_id ON medical_stores (owner_id);
CREATE INDEX IF NOT EXISTS idx_stores_approval ON medical_stores (approval_status);
CREATE INDEX IF NOT EXISTS idx_doctors_pharmacy_id ON doctors (pharmacy_id);
CREATE INDEX IF NOT EXISTS idx_store_doctors_doctor_id ON store_doctors (doctor_id);
CREATE INDEX IF NOT EXISTS idx_store_doctors_store_id ON store_doctors (store_id);
CREATE INDEX IF NOT EXISTS idx_schedule_dates_schedule_date ON schedule_dates (schedule_id, visit_date);
CREATE INDEX IF NOT EXISTS idx_appointments_user_id ON appointments (user_id);
CREATE INDEX IF NOT EXISTS idx_appointments_pharmacy_date ON appointments (pharmacy_id, appointment_date);
CREATE INDEX IF NOT EXISTS idx_prescriptions_patient_id ON prescriptions (patient_id);
CREATE INDEX IF NOT EXISTS idx_prescriptions_pharmacy_id ON prescriptions (pharmacy_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON notifications (user_id, is_read);

COMMIT;
