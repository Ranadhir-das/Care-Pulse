# CarePulse — Healthcare Management System

CarePulse is a full-stack healthcare platform connecting Patients, Doctors, Administrators, and Partner Medical Stores.

## Tech Stack

- **Frontend (`medical/`):** React 19, Vite 8, React Router 7, Lucide React, Vitest + Testing Library
- **Backend (`server/`):** Node.js, Express 5, PostgreSQL (`pg`), Zod validation, Helmet, Express Rate Limit, JWT & Bcrypt, Vitest + Supertest
- **Database:** PostgreSQL (see [`server/schema.sql`](server/schema.sql))

## Features

- **Public Portal:** Landing page and live doctor directory (`/find-doctors`) searchable by doctor name, specialty, condition expertise, and medical store location.
- **Admin Portal (`/admin`):** Live database dashboard metrics, doctor management (add/delete), medical store management (add/delete), doctor-store schedule & fee linking (link/unlink), and protected patient records search.
- **Store Portal (`/store`):** Role-protected Pharmacy Hub shell (preview inventory & order screens ready for upcoming backend APIs).
- **Security:** Forced `user` role on signup, JWT Bearer authentication, role-based access control (`admin` / `store` / `user`), Zod input validation, Helmet headers, CORS allowlist, rate limiting, and 15-minute inactivity auto-logout.

## Local Development Setup

### 1. Database Setup
Create a PostgreSQL database (default `Medical`) and apply the schema:
```bash
psql -U postgres -d Medical -f server/schema.sql
```

### 2. Backend (`server/`)
```bash
cd server
cp .env.example .env   # Fill in your PostgreSQL credentials and a strong JWT_SECRET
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
