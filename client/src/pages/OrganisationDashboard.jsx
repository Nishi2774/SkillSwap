import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  organisationsApi, challengesApi, applicationsApi, ORG_TYPES, CATEGORIES,
  listFrom, resolveAvatar,
} from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import EmptyState from '../components/EmptyState';
import Skeleton from '../components/Skeleton';
import ConfirmDialog from '../components/ConfirmDialog';
import ChallengeCard from '../components/ChallengeCard';
import StarRating from '../components/StarRating';
import {
  VerificationBanner, ApplicationStatusBadge, orgProfileOf, idOf,
} from '../components/ChallengeBadges';

const blankChallenge = {
  title: '', problemDescription: '', requiredSkills: '', category: 'Programming',
  deadline: '', deliverables: '', teamSize: 3, city: 'Pune', area: '', mode: 'hybrid',
  eligibility: 'all', pilotCollege: '', compensationType: 'unpaid', amount: '',
  credits: '', compensationNote: '', certificateOffered: false, certificateIssuer: '',
  termsText: '',
};
const challengeToForm = (c) => ({
  title: c.title || '', problemDescription: c.problemDescription || '',
  requiredSkills: (c.requiredSkills || []).join(', '), category: c.category || 'Programming',
  deadline: c.deadline ? String(c.deadline).slice(0, 10) : '',
  deliverables: (c.deliverables || []).join('\n'), teamSize: c.teamSize || 3,
  city: c.location?.city || 'Pune', area: c.location?.area || '', mode: c.location?.mode || 'hybrid',
  eligibility: c.eligibility || 'all', pilotCollege: c.pilotCollege || '',
  compensationType: c.compensation?.type || 'unpaid', amount: c.compensation?.amount ?? '',
  credits: c.compensation?.credits ?? '', compensationNote: c.compensation?.note || '',
  certificateOffered: Boolean(c.certificateOffered), certificateIssuer: c.certificateIssuer || '',
  termsText: c.termsText || '',
});
const formToPayload = (f) => ({
  title: f.title.trim(),
  problemDescription: f.problemDescription.trim(),
  requiredSkills: f.requiredSkills.split(',').map((s) => s.trim()).filter(Boolean),
  category: f.category,
  deadline: f.deadline || undefined,
  deliverables: f.deliverables.split('\n').map((s) => s.trim()).filter(Boolean),
  teamSize: Number(f.teamSize) || 1,
  location: { city: f.city.trim(), area: f.area.trim(), mode: f.mode },
  eligibility: f.eligibility,
  pilotCollege: f.eligibility === 'pilot-college' ? f.pilotCollege.trim() : undefined,
  compensation: {
    type: f.compensationType,
    amount: f.compensationType === 'paid' ? Number(f.amount) || 0 : undefined,
    credits: f.compensationType === 'credit-based' ? Number(f.credits) || 0 : undefined,
    note: f.compensationNote.trim() || undefined,
  },
  certificateOffered: f.certificateOffered,
  certificateIssuer: f.certificateOffered ? f.certificateIssuer.trim() : undefined,
  termsText: f.termsText.trim(),
});

