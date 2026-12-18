const express = require('express');
const {
  holdBookingSlot,
  confirmBookingPayment,
  getMyBookings,
  cancelMyBooking,
} = require('../controllers/bookingController');
const { verifyToken } = require('../middleware/authMiddleware');
const validate = require('../middleware/validate');
const {
  idParamSchema,
  bookingHoldSchema,
  verifyPaymentSchema,
} = require('../validation/schemas');

const router = express.Router();

router.use(verifyToken);

router.get('/my', getMyBookings);
router.post('/hold', validate({ body: bookingHoldSchema }), holdBookingSlot);
router.post(
  '/:id/pay',
  validate({ params: idParamSchema, body: verifyPaymentSchema }),
  confirmBookingPayment
);
router.patch('/:id/cancel', validate({ params: idParamSchema }), cancelMyBooking);

module.exports = router;
