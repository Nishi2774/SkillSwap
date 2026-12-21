const crypto = require('crypto');
// Raw tokens go in the email link; only the SHA-256 hash is stored in MongoDB,
// so a database leak does not leak usable verification/reset links.
const createToken = () => {
  const raw = crypto.randomBytes(32).toString('hex');
  return { raw, hash: hashToken(raw) };
};
const hashToken = (raw) => crypto.createHash('sha256').update(String(raw)).digest('hex');
module.exports = { createToken, hashToken };
