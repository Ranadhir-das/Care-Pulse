-- CarePulse PostgreSQL Schema
-- Idempotent DDL matching the live CarePulse database structure

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password TEXT NOT NULL,
  role VARCHAR(50) NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'store', 'admin')),
  gender VARCHAR(20),
  dob DATE,
  phone VARCHAR(20)
);

CREATE TABLE IF NOT EXISTS doctors (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  specialization VARCHAR(255) NOT NULL,
  disease_expertise TEXT[] NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS medical_stores (
  id SERIAL PRIMARY KEY,
  owner_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  store_name VARCHAR(255) NOT NULL,
  address TEXT NOT NULL,
  contact_info VARCHAR(50) NOT NULL
);

CREATE TABLE IF NOT EXISTS store_doctors (
  id SERIAL PRIMARY KEY,
  store_id INTEGER NOT NULL REFERENCES medical_stores(id) ON DELETE RESTRICT,
  doctor_id INTEGER NOT NULL REFERENCES doctors(id) ON DELETE RESTRICT,
  available_days VARCHAR(100) NOT NULL,
  consultation_fee NUMERIC(10, 2) NOT NULL CHECK (consultation_fee >= 0),
  UNIQUE (store_id, doctor_id)
);

CREATE TABLE IF NOT EXISTS appointments (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  store_doctor_id INTEGER NOT NULL REFERENCES store_doctors(id) ON DELETE RESTRICT,
  appointment_date DATE NOT NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'completed', 'cancelled'))
);

CREATE INDEX IF NOT EXISTS idx_users_role ON users (role);
CREATE INDEX IF NOT EXISTS idx_store_doctors_doctor_id ON store_doctors (doctor_id);
CREATE INDEX IF NOT EXISTS idx_store_doctors_store_id ON store_doctors (store_id);
CREATE INDEX IF NOT EXISTS idx_appointments_user_id ON appointments (user_id);
