const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { rateLimit } = require('express-rate-limit');
const pool = require('../db');
const env = require('../config/env');
const { verifyToken } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { signupSchema, loginSchema, profileUpdateSchema } = require('../validation/schemas');

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.NODE_ENV === 'production' ? 25 : 200,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again later.' },
});

const attachClinic = async (user) => {
  if (!user || user.role !== 'clinic') return user;
  const res = await pool.query(
    `SELECT id, name, clinic_type, license_no, phone, address, city, pincode,
            latitude, longitude, opening_hours, rx_tagline, rx_header_note,
            rx_footer_note, rx_accent_color, status
     FROM clinics WHERE owner_id = $1 LIMIT 1`,
    [user.id]
  );
  return { ...user, clinic: res.rows[0] || null };
};

const signToken = (user, clinicId = null) =>
  jwt.sign(
    { id: user.id, role: user.role, email: user.email, clinicId },
    env.JWT_SECRET,
    { algorithm: 'HS256', expiresIn: env.JWT_EXPIRES_IN }
  );

// Public patient registration (role always forced to 'patient')
router.post('/signup', authLimiter, validate({ body: signupSchema }), async (req, res, next) => {
  try {
    const data = req.validated.body;
    const email = data.email.trim().toLowerCase();

    const exists = await pool.query('SELECT id FROM users WHERE LOWER(email) = $1', [email]);
    if (exists.rows.length > 0) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    const hash = await bcrypt.hash(data.password, 10);
    const created = await pool.query(
      `INSERT INTO users (name, email, password, role, phone, gender, dob, blood_group, address)
       VALUES ($1, $2, $3, 'patient', $4, $5, $6, $7, $8)
       RETURNING id, name, email, role, phone, gender, dob, blood_group, address`,
      [
        data.name.trim(),
        email,
        hash,
        data.phone || null,
        data.gender || null,
        data.dob || null,
        data.blood_group || null,
        data.address || null,
      ]
    );

    const user = created.rows[0];
    const token = signToken(user);
    return res.status(201).json({ token, user, message: 'Patient account created successfully' });
  } catch (err) {
    return next(err);
  }
});

// Unified login for admin, clinic, and patient
router.post('/login', authLimiter, validate({ body: loginSchema }), async (req, res, next) => {
  try {
    const email = req.validated.body.email.trim().toLowerCase();
    const { password } = req.validated.body;

    const result = await pool.query(
      `SELECT id, name, email, password, role, phone, gender, dob, blood_group, address, is_active
       FROM users WHERE LOWER(email) = $1`,
      [email]
    );
    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const row = result.rows[0];
    if (row.is_active === false) {
      return res.status(403).json({ error: 'This account is suspended. Please contact Admin.' });
    }

    const valid = await bcrypt.compare(password, row.password);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const { password: _pw, is_active: _active, ...baseUser } = row;
    const user = await attachClinic(baseUser);
    const token = signToken(user, user.clinic?.id || null);

    return res.status(200).json({ token, user, message: 'Login successful' });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', verifyToken, async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT id, name, email, role, phone, gender, dob, blood_group, address, is_active
       FROM users WHERE id = $1`,
      [req.user.id]
    );
    if (result.rows.length === 0 || result.rows[0].is_active === false) {
      return res.status(401).json({ error: 'Account is unavailable or suspended' });
    }
    const { is_active: _active, ...baseUser } = result.rows[0];
    const user = await attachClinic(baseUser);
    return res.status(200).json({ user });
  } catch (err) {
    return next(err);
  }
});

router.put('/profile', verifyToken, validate({ body: profileUpdateSchema }), async (req, res, next) => {
  try {
    const d = req.validated.body;
    const result = await pool.query(
      `UPDATE users
       SET name = $1, phone = $2, gender = $3, dob = $4, blood_group = $5, address = $6
       WHERE id = $7
       RETURNING id, name, email, role, phone, gender, dob, blood_group, address`,
      [
        d.name.trim(),
        d.phone || null,
        d.gender || null,
        d.dob || null,
        d.blood_group || null,
        d.address || null,
        req.user.id,
      ]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'User not found' });
    const user = await attachClinic(result.rows[0]);
    return res.status(200).json({ user, message: 'Profile updated successfully' });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
