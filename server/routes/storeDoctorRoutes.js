const express = require('express');
const {
  getLinks,
  linkDoctor,
  unlinkDoctor,
} = require('../controllers/storeDoctorController');
const { verifyAdmin } = require('../middleware/authMiddleware');
const validate = require('../middleware/validate');
const { idParamSchema, linkDoctorBodySchema } = require('../validation/schemas');

const router = express.Router();

router.get('/', verifyAdmin, getLinks);
router.post('/link', verifyAdmin, validate({ body: linkDoctorBodySchema }), linkDoctor);
router.delete('/:id', verifyAdmin, validate({ params: idParamSchema }), unlinkDoctor);

module.exports = router;
