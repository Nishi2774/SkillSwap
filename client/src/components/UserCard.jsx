import { useState } from 'react';
import SkillTag from './SkillTag';
import { requestsApi } from '../services/api';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';

const initials = (name) => name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();

export default function UserCard({ student }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [offeredSkill, setOfferedSkill] = useState(user.skillsOffered?.[0]?.name || '');
  const [wantedSkill, setWantedSkill] = useState(student.skillsOffered?.[0]?.name || '');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  const send = async (e) => {
    e.preventDefault();
    setSending(true);
    try {
      await requestsApi.create({ to: student._id, offeredSkill, wantedSkill, message });
      toast(`Request sent to ${student.name}`);
      setOpen(false);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <article className="card user-card">
      <div className="user-head">
        <div className="avatar" aria-hidden="true">{initials(student.name)}</div>
        <div>
          <h3>{student.name}</h3>
          <p className="muted">{student.college || 'Student'}</p>
        </div>
      </div>
      {student.bio && <p className="bio">{student.bio}</p>}
      <div className="skill-block">
        <span className="skill-label">Can teach</span>
        <div className="skill-row">
          {student.skillsOffered.length
            ? student.skillsOffered.map((s) => <SkillTag key={s.name} skill={s} tone="offer" />)
            : <span className="muted">Not listed yet</span>}
        </div>
      </div>
      <div className="skill-block">
        <span className="skill-label">Wants to learn</span>
        <div className="skill-row">
          {student.skillsWanted.length
            ? student.skillsWanted.map((s) => <SkillTag key={s.name} skill={s} tone="want" />)
            : <span className="muted">Not listed yet</span>}
        </div>
      </div>
      {!open ? (
        <button className="btn btn-primary btn-block" onClick={() => setOpen(true)}>Propose a swap</button>
      ) : (
        <form className="swap-form" onSubmit={send}>
          <label>I will teach
            <input value={offeredSkill} onChange={(e) => setOfferedSkill(e.target.value)} required placeholder="e.g. React" />
          </label>
          <label>I want to learn
            <input value={wantedSkill} onChange={(e) => setWantedSkill(e.target.value)} required placeholder="e.g. Guitar" />
          </label>
          <label>Message (optional)
            <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={2} maxLength={500} placeholder="Hi! Want to swap skills this weekend?" />
          </label>
          <div className="form-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
            <button className="btn btn-primary" disabled={sending}>{sending ? 'Sending…' : 'Send request'}</button>
          </div>
        </form>
      )}
    </article>
  );
}
