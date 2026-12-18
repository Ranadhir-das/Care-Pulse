const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../db');
const env = require('../config/env');

const BCRYPT_ROUNDS = 12;

const signAccessToken = (user) =>
  jwt.sign({ id: user.id, role: user.role }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });

const signupUser = async (req, res, next) => {
  try {
    const { name, email, password, gender, dob, phone } = req.validated.body;
    const normalizedEmail = email.trim().toLowerCase();

    const existing = await pool.query(
      'SELECT id FROM users WHERE LOWER(email) = $1',
      [normalizedEmail]
    );
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);

    // Always force 'user' role on public registration to prevent privilege escalation
    const result = await pool.query(
      `INSERT INTO users (name, email, password, role, gender, dob, phone)
       VALUES ($1, $2, $3, 'user', $4, $5, $6)
       RETURNING id, name, email, role`,
      [name.trim(), normalizedEmail, hashedPassword, gender || null, dob || null, phone?.trim() || null]
    );

    const user = result.rows[0];
    const token = signAccessToken(user);

    return res.status(201).json({
      token,
      user,
      message: 'Registration successful',
    });
  } catch (err) {
    return next(err);
  }
};

const loginUser = async (req, res, next) => {
  try {
    const { email, password } = req.validated.body;
    const normalizedEmail = email.trim().toLowerCase();

    const result = await pool.query(
      'SELECT id, name, email, password, role FROM users WHERE LOWER(email) = $1',
      [normalizedEmail]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const userRecord = result.rows[0];
    const validPassword = await bcrypt.compare(password, userRecord.password);

    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const user = {
      id: userRecord.id,
      name: userRecord.name,
      email: userRecord.email,
      role: userRecord.role,
    };
    const token = signAccessToken(user);

    return res.status(200).json({
      token,
      user,
      message: 'Login successful',
    });
  } catch (err) {
    return next(err);
  }
};

const getCurrentUser = async (req, res, next) => {
  try {
    const result = await pool.query(
      'SELECT id, name, email, role, phone, gender, dob FROM users WHERE id = $1',
      [req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'User account no longer exists' });
    }

    return res.status(200).json({ user: result.rows[0] });
  } catch (err) {
    return next(err);
  }
};

const getPatients = async (req, res, next) => {
  try {
    const search = req.validated?.query?.search?.trim();

    if (search) {
      const pattern = `%${search}%`;
      const result = await pool.query(
        `SELECT id, name, email, phone, gender, dob
         FROM users
         WHERE role = 'user'
           AND (name ILIKE $1 OR email ILIKE $1 OR COALESCE(phone, '') ILIKE $1)
         ORDER BY id DESC`,
        [pattern]
      );
      return res.status(200).json(result.rows);
    }

    const result = await pool.query(
      `SELECT id, name, email, phone, gender, dob
       FROM users
       WHERE role = 'user'
       ORDER BY id DESC`
    );
    return res.status(200).json(result.rows);
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  signupUser,
  loginUser,
  getCurrentUser,
  getPatients,
};
