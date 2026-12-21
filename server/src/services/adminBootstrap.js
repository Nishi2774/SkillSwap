const User = require('../models/User');

/**
 * Secure admin bootstrap from environment variables.
 *
 * Why this exists: admin accounts are never self-service (registration only
 * accepts student/organisation), and production (Render + Atlas) must not be
 * seeded with demo data. The operator instead sets ADMIN_EMAIL +
 * ADMIN_PASSWORD (and optionally ADMIN_NAME) in the host's dashboard; on
 * server startup this creates that admin, or promotes an existing account
 * with that email to admin.
 *
 * Security behaviour (deliberate, documented in README):
 * - No env vars -> no-op. Local dev and existing deployments are unchanged.
 * - Only one of ADMIN_EMAIL / ADMIN_PASSWORD set -> warn and do nothing.
 * - Weak password -> refuse and do nothing. Minimum: 12+ characters using at
 *   least 3 of {lowercase, uppercase, digit, symbol}.
 * - The password is only ever set at creation time (bcrypt-hashed by the
 *   User model). Promoting an existing account does NOT change its password,
 *   and changing ADMIN_PASSWORD on a later boot does NOT update an existing
 *   admin's password — use the normal password-reset flow for that. This
 *   means a leaked/rotated env value can never silently take over an
 *   existing account, and the operator can safely delete ADMIN_PASSWORD
 *   from the host after the first successful boot.
 * - The password is never logged. Only the admin email and the outcome are.
 * - Idempotent: safe on every restart/redeploy.
 *
 * Returns a small result object ({ status, ... }) instead of throwing for
 * configuration problems, so a typo in the dashboard can never take the API
 * down. Genuine database errors are thrown for the caller to log.
 */

const EMAIL_RE = /^\S+@\S+\.\S+$/;

function passwordStrengthProblems(password) {
  const problems = [];
  if (typeof password !== 'string' || password.length < 12) {
    problems.push('at least 12 characters');
  }
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/]
    .filter((re) => re.test(password || '')).length;
  if (classes < 3) {
    problems.push('at least 3 of: lowercase, uppercase, digit, symbol');
  }
  return problems;
}

async function bootstrapAdmin(env = process.env, logger = console) {
  const email = (env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = env.ADMIN_PASSWORD || '';
  const rawName = (env.ADMIN_NAME || '').trim();
  const name = rawName.length >= 2 ? rawName.slice(0, 80) : 'SkillSwap Admin';

  if (!email && !password) return { status: 'skipped', reason: 'not-configured' };

  if (!email || !password) {
    logger.warn('[admin-bootstrap] ADMIN_EMAIL and ADMIN_PASSWORD must both be set; skipping admin bootstrap.');
    return { status: 'refused', reason: 'incomplete-config' };
  }
  if (!EMAIL_RE.test(email)) {
    logger.warn('[admin-bootstrap] ADMIN_EMAIL is not a valid email address; skipping admin bootstrap.');
    return { status: 'refused', reason: 'invalid-email' };
  }
  const problems = passwordStrengthProblems(password);
  if (problems.length) {
    // Never echo the password itself, only what is wrong with it.
    logger.warn(`[admin-bootstrap] ADMIN_PASSWORD is too weak (needs ${problems.join(' and ')}); refusing to create/promote an admin. Set a stronger ADMIN_PASSWORD and redeploy.`);
    return { status: 'refused', reason: 'weak-password' };
  }

  const existing = await User.findOne({ email });
  if (existing) {
    if (existing.role === 'admin') {
      if (!existing.isEmailVerified) {
        await User.updateOne({ _id: existing._id }, { $set: { isEmailVerified: true } });
      }
      logger.log(`[admin-bootstrap] Admin ${email} already exists; nothing to do (password unchanged).`);
      return { status: 'exists', email, userId: existing._id };
    }
    // Promote in place via updateOne so the stored password hash is untouched:
    // the account keeps logging in with its original password.
    await User.updateOne(
      { _id: existing._id },
      { $set: { role: 'admin', isEmailVerified: true } },
    );
    logger.log(`[admin-bootstrap] Promoted existing account ${email} to admin (password unchanged).`);
    return { status: 'promoted', email, userId: existing._id };
  }

  try {
    const admin = await User.create({
      name,
      email,
      password, // hashed by the User model's pre-save hook
      role: 'admin',
      organisation: null,
      isEmailVerified: true,
      creditBalance: 0,
    });
    logger.log(`[admin-bootstrap] Created admin account ${email}. You can now remove ADMIN_PASSWORD from the host environment.`);
    return { status: 'created', email, userId: admin._id };
  } catch (err) {
    // Two instances booting at once can race the unique email index; the
    // loser simply finds the winner's account and treats it as existing.
    if (err && err.code === 11000) {
      const raced = await User.findOne({ email });
      if (raced && raced.role === 'admin') {
        logger.log(`[admin-bootstrap] Admin ${email} already exists; nothing to do (password unchanged).`);
        return { status: 'exists', email, userId: raced._id };
      }
    }
    throw err;
  }
}

module.exports = { bootstrapAdmin, passwordStrengthProblems };
