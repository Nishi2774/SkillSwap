import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { challengesApi, applicationsApi, portfolioApi, listFrom, resolveAvatar } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import StatusBadge from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';
import Skeleton from '../components/Skeleton';
import ReportDialog from '../components/ReportDialog';
import {
  CompensationBadge, OrgVerifiedBadge, ApplicationStatusBadge,
  orgProfileOf, orgUserOf, orgNameOf, formatDeadline, modeLabel, idOf,
} from '../components/ChallengeBadges';

export default function ChallengeDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const { toast } = useToast();
  const role = user?.role || 'student';
  const [challenge, setChallenge] = useState(null);
  const [error, setError] = useState('');
  const [myApplication, setMyApplication] = useState(null);
  const [portfolio, setPortfolio] = useState([]);
  const [applyForm, setApplyForm] = useState({ coverNote: '', skillsExplanation: '', availability: '' });
  const [selectedPortfolio, setSelectedPortfolio] = useState([]);
  const [termsChecked, setTermsChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState(null); // {targetType,targetId,targetLabel}

  const load = useCallback(async () => {
    try {
      const d = await challengesApi.get(id);
      setChallenge(d.challenge || d);
    } catch (err) { setError(err.message); }
  }, [id]);
  const loadMine = useCallback(async () => {
    if (role !== 'student') return;
    try {
      const d = await applicationsApi.mine();
      const mine = listFrom(d, 'applications', 'items')
        .find((a) => idOf(a.challenge) === String(id) && a.status !== 'withdrawn');
      setMyApplication(mine || null);
    } catch { /* application state is best-effort on this page */ }
  }, [id, role]);
  useEffect(() => { load(); loadMine(); }, [load, loadMine]);
  useEffect(() => {
    if (role !== 'student') return;
    portfolioApi.forUser(user._id)
      .then((d) => setPortfolio(listFrom(d, 'items', 'portfolio')))
      .catch(() => setPortfolio([]));
  }, [role, user._id]);

  if (error) return <main className="page"><p className="form-error">{error}</p><Link to="/challenges">← Back to challenges</Link></main>;
  if (!challenge) return <main className="page"><Skeleton rows={4} label="Loading challenge…" /></main>;

  const profile = orgProfileOf(challenge);
  const orgUser = orgUserOf(challenge);
  const orgId = idOf(orgUser);
  const isOwner = role === 'organisation' && orgId === String(user._id);
  const location = challenge.location || {};
  const myMember = challenge.teamMembers?.find((m) => idOf(m.student) === String(user._id));
  const termsAccepted = Boolean(myMember?.termsAcceptedAt || myApplication?.termsAcceptedAt);
  const accepted = myApplication?.status === 'accepted' || Boolean(myMember);
  const canApply = role === 'student' && challenge.status === 'open' && !myApplication && !myMember;

  const submitApplication = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const d = await challengesApi.apply(id, { ...applyForm, portfolioItems: selectedPortfolio });
      setMyApplication(d.application || { status: 'pending' });
      toast('Application sent to the organisation');
      loadMine();
    } catch (err) { toast(err.message, 'error'); }
    finally { setBusy(false); }
  };
  const acceptTerms = async () => {
    setBusy(true);
    try {
      await challengesApi.acceptTerms(id);
      toast('Terms accepted — welcome to the team workspace');
      await load(); loadMine();
    } catch (err) { toast(err.message, 'error'); }
    finally { setBusy(false); }
  };
  const togglePortfolio = (itemId) => setSelectedPortfolio((prev) =>
    prev.includes(itemId) ? prev.filter((x) => x !== itemId) : [...prev, itemId]);

  return (
    <main className="page">
      <Link to="/challenges">← Back to challenges</Link>
      <div className="page-head">
        <div>
          <h1>{challenge.title}</h1>
          <p className="muted">{challenge.category} · by {orgNameOf(challenge)}</p>
        </div>
        <div className="row-gap align-center wrap">
          <CompensationBadge compensation={challenge.compensation} />
          <StatusBadge status={challenge.status} />
        </div>
      </div>
      {challenge.compensation?.note && (
        <p className="muted"><strong>Compensation note:</strong> {challenge.compensation.note}</p>
      )}
      <div className="meta-row">
        <span>🗓️ {formatDeadline(challenge.deadline)}</span>
        <span>📍 {[modeLabel(location.mode), location.area, location.city].filter(Boolean).join(' · ') || 'Location TBC'}</span>
        {challenge.teamSize ? <span>👥 Team of {challenge.teamSize} ({challenge.teamMembers?.length || 0} joined)</span> : null}
        <span>{challenge.eligibility === 'pilot-college'
          ? `🎓 Pilot college only${challenge.pilotCollege ? `: ${challenge.pilotCollege}` : ''}`
          : 'Open to all students'}</span>
      </div>
      {challenge.requiredSkills?.length > 0 && (
        <div className="skill-tags section-gap">
          {challenge.requiredSkills.map((s) => <span className="skill-tag offer" key={s}>{s}</span>)}
        </div>
      )}

      <div className="profile-layout">
        <div>
          <section className="card section-gap">
            <h2>The problem</h2>
            <p>{challenge.problemDescription}</p>
            {challenge.deliverables?.length > 0 && (
              <>
                <h3>Deliverables</h3>
                <ul>{challenge.deliverables.map((d, i) => <li key={i}>{d}</li>)}</ul>
              </>
            )}
          </section>

          <section className="card section-gap">
            <h2>Certificate & terms</h2>
            {challenge.certificateOffered ? (
              <p>📜 Certificate offered, issued by <strong>{challenge.certificateIssuer || orgNameOf(challenge)}</strong>.</p>
            ) : <p className="muted">No certificate is offered for this challenge.</p>}
            <p className="disclaimer">
              Certificates are issued by the organisation, not SkillSwap — report misleading claims
              using the report buttons on this page.
            </p>
            {challenge.termsText && (
              <>
                <h3>Challenge terms</h3>
                <p className="terms-text">{challenge.termsText}</p>
              </>
            )}
          </section>

          {challenge.announcements?.length > 0 && (
            <section className="card section-gap">
              <h2>Announcements</h2>
              {challenge.announcements.map((a, i) => (
                <article className="review-row" key={a._id || i}>
                  <div>
                    <strong>{a.title}</strong>
                    <p className="small">{a.body}</p>
                    {a.createdAt && <p className="muted small">{new Date(a.createdAt).toLocaleDateString('en-IN')}</p>}
                  </div>
                </article>
              ))}
            </section>
          )}

          {challenge.teamMembers?.length > 0 && (
            <section className="card section-gap">
              <h2>Team</h2>
              <div className="member-list">
                {challenge.teamMembers.map((m, i) => (
                  <div className="row-gap align-center" key={idOf(m.student) || i}>
                    <Avatar user={typeof m.student === 'object' ? m.student : { name: 'Student' }} size={38} />
                    <div>
                      <strong>{m.student?.name || 'Student'}</strong>
                      <p className="muted small">{m.role || 'Team member'}{m.termsAcceptedAt ? ' · terms accepted' : ''}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {role === 'student' && accepted && !termsAccepted && (
            <section className="card terms-panel section-gap" aria-label="Accept challenge terms">
              <h2>🎉 You are accepted — accept the terms to start</h2>
              <p>
                Compensation: <CompensationBadge compensation={challenge.compensation} />
                {challenge.certificateOffered && <> · Certificate issued by {challenge.certificateIssuer || orgNameOf(challenge)}</>}
              </p>
              {challenge.termsText && <p className="terms-text">{challenge.termsText}</p>}
              <label className="checkbox-label">
                <input type="checkbox" checked={termsChecked}
                  onChange={(e) => setTermsChecked(e.target.checked)} />
                I have read and accept these terms, including the compensation stated above.
              </label>
              <button className="btn btn-primary" disabled={!termsChecked || busy} onClick={acceptTerms}>
                {busy ? 'Accepting…' : 'Accept terms & open workspace'}
              </button>
            </section>
          )}
          {termsAccepted && (
            <p className="form-success">
              ✓ Terms accepted. <Link to={`/challenges/${id}/workspace`}>Open the team workspace →</Link>
            </p>
          )}

          {myApplication && (
            <section className="card section-gap">
              <h2>Your application</h2>
              <p className="row-gap align-center wrap">
                <ApplicationStatusBadge status={myApplication.status} />
                <Link to="/my-applications">Track in My Applications</Link>
              </p>
              {myApplication.orgMessage && <p className="form-success">Organisation: {myApplication.orgMessage}</p>}
              {myApplication.status === 'rejected' && myApplication.rejectionReason && (
                <p className="form-error">Reason: {myApplication.rejectionReason}</p>
              )}
            </section>
          )}

          {canApply && (
            <form className="card auth-card plain-card section-gap" onSubmit={submitApplication}>
              <h2>Apply to this challenge</h2>
              <label>Cover note
                <textarea rows={3} required maxLength={1000} value={applyForm.coverNote}
                  onChange={(e) => setApplyForm({ ...applyForm, coverNote: e.target.value })}
                  placeholder="Why you, and why this challenge?" /></label>
              <label>How your skills fit
                <textarea rows={3} maxLength={1000} value={applyForm.skillsExplanation}
                  onChange={(e) => setApplyForm({ ...applyForm, skillsExplanation: e.target.value })}
                  placeholder={`The challenge needs: ${(challenge.requiredSkills || []).join(', ') || 'your skills'}`} /></label>
              <label>Availability
                <input maxLength={200} value={applyForm.availability}
                  onChange={(e) => setApplyForm({ ...applyForm, availability: e.target.value })}
                  placeholder="e.g. Weekday evenings + Saturdays, ~6 hrs/week" /></label>
              <fieldset>
                <legend>Attach portfolio work</legend>
                {portfolio.length === 0 ? (
                  <p className="muted small">
                    No portfolio items yet — add proof of skills on your <Link to="/profile">profile</Link> to strengthen applications.
                  </p>
                ) : portfolio.map((item) => (
                  <label className="checkbox-label portfolio-check" key={item._id}>
                    <input type="checkbox" checked={selectedPortfolio.includes(item._id)}
                      onChange={() => togglePortfolio(item._id)} />
                    {item.title}
                  </label>
                ))}
              </fieldset>
              <button className="btn btn-primary" disabled={busy}>
                {busy ? 'Sending…' : 'Send application'}
              </button>
            </form>
          )}
          {role === 'student' && challenge.status !== 'open' && !myApplication && (
            <div className="card section-gap">
              <EmptyState icon="🔒" title={`This challenge is ${challenge.status}`}
                message="Applications are not open right now. Browse other challenges instead."
                actionLabel="Browse challenges" actionTo="/challenges" />
            </div>
          )}
        </div>

        <aside>
          <section className="card section-gap">
            <div className="row-gap align-center wrap">
              {profile.logoUrl
                ? <img className="org-logo" src={resolveAvatar(profile.logoUrl)} alt={`${orgNameOf(challenge)} logo`} />
                : <Avatar user={{ name: orgNameOf(challenge) }} size={52} />}
              <div>
                <h3>{orgNameOf(challenge)}</h3>
                <OrgVerifiedBadge organisation={profile} />
              </div>
            </div>
            {profile.description && <p className="muted">{profile.description}</p>}
            <p className="small muted">
              {[profile.area, profile.city].filter(Boolean).join(', ')}
              {profile.contactEmail && <> · {profile.contactEmail}</>}
            </p>
            {profile.website && <p><a href={profile.website} target="_blank" rel="noreferrer">Website ↗</a></p>}
            <div className="row-gap wrap">
              {isOwner && <Link className="btn btn-primary btn-small" to="/organisation">Manage in dashboard</Link>}
              {(isOwner || termsAccepted) && challenge.status !== 'draft' && (
                <Link className="btn btn-ghost btn-small" to={`/challenges/${id}/workspace`}>Team workspace</Link>
              )}
              {role === 'admin' && <Link className="btn btn-primary btn-small" to="/admin">Moderate in Admin</Link>}
            </div>
          </section>
          {!isOwner && (
            <section className="card section-gap">
              <h3>Something look wrong?</h3>
              <p className="muted small">Reports go to SkillSwap admins and are reviewed against our trust rules.</p>
              <div className="row-gap wrap">
                <button className="btn btn-ghost btn-small"
                  onClick={() => setReport({ targetType: 'challenge', targetId: id, targetLabel: challenge.title })}>
                  🚩 Report challenge
                </button>
                {orgId && (
                  <button className="btn btn-ghost btn-small"
                    onClick={() => setReport({ targetType: 'organisation', targetId: orgId, targetLabel: orgNameOf(challenge) })}>
                    🚩 Report organisation
                  </button>
                )}
              </div>
            </section>
          )}
        </aside>
      </div>
      <ReportDialog open={Boolean(report)} {...(report || {})} onClose={() => setReport(null)} />
    </main>
  );
}
