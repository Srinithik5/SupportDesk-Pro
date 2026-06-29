const ALLOWED_ROLES = ['user', 'admin'];

const requireRole = (...roles) => {
  const invalidRoles = roles.filter((role) => !ALLOWED_ROLES.includes(role));
  if (invalidRoles.length > 0) {
    throw new Error(`Unknown role(s) passed to requireRole: ${invalidRoles.join(', ')}`);
  }

  return (req, res, next) => {
    if (!req.user || !req.user.role) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to perform this action',
      });
    }

    return next();
  };
};

module.exports = { requireRole };