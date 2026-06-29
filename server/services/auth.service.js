const { query } = require('../config/db');
const { hashPassword, comparePassword } = require('../utils/password.utils');
const { generateToken } = require('../utils/jwt.utils');

class AppError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.statusCode = statusCode;
  }
}

const findUserByEmail = async (email) => {
  const result = await query(
    'SELECT * FROM users WHERE email = $1',
    [email]
  );
  return result.rows[0];
};

const findUserById = async (id) => {
  const result = await query(
    'SELECT id, full_name, email, role, created_at FROM users WHERE id = $1',
    [id]
  );
  return result.rows[0];
};

/**
 * REGISTER (SAFE)
 * - role is NEVER taken from frontend
 * - default is always "user"
 * - admin must be set manually or via admin-only endpoint
 */
const registerUser = async ({ full_name, email, password }) => {
  const existingUser = await findUserByEmail(email);

  if (existingUser) {
    throw new AppError('User with this email already exists', 409);
  }

  const hashedPassword = await hashPassword(password);

  const result = await query(
    `INSERT INTO users (full_name, email, password, role)
     VALUES ($1, $2, $3, 'user')
     RETURNING id, full_name, email, role, created_at`,
    [full_name, email, hashedPassword]
  );

  return result.rows[0];
};

/**
 * LOGIN (FIXED)
 * - always reads role from DB
 * - no hardcoding
 */
const loginUser = async ({ email, password }) => {
  const user = await findUserByEmail(email);

  if (!user) {
    throw new AppError('Invalid email or password', 401);
  }

  const isMatch = await comparePassword(password, user.password);

  if (!isMatch) {
    throw new AppError('Invalid email or password', 401);
  }

  const token = generateToken({
    userId: user.id,
    role: user.role, // ✅ always from DB
  });

  return {
    token,
    user: {
      id: user.id,
      full_name: user.full_name,
      email: user.email,
      role: user.role,
      created_at: user.created_at,
    },
  };
};

module.exports = {
  AppError,
  findUserByEmail,
  findUserById,
  registerUser,
  loginUser,
};