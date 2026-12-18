const express = require('express');
const {
  getPharmacyDashboard,
  upsertPharmacyProfile,
  getPharmacyDoctors,
  createPharmacyDoctor,
  updatePharmacyDoctor,
  deletePharmacyDoctor,
  getPharmacyBookings,
  updatePharmacyBookingStatus,
} = require('../controllers/pharmacyController');
const { verifyPharmacy } = require('../middleware/authMiddleware');
const validate = require('../middleware/validate');
const {
  idParamSchema,
  scheduleIdParamSchema,
  pharmacyProfileSchema,
  pharmacyDoctorScheduleSchema,
  updateBookingStatusSchema,
} = require('../validation/schemas');

const router = express.Router();

router.use(verifyPharmacy);

router.get('/me', getPharmacyDashboard);
router.put('/me', validate({ body: pharmacyProfileSchema }), upsertPharmacyProfile);

router.get('/doctors', getPharmacyDoctors);
router.post('/doctors', validate({ body: pharmacyDoctorScheduleSchema }), createPharmacyDoctor);
router.put(
  '/doctors/:scheduleId',
  validate({ params: scheduleIdParamSchema, body: pharmacyDoctorScheduleSchema }),
  updatePharmacyDoctor
);
router.delete(
  '/doctors/:scheduleId',
  validate({ params: scheduleIdParamSchema }),
  deletePharmacyDoctor
);

router.get('/bookings', getPharmacyBookings);
router.patch(
  '/bookings/:id/status',
  validate({ params: idParamSchema, body: updateBookingStatusSchema }),
  updatePharmacyBookingStatus
);

module.exports = router;
