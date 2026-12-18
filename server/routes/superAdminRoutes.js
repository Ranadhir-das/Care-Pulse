const express = require('express');
const {
  getSuperAdminOverview,
  listUsers,
  createUserWithRole,
  updateUserRoleOrStatus,
  listAllPharmacies,
  updatePharmacyApproval,
  listAllBookings,
  listInquiries,
  updateInquiryStatus,
} = require('../controllers/superAdminController');
const { verifySuperAdmin } = require('../middleware/authMiddleware');
const validate = require('../middleware/validate');
const {
  idParamSchema,
  superAdminCreateUserSchema,
  superAdminUserUpdateSchema,
  superAdminPharmacyStatusSchema,
  inquiryStatusSchema,
} = require('../validation/schemas');

const router = express.Router();

router.use(verifySuperAdmin);

router.get('/overview', getSuperAdminOverview);
router.get('/users', listUsers);
router.post('/users', validate({ body: superAdminCreateUserSchema }), createUserWithRole);
router.patch(
  '/users/:id',
  validate({ params: idParamSchema, body: superAdminUserUpdateSchema }),
  updateUserRoleOrStatus
);

router.get('/pharmacies', listAllPharmacies);
router.patch(
  '/pharmacies/:id/approval',
  validate({ params: idParamSchema, body: superAdminPharmacyStatusSchema }),
  updatePharmacyApproval
);

router.get('/bookings', listAllBookings);
router.get('/inquiries', listInquiries);
router.patch(
  '/inquiries/:id',
  validate({ params: idParamSchema, body: inquiryStatusSchema }),
  updateInquiryStatus
);

module.exports = router;
