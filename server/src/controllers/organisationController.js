const User = require('../models/User');
const Challenge = require('../models/Challenge');
const ChallengeApplication = require('../models/ChallengeApplication');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const storage = require('../services/storage');
const { publicOrganisation, escapeRegex } = require('../utils/organisation');

// GET /api/organisations?type=&city=&search=&verifiedOnly=true&page=&limit=
// Public directory. Suspended/rejected organisations are hidden; pending ones
// are listed with their status so students can see verification state.
const listOrganisations = asyncHandler(async (req, res) => {
  const { type = '', city = '', search = '' } = req.query;
  const verifiedOnly = ['true', '1', 'yes'].includes(String(req.query.verifiedOnly || '').toLowerCase());
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 12));
  const filter = {
    role: 'organisation',
    'organisation.verificationStatus': verifiedOnly
      ? 'verified'
      : { $in: ['pending', 'verified'] },
  };
  if (type) filter['organisation.type'] = type;
  if (city) filter['organisation.city'] = new RegExp(`^${escapeRegex(city.trim())}$`, 'i');
  if (search.trim()) {
    const rx = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [
      { name: rx }, { 'organisation.name': rx }, { 'organisation.description': rx },
      { 'organisation.city': rx }, { 'organisation.area': rx },
    ];
  }
  const total = await User.countDocuments(filter);
  const found = await User.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit);
  const organisations = found.map(publicOrganisation);
  const pages = Math.max(1, Math.ceil(total / limit));
  res.json({
    success: true, count: organisations.length, total, page, pages, limit,
    meta: { total, page, pages, limit }, organisations,
  });
});

// GET /api/organisations/:id — public profile (sanitised).
const getOrganisation = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  const isSelf = req.user && String(req.user._id) === String(req.params.id);
  const isAdmin = req.user?.role === 'admin';
  if (!user || user.role !== 'organisation') throw new ApiError(404, 'Organisation not found');
  if (['suspended', 'rejected'].includes(user.organisation?.verificationStatus) && !isSelf && !isAdmin) {
    throw new ApiError(404, 'Organisation not found');
  }
  const organisation = (isSelf || isAdmin) ? user : publicOrganisation(user);
  const openChallenges = await Challenge.countDocuments({
    organisation: user._id, status: 'open', 'moderation.removed': { $ne: true },
  });
  const completedChallenges = await Challenge.countDocuments({
    organisation: user._id, status: 'completed',
  });
  res.json({ success: true, organisation, openChallenges, completedChallenges });
});

// GET /api/organisations/me — own full profile (incl. verification internals).
const getMe = asyncHandler(async (req, res) => {
  res.json({ success: true, organisation: req.user, user: req.user });
});

// Identity fields: changing any of these after verification sends the
// organisation back to 'pending' for re-review (a verified badge must always
// refer to the identity that was checked). Suspended organisations stay
// suspended — editing identity is not a way around a suspension.
const IDENTITY_FIELDS = ['name', 'type', 'registrationNumber', 'proofLink'];
const EDITABLE_FIELDS = [
  'name', 'type', 'description', 'website', 'city', 'area',
  'contactEmail', 'logoUrl', 'registrationNumber', 'proofLink',
];

// PUT /api/organisations/me
const updateMe = asyncHandler(async (req, res) => {
  if (!req.user.organisation) req.user.organisation = { name: req.user.name };
  const org = req.user.organisation;
  // Accept flat profile fields or a nested { organisation: {...} } body.
  const src = { ...req.body, ...(req.body.organisation || {}) };
  const before = {};
  for (const f of IDENTITY_FIELDS) before[f] = org[f] || '';
  for (const f of EDITABLE_FIELDS) {
    if (src[f] !== undefined) org[f] = src[f];
  }
  if (src.name !== undefined) {
    // Keep the account display name in sync with the organisation name.
    req.user.name = src.name;
  }
  const identityChanged = IDENTITY_FIELDS.some((f) => String(before[f]) !== String(org[f] || ''));
  let verificationReset = false;
  if (identityChanged && ['verified', 'rejected'].includes(org.verificationStatus)) {
    org.verificationStatus = 'pending';
    org.verifiedAt = null;
    org.reviewNotes = '';
    verificationReset = true;
  }
  await req.user.save();
  res.json({
    success: true, user: req.user, organisation: req.user,
    verificationStatus: org.verificationStatus, verificationReset,
    message: verificationReset
      ? 'Identity details changed, so your organisation is pending re-verification'
      : 'Organisation profile updated',
  });
});

// POST /api/organisations/me/logo (multipart, field "logo")
const uploadLogo = asyncHandler(async (req, res) => {
  if (!req.file) throw new ApiError(400, 'Please choose an image to upload');
  if (!req.user.organisation) req.user.organisation = { name: req.user.name };
  const old = req.user.organisation.logoUrl;
  const url = await storage.saveImage(req.file, req.user._id, 'logos');
  req.user.organisation.logoUrl = url;
  req.user.avatarUrl = url;
  await req.user.save();
  if (old && old !== url) await storage.deleteImage(old);
  res.json({ success: true, message: 'Logo updated', logoUrl: url, user: req.user, organisation: req.user });
});

// GET /api/organisations/me/dashboard
const dashboard = asyncHandler(async (req, res) => {
  const orgId = req.user._id;
  const own = await Challenge.find({ organisation: orgId }).select('_id status teamMembers');
  const challengeIds = own.map((c) => c._id);
  const [applications, pendingApplications] = await Promise.all([
    ChallengeApplication.countDocuments({ challenge: { $in: challengeIds } }),
    ChallengeApplication.countDocuments({
      challenge: { $in: challengeIds }, status: { $in: ['applied', 'shortlisted'] },
    }),
  ]);
  const team = own.reduce(
    (sum, c) => sum + c.teamMembers.filter((m) => ['invited', 'active', 'completed'].includes(m.status)).length,
    0
  );
  const activeTeam = own.reduce(
    (sum, c) => sum + c.teamMembers.filter((m) => m.status === 'active').length, 0
  );
  const counts = {
    challenges: own.length,
    openChallenges: own.filter((c) => c.status === 'open').length,
    draftChallenges: own.filter((c) => c.status === 'draft').length,
    inProgressChallenges: own.filter((c) => c.status === 'in-progress').length,
    applications,
    pendingApplications,
    team,
    activeTeam,
    completed: own.filter((c) => c.status === 'completed').length,
    creditBalance: req.user.creditBalance,
  };
  const verificationStatus = req.user.organisation?.verificationStatus || 'pending';
  res.json({
    success: true,
    dashboard: { ...counts, verificationStatus, organisation: req.user },
    stats: counts,
    verificationStatus,
    organisation: req.user,
  });
});

module.exports = { listOrganisations, getOrganisation, getMe, updateMe, uploadLogo, dashboard };
