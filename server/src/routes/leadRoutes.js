const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { getLeads, createLead, updateLeadStatus } = require('../controllers/leadController');

router.get('/', protect, getLeads);
router.post('/', protect, createLead);
router.patch('/:id', protect, updateLeadStatus);

module.exports = router;