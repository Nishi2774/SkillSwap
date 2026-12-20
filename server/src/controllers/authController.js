const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const generateToken = require('../utils/generateToken');

const authResponse = (res, status, user) =>
  res.status(status).json({ success: true, token: generateToken(user._id), user });

// POST /api/auth/register
const register = asyncHandler(async (req, res) => {
  const { name, email, password, college, skillsOffered, skillsWanted } = req.body;
  const exists = await User.findOne({ email });
  if (exists) throw new ApiError(409, 'An account with this email already exists');
  const user = await User.create({ name, email, password, college, skillsOffered, skillsWanted });
  authResponse(res, 201, user);
});

// POST /api/auth/login
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.matchPassword(password))) {
    throw new ApiError(401, 'Invalid email or password');
  }
  authResponse(res, 200, user);
});

// GET /api/auth/me
const getMe = asyncHandler(async (req, res) => {
  res.json({ success: true, user: req.user });
});

module.exports = { register, login, getMe };
