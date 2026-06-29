const asyncHandler = require('../utils/asyncHandler');

/**
 * @desc    Health check endpoint
 * @route   GET /api/health
 * @access  Public
 */
const getHealth = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Server is running',
  });
});

module.exports = {
  getHealth,
};