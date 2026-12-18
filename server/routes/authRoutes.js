const express = require('express');
const { rateLimit } = require('express-rate-limit');
const {
  signupUser,
  loginUser,
  getCurrentUser,
  updateProfile,
  getPatients,
} = require('../controllers/authController');
const { verifyToken, verifySuperAdmin } = require('../middleware/authMiddleware');
const validate = require('../middleware/validate');
const {
  signupBodySchema,
  loginBodySchema,
  updateProfileBodySchema,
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
router.put('/profile', verifyToken, validate({ body: updateProfileBodySchema }), updateProfile);
router.get('/patients', verifySuperAdmin, validate({ query: patientsQuerySchema }), getPatients);

module.exports = router;
