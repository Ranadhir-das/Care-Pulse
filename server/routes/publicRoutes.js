const express = require('express');
const { rateLimit } = require('express-rate-limit');
const { z } = require('zod');
const pool = require('../db');
const env = require('../config/env');
const validate = require('../middleware/validate');
const {
  searchChambers,
  getChamberDetail,
  getChamberSlots,
} = require('../controllers/searchController');
const {
  chamberSearchQuerySchema,
  scheduleIdParamSchema,
  slotDateQuerySchema,
} = require('../validation/schemas');

const router = express.Router();

const contactSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name').max(120),
  email: z.email('Please enter a valid email address').max(255),
  phone: z.string().trim().max(20).optional().or(z.literal('')),
  topic: z.enum(['patient-support', 'partner-store', 'doctor-listing', 'general']),
  message: z.string().trim().min(10, 'Please include at least 10 characters').max(2000),
});

const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.NODE_ENV === 'production' ? 10 : 100,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => env.NODE_ENV === 'test',
  message: { error: 'Too many inquiries submitted. Please try again later.' },
});

// Public aggregate overview counts (strictly non-PII)
router.get('/overview', async (req, res, next) => {
  try {
    const [countsResult, specsResult] = await Promise.all([
      pool.query(`
        SELECT
          (SELECT COUNT(*)::int FROM doctors WHERE is_active = true) AS doctors,
          (SELECT COUNT(*)::int FROM medical_stores WHERE approval_status = 'approved') AS stores,
          (SELECT COUNT(*)::int FROM store_doctors WHERE is_active = true) AS schedules,
          (SELECT COUNT(DISTINCT specialization)::int FROM doctors WHERE specialization IS NOT NULL AND is_active = true) AS specialties
      `),
      pool.query(`
        SELECT specialization, COUNT(*)::int AS doctor_count
        FROM doctors
        WHERE specialization IS NOT NULL AND TRIM(specialization) <> '' AND is_active = true
        GROUP BY specialization
        ORDER BY doctor_count DESC, specialization ASC
        LIMIT 8
      `),
    ]);

    return res.status(200).json({
      counts: countsResult.rows[0],
      specialties: specsResult.rows,
    });
  } catch (err) {
    return next(err);
  }
});

// Centralized Disease + Distance + Fee + Slot Search
router.get('/chambers', validate({ query: chamberSearchQuerySchema }), searchChambers);
router.get('/chambers/:scheduleId', validate({ params: scheduleIdParamSchema }), getChamberDetail);
router.get(
  '/chambers/:scheduleId/slots',
  validate({ params: scheduleIdParamSchema, query: slotDateQuerySchema }),
  getChamberSlots
);

// Public contact & partner onboarding inquiry (persisted for Super Admin review)
router.post('/contact', contactLimiter, validate({ body: contactSchema }), async (req, res, next) => {
  try {
    const { name, email, phone, topic, message } = req.validated.body;
    const referenceId = `CP-${Date.now().toString(36).toUpperCase()}`;

    await pool.query(
      `INSERT INTO contact_inquiries (reference_id, name, email, phone, topic, message)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [referenceId, name, email.trim().toLowerCase(), phone || null, topic, message]
    );

    return res.status(201).json({
      referenceId,
      topic,
      message: `Thank you, ${name}. Your inquiry has been received by the CarePulse regional desk.`,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
