import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { applicationsApi, listFrom } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import EmptyState from '../components/EmptyState';
import Skeleton from '../components/Skeleton';
import ConfirmDialog from '../components/ConfirmDialog';
import {
  ApplicationStatusBadge, CompensationBadge, orgNameOf, formatDeadline, idOf,
} from '../components/ChallengeBadges';

export default function MyApplications() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [confirmWithdraw, setConfirmWithdraw] = useState(null);
  const load = useCallback(() => {
    applicationsApi.mine()
      .then((d) => setItems(listFrom(d, 'applications', 'items')))
      .catch((err) => { setError(err.message); setItems([]); });
  }, []);
  useEffect(() => { load(); }, [load]);

  const withdraw = async () => {
    try {
      await applicationsApi.withdraw(confirmWithdraw._id);
      toast('Application withdrawn');
      setConfirmWithdraw(null);
      load();
    } catch (err) { toast(err.message, 'error'); }
  };

  if (items === null) return <main className="page"><Skeleton rows={3} label="Loading your applications…" /></main>;
  return (
    <main className="page narrow-page">
      <div className="page-head">
        <div>
          <h1>My applications</h1>
          <p className="muted">Track applications to organisation challenges (the optional Opportunities extension) and next steps.</p>
        </div>
        <Link className="btn btn-primary" to="/challenges">Browse challenges</Link>
      </div>
      {error && <p className="form-error">{error}</p>}
      {items.length === 0 ? (
        <div className="card">
          <EmptyState icon="📨" title="No applications yet"
            message="Apply to an organisation challenge and its status will be tracked here."
            actionLabel="Browse challenges" actionTo="/challenges" />
        </div>
      ) : items.map((app) => {
        const challenge = typeof app.challenge === 'object' ? app.challenge : null;
        const challengeId = idOf(app.challenge);
        const myMember = challenge?.teamMembers?.find(
          (m) => idOf(m.student) === String(user._id));
        const termsAccepted = Boolean(myMember?.termsAcceptedAt || app.termsAcceptedAt);
        return (
          <article className="card application-card" key={app._id}>
            <div className="row-between align-center wrap">
              <h3>
                {challenge
                  ? <Link to={`/challenges/${challengeId}`}>{challenge.title}</Link>
                  : 'Challenge application'}
              </h3>
              <ApplicationStatusBadge status={app.status} />
            </div>
            {challenge && (
              <p className="row-gap align-center wrap">
                <span className="muted small">{orgNameOf(challenge)}</span>
                <CompensationBadge compensation={challenge.compensation} />
                <span className="muted small">🗓️ {formatDeadline(challenge.deadline)}</span>
              </p>
            )}
            {app.coverNote && <p className="small"><strong>Your cover note:</strong> {app.coverNote}</p>}
            {app.orgMessage && <p className="form-success">Organisation: {app.orgMessage}</p>}
            {app.status === 'rejected' && app.rejectionReason && (
              <p className="form-error">Reason: {app.rejectionReason}</p>
            )}
            {app.status === 'accepted' && !termsAccepted && (
              <div className="banner" role="status">
                <span>🎉 You are accepted! Accept the challenge terms to unlock the team workspace.</span>
                <Link className="btn btn-primary btn-small" to={`/challenges/${challengeId}`}>Review & accept terms</Link>
              </div>
            )}
            {app.status === 'accepted' && termsAccepted && (
              <Link className="btn btn-primary" to={`/challenges/${challengeId}/workspace`}>Open team workspace</Link>
            )}
            <div className="row-gap wrap">
              {challenge && <Link className="btn btn-ghost btn-small" to={`/challenges/${challengeId}`}>View challenge</Link>}
              {['pending', 'shortlisted'].includes(app.status) && (
                <button className="btn btn-ghost btn-small" onClick={() => setConfirmWithdraw(app)}>
                  Withdraw application
                </button>
              )}
              {app.createdAt && (
                <span className="muted small">Applied {new Date(app.createdAt).toLocaleDateString('en-IN')}</span>
              )}
            </div>
          </article>
        );
      })}
      <ConfirmDialog open={Boolean(confirmWithdraw)} title="Withdraw this application?"
        message="The organisation will no longer consider you for this challenge. You may be able to re-apply while it is still open."
        confirmLabel="Withdraw" danger
        onCancel={() => setConfirmWithdraw(null)} onConfirm={withdraw} />
    </main>
  );
}
