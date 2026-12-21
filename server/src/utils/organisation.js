// Public view of an organisation account: hides verification internals
// (registration number, proof link, admin review notes) from non-owners.
const PUBLIC_ORG_FIELDS = [
  'name', 'type', 'description', 'website', 'city', 'area',
  'contactEmail', 'logoUrl', 'verificationStatus', 'verifiedAt',
];

const publicOrganisation = (user) => {
  if (!user) return null;
  const obj = user.toJSON ? user.toJSON() : { ...user };
  const org = obj.organisation || {};
  const safeOrg = {};
  for (const field of PUBLIC_ORG_FIELDS) safeOrg[field] = org[field] ?? '';
  if (safeOrg.verifiedAt === '') safeOrg.verifiedAt = null;
  return {
    _id: obj._id,
    name: obj.name,
    role: obj.role || 'organisation',
    avatarUrl: obj.avatarUrl || '',
    organisation: safeOrg,
    createdAt: obj.createdAt,
  };
};

// Sanitise the populated `organisation` on a challenge object (lean or doc).
const sanitiseChallengeOrg = (challenge) => {
  if (!challenge) return challenge;
  const obj = challenge.toJSON ? challenge.toJSON() : challenge;
  if (obj.organisation && typeof obj.organisation === 'object' && obj.organisation.organisation !== undefined) {
    obj.organisation = publicOrganisation(obj.organisation);
  }
  return obj;
};

const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

module.exports = { publicOrganisation, sanitiseChallengeOrg, escapeRegex, PUBLIC_ORG_FIELDS };
