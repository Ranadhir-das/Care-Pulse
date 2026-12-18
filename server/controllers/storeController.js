const pool = require('../db');

const getPublicStores = async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT id, store_name, address, city, pincode, latitude, longitude, contact_info, opening_hours
       FROM medical_stores
       WHERE approval_status = 'approved'
       ORDER BY store_name ASC`
    );
    return res.status(200).json(result.rows);
  } catch (err) {
    return next(err);
  }
};

const getAdminStores = async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT
         s.id, s.store_name, s.license_no, s.address, s.city, s.pincode,
         s.latitude, s.longitude, s.contact_info, s.opening_hours, s.approval_status,
         s.owner_id, u.email AS owner_email
       FROM medical_stores s
       LEFT JOIN users u ON s.owner_id = u.id
       ORDER BY s.store_name ASC`
    );
    return res.status(200).json(result.rows);
  } catch (err) {
    return next(err);
  }
};

const getStoreOwners = async (req, res, next) => {
  try {
    const result = await pool.query(
      "SELECT id, name, email FROM users WHERE role = 'pharmacy' ORDER BY email ASC"
    );
    return res.status(200).json(result.rows);
  } catch (err) {
    return next(err);
  }
};

const addStore = async (req, res, next) => {
  try {
    const { store_name, address, contact_info, owner_id, city, pincode, latitude, longitude } =
      req.validated.body;

    const ownerCheck = await pool.query(
      "SELECT id FROM users WHERE id = $1 AND role = 'pharmacy'",
      [owner_id]
    );

    if (ownerCheck.rows.length === 0) {
      return res.status(400).json({ error: 'Selected owner must be a valid pharmacy account' });
    }

    const result = await pool.query(
      `INSERT INTO medical_stores (store_name, address, contact_info, owner_id, city, pincode, latitude, longitude, approval_status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'approved')
       RETURNING id, store_name, address, contact_info, owner_id, city, pincode, latitude, longitude, approval_status`,
      [
        store_name.trim(),
        address.trim(),
        contact_info.trim(),
        owner_id,
        city?.trim() || null,
        pincode?.trim() || null,
        latitude ?? null,
        longitude ?? null,
      ]
    );

    return res.status(201).json(result.rows[0]);
  } catch (err) {
    return next(err);
  }
};

const deleteStore = async (req, res, next) => {
  try {
    const { id } = req.validated.params;
    const result = await pool.query('DELETE FROM medical_stores WHERE id = $1 RETURNING id', [id]);

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Pharmacy not found' });
    }

    return res.status(200).json({ message: 'Pharmacy deleted successfully' });
  } catch (err) {
    if (err.code === '23503') {
      return res.status(409).json({
        error: 'Cannot delete this pharmacy while doctors or bookings are linked to it.',
      });
    }
    return next(err);
  }
};

module.exports = {
  getPublicStores,
  getAdminStores,
  getStoreOwners,
  addStore,
  deleteStore,
};
