const express = require('express');
const {
  createOrUpdatePrescription,
  getMyPrescriptions,
  getPharmacyPrescriptions,
  getPrescriptionById,
} = require('../controllers/prescriptionController');
const { verifyToken, verifyPharmacy } = require('../middleware/authMiddleware');
const validate = require('../middleware/validate');
const { idParamSchema, prescriptionBodySchema } = require('../validation/schemas');

const router = express.Router();

router.get('/my', verifyToken, getMyPrescriptions);
router.get('/pharmacy', verifyPharmacy, getPharmacyPrescriptions);
router.post('/', verifyPharmacy, validate({ body: prescriptionBodySchema }), createOrUpdatePrescription);
router.get('/:id', verifyToken, validate({ params: idParamSchema }), getPrescriptionById);

module.exports = router;
