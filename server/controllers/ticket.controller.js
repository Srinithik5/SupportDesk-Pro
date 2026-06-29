const asyncHandler = require('../utils/asyncHandler');
const ticketService = require('../services/ticket.service');

const parsePositiveInt = (value, fallback, max) => {
  const parsed = parseInt(value, 10);
  if (Number.isNaN(parsed) || parsed <= 0) return fallback;
  if (max && parsed > max) return max;
  return parsed;
};

const createTicket = asyncHandler(async (req, res) => {
  const { title, description, priority, category } = req.body;

  const ticket = await ticketService.createTicket({
    title,
    description,
    priority,
    category,
    user_id: req.user.id,
  });

  res.status(201).json({
    success: true,
    message: 'Ticket created successfully',
    data: ticket,
  });
});

const getTickets = asyncHandler(async (req, res) => {
  const page = parsePositiveInt(req.query.page, 1);
  const limit = parsePositiveInt(req.query.limit, 10, 100);
  const { status, priority } = req.query;

  const { tickets, pagination } = await ticketService.getTickets({
    requesterId: req.user.id,
    requesterRole: req.user.role,
    page,
    limit,
    status,
    priority,
  });

  res.status(200).json({
    success: true,
    message: 'Tickets fetched successfully',
    data: tickets,
    pagination,
  });
});

const getTicketById = asyncHandler(async (req, res) => {
  const ticket = await ticketService.getTicketById({
    ticketId: req.params.id,
    requesterId: req.user.id,
    requesterRole: req.user.role,
  });

  res.status(200).json({
    success: true,
    data: ticket,
  });
});

const updateTicket = asyncHandler(async (req, res) => {
  const { title, description, priority, category } = req.body;

  const ticket = await ticketService.updateTicket({
    ticketId: req.params.id,
    requesterId: req.user.id,
    requesterRole: req.user.role,
    updates: { title, description, priority, category },
  });

  res.status(200).json({
    success: true,
    message: 'Ticket updated successfully',
    data: ticket,
  });
});

const deleteTicket = asyncHandler(async (req, res) => {
  await ticketService.deleteTicket({
    ticketId: req.params.id,
    requesterId: req.user.id,
    requesterRole: req.user.role,
  });

  res.status(200).json({
    success: true,
    message: 'Ticket deleted successfully',
  });
});

const updateTicketStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;

  const ticket = await ticketService.updateTicketStatus({
    ticketId: req.params.id,
    requesterId: req.user.id,
    requesterRole: req.user.role,
    status,
  });

  res.status(200).json({
    success: true,
    message: 'Ticket status updated successfully',
    data: ticket,
  });
});

const assignTicket = asyncHandler(async (req, res) => {
  const { assigned_admin } = req.body;

  const ticket = await ticketService.assignTicket({
    ticketId: req.params.id,
    assignedAdminId: assigned_admin,
    performedBy: req.user.id,
  });

  res.status(200).json({
    success: true,
    message: 'Ticket assigned successfully',
    data: ticket,
  });
});

module.exports = {
  createTicket,
  getTickets,
  getTicketById,
  updateTicket,
  deleteTicket,
  updateTicketStatus,
  assignTicket,
};