const express = require('express');
const {
  getDoctorCount,
  getAllDoctors,
  searchDoctors,
  addDoctor,
  updateDoctor,
  deleteDoctor,
} = require('../controllers/doctorController');
const { verifyAdmin } = require('../middleware/authMiddleware');
const validate = require('../middleware/validate');
const {
  idParamSchema,
  doctorSearchQuerySchema,
  doctorBodySchema,
} = require('../validation/schemas');

const router = express.Router();

router.get('/count', verifyAdmin, getDoctorCount);
router.get('/all', getAllDoctors);
router.get('/search', validate({ query: doctorSearchQuerySchema }), searchDoctors);
router.post('/add', verifyAdmin, validate({ body: doctorBodySchema }), addDoctor);
router.put('/:id', verifyAdmin, validate({ params: idParamSchema, body: doctorBodySchema }), updateDoctor);
router.delete('/:id', verifyAdmin, validate({ params: idParamSchema }), deleteDoctor);

module.exports = router;
