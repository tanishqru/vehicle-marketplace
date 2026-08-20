const express = require('express');

const router = express.Router();

router.use(require('./authRoutes'));
router.use(require('./publicRoutes'));
router.use(require('./buyerRoutes'));
router.use(require('./sellerRoutes'));
router.use(require('./adminRoutes'));

module.exports = router;
