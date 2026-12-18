-- CarePulse v2 Centralized Healthcare Platform — Full Fresh Schema

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password TEXT NOT NULL,
  role VARCHAR(50) NOT NULL DEFAULT 'user' CHECK (role IN ('super_admin', 'pharmacy', 'user')),
  gender VARCHAR(20),
  dob DATE,
  phone VARCHAR(20),
  blood_group VARCHAR(10),
  address TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS medical_stores (
  id SERIAL PRIMARY KEY,
  owner_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  store_name VARCHAR(255) NOT NULL,
  license_no VARCHAR(100),
  address TEXT NOT NULL,
  city VARCHAR(120),
  pincode VARCHAR(20),
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  contact_info VARCHAR(50) NOT NULL,
  opening_hours VARCHAR(120) DEFAULT '09:00 AM - 09:00 PM',
  approval_status VARCHAR(20) NOT NULL DEFAULT 'approved' CHECK (approval_status IN ('pending', 'approved', 'suspended')),
  rx_tagline VARCHAR(255) DEFAULT 'Community Pharmacy & Visiting Specialist Chamber',
  rx_header_note VARCHAR(255),
  rx_footer_note TEXT DEFAULT 'Please bring this prescription on your follow-up visit. Valid for dispensing at partner pharmacy counter.',
  rx_accent_color VARCHAR(20) DEFAULT '#2563eb',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS doctors (
  id SERIAL PRIMARY KEY,
  pharmacy_id INTEGER REFERENCES medical_stores(id) ON DELETE SET NULL,
  name VARCHAR(255) NOT NULL,
  qualification VARCHAR(255) DEFAULT 'MBBS',
  registration_no VARCHAR(100),
  specialization VARCHAR(255) NOT NULL,
  disease_expertise TEXT[] NOT NULL DEFAULT '{}',
  experience_years INTEGER DEFAULT 5,
  bio TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS store_doctors (
  id SERIAL PRIMARY KEY,
  store_id INTEGER NOT NULL REFERENCES medical_stores(id) ON DELETE RESTRICT,
  doctor_id INTEGER NOT NULL REFERENCES doctors(id) ON DELETE RESTRICT,
  available_days VARCHAR(100) NOT NULL DEFAULT '',
  consultation_fee NUMERIC(10, 2) NOT NULL CHECK (consultation_fee >= 0),
  booking_fee NUMERIC(10, 2) NOT NULL DEFAULT 100.00 CHECK (booking_fee >= 0),
  schedule_type VARCHAR(20) NOT NULL DEFAULT 'weekly' CHECK (schedule_type IN ('weekly', 'specific_dates', 'both')),
  weekdays SMALLINT[] NOT NULL DEFAULT '{1,4,6}',
  start_time TIME NOT NULL DEFAULT '10:30',
  end_time TIME NOT NULL DEFAULT '14:00',
  slot_duration_mins INTEGER NOT NULL DEFAULT 15 CHECK (slot_duration_mins BETWEEN 5 AND 120),
  max_patients INTEGER NOT NULL DEFAULT 16 CHECK (max_patients >= 1),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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

CREATE TABLE IF NOT EXISTS appointments (
  id SERIAL PRIMARY KEY,
  booking_code VARCHAR(32) UNIQUE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  pharmacy_id INTEGER NOT NULL REFERENCES medical_stores(id) ON DELETE RESTRICT,
  doctor_id INTEGER NOT NULL REFERENCES doctors(id) ON DELETE RESTRICT,
  store_doctor_id INTEGER NOT NULL REFERENCES store_doctors(id) ON DELETE RESTRICT,
  appointment_date DATE NOT NULL,
  slot_start_time TIME NOT NULL,
  slot_end_time TIME NOT NULL,
  token_number INTEGER,
  patient_name VARCHAR(255),
  patient_phone VARCHAR(20),
  patient_age INTEGER,
  patient_gender VARCHAR(20),
  patient_notes TEXT,
  consultation_fee_snapshot NUMERIC(10, 2) NOT NULL DEFAULT 0,
  booking_fee_paid NUMERIC(10, 2) NOT NULL DEFAULT 0,
  due_at_pharmacy NUMERIC(10, 2) NOT NULL DEFAULT 0,
  payment_status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'refunded', 'failed')),
  status VARCHAR(50) NOT NULL DEFAULT 'pending_payment'
    CHECK (status IN ('pending', 'pending_payment', 'confirmed', 'checked_in', 'in_consultation', 'completed', 'cancelled', 'expired', 'no_show')),
  hold_expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_appointments_unique_active_slot
  ON appointments (store_doctor_id, appointment_date, slot_start_time)
  WHERE status IN ('pending_payment', 'confirmed', 'checked_in', 'in_consultation');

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
