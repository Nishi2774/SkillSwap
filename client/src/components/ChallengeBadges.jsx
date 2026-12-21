// Shared badges + normalisers for the organisation/challenge layer.
// Organisation data arrives in a few shapes depending on the endpoint:
// a populated user ({ _id, name, organisation: { ...profile } }), a bare
// profile ({ name, type, verificationStatus, ... }), or just an id.
export const idOf = (v) => String(v?._id || v?.id || v || '');

export function orgProfileOf(entity) {
  if (!entity || typeof entity !== 'object') return {};
  if (entity.organisation && typeof entity.organisation === 'object') {
    // challenge.organisation is a populated user; user.organisation is a profile
    if (entity.organisation.organisation) return entity.organisation.organisation;
    return entity.organisation;
  }
  return entity; // assume bare profile
}
export function orgUserOf(challenge) {
  const org = challenge?.organisation;
  return org && typeof org === 'object' ? org : null;
}
export const orgNameOf = (entity) =>
  orgProfileOf(entity)?.name || orgUserOf(entity)?.name || entity?.name || 'Organisation';

export function compensationLabel(compensation) {
  const c = compensation || {};
  if (c.type === 'paid') return `Paid ₹${Number(c.amount || 0).toLocaleString('en-IN')}`;
  if (c.type === 'credit-based') return `${c.credits ?? 0} skill credits`;
  return 'Unpaid · volunteer/learning';
}

// Compensation is deliberately the most prominent badge on a challenge:
// students must never have to hunt for whether work is paid.
export function CompensationBadge({ compensation }) {
  const type = compensation?.type || 'unpaid';
  return (
    <span className={`comp-badge comp-${type}`} title={compensation?.note || undefined}>
      {type === 'paid' ? '💰 ' : type === 'credit-based' ? '🪙 ' : '🤝 '}
      {compensationLabel(compensation)}
    </span>
  );
}

const VERIFICATION_LABELS = {
  verified: '✓ Verified organisation',
  pending: '⏳ Verification pending',
  rejected: '✕ Verification rejected',
  suspended: '⛔ Organisation suspended',
};
export function OrgVerifiedBadge({ organisation, status }) {
  const value = status || orgProfileOf(organisation)?.verificationStatus;
  if (!value || !VERIFICATION_LABELS[value]) return null;
  return (
    <span className={`org-badge org-badge-${value}`}
      title={value === 'verified'
        ? 'SkillSwap admins verified this organisation before it could publish challenges'
        : 'This organisation has not passed SkillSwap verification'}>
      {VERIFICATION_LABELS[value]}
    </span>
  );
}

const APPLICATION_LABELS = {
  pending: 'Pending review',
  shortlisted: 'Shortlisted',
  accepted: 'Accepted',
  rejected: 'Rejected',
  withdrawn: 'Withdrawn',
};
export function ApplicationStatusBadge({ status }) {
  if (!status) return null;
  return <span className={`badge badge-${status}`}>{APPLICATION_LABELS[status] || status}</span>;
}

// Verification state banner for the organisation dashboard (also unit-tested).
export function VerificationBanner({ organisation }) {
  const profile = orgProfileOf(organisation);
  const status = profile.verificationStatus || 'pending';
  const notes = profile.reviewNotes;
  const copy = {
    verified: ['banner-success', '✓ Your organisation is verified. You can publish challenges for students.'],
    pending: ['banner', '⏳ Verification pending — SkillSwap admins are reviewing your organisation. You can draft challenges now, but publishing unlocks once you are verified.'],
    rejected: ['banner-danger', '✕ Verification was rejected. Update your organisation profile (registration number / proof link help) and contact SkillSwap to be re-reviewed. You cannot publish challenges yet.'],
    suspended: ['banner-danger', '⛔ Your organisation is suspended. Publishing is disabled — contact SkillSwap admins about the reason below.'],
  }[status] || ['banner', `Verification status: ${status}`];
  return (
    <div className={`banner ${copy[0]}`} role="status">
      <span>
        {copy[1]}
        {notes && <span className="banner-notes"> Admin notes: {notes}</span>}
      </span>
    </div>
  );
}

export const formatDeadline = (deadline) => {
  if (!deadline) return 'No deadline set';
  const d = new Date(deadline);
  if (Number.isNaN(d.getTime())) return String(deadline);
  const days = Math.ceil((d - Date.now()) / 86400000);
  const when = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  if (days < 0) return `Deadline passed (${when})`;
  if (days === 0) return `Deadline today (${when})`;
  return `Deadline ${when} · ${days} day${days === 1 ? '' : 's'} left`;
};
export const modeLabel = (mode) =>
  ({ remote: 'Remote', 'on-site': 'On-site', hybrid: 'Hybrid' }[mode] || mode || '');
