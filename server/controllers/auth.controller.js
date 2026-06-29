const asyncHandler = require('../utils/asyncHandler');
const authService = require('../services/auth.service');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 6;

const validateRegisterInput = ({ full_name, email, password }) => {
  if (!full_name || !email || !password) {
    return 'full_name, email, and password are required';
  }
  if (!EMAIL_REGEX.test(email)) {
    return 'Invalid email format';
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters long`;
  }
  return null;
};

const validateLoginInput = ({ email, password }) => {
  if (!email || !password) {
    return 'email and password are required';
  }
  if (!EMAIL_REGEX.test(email)) {
    return 'Invalid email format';
  }
  return null;
};

const register = asyncHandler(async (req, res) => {
  const { full_name, email, password } = req.body;

  const validationError = validateRegisterInput({ full_name, email, password });
  if (validationError) {
    return res.status(400).json({ success: false, message: validationError });
  }

  const user = await authService.registerUser({
    full_name,
    email: email.toLowerCase().trim(),
    password,
  });

  res.status(201).json({
    success: true,
    message: 'User registered successfully',
    data: user,
  });
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const validationError = validateLoginInput({ email, password });
  if (validationError) {
    return res.status(400).json({ success: false, message: validationError });
  }

  const { token, user } = await authService.loginUser({
    email: email.toLowerCase().trim(),
    password,
  });

  res.status(200).json({
    success: true,
    message: 'Login successful',
    data: { token, user },
  });
});

module.exports = {
  register,
  login,
};