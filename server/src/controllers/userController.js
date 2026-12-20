const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// GET /api/users?search=react&category=Programming
// Browse other students; search matches name, college and offered/wanted skills.
const browseUsers = asyncHandler(async (req, res) => {
  const { search = '', category = '' } = req.query;
  const filter = { _id: { $ne: req.user._id } };
  const conditions = [];

  if (search.trim()) {
    const rx = new RegExp(escapeRegex(search.trim()), 'i');
    conditions.push({
      $or: [
        { name: rx },
        { college: rx },
        { 'skillsOffered.name': rx },
        { 'skillsWanted.name': rx },
      ],
    });
  }
  if (category) {
    conditions.push({
      $or: [{ 'skillsOffered.category': category }, { 'skillsWanted.category': category }],
    });
  }
  if (conditions.length) filter.$and = conditions;

  const users = await User.find(filter).sort({ createdAt: -1 }).limit(100);
  res.json({ success: true, count: users.length, users });
});

// GET /api/users/:id
const getUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new ApiError(404, 'User not found');
  res.json({ success: true, user });
});

// PUT /api/users/me
const updateProfile = asyncHandler(async (req, res) => {
  const allowed = ['name', 'college', 'bio', 'skillsOffered', 'skillsWanted'];
  allowed.forEach((field) => {
    if (req.body[field] !== undefined) req.user[field] = req.body[field];
  });
  await req.user.save();
  res.json({ success: true, user: req.user });
});

module.exports = { browseUsers, getUser, updateProfile };
