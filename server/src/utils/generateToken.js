const jwt = require('jsonwebtoken');

// Accepts a user document or (id, role). Payload carries id + role; the role
// is a convenience for clients — `protect` re-loads the user from the DB, so
// the DB role is always authoritative.
const generateToken = (userOrId, role) => {
  const id = userOrId && typeof userOrId === 'object' ? userOrId._id : userOrId;
  const userRole = role || (userOrId && typeof userOrId === 'object' ? userOrId.role : undefined) || 'student';
  return jwt.sign({ id, role: userRole }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
};

module.exports = generateToken;
