import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { communitiesApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import EmptyState from '../components/EmptyState';
import Skeleton from '../components/Skeleton';
import ConfirmDialog from '../components/ConfirmDialog';

export default function CommunityDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const { toast } = useToast();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [showEventForm, setShowEventForm] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [form, setForm] = useState({
    title: '', description: '', startsAt: '', mode: 'in-person', location: '', capacity: '',
  });

  const load = useCallback(() => {
    communitiesApi.get(id).then(setData).catch((err) => setError(err.message));
  }, [id]);
  useEffect(() => { load(); }, [load]);

  if (error) return <main className="page"><p className="form-error">{error}</p></main>;
  if (!data) return <main className="page"><Skeleton rows={4} label="Loading community…" /></main>;

  const { community, events } = data;
  const myMembership = community.members.find((m) => String(m.user?._id || m.user) === String(user._id));
  const isMember = Boolean(myMembership);
  const isAdmin = myMembership && ['owner', 'admin'].includes(myMembership.role);
  const isOwner = String(community.owner?._id || community.owner) === String(user._id);
  const upcoming = events.filter((e) => new Date(e.startsAt) >= new Date());
  const past = events.filter((e) => new Date(e.startsAt) < new Date());

  const act = async (fn, success) => {
    try { await fn(); toast(success); load(); }
    catch (err) { toast(err.message, 'error'); }
  };

  const createEvent = async (e) => {
    e.preventDefault();
    await act(() => communitiesApi.createEvent(id, {
      ...form,
      startsAt: new Date(form.startsAt).toISOString(),
      capacity: form.capacity ? Number(form.capacity) : 0,
    }), 'Event created — members have been notified');
    setShowEventForm(false);
    setForm({ title: '', description: '', startsAt: '', mode: 'in-person', location: '', capacity: '' });
  };

  const eventCard = (event) => {
    const attending = event.attendees.some((a) => String(a?._id || a) === String(user._id));
    const when = new Date(event.startsAt);
    return (
      <article className="card event-card" key={event._id}>
        <h3>{event.title}</h3>
        <p className="small">
          📅 {when.toLocaleDateString()} at {when.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
          {' '}· {event.mode}{event.location ? ` · ${event.location}` : ''}
        </p>
        {event.description && <p className="muted">{event.description}</p>}
        <p className="small muted">
          Organised by {event.organizer?.name} · {event.attendees.length} attending
          {event.capacity > 0 ? ` / ${event.capacity} spots` : ''}
        </p>
        {isMember && new Date(event.startsAt) >= new Date() && (
          <button className={`btn btn-small ${attending ? 'btn-ghost' : 'btn-primary'}`}
            onClick={() => act(
              () => communitiesApi.rsvp(id, event._id, !attending),
              attending ? 'RSVP removed' : 'You are attending — see you there'
            )}>
            {attending ? 'Cancel RSVP' : 'RSVP attending'}
          </button>
        )}
      </article>
    );
  };

  return (
    <main className="page">
      <Link to="/communities">← Back to communities</Link>
      <div className="page-head">
        <div>
          <h1>{community.name} {community.isVerified && <span className="badge badge-completed">✓ Verified</span>}</h1>
          <p className="muted">
            {community.institution || 'Student community'} · {community.type} · {community.members.length} members
          </p>
        </div>
        <div className="row-gap">
          {isAdmin && (
            <button className="btn btn-primary" onClick={() => setShowEventForm((v) => !v)}>
              {showEventForm ? 'Close form' : 'Organise event'}
            </button>
          )}
          {!isMember && (
            <button className="btn btn-primary"
              onClick={() => act(() => communitiesApi.join(id), `Welcome to ${community.name}`)}>
              Join community
            </button>
          )}
          {isMember && !isOwner && (
            <button className="btn btn-ghost" onClick={() => setConfirmLeave(true)}>Leave</button>
          )}
        </div>
      </div>
      {community.description && <p>{community.description}</p>}

      {showEventForm && (
        <form className="card auth-card" onSubmit={createEvent}>
          <h2>New skill-sharing event</h2>
          <label>Title<input required minLength={3} maxLength={140} value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="e.g. React + Design skill-share evening" /></label>
          <label>Description<textarea rows={3} maxLength={1000} value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
          <div className="form-grid">
            <label>Date & time<input required type="datetime-local" value={form.startsAt}
              onChange={(e) => setForm({ ...form, startsAt: e.target.value })} /></label>
            <label>Mode
              <select value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })}>
                <option value="in-person">In person</option>
                <option value="online">Online</option>
                <option value="hybrid">Hybrid</option>
              </select></label>
            <label>Location<input maxLength={200} value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              placeholder="Library hall / meeting link" /></label>
            <label>Capacity (blank = unlimited)
              <input type="number" min={0} max={1000} value={form.capacity}
                onChange={(e) => setForm({ ...form, capacity: e.target.value })} /></label>
          </div>
          <button className="btn btn-primary">Create event & notify members</button>
        </form>
      )}

      <section className="card">
        <h2>Members ({community.members.length})</h2>
        <div className="member-list">
          {community.members.map((m) => (
            <div className="row-gap align-center" key={String(m.user?._id || m.user)}>
              <Avatar user={m.user} size={38} />
              <div>
                <strong>{m.user?.name}</strong>
                <p className="muted small">{m.role}{m.user?.college ? ` · ${m.user.college}` : ''}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <h2>Upcoming events</h2>
      {upcoming.length === 0 ? (
        <EmptyState icon="🎉" title="No upcoming events"
          message={isAdmin ? 'Organise the first skill-sharing event for your members.' : 'Check back soon — admins post events here.'} />
      ) : <div className="card-grid">{upcoming.map(eventCard)}</div>}

      {past.length > 0 && (
        <>
          <h2>Past events</h2>
          <div className="card-grid">{past.map(eventCard)}</div>
        </>
      )}

      <ConfirmDialog open={confirmLeave} title={`Leave ${community.name}?`}
        message="You will stop receiving event notifications from this community."
        confirmLabel="Leave community" danger
        onCancel={() => setConfirmLeave(false)}
        onConfirm={() => {
          setConfirmLeave(false);
          act(() => communitiesApi.leave(id), 'You left the community');
        }} />
    </main>
  );
}
