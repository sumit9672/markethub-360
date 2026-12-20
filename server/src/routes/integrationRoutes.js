const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
  getIntegrations,
  connectIntegration,
  disconnectIntegration,
} = require('../controllers/integrationController');

router.get('/', protect, getIntegrations);
router.post('/connect', protect, connectIntegration);
router.delete('/:provider', protect, disconnectIntegration);

module.exports = router;