export default function OrganisationDashboard() {
  const { user, setUser, refreshUser } = useAuth();
  const { toast } = useToast();
  const logoRef = useRef(null);
  const [profile, setProfile] = useState(() => orgProfileOf(user));
  const [stats, setStats] = useState({});
  const [challenges, setChallenges] = useState(null);
  const [profileForm, setProfileForm] = useState(null);
  const [editing, setEditing] = useState(null); // null | 'new' | challengeId
  const [challengeForm, setChallengeForm] = useState(blankChallenge);
  const [applicantsFor, setApplicantsFor] = useState(null);
  const [applicants, setApplicants] = useState([]);
  const [orgMessages, setOrgMessages] = useState({});
  const [rejecting, setRejecting] = useState(null); // application
  const [rejectForm, setRejectForm] = useState({ rejectionReason: '', orgMessage: '' });
  const [completing, setCompleting] = useState(null); // challenge
  const [reviews, setReviews] = useState({});
  const [confirm, setConfirm] = useState(null); // {title,message,label,danger,action}
  const [busy, setBusy] = useState(false);

  const verified = profile.verificationStatus === 'verified';

  const loadChallenges = useCallback(async () => {
    try {
      const d = await challengesApi.mine();
      setChallenges(listFrom(d, 'challenges', 'items'));
    } catch (err) { toast(err.message, 'error'); setChallenges([]); }
  }, [toast]);
  const loadDashboard = useCallback(async () => {
    try {
      const d = await organisationsApi.dashboard();
      const dash = d.dashboard || d;
      const org = orgProfileOf(dash.organisation ? { organisation: dash.organisation } : dash);
      if (org && Object.keys(org).length) setProfile(org);
      setStats(dash.stats || dash.metrics || {});
      if (Array.isArray(dash.challenges)) {
        setChallenges((prev) => prev ?? dash.challenges);
      }
    } catch { /* dashboard extras are best-effort; profile comes from auth user */ }
  }, []);
  useEffect(() => { loadDashboard(); loadChallenges(); }, [loadDashboard, loadChallenges]);
  useEffect(() => {
    setProfileForm({
      name: profile.name || '', type: profile.type || 'small-business',
      description: profile.description || '', website: profile.website || '',
      city: profile.city || 'Pune', area: profile.area || '',
      contactEmail: profile.contactEmail || '',
      registrationNumber: profile.registrationNumber || '', proofLink: profile.proofLink || '',
    });
  }, [profile.name, profile.type, profile.description, profile.website, profile.city,
    profile.area, profile.contactEmail, profile.registrationNumber, profile.proofLink]);

  const act = async (fn, success) => {
    setBusy(true);
    try { await fn(); toast(success); await loadChallenges(); loadDashboard(); }
    catch (err) { toast(err.message, 'error'); }
    finally { setBusy(false); }
  };

  const saveProfile = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const d = await organisationsApi.updateMe(profileForm);
      const updated = orgProfileOf(d.organisation ? { organisation: d.organisation } : (d.user || d));
      if (updated && Object.keys(updated).length) setProfile(updated);
      if (d.user) setUser(d.user); else refreshUser().catch(() => {});
      toast('Organisation profile saved');
    } catch (err) { toast(err.message, 'error'); }
    finally { setBusy(false); }
  };
  const uploadLogo = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      toast('Logo must be a PNG, JPG or WebP image', 'error'); return;
    }
    if (file.size > 2 * 1024 * 1024) { toast('Logo must be 2MB or smaller', 'error'); return; }
    setBusy(true);
    try {
      const d = await organisationsApi.uploadLogo(file);
      const updated = orgProfileOf(d.organisation ? { organisation: d.organisation } : (d.user || d));
      if (updated?.logoUrl) setProfile((p) => ({ ...p, logoUrl: updated.logoUrl }));
      if (d.logoUrl) setProfile((p) => ({ ...p, logoUrl: d.logoUrl }));
      refreshUser().catch(() => {});
      toast('Logo updated');
    } catch (err) { toast(err.message, 'error'); }
    finally { setBusy(false); }
  };

  const saveChallenge = async (e) => {
    e.preventDefault();
    const payload = formToPayload(challengeForm);
    if (payload.compensation.type === 'paid' && !(payload.compensation.amount > 0)) {
      toast('Paid challenges must state an amount in ₹', 'error'); return;
    }
    if (payload.compensation.type === 'credit-based' && !(payload.compensation.credits > 0)) {
      toast('Credit-based challenges must state how many skill credits', 'error'); return;
    }
    if (payload.certificateOffered && !payload.certificateIssuer) {
      toast('Name who issues the certificate', 'error'); return;
    }
    await act(async () => {
      if (editing === 'new') await challengesApi.create(payload);
      else await challengesApi.update(editing, payload);
      setEditing(null);
    }, editing === 'new' ? 'Challenge saved as draft — publish when ready' : 'Challenge updated');
  };

  const openApplicants = async (challenge) => {
    if (applicantsFor === challenge._id) { setApplicantsFor(null); return; }
    setApplicantsFor(challenge._id); setApplicants([]);
    try {
      const d = await challengesApi.applications(challenge._id);
      setApplicants(listFrom(d, 'applications', 'items'));
    } catch (err) { toast(err.message, 'error'); }
  };
  const decide = async (app, status, extra = {}) => {
    setBusy(true);
    try {
      await applicationsApi.setStatus(app._id, {
        status, orgMessage: orgMessages[app._id]?.trim() || undefined, ...extra,
      });
      toast({ shortlisted: 'Applicant shortlisted', accepted: 'Applicant accepted — they must accept the terms to join the workspace', rejected: 'Applicant rejected with your reason' }[status]);
      const d = await challengesApi.applications(applicantsFor);
      setApplicants(listFrom(d, 'applications', 'items'));
      loadChallenges();
    } catch (err) { toast(err.message, 'error'); }
    finally { setBusy(false); }
  };

  const openComplete = (challenge) => {
    setCompleting(challenge);
    const initial = {};
    (challenge.teamMembers || []).forEach((m) => {
      initial[idOf(m.student)] = { rating: 0, feedback: '', role: m.role || '', skills: '' };
    });
    setReviews(initial);
  };
  const submitComplete = (e) => {
    e.preventDefault();
    const members = completing.teamMembers || [];
    const payloadReviews = members.map((m) => {
      const r = reviews[idOf(m.student)] || {};
      return {
        student: idOf(m.student), rating: r.rating, feedback: (r.feedback || '').trim(),
        role: (r.role || '').trim(),
        skills: (r.skills || '').split(',').map((s) => s.trim()).filter(Boolean),
      };
    });
    if (payloadReviews.some((r) => !r.rating || !r.feedback)) {
      toast('Every team member needs a rating and feedback to complete the challenge', 'error');
      return;
    }
    setConfirm({
      title: 'Complete this challenge?',
      message: 'Verified completions will be added to each student\'s profile with your rating and feedback.',
      label: 'Complete challenge',
      action: () => act(async () => {
        await challengesApi.complete(completing._id, { reviews: payloadReviews });
        setCompleting(null);
      }, 'Challenge completed — verified work added to student profiles'),
    });
  };

  const setP = (f) => (e) => setProfileForm({ ...profileForm, [f]: e.target.value });
  const setC = (f) => (e) => setChallengeForm({
    ...challengeForm,
    [f]: e.target.type === 'checkbox' ? e.target.checked : e.target.value,
  });
  const statCards = [
    ['Challenges', stats.challenges ?? challenges?.length ?? 0],
    ['Open now', stats.openChallenges ?? challenges?.filter((c) => c.status === 'open').length ?? 0],
    ['Applications received', stats.applications ?? stats.applicationsReceived ?? '—'],
    ['Team members', stats.teamMembers ?? challenges?.reduce((n, c) => n + (c.teamMembers?.length || 0), 0) ?? 0],
    ['Completed', stats.completedChallenges ?? challenges?.filter((c) => c.status === 'completed').length ?? 0],
  ];

  return (
    <main className="page">
      <div className="page-head">
        <div className="row-gap align-center wrap">
          {profile.logoUrl
            ? <img className="org-logo large" src={resolveAvatar(profile.logoUrl)} alt="Organisation logo" />
            : <Avatar user={{ name: profile.name || user.name }} size={56} />}
          <div>
            <h1>{profile.name || 'Organisation dashboard'}</h1>
            <p className="muted">{[profile.area, profile.city].filter(Boolean).join(', ') || 'Organisation'} · post challenges, pick teams, verify completed work.</p>
          </div>
        </div>
        <button className="btn btn-primary" onClick={() => { setChallengeForm(blankChallenge); setEditing('new'); }}>
          + New challenge
        </button>
      </div>

      <VerificationBanner organisation={profile} />

      <section className="stats-grid" aria-label="Organisation statistics">
        {statCards.map(([label, value]) => (
          <article className="card stat-card" key={label}>
            <strong>{value}</strong><span className="muted small">{label}</span>
          </article>
        ))}
      </section>

      {editing && (
        <form className="card auth-card plain-card section-gap" onSubmit={saveChallenge}>
          <h2>{editing === 'new' ? 'Create challenge' : 'Edit challenge'}</h2>
          <p className="muted small">
            Compensation and terms are shown to students before they apply — be exact.
            {editing === 'new' && ' New challenges start as drafts.'}
          </p>
          <label>Title<input required maxLength={160} value={challengeForm.title} onChange={setC('title')}
            placeholder="e.g. Build an online ordering page for our bakery" /></label>
          <label>Problem description
            <textarea required rows={4} maxLength={3000} value={challengeForm.problemDescription}
              onChange={setC('problemDescription')} placeholder="The real problem, context, and what success looks like" /></label>
          <div className="form-grid">
            <label>Required skills (comma separated)
              <input value={challengeForm.requiredSkills} onChange={setC('requiredSkills')} placeholder="React, UI Design" /></label>
            <label>Category
              <select value={challengeForm.category} onChange={setC('category')}>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select></label>
            <label>Deadline<input type="date" value={challengeForm.deadline} onChange={setC('deadline')} /></label>
            <label>Team size<input type="number" min="1" max="20" value={challengeForm.teamSize} onChange={setC('teamSize')} /></label>
          </div>
          <label>Deliverables (one per line)
            <textarea rows={3} value={challengeForm.deliverables} onChange={setC('deliverables')}
              placeholder={'Working ordering page\nMenu management screen\nHandover notes'} /></label>
          <div className="form-grid">
            <label>Mode
              <select value={challengeForm.mode} onChange={setC('mode')}>
                <option value="remote">Remote</option>
                <option value="on-site">On-site</option>
                <option value="hybrid">Hybrid</option>
              </select></label>
            <label>City<input value={challengeForm.city} onChange={setC('city')} /></label>
            <label>Area<input value={challengeForm.area} onChange={setC('area')} /></label>
            <label>Eligibility
              <select value={challengeForm.eligibility} onChange={setC('eligibility')}>
                <option value="all">Open to all students</option>
                <option value="pilot-college">Pilot college only</option>
              </select></label>
            {challengeForm.eligibility === 'pilot-college' && (
              <label>Pilot college<input required value={challengeForm.pilotCollege} onChange={setC('pilotCollege')}
                placeholder="College name" /></label>
            )}
          </div>
          <fieldset>
            <legend>Compensation (shown prominently to students)</legend>
            <div className="form-grid">
              <label>Type
                <select value={challengeForm.compensationType} onChange={setC('compensationType')}>
                  <option value="paid">Paid (₹)</option>
                  <option value="credit-based">Skill credits</option>
                  <option value="unpaid">Unpaid · volunteer/learning</option>
                </select></label>
              {challengeForm.compensationType === 'paid' && (
                <label>Amount (₹)<input type="number" min="1" required value={challengeForm.amount}
                  onChange={setC('amount')} placeholder="e.g. 5000" /></label>
              )}
              {challengeForm.compensationType === 'credit-based' && (
                <label>Skill credits<input type="number" min="1" required value={challengeForm.credits}
                  onChange={setC('credits')} placeholder="e.g. 10" /></label>
              )}
              <label>Compensation note
                <input value={challengeForm.compensationNote} onChange={setC('compensationNote')}
                  placeholder="e.g. Paid on completion via UPI" /></label>
            </div>
          </fieldset>
          <label className="checkbox-label">
            <input type="checkbox" checked={challengeForm.certificateOffered} onChange={setC('certificateOffered')} />
            Certificate offered on completion
          </label>
          {challengeForm.certificateOffered && (
            <label>Certificate issuer
              <input required value={challengeForm.certificateIssuer} onChange={setC('certificateIssuer')}
                placeholder="Who issues it? (your organisation name)" />
              <span className="muted small">Certificates are issued by your organisation, not SkillSwap. Misleading claims can be reported and moderated.</span>
            </label>
          )}
          <label>Terms students accept before starting
            <textarea rows={3} maxLength={3000} value={challengeForm.termsText} onChange={setC('termsText')}
              placeholder="Hours expected, ownership of work, payment timing, confidentiality…" /></label>
          <div className="row-gap wrap">
            <button className="btn btn-primary" disabled={busy}>
              {busy ? 'Saving…' : editing === 'new' ? 'Save draft' : 'Save changes'}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setEditing(null)}>Cancel</button>
          </div>
        </form>
      )}

      <h2>My challenges</h2>
      {challenges === null ? <Skeleton rows={3} label="Loading your challenges…" />
        : challenges.length === 0 ? (
          <div className="card">
            <EmptyState icon="🏢" title="No challenges yet"
              message={verified
                ? 'Create your first challenge and publish it for student teams.'
                : 'You can draft challenges now; publishing unlocks after verification.'}
              actionLabel="Create a challenge"
              onAction={() => { setChallengeForm(blankChallenge); setEditing('new'); }} />
          </div>
        ) : (
          <div className="card-grid">
            {challenges.map((c) => (
              <ChallengeCard key={c._id} challenge={c} footer={(
                <div className="challenge-actions">
                  <div className="row-gap wrap">
                    <Link className="btn btn-ghost btn-small" to={`/challenges/${c._id}`}>View</Link>
                    <button className="btn btn-ghost btn-small"
                      onClick={() => { setChallengeForm(challengeToForm(c)); setEditing(c._id); }}>Edit</button>
                    {c.status === 'draft' && (
                      <button className="btn btn-primary btn-small" disabled={!verified || busy}
                        title={verified ? 'Publish for students' : 'Publishing unlocks once your organisation is verified'}
                        onClick={() => act(() => challengesApi.publish(c._id), 'Challenge published — students can now apply')}>
                        Publish
                      </button>
                    )}
                    {['open', 'in-progress'].includes(c.status) && (
                      <button className="btn btn-ghost btn-small" disabled={busy}
                        onClick={() => setConfirm({
                          title: 'Close this challenge?',
                          message: 'Students will no longer be able to apply. Existing team work stays in the workspace.',
                          label: 'Close challenge', danger: true,
                          action: () => act(() => challengesApi.close(c._id), 'Challenge closed'),
                        })}>Close</button>
                    )}
                    <button className="btn btn-ghost btn-small" onClick={() => openApplicants(c)}>
                      {applicantsFor === c._id ? 'Hide applicants' : 'Applicants'}
                    </button>
                    {c.status !== 'draft' && (
                      <Link className="btn btn-ghost btn-small" to={`/challenges/${c._id}/workspace`}>Workspace</Link>
                    )}
                    {['open', 'closed', 'in-progress'].includes(c.status) && (c.teamMembers?.length > 0) && (
                      <button className="btn btn-primary btn-small" onClick={() => openComplete(c)}>
                        Complete challenge
                      </button>
                    )}
                  </div>
                  {c.status === 'draft' && !verified && (
                    <p className="muted small">Publishing is disabled until your organisation is verified.</p>
                  )}
                </div>
              )} />
            ))}
          </div>
        )}

      {applicantsFor && (
        <section className="card section-gap">
          <h2>Applicants</h2>
          {applicants.length === 0 ? (
            <EmptyState icon="📨" title="No applicants yet"
              message="Applications will appear here once students apply to the published challenge." />
          ) : applicants.map((app) => (
            <article className="review-row applicant-row" key={app._id}>
              <Avatar user={typeof app.student === 'object' ? app.student : { name: 'Student' }} size={44} />
              <div className="grow">
                <p className="row-gap align-center wrap">
                  <strong>{app.student?.name || 'Student'}</strong>
                  {app.student?.college && <span className="muted small">{app.student.college}</span>}
                  <ApplicationStatusBadge status={app.status} />
                  {app.student?._id && <Link to={`/students/${app.student._id}`}>View profile</Link>}
                </p>
                {app.coverNote && <p className="small">{app.coverNote}</p>}
                {app.skillsExplanation && <p className="small"><strong>Skills fit:</strong> {app.skillsExplanation}</p>}
                {app.availability && <p className="small muted">Availability: {app.availability}</p>}
                {app.portfolioItems?.length > 0 && (
                  <p className="small">
                    Portfolio:{' '}
                    {app.portfolioItems.map((item, i) => (
                      <span key={idOf(item) || i}>
                        {typeof item === 'object'
                          ? (item.link
                            ? <a href={item.link} target="_blank" rel="noreferrer">{item.title || 'Work'} ↗</a>
                            : item.title || 'Portfolio item')
                          : 'Portfolio item'}
                        {i < app.portfolioItems.length - 1 ? ' · ' : ''}
                      </span>
                    ))}
                  </p>
                )}
                {['pending', 'shortlisted'].includes(app.status) && (
                  <>
                    <label>Message to applicant (optional)
                      <input value={orgMessages[app._id] || ''} maxLength={500}
                        onChange={(e) => setOrgMessages({ ...orgMessages, [app._id]: e.target.value })}
                        placeholder="Sent with your decision" /></label>
                    <div className="row-gap wrap">
                      {app.status === 'pending' && (
                        <button className="btn btn-ghost btn-small" disabled={busy}
                          onClick={() => decide(app, 'shortlisted')}>Shortlist</button>
                      )}
                      <button className="btn btn-primary btn-small" disabled={busy}
                        onClick={() => decide(app, 'accepted')}>Accept</button>
                      <button className="btn btn-ghost btn-small" disabled={busy}
                        onClick={() => { setRejecting(app); setRejectForm({ rejectionReason: '', orgMessage: orgMessages[app._id] || '' }); }}>
                        Reject
                      </button>
                    </div>
                  </>
                )}
              </div>
            </article>
          ))}
        </section>
      )}

      {completing && (
        <form className="card auth-card plain-card section-gap" onSubmit={submitComplete}>
          <h2>Complete “{completing.title}”</h2>
          <p className="muted">
            Rate every team member. This creates their verified organisation completion —
            rating and feedback are required for each person.
          </p>
          {(completing.teamMembers || []).map((m) => {
            const sid = idOf(m.student);
            const r = reviews[sid] || { rating: 0, feedback: '', role: '', skills: '' };
            const setR = (patch) => setReviews({ ...reviews, [sid]: { ...r, ...patch } });
            return (
              <fieldset key={sid}>
                <legend>{m.student?.name || 'Student'}{m.termsAcceptedAt ? '' : ' (terms not accepted)'}</legend>
                <div className="row-gap align-center wrap">
                  <span className="small"><strong>Rating</strong></span>
                  <StarRating value={r.rating} onRate={(v) => setR({ rating: v })} />
                </div>
                <div className="form-grid">
                  <label>Role<input value={r.role} onChange={(e) => setR({ role: e.target.value })}
                    placeholder="e.g. Frontend developer" /></label>
                  <label>Skills demonstrated (comma separated)
                    <input value={r.skills} onChange={(e) => setR({ skills: e.target.value })}
                      placeholder="React, UI Design" /></label>
                </div>
                <label>Feedback
                  <textarea required rows={2} maxLength={1000} value={r.feedback}
                    onChange={(e) => setR({ feedback: e.target.value })}
                    placeholder="What did they deliver? This appears on their profile." /></label>
              </fieldset>
            );
          })}
          <div className="row-gap wrap">
            <button className="btn btn-primary" disabled={busy}>Complete & verify work</button>
            <button type="button" className="btn btn-ghost" onClick={() => setCompleting(null)}>Cancel</button>
          </div>
        </form>
      )}

      {profileForm && (
        <form className="card auth-card plain-card section-gap" onSubmit={saveProfile}>
          <h2>Organisation profile</h2>
          <div className="row-gap align-center wrap section-gap">
            {profile.logoUrl
              ? <img className="org-logo large" src={resolveAvatar(profile.logoUrl)} alt="Organisation logo" />
              : <Avatar user={{ name: profile.name || user.name }} size={64} />}
            <div>
              <input ref={logoRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={uploadLogo} />
              <button type="button" className="btn btn-ghost btn-small" disabled={busy}
                onClick={() => logoRef.current?.click()}>Upload logo</button>
              <p className="muted small">PNG, JPG or WebP · max 2MB</p>
            </div>
          </div>
          <div className="form-grid">
            <label>Organisation name<input required value={profileForm.name} onChange={setP('name')} /></label>
            <label>Type
              <select value={profileForm.type} onChange={setP('type')}>
                {ORG_TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select></label>
            <label>City<input value={profileForm.city} onChange={setP('city')} /></label>
            <label>Area<input value={profileForm.area} onChange={setP('area')} /></label>
            <label>Contact email<input type="email" value={profileForm.contactEmail} onChange={setP('contactEmail')} /></label>
            <label>Website<input value={profileForm.website} onChange={setP('website')} placeholder="https://…" /></label>
            <label>Registration number
              <input value={profileForm.registrationNumber} onChange={setP('registrationNumber')} /></label>
            <label>Proof link<input value={profileForm.proofLink} onChange={setP('proofLink')} /></label>
          </div>
          <label>About your organisation
            <textarea rows={3} maxLength={1000} value={profileForm.description} onChange={setP('description')} /></label>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button>
        </form>
      )}

      {rejecting && (
        <div className="dialog-backdrop" onClick={() => setRejecting(null)}>
          <form className="dialog card" role="alertdialog" aria-modal="true" aria-labelledby="reject-title"
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              if (!rejectForm.rejectionReason.trim()) {
                toast('A rejection reason is required so the student gets useful feedback', 'error');
                return;
              }
              const app = rejecting;
              setRejecting(null);
              decide(app, 'rejected', {
                rejectionReason: rejectForm.rejectionReason.trim(),
                orgMessage: rejectForm.orgMessage.trim() || undefined,
              });
            }}>
            <h3 id="reject-title">Reject {rejecting.student?.name || 'applicant'}?</h3>
            <label>Rejection reason (required, shown to the student)
              <textarea required rows={3} maxLength={500} value={rejectForm.rejectionReason}
                onChange={(e) => setRejectForm({ ...rejectForm, rejectionReason: e.target.value })}
                placeholder="e.g. We picked students with React experience for this round" /></label>
            <label>Message (optional)
              <input maxLength={500} value={rejectForm.orgMessage}
                onChange={(e) => setRejectForm({ ...rejectForm, orgMessage: e.target.value })} /></label>
            <div className="row-gap dialog-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setRejecting(null)}>Cancel</button>
              <button className="btn btn-danger" disabled={busy}>Reject applicant</button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog open={Boolean(confirm)} title={confirm?.title || ''} message={confirm?.message || ''}
        confirmLabel={confirm?.label || 'Confirm'} danger={Boolean(confirm?.danger)} busy={busy}
        onCancel={() => setConfirm(null)}
        onConfirm={() => { const c = confirm; setConfirm(null); c?.action(); }} />
    </main>
  );
}
