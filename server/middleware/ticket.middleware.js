const ALLOWED_PRIORITIES = ['low', 'medium', 'high'];

const ALLOWED_STATUSES = [
  'open',
  'in_progress',
  'resolved',
  'closed',
];

const ALLOWED_CATEGORIES = [
  'authentication',
  'billing',
  'technical',
  'feature_request',
  'account',
  'bug',
  'general',
  'other',
];

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const validateTicketIdParam = (req, res, next) => {
  if (!UUID_REGEX.test(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid ticket id format',
    });
  }

  next();
};

const validateCreateTicket = (req, res, next) => {
  let { title, description, priority, category } = req.body;

  if (!title || !description) {
    return res.status(400).json({
      success: false,
      message: 'title and description are required',
    });
  }

  if (typeof title !== 'string' || typeof description !== 'string') {
    return res.status(400).json({
      success: false,
      message: 'title and description must be strings',
    });
  }

  title = title.trim();
  description = description.trim();

  if (!title || !description) {
    return res.status(400).json({
      success: false,
      message: 'title and description cannot be empty',
    });
  }

  if (title.length > 200) {
    return res.status(400).json({
      success: false,
      message: 'title cannot exceed 200 characters',
    });
  }

  if (description.length > 5000) {
    return res.status(400).json({
      success: false,
      message: 'description cannot exceed 5000 characters',
    });
  }

  if (
    priority !== undefined &&
    !ALLOWED_PRIORITIES.includes(priority)
  ) {
    return res.status(400).json({
      success: false,
      message: `priority must be one of: ${ALLOWED_PRIORITIES.join(', ')}`,
    });
  }

  if (category !== undefined) {
    if (typeof category !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'category must be a string',
      });
    }

    category = category.trim().toLowerCase();

    if (!ALLOWED_CATEGORIES.includes(category)) {
      return res.status(400).json({
        success: false,
        message: `category must be one of: ${ALLOWED_CATEGORIES.join(', ')}`,
      });
    }
  }

  req.body.title = title;
  req.body.description = description;

  if (category !== undefined) {
    req.body.category = category;
  }

  next();
};

const validateUpdateTicket = (req, res, next) => {
  let { title, description, priority, category, status, assigned_admin } =
    req.body;

  if (
    title === undefined &&
    description === undefined &&
    priority === undefined &&
    category === undefined
  ) {
    return res.status(400).json({
      success: false,
      message:
        'Provide at least one field to update: title, description, priority or category',
    });
  }

  if (assigned_admin !== undefined && req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message:
        'Only admins can modify assigned_admin. Use PATCH /:id/assign instead.',
    });
  }

  if (status !== undefined) {
    return res.status(400).json({
      success: false,
      message:
        'status cannot be changed here. Use PATCH /:id/status instead.',
    });
  }

  if (title !== undefined) {
    if (typeof title !== 'string' || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: 'title must be a non-empty string',
      });
    }

    title = title.trim();

    if (title.length > 200) {
      return res.status(400).json({
        success: false,
        message: 'title cannot exceed 200 characters',
      });
    }

    req.body.title = title;
  }

  if (description !== undefined) {
    if (typeof description !== 'string' || !description.trim()) {
      return res.status(400).json({
        success: false,
        message: 'description must be a non-empty string',
      });
    }

    description = description.trim();

    if (description.length > 5000) {
      return res.status(400).json({
        success: false,
        message: 'description cannot exceed 5000 characters',
      });
    }

    req.body.description = description;
  }

  if (
    priority !== undefined &&
    !ALLOWED_PRIORITIES.includes(priority)
  ) {
    return res.status(400).json({
      success: false,
      message: `priority must be one of: ${ALLOWED_PRIORITIES.join(', ')}`,
    });
  }

  if (category !== undefined) {
    if (typeof category !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'category must be a string',
      });
    }

    category = category.trim().toLowerCase();

    if (!ALLOWED_CATEGORIES.includes(category)) {
      return res.status(400).json({
        success: false,
        message: `category must be one of: ${ALLOWED_CATEGORIES.join(', ')}`,
      });
    }

    req.body.category = category;
  }

  next();
};

const validateStatusUpdate = (req, res, next) => {
  const { status } = req.body;

  if (!status) {
    return res.status(400).json({
      success: false,
      message: 'status is required',
    });
  }

  if (!ALLOWED_STATUSES.includes(status)) {
    return res.status(400).json({
      success: false,
      message: `status must be one of: ${ALLOWED_STATUSES.join(', ')}`,
    });
  }

  next();
};

const validateAssignTicket = (req, res, next) => {
  const { assigned_admin } = req.body;

  if (!assigned_admin || !UUID_REGEX.test(assigned_admin)) {
    return res.status(400).json({
      success: false,
      message: 'A valid assigned_admin user id is required',
    });
  }

  next();
};

module.exports = {
  ALLOWED_PRIORITIES,
  ALLOWED_STATUSES,
  ALLOWED_CATEGORIES,
  UUID_REGEX,
  validateTicketIdParam,
  validateCreateTicket,
  validateUpdateTicket,
  validateStatusUpdate,
  validateAssignTicket,
};