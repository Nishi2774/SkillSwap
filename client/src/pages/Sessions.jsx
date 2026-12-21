import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { mentorshipsApi, sessionsApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import SessionCard from '../components/SessionCard';
import StatusBadge from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';
import Skeleton from '../components/Skeleton';
import ConfirmDialog from '../components/ConfirmDialog';
import WalletSummary from '../components/WalletSummary';

// Mentorships + scheduled learning sessions + progress goals.
// Completing a session moves credits from learner to teacher (1 per hour).
export default function Sessions() {
  const { user, refreshUser } = useAuth();
  const { toast } = useToast();
  const [mentorships, setMentorships] = useState(null);
  const [sessions, setSessions] = useState(null);
  const [tab, setTab] = useState('upcoming');
  const [sessionForm, setSessionForm] = useState({});
  const [goalDraft, setGoalDraft] = useState({});
  const [confirm, setConfirm] = useState(null);

  const load = useCallback(async () => {
    try {
      const [m, s] = await Promise.all([mentorshipsApi.list(), sessionsApi.list()]);
      setMentorships(m.mentorships);
      setSessions(s.sessions);
    } catch (err) { toast(err.message, 'error'); }
  }, [toast]);
  useEffect(() => { load(); }, [load]);

  const act = async (fn, success) => {
    try { await fn(); toast(success); await load(); refreshUser().catch(() => {}); }
    catch (err) { toast(err.message, 'error'); }
  };

  const propose = (mentorship) => async (e) => {
    e.preventDefault();
    const f = sessionForm[mentorship._id] || {};
    if (!f.topic || !f.scheduledAt) { toast('Add a topic and a date/time', 'error'); return; }
    await act(() => sessionsApi.create({
      mentorship: mentorship._id,
      topic: f.topic,
      scheduledAt: new Date(f.scheduledAt).toISOString(),
      durationHours: Number(f.durationHours || 1),
      mode: f.mode || 'online',
      location: f.location || '',
    }), 'Session proposed — your partner needs to confirm');
    setSessionForm({ ...sessionForm, [mentorship._id]: {} });
  };

  const setField = (id, field) => (e) => setSessionForm({
    ...sessionForm, [id]: { ...(sessionForm[id] || {}), [field]: e.target.value },
  });

  const toggleGoal = (mentorship, index) => {
    const goals = mentorship.goals.map((g, i) => (i === index ? { text: g.text, done: !g.done } : { text: g.text, done: g.done }));
    act(() => mentorshipsApi.updateGoals(mentorship._id, goals), 'Progress updated');
  };
  const addGoal = (mentorship) => {
    const text = (goalDraft[mentorship._id] || '').trim();
    if (!text) return;
    const goals = [...mentorship.goals.map((g) => ({ text: g.text, done: g.done })), { text, done: false }];
    setGoalDraft({ ...goalDraft, [mentorship._id]: '' });
    act(() => mentorshipsApi.updateGoals(mentorship._id, goals), 'Goal added');
  };

  const upcoming = (sessions || []).filter(
    (s) => ['proposed', 'confirmed'].includes(s.status) && new Date(s.scheduledAt) >= new Date(Date.now() - 86400000)
  );
  const past = (sessions || []).filter((s) => !upcoming.includes(s));
  const shownSessions = tab === 'upcoming' ? upcoming : past;

  const sessionActions = (session) => {
    const proposedByMe = String(session.proposedBy?._id || session.proposedBy) === String(user._id);
    if (session.status === 'proposed') {
      return proposedByMe ? (
        <button className="btn btn-ghost btn-small"
          onClick={() => act(() => sessionsApi.updateStatus(session._id, 'cancelled'), 'Proposal withdrawn')}>
          Withdraw proposal
        </button>
      ) : (
        <>
          <button className="btn btn-primary btn-small"
            onClick={() => act(() => sessionsApi.updateStatus(session._id, 'confirmed'), 'Session confirmed')}>
            Confirm session
          </button>
          <button className="btn btn-ghost btn-small"
            onClick={() => act(() => sessionsApi.updateStatus(session._id, 'declined'), 'Session declined')}>
            Decline
          </button>
        </>
      );
    }
    if (session.status === 'confirmed') {
      return (
        <>
          <button className="btn btn-primary btn-small" onClick={() => setConfirm(session)}>
            Mark complete ({session.durationHours} credit{session.durationHours === 1 ? '' : 's'})
          </button>
          <button className="btn btn-ghost btn-small"
            onClick={() => act(() => sessionsApi.updateStatus(session._id, 'cancelled'), 'Session cancelled')}>
            Cancel
          </button>
          <Link className="btn btn-ghost btn-small" to="/chat">Chat</Link>
        </>
      );
    }
    return null;
  };

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1>Mentorship & sessions</h1>
          <p className="muted">Request a mentor from Explore, schedule sessions, track goals — credits move when a session completes.</p>
        </div>
        <Link className="btn btn-primary" to="/browse">Find a mentor</Link>
      </div>

      <WalletSummary balance={user.creditBalance} />

      <h2>Your mentorships</h2>
      {mentorships === null ? <Skeleton rows={3} label="Loading mentorships…" />
        : mentorships.length === 0 ? (
          <EmptyState icon="🧭" title="No mentorships yet"
            message="Find a student who teaches what you want to learn and request mentorship from their profile."
            actionLabel="Explore students" actionTo="/browse" />
        ) : mentorships.map((m) => {
          const iAmMentor = String(m.mentor?._id || m.mentor) === String(user._id);
          const partner = iAmMentor ? m.mentee : m.mentor;
          const goalsDone = m.goals.filter((g) => g.done).length;
          return (
            <section className="card mentorship-card" key={m._id}>
              <div className="row-between align-center wrap">
                <div className="row-gap align-center">
                  <Avatar user={partner} size={44} />
                  <div>
                    <strong>{m.skill}</strong> with {partner?.name}
                    <p className="muted small">
                      {iAmMentor ? 'You are the mentor' : 'You are learning'} ·
                      {' '}{m.completedSessions} sessions · {m.completedHours}h completed
                    </p>
                  </div>
                </div>
                <StatusBadge status={m.status} />
              </div>
              {m.message && <p className="small muted">“{m.message}”</p>}

              {m.status === 'pending' && iAmMentor && (
                <div className="row-gap">
                  <button className="btn btn-primary btn-small"
                    onClick={() => act(() => mentorshipsApi.updateStatus(m._id, 'active'), 'Mentorship accepted — chat and sessions unlocked')}>
                    Accept mentorship
                  </button>
                  <button className="btn btn-ghost btn-small"
                    onClick={() => act(() => mentorshipsApi.updateStatus(m._id, 'declined'), 'Mentorship declined')}>
                    Decline
                  </button>
                </div>
              )}
              {m.status === 'pending' && !iAmMentor && (
                <p className="small muted">Waiting for {partner?.name} to accept.</p>
              )}

              {m.goals.length > 0 && (
                <div className="goals">
                  <h4>Learning goals ({goalsDone}/{m.goals.length})</h4>
                  <div className="progress">
                    <span style={{ width: `${m.goals.length ? (goalsDone / m.goals.length) * 100 : 0}%` }} />
                  </div>
                  {m.goals.map((g, i) => (
                    <label className="checkbox-label goal-row" key={g._id || i}>
                      <input type="checkbox" checked={g.done} disabled={m.status !== 'active'}
                        onChange={() => toggleGoal(m, i)} />
                      <span className={g.done ? 'task-done' : ''}>{g.text}</span>
                    </label>
                  ))}
                </div>
              )}
              {m.status === 'active' && (
                <>
                  <div className="row-gap">
                    <input placeholder="Add a learning goal" maxLength={200}
                      value={goalDraft[m._id] || ''}
                      onChange={(e) => setGoalDraft({ ...goalDraft, [m._id]: e.target.value })} />
                    <button className="btn btn-ghost btn-small" onClick={() => addGoal(m)}>Add goal</button>
                    <Link className="btn btn-ghost btn-small" to="/chat">Chat with {partner?.name?.split(' ')[0]}</Link>
                  </div>
                  <form className="task-form" onSubmit={propose(m)}>
                    <h4>Propose a session</h4>
                    <div className="form-grid">
                      <label>Topic<input required maxLength={160}
                        value={(sessionForm[m._id] || {}).topic || ''} onChange={setField(m._id, 'topic')}
                        placeholder={`e.g. ${m.skill} basics`} /></label>
                      <label>Date & time<input required type="datetime-local"
                        value={(sessionForm[m._id] || {}).scheduledAt || ''} onChange={setField(m._id, 'scheduledAt')} /></label>
                      <label>Duration (credits)
                        <select value={(sessionForm[m._id] || {}).durationHours || '1'}
                          onChange={setField(m._id, 'durationHours')}>
                          {[0.5, 1, 1.5, 2, 2.5, 3, 4].map((h) => (
                            <option key={h} value={h}>{h}h = {h} credit{h === 1 ? '' : 's'}</option>
                          ))}
                        </select></label>
                      <label>Mode
                        <select value={(sessionForm[m._id] || {}).mode || 'online'} onChange={setField(m._id, 'mode')}>
                          <option value="online">Online</option>
                          <option value="in-person">In person</option>
                        </select></label>
                    </div>
                    <button className="btn btn-primary btn-small">Propose session</button>
                  </form>
                </>
              )}
            </section>
          );
        })}

      <h2>Sessions</h2>
      <div className="chip-row" role="tablist" aria-label="Session filter">
        <button className={`chip ${tab === 'upcoming' ? 'active' : ''}`} onClick={() => setTab('upcoming')}>
          Upcoming ({upcoming.length})
        </button>
        <button className={`chip ${tab === 'past' ? 'active' : ''}`} onClick={() => setTab('past')}>
          Past ({past.length})
        </button>
      </div>
      {sessions === null ? <Skeleton rows={2} label="Loading sessions…" />
        : shownSessions.length === 0 ? (
          <EmptyState icon="📅" title={tab === 'upcoming' ? 'No upcoming sessions' : 'No past sessions'}
            message={tab === 'upcoming'
              ? 'Propose a session inside an active mentorship above.'
              : 'Completed sessions and their credit transfers will appear here.'} />
        ) : (
          <div className="card-grid">
            {shownSessions.map((s) => (
              <SessionCard key={s._id} session={s} currentUserId={user._id}>
                {sessionActions(s)}
              </SessionCard>
            ))}
          </div>
        )}

      <ConfirmDialog open={Boolean(confirm)} title="Complete this session?"
        message={confirm
          ? `${confirm.durationHours} credit${confirm.durationHours === 1 ? '' : 's'} will move from the learner to the teacher. This cannot be undone.`
          : ''}
        confirmLabel="Complete & transfer credits"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          const session = confirm;
          setConfirm(null);
          act(() => sessionsApi.updateStatus(session._id, 'completed'),
            'Session complete — credits transferred');
        }} />
    </main>
  );
}
