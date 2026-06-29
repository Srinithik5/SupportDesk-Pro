const express = require('express');
const router = express.Router();

const { getSummary, getRecentTickets } = require('../controllers/dashboard.controller');
const { protect } = require('../middleware/auth.middleware');
const { requireRole } = require('../middleware/role.middleware');

// All dashboard routes require authentication and the admin role
router.use(protect);
router.use(requireRole('admin'));

router.get('/summary', getSummary);
router.get('/recent-tickets', getRecentTickets);

module.exports = router;