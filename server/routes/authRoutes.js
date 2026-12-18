const express = require('express');
const { rateLimit } = require('express-rate-limit');
const {
  signupUser,
  loginUser,
  getCurrentUser,
  getPatients,
} = require('../controllers/authController');
const { verifyToken, verifyAdmin } = require('../middleware/authMiddleware');
const validate = require('../middleware/validate');
const {
  signupBodySchema,
  loginBodySchema,
  patientsQuerySchema,
} = require('../validation/schemas');
const env = require('../config/env');

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.NODE_ENV === 'production' ? 20 : 200,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => env.NODE_ENV === 'test',
  message: { error: 'Too many authentication attempts. Please try again later.' },
});

router.post('/signup', authLimiter, validate({ body: signupBodySchema }), signupUser);
router.post('/login', authLimiter, validate({ body: loginBodySchema }), loginUser);
router.get('/me', verifyToken, getCurrentUser);
router.get('/patients', verifyAdmin, validate({ query: patientsQuerySchema }), getPatients);

module.exports = router;
