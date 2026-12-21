const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');

// Protects routes: expects "Authorization: Bearer <token>".
// The user (and therefore the role) is loaded fresh from the DB, so role
// changes / suspensions take effect immediately regardless of token claims.
const protect = async (req, res, next) => {
  try {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) throw new ApiError(401, 'Not authorised, no token provided');
    const decoded = jwt.verify(header.split(' ')[1], process.env.JWT_SECRET);
    req.user = await User.findById(decoded.id);
    if (!req.user) throw new ApiError(401, 'Not authorised, user no longer exists');
    if (!req.user.role) req.user.role = 'student'; // legacy accounts
    return next();
  } catch (err) {
    if (err instanceof ApiError) return next(err);
    return next(new ApiError(401, 'Not authorised, token invalid or expired'));
  }
};

// Like protect, but anonymous requests pass through (req.user stays undefined).
// Used on public endpoints that show more to owners/admins (e.g. drafts).
const optionalProtect = async (req, res, next) => {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return next();
  try {
    const decoded = jwt.verify(header.split(' ')[1], process.env.JWT_SECRET);
    req.user = await User.findById(decoded.id) || undefined;
    if (req.user && !req.user.role) req.user.role = 'student';
  } catch { req.user = undefined; }
  return next();
};

// RBAC gate, used after protect: requireRole('organisation') etc. -> 403.
const requireRole = (...roles) => (req, res, next) => {
  const role = req.user?.role || 'student';
  if (!roles.includes(role)) {
    return next(new ApiError(403, `This action requires a ${roles.join(' or ')} account`));
  }
  return next();
};

module.exports = { protect, optionalProtect, requireRole };
