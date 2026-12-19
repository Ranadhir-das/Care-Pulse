import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createRequire } from 'module';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-only-secret-key-at-least-32-chars-long';
process.env.DB_PASSWORD = process.env.DB_PASSWORD || 'test-password';

const require = createRequire(import.meta.url);
const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../app');
const pool = require('../db');
const {
  generateTimeSlots,
  getTimeBuckets,
  getUpcomingAvailableDates,
} = require('../services/slotService');
const { haversineDistanceKm } = require('../services/geoService');

const makeToken = (role, id = 1, clinicId = null) =>
  jwt.sign({ id, role, email: `${role}@carepulse.test`, clinicId }, process.env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: '1h',
  });

describe('CarePulse v3 Clean Centralized API', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('returns security headers and v3 health status on GET /api/health', async () => {
    vi.spyOn(pool, 'query').mockResolvedValueOnce({ rows: [{ '?column?': 1 }] });
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.version).toBe('3.0');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('forces role=patient on public POST /api/auth/signup even if admin role is injected', async () => {
    const querySpy = vi
      .spyOn(pool, 'query')
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({
        rows: [
          {
            id: 42,
            name: 'New Patient',
            email: 'patient@example.com',
            role: 'patient',
            phone: '+91 9876543210',
          },
        ],
      });

    const res = await request(app).post('/api/auth/signup').send({
      name: 'New Patient',
      email: 'patient@example.com',
      password: 'Password@123',
      phone: '+91 9876543210',
      role: 'admin',
    });

    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('patient');
    expect(querySpy.mock.calls[1][0]).toContain("'patient'");
  });

  it('blocks non-admin access to GET /api/admin/overview and allows admin', async () => {
    const unauth = await request(app).get('/api/admin/overview');
    expect(unauth.status).toBe(401);

    const asPatient = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${makeToken('patient', 9)}`);
    expect(asPatient.status).toBe(403);

    vi.spyOn(pool, 'query')
      .mockResolvedValueOnce({
        rows: [
          {
            clinics: 3,
            pending_clinics: 0,
            doctors: 7,
            patients: 12,
            appointments: 5,
            prescriptions: 2,
            follow_ups: 1,
            revenue: '500.00',
            open_inquiries: 0,
          },
        ],
      })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });

    const asAdmin = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${makeToken('admin', 1)}`);
    expect(asAdmin.status).toBe(200);
    expect(asAdmin.body.counts.clinics).toBe(3);
    expect(asAdmin.body.counts.revenue).toBe(500);
  });

  it('validates 1-step atomic clinic creation on POST /api/admin/clinics', async () => {
    const badRes = await request(app)
      .post('/api/admin/clinics')
      .set('Authorization', `Bearer ${makeToken('admin', 1)}`)
      .send({
        name: 'Apollo',
        email: 'not-an-email',
        password: '123', // too short
        phone: '123',
        address: 'A',
      });

    expect(badRes.status).toBe(400);
    expect(badRes.body.error).toBe('Validation failed');
  });

  it('filters doctors e-commerce style by disease, timeOfDay, maxFee, minRating, and distance', async () => {
    vi.spyOn(pool, 'query').mockResolvedValueOnce({
      rows: [
        {
          id: 1,
          clinic_id: 1,
          name: 'Abir Das',
          qualification: 'MD Cardiology',
          specialization: 'Cardiology',
          diseases: ['Chest Pain', 'Hypertension'],
          experience_years: 12,
          room_label: 'Chamber 1',
          consultation_fee: '600',
          booking_fee: '100',
          weekdays: [1, 3, 5, 6],
          start_time: '10:30:00',
          end_time: '14:00:00',
          slot_duration_mins: 15,
          max_patients: 14,
          specific_dates: [],
          available_days: 'Mon, Wed, Fri, Sat',
          rating_avg: '4.8',
          rating_count: 14,
          clinic_name: 'Apollo Clinic',
          clinic_type: 'pharmacy',
          clinic_phone: '+91 9832104411',
          clinic_address: 'Ghatal',
          city: 'Ghatal',
          latitude: 22.666,
          longitude: 87.7429,
          opening_hours: '08:00 AM - 10:00 PM',
        },
        {
          id: 2,
          clinic_id: 1,
          name: 'Subhajit Roy',
          qualification: 'MD General Medicine',
          specialization: 'General Medicine',
          diseases: ['Fever', 'Diabetes'],
          experience_years: 14,
          room_label: 'Chamber 2',
          consultation_fee: '350',
          booking_fee: '50',
          weekdays: [0, 1, 2, 3, 4, 5, 6],
          start_time: '17:00:00',
          end_time: '20:30:00',
          slot_duration_mins: 15,
          max_patients: 16,
          specific_dates: [],
          available_days: 'Daily',
          rating_avg: '4.6',
          rating_count: 31,
          clinic_name: 'Apollo Clinic',
          clinic_type: 'pharmacy',
          clinic_phone: '+91 9832104411',
          clinic_address: 'Ghatal',
          city: 'Ghatal',
          latitude: 22.666,
          longitude: 87.7429,
          opening_hours: '08:00 AM - 10:00 PM',
        },
      ],
    });

    const res = await request(app).get(
      '/api/discover/doctors?q=Chest&timeOfDay=morning&maxFee=700&minRating=4.5&lat=22.666&lng=87.7429'
    );

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].name).toBe('Abir Das');
    expect(res.body[0].room_label).toBe('Chamber 1');
    expect(res.body[0].distance_km).toBe(0);
  });

  it('generates exact time slots and morning/afternoon/evening buckets', () => {
    const slots = generateTimeSlots('10:30', '14:00', 15, 20);
    expect(slots).toHaveLength(14);
    expect(slots[0]).toEqual({
      start_time: '10:30',
      end_time: '10:45',
      label: '10:30 AM – 10:45 AM',
    });
    expect(getTimeBuckets('10:30', '14:00')).toEqual(['morning', 'afternoon']);
    expect(getTimeBuckets('17:00', '20:30')).toEqual(['evening']);
  });

  it('honors cancelled specific_dates when computing upcoming dates', () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const iso = tomorrow.toISOString().slice(0, 10);

    const dates = getUpcomingAvailableDates(
      {
        weekdays: [0, 1, 2, 3, 4, 5, 6],
        start_time: '10:00',
        end_time: '13:00',
        specific_dates: [{ date: iso, is_cancelled: true, note: 'Doctor on leave' }],
      },
      5
    );
    expect(dates.find((d) => d.date === iso)).toBeUndefined();
  });

  it('calculates accurate Haversine distance in km', () => {
    const km = haversineDistanceKm(22.666, 87.7429, 22.7355, 87.5175);
    expect(km).toBeGreaterThan(20);
    expect(km).toBeLessThan(28);
  });

  it('blocks patient role from clinic doctor/prescription/follow-up endpoints', async () => {
    const res1 = await request(app)
      .post('/api/clinic/doctors')
      .set('Authorization', `Bearer ${makeToken('patient', 9)}`)
      .send({});
    expect(res1.status).toBe(403);

    const res2 = await request(app)
      .post('/api/clinic/follow-ups')
      .set('Authorization', `Bearer ${makeToken('patient', 9)}`)
      .send({});
    expect(res2.status).toBe(403);
  });

  it('validates booking_fee <= consultation_fee and end_time > start_time when clinic adds doctor', async () => {
    const res = await request(app)
      .post('/api/clinic/doctors')
      .set('Authorization', `Bearer ${makeToken('clinic', 2, 1)}`)
      .send({
        name: 'Test Doc',
        specialization: 'Cardiology',
        diseases: ['Fever'],
        consultation_fee: 300,
        booking_fee: 500,
        weekdays: [1, 3],
        start_time: '15:00',
        end_time: '10:00',
      });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Validation failed');
  });

  it('persists contact inquiry and broadcasts admin notification', async () => {
    vi.spyOn(pool, 'query')
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });

    const res = await request(app).post('/api/discover/contact').send({
      name: 'Test Clinic',
      email: 'owner@clinic.com',
      phone: '+91 9876543210',
      topic: 'clinic-onboarding',
      message: 'We want to onboard our neighborhood clinic with 4 visiting doctors.',
    });

    expect(res.status).toBe(201);
    expect(res.body.referenceId).toMatch(/^CP-INQ-/);
  });
});
