const express = require('express');
const {
  getPublicStores,
  getAdminStores,
  getStoreOwners,
  addStore,
  deleteStore,
} = require('../controllers/storeController');
const { verifyAdmin } = require('../middleware/authMiddleware');
const validate = require('../middleware/validate');
const { idParamSchema, storeBodySchema } = require('../validation/schemas');

const router = express.Router();

router.get('/', getPublicStores);
router.get('/admin', verifyAdmin, getAdminStores);
router.get('/owners', verifyAdmin, getStoreOwners);
router.post('/add', verifyAdmin, validate({ body: storeBodySchema }), addStore);
router.delete('/:id', verifyAdmin, validate({ params: idParamSchema }), deleteStore);

module.exports = router;
