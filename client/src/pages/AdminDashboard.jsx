import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi, listFrom } from '../services/api';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import EmptyState from '../components/EmptyState';
import Skeleton from '../components/Skeleton';
import StatusBadge from '../components/StatusBadge';
import ConfirmDialog from '../components/ConfirmDialog';
import {
  OrgVerifiedBadge, CompensationBadge, orgProfileOf, orgNameOf, idOf,
} from '../components/ChallengeBadges';

const METRIC_LABELS = [
  ['organisations', 'Organisations'], ['verifiedOrganisations', 'Verified organisations'],
  ['pendingOrganisations', 'Pending verification'], ['challenges', 'Challenges'],
  ['openChallenges', 'Open challenges'], ['applications', 'Applications'],
  ['teamsFormed', 'Teams formed'], ['verifiedCompletions', 'Verified completions'],
  ['reports', 'Reports'], ['reportsResolved', 'Reports resolved'],
  ['students', 'Students'], ['users', 'Users'],
];

export default function AdminDashboard() {
  const { toast } = useToast();
  const [metrics, setMetrics] = useState(null);
  const [orgs, setOrgs] = useState(null);
  const [orgStatus, setOrgStatus] = useState('pending');
  const [reports, setReports] = useState(null);
  const [reportStatus, setReportStatus] = useState('');
  const [challenges, setChallenges] = useState(null);
  const [notes, setNotes] = useState({}); // per-entity admin notes/reasons
  const [disputed, setDisputed] = useState(null); // null=loading, []=none visible
  const [disputeLookupFailed, setDisputeLookupFailed] = useState(false);
  const [resolveId, setResolveId] = useState('');
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);

  const loadOrgs = useCallback(async () => {
    try {
      const d = await adminApi.organisations(orgStatus);
      setOrgs(listFrom(d, 'organisations', 'items'));
    } catch (err) { toast(err.message, 'error'); setOrgs([]); }
  }, [orgStatus, toast]);
  const loadReports = useCallback(async () => {
    try {
      const d = await adminApi.reports(reportStatus);
      setReports(listFrom(d, 'reports', 'items'));
    } catch (err) { toast(err.message, 'error'); setReports([]); }
  }, [reportStatus, toast]);
  const loadRest = useCallback(async () => {
    const [m, c] = await Promise.allSettled([adminApi.metrics(), adminApi.challenges()]);
    if (m.status === 'fulfilled') setMetrics(m.value.metrics || m.value);
    else setMetrics({});
    if (c.status === 'fulfilled') setChallenges(listFrom(c.value, 'challenges', 'items'));
    else { toast(c.reason.message, 'error'); setChallenges([]); }
  }, [toast]);
  // Disputed-session queue from GET /api/admin/sessions?status=disputed,
  // with resolve-by-session-id kept as a fallback.
  const loadDisputed = useCallback(async () => {
    try {
      const d = await adminApi.disputedSessions();
      setDisputed(listFrom(d, 'sessions', 'items').filter((x) => x.status === 'disputed'));
      setDisputeLookupFailed(false);
    } catch {
      setDisputed([]);
      setDisputeLookupFailed(true);
    }
  }, []);
  useEffect(() => { loadDisputed(); }, [loadDisputed]);
  useEffect(() => { loadOrgs(); }, [loadOrgs]);
  useEffect(() => { loadReports(); }, [loadReports]);
  useEffect(() => { loadRest(); }, [loadRest]);

  const act = async (fn, success, reload) => {
    setBusy(true);
    try { await fn(); toast(success); reload?.(); }
    catch (err) { toast(err.message, 'error'); }
    finally { setBusy(false); }
  };
  const verify = (org, decision) => {
    const run = () => act(
      () => adminApi.verifyOrganisation(org._id, {
        decision, reviewNotes: notes[`org-${org._id}`]?.trim() || undefined,
      }),
      `Organisation ${decision}`, loadOrgs);
    if (decision === 'verified') run();
    else setConfirm({
      title: `${decision === 'rejected' ? 'Reject' : 'Suspend'} ${orgNameOf(org)}?`,
      message: decision === 'rejected'
        ? 'They will not be able to publish challenges until re-verified.'
        : 'Publishing is disabled immediately. Existing challenges may need moderation too.',
      label: decision === 'rejected' ? 'Reject organisation' : 'Suspend organisation',
      danger: true, action: run,
    });
  };
  const moderate = (challenge, action) => {
    const reason = notes[`challenge-${challenge._id}`]?.trim();
    if (['flag', 'remove'].includes(action) && !reason) {
      toast('Add a moderation reason first — it is shown in the audit trail', 'error');
      return;
    }
    const run = () => act(
      () => adminApi.moderateChallenge(challenge._id, { action, reason: reason || undefined }),
      `Challenge ${action === 'flag' ? 'flagged' : `${action}d`}`, loadRest);
    if (['remove', 'close'].includes(action)) {
      setConfirm({
        title: `${action === 'remove' ? 'Remove' : 'Close'} “${challenge.title}”?`,
        message: action === 'remove'
          ? 'The challenge will be hidden from students.'
          : 'Students will no longer be able to apply.',
        label: action === 'remove' ? 'Remove challenge' : 'Close challenge',
        danger: true, action: run,
      });
    } else run();
  };
  const resolveSession = (sessionId, outcome, label) => {
    if (!sessionId) { toast('Enter a session id first', 'error'); return; }
    setConfirm({
      title: outcome === 'release' ? 'Release credits to the teacher?' : 'Cancel this session?',
      message: outcome === 'release'
        ? `The frozen credits for ${label || `session ${sessionId}`} will be released to the teacher and the session marked completed.`
        : `Session ${label || sessionId} will be cancelled and no credits will move.`,
      label: outcome === 'release' ? 'Release credits' : 'Cancel session',
      danger: outcome === 'cancel',
      action: () => act(() => adminApi.resolveSession(sessionId, outcome),
        outcome === 'release' ? 'Credits released to teacher' : 'Session cancelled — no credits moved',
        () => { loadDisputed(); setResolveId(''); }),
    });
  };
  const resolveReport = (report, status) => act(
    () => adminApi.updateReport(report._id, {
      status, adminNotes: notes[`report-${report._id}`]?.trim() || undefined,
    }),
    `Report ${status}`, loadReports);

  const noteField = (key, placeholder) => (
    <label>{placeholder}
      <input value={notes[key] || ''} maxLength={500}
        onChange={(e) => setNotes({ ...notes, [key]: e.target.value })} />
    </label>
  );

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1>Admin dashboard</h1>
          <p className="muted">Resolve disputed exchange sessions, verify organisations, moderate challenges and resolve trust reports.</p>
        </div>
        <Link className="btn btn-ghost" to="/challenges">View challenges</Link>
      </div>

      <section className="stats-grid" aria-label="Platform metrics">
        {metrics === null ? <Skeleton rows={1} label="Loading metrics…" />
          : METRIC_LABELS.filter(([key]) => typeof metrics[key] === 'number')
            .map(([key, label]) => (
              <article className="card stat-card" key={key}>
                <strong>{metrics[key]}</strong><span className="muted small">{label}</span>
              </article>
            ))}
      </section>


      <section className="card section-gap">
        <h2>Disputed sessions queue</h2>
        <p className="muted small">
          When a learner disputes a session, its credits freeze. Release them to the
          teacher if the session happened, or cancel the session if it did not.
        </p>
        {disputed === null ? <Skeleton rows={2} label="Loading disputed sessions…" />
          : disputed.length === 0 ? (
            <EmptyState icon="🧊" title="No disputed sessions visible"
              message={disputeLookupFailed
                ? 'The disputed-session list could not be loaded for admins. Resolve a dispute by session id below (from a report or notification).'
                : 'No sessions are currently disputed. If a dispute was reported to you, resolve it by session id below.'} />
          ) : disputed.map((session) => {
            const reason = session.disputeReason || session.disputedReason || session.dispute?.reason;
            return (
              <article className="review-row admin-row" key={session._id}>
                <div className="grow">
                  <p className="row-gap align-center wrap">
                    <strong>{session.topic || 'Learning session'}</strong>
                    <StatusBadge status={session.status} />
                    <span className="muted small">
                      {session.teacher?.name || 'Teacher'} teaches {session.learner?.name || 'learner'}
                      {' · '}{session.durationHours}h · {session.durationHours} credit{session.durationHours === 1 ? '' : 's'} frozen
                      {session.scheduledAt ? ` · ${new Date(session.scheduledAt).toLocaleDateString('en-IN')}` : ''}
                    </span>
                  </p>
                  {reason && <p className="small">Dispute reason: “{reason}”</p>}
                  <p className="small muted">Session id: {session._id}</p>
                  <div className="row-gap wrap">
                    <button className="btn btn-primary btn-small" disabled={busy}
                      onClick={() => resolveSession(session._id, 'release', `“${session.topic || session._id}”`)}>
                      Release credits
                    </button>
                    <button className="btn btn-danger btn-small" disabled={busy}
                      onClick={() => resolveSession(session._id, 'cancel', `“${session.topic || session._id}”`)}>
                      Cancel session
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        <form
          className="task-form"
          onSubmit={(e) => e.preventDefault()}
        >
          <h4>Resolve by session id</h4>
          <label>Session id (from a report or notification)
            <input value={resolveId} onChange={(e) => setResolveId(e.target.value.trim())}
              placeholder="e.g. 507f1f77bcf86cd799439011" />
          </label>
          <div className="row-gap wrap">
            <button type="button" className="btn btn-primary btn-small" disabled={busy || !resolveId}
              onClick={() => resolveSession(resolveId, 'release')}>
              Release credits
            </button>
            <button type="button" className="btn btn-danger btn-small" disabled={busy || !resolveId}
              onClick={() => resolveSession(resolveId, 'cancel')}>
              Cancel session
            </button>
          </div>
        </form>
      </section>

      <section className="card section-gap">
        <div className="row-between wrap">
          <h2>Organisations & verification queue</h2>
          <label className="inline-select">Status
            <select value={orgStatus} onChange={(e) => setOrgStatus(e.target.value)}>
              <option value="pending">Pending review</option>
              <option value="verified">Verified</option>
              <option value="rejected">Rejected</option>
              <option value="suspended">Suspended</option>
              <option value="">All organisations</option>
            </select>
          </label>
        </div>
        {orgs === null ? <Skeleton rows={2} label="Loading organisations…" />
          : orgs.length === 0 ? (
            <EmptyState icon="🛡️" title="Nothing in this queue"
              message="Organisations with this verification status will appear here." />
          ) : orgs.map((org) => {
            const profile = orgProfileOf(org);
            return (
              <article className="review-row admin-row" key={org._id}>
                <Avatar user={{ name: orgNameOf(org), avatarUrl: org.avatarUrl }} size={44} />
                <div className="grow">
                  <p className="row-gap align-center wrap">
                    <strong>{orgNameOf(org)}</strong>
                    <OrgVerifiedBadge organisation={profile} />
                    <span className="muted small">
                      {[profile.type, profile.area, profile.city].filter(Boolean).join(' · ')}
                    </span>
                  </p>
                  {profile.description && <p className="small">{profile.description}</p>}
                  <p className="small muted">
                    {org.email && <>Account: {org.email} </>}
                    {profile.contactEmail && <>· Contact: {profile.contactEmail} </>}
                    {profile.registrationNumber && <>· Reg: {profile.registrationNumber} </>}
                    {profile.website && <>· <a href={profile.website} target="_blank" rel="noreferrer">Website ↗</a> </>}
                    {profile.proofLink && <>· <a href={profile.proofLink} target="_blank" rel="noreferrer">Proof ↗</a></>}
                  </p>
                  {profile.reviewNotes && <p className="small">Previous notes: {profile.reviewNotes}</p>}
                  {noteField(`org-${org._id}`, 'Review notes (shown to the organisation)')}
                  <div className="row-gap wrap">
                    <button className="btn btn-primary btn-small" disabled={busy}
                      onClick={() => verify(org, 'verified')}>Approve / verify</button>
                    <button className="btn btn-ghost btn-small" disabled={busy}
                      onClick={() => verify(org, 'rejected')}>Reject</button>
                    <button className="btn btn-danger btn-small" disabled={busy}
                      onClick={() => verify(org, 'suspended')}>Suspend</button>
                  </div>
                </div>
              </article>
            );
          })}
      </section>

      <section className="card section-gap">
        <div className="row-between wrap">
          <h2>Reports queue</h2>
          <label className="inline-select">Status
            <select value={reportStatus} onChange={(e) => setReportStatus(e.target.value)}>
              <option value="">All reports</option>
              <option value="open">Open</option>
              <option value="pending">Pending</option>
              <option value="resolved">Resolved</option>
              <option value="dismissed">Dismissed</option>
            </select>
          </label>
        </div>
        {reports === null ? <Skeleton rows={2} label="Loading reports…" />
          : reports.length === 0 ? (
            <EmptyState icon="🚩" title="No reports here"
              message="Student reports about organisations and challenges will appear here." />
          ) : reports.map((report) => (
            <article className="review-row admin-row" key={report._id}>
              <div className="grow">
                <p className="row-gap align-center wrap">
                  <strong>{report.reason}</strong>
                  <span className="badge">{report.targetType}</span>
                  {report.status && <StatusBadge status={report.status} />}
                  <span className="muted small">
                    {report.target?.title || report.target?.organisation?.name || report.target?.name
                      || `Target ${idOf(report.targetId || report.target)}`}
                    {report.reporter?.name ? ` · reported by ${report.reporter.name}` : ''}
                    {report.createdAt ? ` · ${new Date(report.createdAt).toLocaleDateString('en-IN')}` : ''}
                  </span>
                </p>
                {report.details && <p className="small">{report.details}</p>}
                {report.adminNotes && <p className="small muted">Admin notes: {report.adminNotes}</p>}
                {noteField(`report-${report._id}`, 'Admin notes')}
                <div className="row-gap wrap">
                  <button className="btn btn-primary btn-small" disabled={busy}
                    onClick={() => resolveReport(report, 'resolved')}>Resolve</button>
                  <button className="btn btn-ghost btn-small" disabled={busy}
                    onClick={() => resolveReport(report, 'dismissed')}>Dismiss</button>
                  {report.targetType === 'challenge' && idOf(report.targetId || report.target) && (
                    <Link className="btn btn-ghost btn-small"
                      to={`/challenges/${idOf(report.targetId || report.target)}`}>View challenge</Link>
                  )}
                </div>
              </div>
            </article>
          ))}
      </section>

      <section className="card section-gap">
        <h2>Challenge moderation</h2>
        {challenges === null ? <Skeleton rows={2} label="Loading challenges…" />
          : challenges.length === 0 ? (
            <EmptyState icon="🏢" title="No challenges yet"
              message="Published and draft challenges will appear here for moderation." />
          ) : challenges.map((c) => (
            <article className="review-row admin-row" key={c._id}>
              <div className="grow">
                <p className="row-gap align-center wrap">
                  <Link to={`/challenges/${c._id}`}><strong>{c.title}</strong></Link>
                  <StatusBadge status={c.status} />
                  <CompensationBadge compensation={c.compensation} />
                  <span className="muted small">{orgNameOf(c)}</span>
                  {c.moderation?.flagged && <span className="badge badge-pending">🚩 flagged</span>}
                  {c.moderation?.removed && <span className="badge badge-rejected">removed</span>}
                </p>
                {c.moderation?.reason && <p className="small muted">Moderation reason: {c.moderation.reason}</p>}
                {noteField(`challenge-${c._id}`, 'Moderation reason (required to flag/remove)')}
                <div className="row-gap wrap">
                  <button className="btn btn-ghost btn-small" disabled={busy}
                    onClick={() => moderate(c, 'flag')}>Flag</button>
                  <button className="btn btn-danger btn-small" disabled={busy}
                    onClick={() => moderate(c, 'remove')}>Remove</button>
                  <button className="btn btn-ghost btn-small" disabled={busy}
                    onClick={() => moderate(c, 'restore')}>Restore</button>
                  <button className="btn btn-ghost btn-small" disabled={busy}
                    onClick={() => moderate(c, 'close')}>Close</button>
                </div>
              </div>
            </article>
          ))}
      </section>

      <ConfirmDialog open={Boolean(confirm)} title={confirm?.title || ''} message={confirm?.message || ''}
        confirmLabel={confirm?.label || 'Confirm'} danger={Boolean(confirm?.danger)} busy={busy}
        onCancel={() => setConfirm(null)}
        onConfirm={() => { const c = confirm; setConfirm(null); c?.action(); }} />
    </main>
  );
}
