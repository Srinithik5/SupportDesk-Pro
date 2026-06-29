/**
 * Wraps an async route/controller function and forwards any thrown error
 * to the centralized Express error-handling middleware via next(err).
 *
 * Usage:
 *   router.get('/route', asyncHandler(async (req, res) => { ... }));
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = asyncHandler;