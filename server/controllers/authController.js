const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../db');
const env = require('../config/env');

const BCRYPT_ROUNDS = 12;

const signAccessToken = (user) =>
  jwt.sign({ id: user.id, role: user.role }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });

const attachPharmacyForOwner = async (user) => {
  if (user.role !== 'pharmacy') return { ...user, pharmacy: null };
  const storeRes = await pool.query(
    `SELECT id, store_name, address, city, pincode, latitude, longitude, contact_info, approval_status
     FROM medical_stores
     WHERE owner_id = $1
     ORDER BY id ASC
     LIMIT 1`,
    [user.id]
  );
  return { ...user, pharmacy: storeRes.rows[0] || null };
};

const signupUser = async (req, res, next) => {
  try {
    const { name, email, password, gender, dob, phone, blood_group, address } = req.validated.body;
    const normalizedEmail = email.trim().toLowerCase();

    const existing = await pool.query('SELECT id FROM users WHERE LOWER(email) = $1', [normalizedEmail]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);

    // Always enforce 'user' role on public registration
    const result = await pool.query(
      `INSERT INTO users (name, email, password, role, gender, dob, phone, blood_group, address)
       VALUES ($1, $2, $3, 'user', $4, $5, $6, $7, $8)
       RETURNING id, name, email, role, phone, gender, dob, blood_group, address`,
      [
        name.trim(),
        normalizedEmail,
        hashedPassword,
        gender || null,
        dob || null,
        phone?.trim() || null,
        blood_group?.trim() || null,
        address?.trim() || null,
      ]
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
      `SELECT id, name, email, password, role, phone, gender, dob, blood_group, address, is_active
       FROM users
       WHERE LOWER(email) = $1`,
      [normalizedEmail]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const userRecord = result.rows[0];
    if (userRecord.is_active === false) {
      return res.status(403).json({ error: 'This account has been suspended. Contact support.' });
    }

    const validPassword = await bcrypt.compare(password, userRecord.password);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const baseUser = {
      id: userRecord.id,
      name: userRecord.name,
      email: userRecord.email,
      role: userRecord.role,
      phone: userRecord.phone,
      gender: userRecord.gender,
      dob: userRecord.dob,
      blood_group: userRecord.blood_group,
      address: userRecord.address,
    };

    const user = await attachPharmacyForOwner(baseUser);
    const token = signAccessToken(baseUser);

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
      `SELECT id, name, email, role, phone, gender, dob, blood_group, address, is_active
       FROM users
       WHERE id = $1`,
      [req.user.id]
    );

    if (result.rows.length === 0 || result.rows[0].is_active === false) {
      return res.status(401).json({ error: 'Account is unavailable or suspended' });
    }

    const { is_active, ...cleanUser } = result.rows[0];
    const user = await attachPharmacyForOwner(cleanUser);
    return res.status(200).json({ user });
  } catch (err) {
    return next(err);
  }
};

const updateProfile = async (req, res, next) => {
  try {
    const { name, phone, gender, dob, blood_group, address } = req.validated.body;

    const result = await pool.query(
      `UPDATE users
       SET name = $1, phone = $2, gender = $3, dob = $4, blood_group = $5, address = $6
       WHERE id = $7
       RETURNING id, name, email, role, phone, gender, dob, blood_group, address`,
      [
        name.trim(),
        phone?.trim() || null,
        gender || null,
        dob || null,
        blood_group?.trim() || null,
        address?.trim() || null,
        req.user.id,
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const user = await attachPharmacyForOwner(result.rows[0]);
    return res.status(200).json({ user, message: 'Profile updated successfully' });
  } catch (err) {
    return next(err);
  }
};

const getPatients = async (req, res, next) => {
  try {
    const search = req.validated?.query?.search?.trim();

    const baseSelect = `
      SELECT u.id, u.name, u.email, u.phone, u.gender, u.dob, u.blood_group,
             u.address, u.is_active, u.created_at,
             (SELECT COUNT(*)::int FROM appointments a
              WHERE a.user_id = u.id AND a.status <> 'expired') AS booking_count,
             (SELECT COUNT(*)::int FROM prescriptions p
              WHERE p.patient_id = u.id) AS rx_count,
             (SELECT MAX(a.appointment_date)::text FROM appointments a
              WHERE a.user_id = u.id AND a.status <> 'expired') AS last_visit_date
      FROM users u
      WHERE u.role = 'user'
    `;

    if (search) {
      const pattern = `%${search}%`;
      const result = await pool.query(
        `${baseSelect}
           AND (u.name ILIKE $1 OR u.email ILIKE $1 OR COALESCE(u.phone, '') ILIKE $1 OR COALESCE(u.blood_group, '') ILIKE $1)
         ORDER BY u.id DESC`,
        [pattern]
      );
      return res.status(200).json(result.rows);
    }

    const result = await pool.query(`${baseSelect} ORDER BY u.id DESC`);
    return res.status(200).json(result.rows);
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  signupUser,
  loginUser,
  getCurrentUser,
  updateProfile,
  getPatients,
};
