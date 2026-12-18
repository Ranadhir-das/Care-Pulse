# CarePulse — Centralized Healthcare & Pharmacy Platform (v2)

CarePulse is a full-stack centralized healthcare platform connecting **Patients**, **Partner Pharmacies (with visiting specialist chambers)**, and **Super Administrators** in one unified system.

## Tech Stack

- **Frontend (`medical/`):** React 19, Vite 8, React Router 7, Leaflet + OpenStreetMap (GPS pin picker & map preview), jsPDF + jspdf-autotable (custom pharmacy-branded PDF prescriptions), Lucide React, Vitest + Testing Library
- **Backend (`server/`):** Node.js, Express 5, PostgreSQL (`pg`), Zod v4 validation, Helmet, Express Rate Limit, JWT & Bcrypt, Razorpay-ready payment adapter (with built-in localhost Demo Checkout), Vitest + Supertest
- **Database:** PostgreSQL — 10-table centralized schema in [`server/schema.sql`](server/schema.sql) and live migration in [`server/migrations/001_v2_centralized.sql`](server/migrations/001_v2_centralized.sql)

## Centralized Roles & Features

### 1. Public Discovery & Slot Booking (`/`, `/specialists`, `/pharmacies`, `/book/:scheduleId`)
- Search visiting specialists by **disease/symptom**, specialty, doctor name, or neighborhood pharmacy.
- Enable browser GPS to calculate **live distance in km**, filter by visiting weekday, sort by nearest/lowest fee/soonest visit, and **compare up to 3 doctors side-by-side**.
- Reserve exact time slots with a **10-minute transactional hold lock**, pay the online booking fee via **Demo Checkout (default on localhost)** or **Razorpay** (when keys are set), and immediately receive a **Live Appointment Pass** with Token #, live countdown timer, Google Maps Directions, and embedded map.

### 2. Patient Account Portal (`/dashboard`)
- **My Bookings:** Live Appointment Passes showing Token #, live countdown ("Time left"), fee breakdown (paid online vs. due at pharmacy), one-tap Google Maps Directions, interactive map preview, and cancellation support.
- **My Prescriptions (`/dashboard/prescriptions`):** View and download pharmacy-branded A4 PDF prescriptions issued after visits.
- **My Profile (`/dashboard/profile`):** Update contact and demographic details.

### 3. Partner Pharmacy Portal (`/pharmacy`)
- **Location & Rx Format (`/pharmacy/location`):** Pin exact GPS coordinates with OpenStreetMap / Leaflet search & drag marker, and customize the pharmacy's **own PDF Prescription Letterhead** (store name, tagline, drug license no., header/footer notes, accent color) with live preview.
- **Doctors & Schedules (`/pharmacy/doctors`):** Add, update, and remove visiting doctors with consultation fee + online booking fee, diseases treated, **selected weekly days** (e.g., Mon / Thu / Sat), **specific visit dates & leave cancellations**, and **time range** (e.g., `10:30 AM – 2:00 PM`) with live slot preview.
- **Incoming Bookings (`/pharmacy/bookings`):** Live token queue of paid bookings with Check In, In Consultation, Complete, and No-Show status transitions.
- **Prescription Desk (`/pharmacy/prescriptions`):** Select any booked patient — doctor credentials auto-fill from the booking and render on the pharmacy's custom PDF letterhead — record vitals, symptoms, diagnosis, medications, lab tests, advice, and follow-up date, notify the patient, and download/print the branded PDF.

### 4. Super Admin Portal (`/admin`)
- Full platform governance across **Platform Overview**, **Users & Role Permissions** (`/admin/users`), **Pharmacies Approval & Management** (`/admin/stores`), **All Doctors** (`/admin/doctors`), **Schedule Linking** (`/admin/link-doctor`), **Global Bookings & Contact Inquiries** (`/admin/bookings`), and **Patient Records** (`/admin/patients`).

## Local Development Setup

### 1. Database Setup
Create a PostgreSQL database (default `Medical`) and apply the schema (or run the v2 migration on an existing v1 database):
```bash
# Fresh database:
psql -U postgres -d Medical -f server/schema.sql

# Upgrading an existing v1 database without losing data:
psql -U postgres -d Medical -f server/migrations/001_v2_centralized.sql
```

### 2. Backend (`server/`)
```bash
cd server
cp .env.example .env   # Fill in PostgreSQL credentials & strong JWT_SECRET (Razorpay keys optional; defaults to localhost Demo Checkout)
npm install
npm run dev            # Runs API on http://localhost:5000
```

### 3. Frontend (`medical/`)
```bash
cd medical
npm install
npm run dev            # Runs Vite app on http://localhost:5173 (proxies /api -> localhost:5000)
```

### 4. Tests & Production Build
```bash
npm --prefix server test
npm --prefix medical test
npm --prefix medical run build
```

Built with care by Ranadhir.
