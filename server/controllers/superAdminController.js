const bcrypt = require('bcrypt');
const pool = require('../db');
const { toDateISO, normalizeTime } = require('../services/slotService');

const getSuperAdminOverview = async (req, res, next) => {
  try {
    const [countsRes, recentBookingsRes, recentPatientsRes, recentDoctorsRes] = await Promise.all([
      pool.query(`
        SELECT
          (SELECT COUNT(*)::int FROM doctors WHERE is_active = true) AS doctors,
          (SELECT COUNT(*)::int FROM users WHERE role = 'user') AS patients,
          (SELECT COUNT(*)::int FROM users WHERE role = 'pharmacy') AS pharmacy_owners,
          (SELECT COUNT(*)::int FROM medical_stores) AS stores,
          (SELECT COUNT(*)::int FROM medical_stores WHERE approval_status = 'pending') AS pending_stores,
          (SELECT COUNT(*)::int FROM store_doctors WHERE is_active = true) AS assignments,
          (SELECT COUNT(*)::int FROM appointments WHERE status <> 'expired') AS appointments,
          (SELECT COUNT(*)::int FROM prescriptions) AS prescriptions,
          (SELECT COALESCE(SUM(amount), 0)::numeric(10,2) FROM payments WHERE status = 'captured') AS total_revenue,
          (SELECT COUNT(*)::int FROM contact_inquiries WHERE status = 'open') AS open_inquiries
      `),
      pool.query(`
        SELECT a.id, a.booking_code, a.appointment_date, a.slot_start_time, a.status,
               a.booking_fee_paid, a.payment_status,
               COALESCE(a.patient_name, u.name) AS patient_name,
               d.name AS doctor_name, s.store_name AS pharmacy_name
        FROM appointments a
        JOIN users u ON u.id = a.user_id
        JOIN doctors d ON d.id = a.doctor_id
        JOIN medical_stores s ON s.id = a.pharmacy_id
        WHERE a.status <> 'expired'
        ORDER BY a.created_at DESC
        LIMIT 8
      `),
      pool.query(`
        SELECT id, name, email, gender
        FROM users
        WHERE role = 'user'
        ORDER BY id DESC
        LIMIT 5
      `),
      pool.query(`
        SELECT id, name, specialization
        FROM doctors
        ORDER BY id DESC
        LIMIT 5
      `),
    ]);

    const counts = countsRes.rows[0];
    return res.status(200).json({
      counts: {
        ...counts,
        total_revenue: Number(counts.total_revenue || 0),
      },
      recentBookings: recentBookingsRes.rows.map((r) => ({
        ...r,
        appointment_date: toDateISO(r.appointment_date),
        slot_start_time: normalizeTime(r.slot_start_time),
        booking_fee_paid: Number(r.booking_fee_paid || 0),
      })),
      recentPatients: recentPatientsRes.rows,
      recentDoctors: recentDoctorsRes.rows,
    });
  } catch (err) {
    return next(err);
  }
};

