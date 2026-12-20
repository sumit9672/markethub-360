const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
  getOverview,
  syncChannels,
  listLeads,
  createLead,
  updateLeadStatus,
} = require('../controllers/dashboardController');

router.get('/overview', protect, getOverview);
router.post('/sync', protect, syncChannels);
router.get('/leads', protect, listLeads);
router.post('/leads', protect, createLead);
router.patch('/leads/:id', protect, updateLeadStatus);

module.exports = router;