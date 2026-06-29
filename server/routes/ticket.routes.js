const express = require('express');
const router = express.Router();

const {
  createTicket,
  getTickets,
  getTicketById,
  updateTicket,
  deleteTicket,
  updateTicketStatus,
  assignTicket,
} = require('../controllers/ticket.controller');

const { protect } = require('../middleware/auth.middleware');
const { requireRole } = require('../middleware/role.middleware');
const {
  validateTicketIdParam,
  validateCreateTicket,
  validateUpdateTicket,
  validateStatusUpdate,
  validateAssignTicket,
} = require('../middleware/ticket.middleware');

// All ticket routes require authentication
router.use(protect);

router.post('/', validateCreateTicket, createTicket);
router.get('/', getTickets);
router.get('/:id', validateTicketIdParam, getTicketById);
router.put('/:id', validateTicketIdParam, validateUpdateTicket, updateTicket);
router.delete('/:id', validateTicketIdParam, deleteTicket);
router.patch('/:id/status', validateTicketIdParam, validateStatusUpdate, updateTicketStatus);
router.patch(
  '/:id/assign',
  validateTicketIdParam,
  requireRole('admin'),
  validateAssignTicket,
  assignTicket
);

module.exports = router;