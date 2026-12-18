import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createRequire } from 'module';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_secret_key_for_vitest_at_least_32_chars';

const require = createRequire(import.meta.url);
const request = require('supertest');
const jwt = require('jsonwebtoken');
const pool = require('../db');
const app = require('../app');
const { generateTimeSlots, getUpcomingAvailableDates } = require('../services/slotService');
const { haversineDistanceKm } = require('../services/geoService');

const signToken = (payload) =>
  jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '1h' });

describe('CarePulse v2 Centralized API security, slots & validation', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('returns security headers and healthy DB status on GET /api/health', async () => {
    vi.spyOn(pool, 'query').mockResolvedValueOnce({ rows: [{ '?column?': 1 }] });

    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.database).toBe('connected');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('ignores attacker-supplied super_admin role on POST /api/auth/signup', async () => {
    const querySpy = vi
      .spyOn(pool, 'query')
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({
        rows: [{ id: 99, name: 'Test User', email: 'attacker@example.com', role: 'user' }],
      });

    const res = await request(app).post('/api/auth/signup').send({
      name: 'Test User',
      email: 'ATTACKER@example.com',
      password: 'Password123!',
      role: 'super_admin',
      gender: 'male',
      dob: '1998-05-10',
      phone: '+911234567890',
    });

    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('user');
    const insertCall = querySpy.mock.calls[1];
    expect(insertCall[0]).toContain("'user'");
    expect(insertCall[1]).not.toContain('super_admin');
  });

  it('blocks unauthenticated and non-super_admin access to GET /api/auth/patients', async () => {
    const unauth = await request(app).get('/api/auth/patients');
    expect(unauth.status).toBe(401);

    const pharmacyToken = signToken({ id: 10, role: 'pharmacy' });
    const forbidden = await request(app)
      .get('/api/auth/patients')
      .set('Authorization', `Bearer ${pharmacyToken}`);
    expect(forbidden.status).toBe(403);
  });

  it('allows super_admin access to GET /api/super-admin/overview', async () => {
    vi.spyOn(pool, 'query')
      .mockResolvedValueOnce({
        rows: [{
          doctors: 2, patients: 1, pharmacy_owners: 1, stores: 1,
          pending_stores: 0, assignments: 1, appointments: 0,
          prescriptions: 0, total_revenue: '0.00', open_inquiries: 0,
        }],
      })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });

    const saToken = signToken({ id: 8, role: 'super_admin' });
    const res = await request(app)
      .get('/api/super-admin/overview')
      .set('Authorization', `Bearer ${saToken}`);

    expect(res.status).toBe(200);
    expect(res.body.counts.doctors).toBe(2);
  });

  it('blocks regular users from accessing Pharmacy portal endpoints', async () => {
    const userToken = signToken({ id: 9, role: 'user' });
    const res = await request(app)
      .get('/api/pharmacy/doctors')
      .set('Authorization', `Bearer ${userToken}`);
    expect(res.status).toBe(403);
  });

  it('validates booking_fee <= consultation_fee and end_time > start_time when pharmacy adds doctor', async () => {
    const pharmacyToken = signToken({ id: 10, role: 'pharmacy' });
    const res = await request(app)
      .post('/api/pharmacy/doctors')
      .set('Authorization', `Bearer ${pharmacyToken}`)
      .send({
        name: 'Dr. Test',
        specialization: 'Cardiology',
        disease_expertise: ['Chest Pain'],
        consultation_fee: 400,
        booking_fee: 600,
        schedule_type: 'weekly',
        weekdays: [1, 4, 6],
        start_time: '14:00',
        end_time: '10:30',
        slot_duration_mins: 15,
        max_patients: 16,
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Validation failed');
  });

  it('generates exact time slots for 10:30 AM to 2:00 PM range', () => {
    const slots = generateTimeSlots('10:30', '14:00', 15, 20);
    expect(slots).toHaveLength(14);
    expect(slots[0].start_time).toBe('10:30');
    expect(slots[0].end_time).toBe('10:45');
    expect(slots[slots.length - 1].end_time).toBe('14:00');
  });

  it('computes upcoming dates for Mon/Thu/Sat while honoring specific dates and cancellations', () => {
    const schedule = {
      schedule_type: 'both',
      weekdays: [1, 4, 6],
      start_time: '10:30',
      end_time: '14:00',
      max_patients: 16,
    };
    const dates = getUpcomingAvailableDates(schedule, [], 14);
    expect(dates.length).toBeGreaterThanOrEqual(5);
    dates.forEach((d) => {
      const dow = new Date(`${d.date}T00:00:00`).getDay();
      expect([1, 4, 6]).toContain(dow);
    });
  });

  it('calculates accurate Haversine distance in km', () => {
    // Ghatal to Midnapore (~44 km straight line)
    const dist = haversineDistanceKm(22.666, 87.7429, 22.4257, 87.3199);
    expect(dist).toBeGreaterThan(40);
    expect(dist).toBeLessThan(55);
  });

  it('does not leak owner_email on public GET /api/stores', async () => {
    vi.spyOn(pool, 'query').mockResolvedValueOnce({
      rows: [{ id: 1, store_name: 'Apollo Medical', address: 'Ghatal', contact_info: '8926786155' }],
    });

    const res = await request(app).get('/api/stores');
    expect(res.status).toBe(200);
    expect(res.body[0].owner_email).toBeUndefined();
  });

  it('blocks regular users from issuing prescriptions via POST /api/prescriptions', async () => {
    const userToken = signToken({ id: 9, role: 'user' });
    const res = await request(app)
      .post('/api/prescriptions')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        appointment_id: 1,
        diagnosis: 'Fever',
        medications: [{ name: 'Paracetamol', frequency: '1-0-1', duration: '3 days' }],
      });

    expect(res.status).toBe(403);
  });

  it('persists validated contact inquiries on POST /api/public/contact', async () => {
    vi.spyOn(pool, 'query').mockResolvedValueOnce({ rows: [] });
    const res = await request(app).post('/api/public/contact').send({
      name: 'Care Pharmacy',
      email: 'pharmacy@example.com',
      phone: '+919876543210',
      topic: 'partner-store',
      message: 'We would like to onboard our pharmacy on CarePulse.',
    });
    expect(res.status).toBe(201);
    expect(res.body.referenceId).toMatch(/^CP-/);
  });
});
