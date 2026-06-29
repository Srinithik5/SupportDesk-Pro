const asyncHandler = require('../utils/asyncHandler');
const dashboardService = require('../services/dashboard.service');

const getSummary = asyncHandler(async (req, res) => {
  const summary = await dashboardService.getSummary();

  res.status(200).json({
    success: true,
    data: summary,
  });
});

const getRecentTickets = asyncHandler(async (req, res) => {
  const tickets = await dashboardService.getRecentTickets();

  res.status(200).json({
    success: true,
    data: tickets,
  });
});

module.exports = {
  getSummary,
  getRecentTickets,
};