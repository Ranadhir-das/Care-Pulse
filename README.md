# CarePulse v3 — Clean Centralized Clinic, Pharmacy & Patient Platform

CarePulse v3 is a fast, code-split healthcare platform connecting **Patients**, **Clinics / Pharmacies** (hosting multiple doctors—including simultaneous doctors in separate chambers), and **Admins**.

## Clean Tech Stack (Built for Zero Lag)
- **Web App (`medical/`):** React 19, Vite 8 with Route-Level Code Splitting (`React.lazy` + `Suspense`), Lazy-Loaded `jsPDF` & `Leaflet` (~69% smaller initial bundle), Light/Dark Theme System, Lucide Icons, Vitest + Testing Library
- **Mobile App (`mobile/`):** React Native + Expo SDK 58 + Expo Router (TypeScript), CarePulse Light-Blue & White Gradient + Dark Theme, GPS Distance (`expo-location`), Secure JWT Storage (`expo-secure-store`), Native PDF Prescription Print & Share (`expo-print` + `expo-sharing`), Auto-LAN Wi-Fi API Discovery for Expo Go, plus **Clinic Quick Mode**
- **Backend (`server/`):** Node.js, Express 5, `compression` (gzip), PostgreSQL (`pg`) with targeted B-tree + GIN indexes, Zod v4 validation, Helmet, CORS, Rate Limiting, JWT & Bcrypt, Vitest + Supertest
- **Database:** Clean 9-table schema in [`server/schema.sql`](server/schema.sql) with one-command seed script [`server/seed.js`](server/seed.js)

## Core Flows
1. **1-Step Clinic & Pharmacy Onboarding (`/admin/clinics`):** Admin creates a clinic/pharmacy together with its login email, password, address, and GPS pin in a single atomic step.
2. **Simultaneous Multi-Doctor Chambers (`/clinic/doctors`):** Each clinic hosts multiple doctors with independent chamber labels (`Chamber 1`, `Chamber 2`, etc.), weekly days, exact time ranges, leave overrides, and independent slot queues—allowing two or more doctors to consult at the exact same time.
3. **E-Commerce Doctor Discovery (`/doctors`):** Search by disease, symptom, specialty, doctor, or clinic, and filter like an e-commerce store by **Time of Day** (Morning/Afternoon/Evening), **Visiting Day**, **GPS Clinic Distance (km)**, **Consultation Fee**, and **Verified Doctor Rating (1–5★)**, plus side-by-side comparison.
4. **Instant Slot Booking & Dual Notifications (`/book/:doctorId`):** Patients book an open slot, see their Token #, Live Countdown, Clinic Location, and Google Maps Distance Route—while **both Admin and the respective Clinic** receive instant notifications and live queue updates.
5. **PDF Prescription, Print & WhatsApp Sharing (`/clinic/prescriptions`):** Clinics create custom-letterhead PDF prescriptions, download/print them, send formatted summaries straight to the patient's **WhatsApp**, and publish them instantly to the patient's dashboard.
6. **Follow-Up Check-Up Reminders (`/clinic/bookings`, `/dashboard`):** Clinics set follow-up dates (`+3d`, `+7d`, `+14d`, `+30d`, or custom date + reason) either directly or inside a prescription; the patient dashboard displays a live countdown reminder banner with 1-click follow-up booking.

## Quick Local Setup
```bash
# 1. Reset & seed PostgreSQL database (creates Admin, 3 Clinics, 7 Doctors, 1 Patient + sample Rx & Follow-Up)
node server/seed.js

# 2. Run API server (http://localhost:5000)
npm --prefix server run dev

# 3. Run Vite web frontend (http://localhost:5173)
npm --prefix medical run dev

# 4. Run React Native Mobile App via Expo Go (same Wi-Fi)
cd mobile && npx expo start --lan

# 5. Run Tests, Typecheck & Production Build
npm --prefix server test
npm --prefix medical test
npm --prefix medical run build
cd mobile && npx tsc --noEmit
```

Built by Ranadhir.
