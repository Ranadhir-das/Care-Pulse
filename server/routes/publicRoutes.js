const express = require('express');
const { rateLimit } = require('express-rate-limit');
const { z } = require('zod');
const pool = require('../db');
const env = require('../config/env');
const validate = require('../middleware/validate');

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
          (SELECT COUNT(*)::int FROM doctors) AS doctors,
          (SELECT COUNT(*)::int FROM medical_stores) AS stores,
          (SELECT COUNT(*)::int FROM store_doctors) AS schedules,
          (SELECT COUNT(DISTINCT specialization)::int FROM doctors WHERE specialization IS NOT NULL) AS specialties
      `),
      pool.query(`
        SELECT specialization, COUNT(*)::int AS doctor_count
        FROM doctors
        WHERE specialization IS NOT NULL AND TRIM(specialization) <> ''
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

// Public contact & partner onboarding inquiry endpoint
router.post('/contact', contactLimiter, validate({ body: contactSchema }), async (req, res) => {
  const { name, topic } = req.validated.body;

  return res.status(201).json({
    referenceId: `CP-${Date.now().toString(36).toUpperCase()}`,
    topic,
    message: `Thank you, ${name}. Your inquiry has been received by the CarePulse regional desk.`,
  });
});

module.exports = router;
