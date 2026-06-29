const asyncHandler = require('../utils/asyncHandler');
const activityService = require('../services/activity.service');

const getTicketActivity = asyncHandler(async (req, res) => {
  const activity = await activityService.getTicketActivity({
    ticketId: req.params.ticketId,
    requesterId: req.user.id,
    requesterRole: req.user.role,
  });

  res.status(200).json({
    success: true,
    data: activity,
  });
});

module.exports = {
  getTicketActivity,
};