const listUsers = async (req, res, next) => {
  try {
    const role = req.query.role;
    const search = req.query.search?.trim();
    const conditions = [];
    const params = [];

    if (role && ['super_admin', 'pharmacy', 'user'].includes(role)) {
      params.push(role);
      conditions.push(`u.role = $${params.length}`);
    }
    if (search) {
      params.push(`%${search}%`);
      conditions.push(`(u.name ILIKE $${params.length} OR u.email ILIKE $${params.length} OR COALESCE(u.phone,'') ILIKE $${params.length})`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await pool.query(
      `SELECT u.id, u.name, u.email, u.role, u.phone, u.gender, u.is_active, u.created_at,
              s.id AS pharmacy_id, s.store_name AS pharmacy_name
       FROM users u
       LEFT JOIN medical_stores s ON s.owner_id = u.id
       ${whereClause}
       ORDER BY u.id DESC`,
      params
    );

    return res.status(200).json(result.rows);
  } catch (err) {
    return next(err);
  }
};

const createUserWithRole = async (req, res, next) => {
  const client = await pool.connect();
  try {
    const data = req.validated.body;
    const normalizedEmail = data.email.trim().toLowerCase();

    const exists = await client.query('SELECT id FROM users WHERE LOWER(email) = $1', [normalizedEmail]);
    if (exists.rows.length > 0) {
      return res.status(409).json({ error: 'A user with this email already exists' });
    }

    const hashedPassword = await bcrypt.hash(data.password, 12);

    await client.query('BEGIN');
    const userRes = await client.query(
      `INSERT INTO users (name, email, password, role, phone)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, name, email, role, phone, is_active, created_at`,
      [data.name.trim(), normalizedEmail, hashedPassword, data.role, data.phone?.trim() || null]
    );
    const createdUser = userRes.rows[0];

    let createdPharmacy = null;
    if (data.role === 'pharmacy' && data.store_name && data.address) {
      const storeRes = await client.query(
        `INSERT INTO medical_stores (owner_id, store_name, address, city, pincode, contact_info, approval_status)
         VALUES ($1,$2,$3,$4,$5,$6,'approved')
         RETURNING id, store_name, address, city, pincode, contact_info, approval_status`,
        [
          createdUser.id,
          data.store_name.trim(),
          data.address.trim(),
          data.city?.trim() || null,
          data.pincode?.trim() || null,
          data.contact_info?.trim() || data.phone?.trim() || 'N/A',
        ]
      );
      createdPharmacy = storeRes.rows[0];
    }

    await client.query('COMMIT');
    return res.status(201).json({
      user: createdUser,
      pharmacy: createdPharmacy,
      message: `${data.role.replace('_', ' ')} account created successfully`,
    });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
};

const updateUserRoleOrStatus = async (req, res, next) => {
  try {
    const { id } = req.validated.params;
    const { role, is_active } = req.validated.body;

    if (id === req.user.id && (is_active === false || (role && role !== 'super_admin'))) {
      return res.status(400).json({ error: 'You cannot demote or deactivate your own Super Admin account' });
    }

    const existing = await pool.query('SELECT id, role, is_active FROM users WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const updated = await pool.query(
      `UPDATE users
       SET role = $1, is_active = $2
       WHERE id = $3
       RETURNING id, name, email, role, phone, is_active`,
      [role ?? existing.rows[0].role, is_active ?? existing.rows[0].is_active, id]
    );

    return res.status(200).json({ user: updated.rows[0], message: 'User updated' });
  } catch (err) {
    return next(err);
  }
};

const listAllPharmacies = async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT s.*, u.name AS owner_name, u.email AS owner_email,
              (SELECT COUNT(*)::int FROM store_doctors sd WHERE sd.store_id = s.id AND sd.is_active = true) AS doctor_count,
              (SELECT COUNT(*)::int FROM appointments a WHERE a.pharmacy_id = s.id AND a.status <> 'expired') AS booking_count,
              (SELECT COUNT(*)::int FROM prescriptions p WHERE p.pharmacy_id = s.id) AS rx_count,
              (SELECT COALESCE(SUM(a.booking_fee_paid), 0)::numeric(10,2)
               FROM appointments a WHERE a.pharmacy_id = s.id AND a.payment_status = 'paid') AS revenue
       FROM medical_stores s
       LEFT JOIN users u ON u.id = s.owner_id
       ORDER BY s.created_at DESC, s.id DESC`
    );
    return res.status(200).json(
      result.rows.map((r) => ({ ...r, revenue: Number(r.revenue || 0) }))
    );
  } catch (err) {
    return next(err);
  }
};

const updatePharmacyApproval = async (req, res, next) => {
  try {
    const { id } = req.validated.params;
    const { approval_status } = req.validated.body;

    const updated = await pool.query(
      `UPDATE medical_stores
       SET approval_status = $1
       WHERE id = $2
       RETURNING id, store_name, approval_status`,
      [approval_status, id]
    );
    if (updated.rows.length === 0) {
      return res.status(404).json({ error: 'Pharmacy not found' });
    }

    return res.status(200).json({ pharmacy: updated.rows[0], message: 'Pharmacy status updated' });
  } catch (err) {
    return next(err);
  }
};

const listAllBookings = async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT a.id, a.booking_code, a.appointment_date, a.slot_start_time, a.slot_end_time,
              a.token_number, a.status, a.payment_status,
              a.consultation_fee_snapshot, a.booking_fee_paid, a.due_at_pharmacy, a.created_at,
              COALESCE(a.patient_name, u.name) AS patient_name, u.email AS patient_email,
              d.name AS doctor_name, d.specialization,
              s.store_name AS pharmacy_name,
              p.rx_number
       FROM appointments a
       JOIN users u ON u.id = a.user_id
       JOIN doctors d ON d.id = a.doctor_id
       JOIN medical_stores s ON s.id = a.pharmacy_id
       LEFT JOIN prescriptions p ON p.appointment_id = a.id
       WHERE a.status <> 'expired'
       ORDER BY a.created_at DESC
       LIMIT 100`
    );

    const rows = result.rows.map((r) => ({
      ...r,
      appointment_date: toDateISO(r.appointment_date),
      slot_start_time: normalizeTime(r.slot_start_time),
      slot_end_time: normalizeTime(r.slot_end_time),
      consultation_fee_snapshot: Number(r.consultation_fee_snapshot),
      booking_fee_paid: Number(r.booking_fee_paid),
      due_at_pharmacy: Number(r.due_at_pharmacy),
    }));

    return res.status(200).json(rows);
  } catch (err) {
    return next(err);
  }
};

const listInquiries = async (req, res, next) => {
  try {
    const result = await pool.query(
      'SELECT * FROM contact_inquiries ORDER BY created_at DESC LIMIT 100'
    );
    return res.status(200).json(result.rows);
  } catch (err) {
    return next(err);
  }
};

const updateInquiryStatus = async (req, res, next) => {
  try {
    const { id } = req.validated.params;
    const { status } = req.validated.body;
    const updated = await pool.query(
      'UPDATE contact_inquiries SET status = $1 WHERE id = $2 RETURNING *',
      [status, id]
    );
    if (updated.rows.length === 0) {
      return res.status(404).json({ error: 'Inquiry not found' });
    }
    return res.status(200).json({ inquiry: updated.rows[0], message: 'Inquiry status updated' });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getSuperAdminOverview,
  listUsers,
  createUserWithRole,
  updateUserRoleOrStatus,
  listAllPharmacies,
  updatePharmacyApproval,
  listAllBookings,
  listInquiries,
  updateInquiryStatus,
};
