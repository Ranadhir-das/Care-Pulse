const pool = require('../db');

const getPublicStores = async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT id, store_name, address, contact_info
       FROM medical_stores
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
         s.id,
         s.store_name,
         s.address,
         s.contact_info,
         s.owner_id,
         u.email AS owner_email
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
      "SELECT id, name, email FROM users WHERE role = 'store' ORDER BY email ASC"
    );
    return res.status(200).json(result.rows);
  } catch (err) {
    return next(err);
  }
};

const addStore = async (req, res, next) => {
  try {
    const { store_name, address, contact_info, owner_id } = req.validated.body;

    const ownerCheck = await pool.query(
      "SELECT id FROM users WHERE id = $1 AND role = 'store'",
      [owner_id]
    );

    if (ownerCheck.rows.length === 0) {
      return res.status(400).json({ error: 'Selected owner must be a valid store account' });
    }

    const result = await pool.query(
      `INSERT INTO medical_stores (store_name, address, contact_info, owner_id)
       VALUES ($1, $2, $3, $4)
       RETURNING id, store_name, address, contact_info, owner_id`,
      [store_name.trim(), address.trim(), contact_info.trim(), owner_id]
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
      return res.status(404).json({ error: 'Medical store not found' });
    }

    return res.status(200).json({ message: 'Medical store deleted successfully' });
  } catch (err) {
    if (err.code === '23503') {
      return res.status(409).json({
        error: 'Cannot delete this store while doctors are assigned to it. Unlink doctors first.',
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
