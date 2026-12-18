import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createRequire } from 'module';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_secret_key_for_vitest_at_least_32_chars';

const require = createRequire(import.meta.url);
const request = require('supertest');
const jwt = require('jsonwebtoken');
const pool = require('../db');
const app = require('../app');

const signToken = (payload) =>
  jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '1h' });

describe('CarePulse API security & validation', () => {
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

  it('ignores attacker-supplied admin role on POST /api/auth/signup', async () => {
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
      role: 'admin',
      gender: 'male',
      dob: '1998-05-10',
      phone: '+911234567890',
    });

    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('user');
    const insertCall = querySpy.mock.calls[1];
    expect(insertCall[0]).toContain("'user'");
    expect(insertCall[1]).not.toContain('admin');
  });

  it('rejects weak passwords and invalid emails on POST /api/auth/signup', async () => {
    const res = await request(app).post('/api/auth/signup').send({
      name: 'A',
      email: 'not-an-email',
      password: '123',
    });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Validation failed');
    expect(res.body.details.length).toBeGreaterThanOrEqual(3);
  });

  it('blocks unauthenticated access to GET /api/auth/patients', async () => {
    const res = await request(app).get('/api/auth/patients');
    expect(res.status).toBe(401);
  });

  it('blocks non-admin access to GET /api/auth/patients', async () => {
    const userToken = signToken({ id: 5, role: 'user' });
    const res = await request(app)
      .get('/api/auth/patients')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(403);
  });

  it('allows admin access to GET /api/auth/patients', async () => {
    vi.spyOn(pool, 'query').mockResolvedValueOnce({
      rows: [
        {
          id: 1,
          name: 'Jane Doe',
          email: 'jane@example.com',
          phone: '1234567890',
          gender: 'female',
          dob: '1995-01-01',
        },
      ],
    });
    const adminToken = signToken({ id: 1, role: 'admin' });

    const res = await request(app)
      .get('/api/auth/patients')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].email).toBe('jane@example.com');
  });

  it('blocks unauthenticated access to GET /api/admin/stats', async () => {
    const res = await request(app).get('/api/admin/stats');
    expect(res.status).toBe(401);
  });

  it('does not leak owner_email on public GET /api/stores', async () => {
    vi.spyOn(pool, 'query').mockResolvedValueOnce({
      rows: [{ id: 1, store_name: 'City Meds', address: 'Main Rd', contact_info: '9999999999' }],
    });

    const res = await request(app).get('/api/stores');

    expect(res.status).toBe(200);
    expect(res.body[0].owner_email).toBeUndefined();
  });

  it('returns 400 for non-numeric doctor id on DELETE /api/doctors/:id', async () => {
    const adminToken = signToken({ id: 1, role: 'admin' });
    const res = await request(app)
      .delete('/api/doctors/abc')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Invalid URL parameters');
  });

  it('returns 409 when deleting a doctor still linked to a store', async () => {
    const fkErr = new Error('foreign key violation');
    fkErr.code = '23503';
    vi.spyOn(pool, 'query').mockRejectedValueOnce(fkErr);

    const adminToken = signToken({ id: 1, role: 'admin' });
    const res = await request(app)
      .delete('/api/doctors/1')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(409);
    expect(res.body.error).toContain('Unlink');
  });

  it('returns 404 JSON for unknown routes', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.error).toContain('Route not found');
  });

  it('returns aggregate non-PII stats on GET /api/public/overview', async () => {
    vi.spyOn(pool, 'query')
      .mockResolvedValueOnce({
        rows: [{ doctors: 2, stores: 1, schedules: 1, specialties: 2 }],
      })
      .mockResolvedValueOnce({
        rows: [{ specialization: 'Cardiology', doctor_count: 1 }],
      });

    const res = await request(app).get('/api/public/overview');
    expect(res.status).toBe(200);
    expect(res.body.counts.doctors).toBe(2);
    expect(res.body.specialties).toHaveLength(1);
  });

  it('validates and accepts inquiries on POST /api/public/contact', async () => {
    const badRes = await request(app).post('/api/public/contact').send({
      name: 'A',
      email: 'bad',
      topic: 'partner-store',
      message: 'short',
    });
    expect(badRes.status).toBe(400);

    const goodRes = await request(app).post('/api/public/contact').send({
      name: 'Care Pharmacy',
      email: 'pharmacy@example.com',
      phone: '+919876543210',
      topic: 'partner-store',
      message: 'We would like to list our visiting doctors on CarePulse.',
    });
    expect(goodRes.status).toBe(201);
    expect(goodRes.body.referenceId).toMatch(/^CP-/);
  });
});
