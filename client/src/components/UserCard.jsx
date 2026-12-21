import { useState } from 'react';
import { Link } from 'react-router-dom';
import Avatar from './Avatar';
import SkillTag from './SkillTag';
import StarRating from './StarRating';
import VerifiedBadge from './VerifiedBadge';
import { requestsApi } from '../services/api';
import { useToast } from '../context/ToastContext';
import { useSocket } from '../context/SocketContext';

// Student card: avatar, match %, rating, verified swaps, skills, social links,
// and an inline propose-a-swap form.
export default function UserCard({ student, currentUser }) {
  const { toast } = useToast();
  const { onlineIds } = useSocket();
  const [open, setOpen] = useState(false);
  const [offeredSkill, setOfferedSkill] = useState(currentUser?.skillsOffered?.[0]?.name || '');
  const [wantedSkill, setWantedSkill] = useState(student.skillsOffered?.[0]?.name || '');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const online = student.isOnline || onlineIds.has(String(student._id));
  const social = student.socialLinks || {};

  const submit = async (e) => {
    e.preventDefault();
    setSending(true);
    try {
      await requestsApi.create({ to:student._id, offeredSkill, wantedSkill, message });
      toast(`Exchange request sent to ${student.name}`);
      setOpen(false);
    } catch (err) { toast(err.message, 'error'); }
    finally { setSending(false); }
  };

  return (
    <article className="card user-card">
      <div className="user-card-head">
        <Avatar user={student} size={60} showOnline online={online} />
        <div className="user-card-title">
          <Link to={`/students/${student._id}`} className="user-name">{student.name}</Link>
          <p className="muted small">{student.college || 'Student'}{online ? ' · Online now' : ''}</p>
          <StarRating value={student.averageRating || 0} count={student.ratingCount || 0} />
        </div>
        {typeof student.matchPercentage === 'number' && (
          <span className={`match-badge ${student.matchPercentage >= 50 ? 'strong' : ''}`}
            title={student.matchReasons?.length ? student.matchReasons.join(' · ') : 'Skill match'}>
            {student.matchPercentage}% match
          </span>
        )}
      </div>
      {student.bio && <p className="user-bio">{student.bio}</p>}
      {student.experience && <p className="muted small">Experience: {student.experience}</p>}
      <div className="meta-row">
        <VerifiedBadge count={student.completedExchangesCount || 0} />
        <span>Profile {student.profileCompletion ?? 0}% complete</span>
        {student.portfolioCount > 0 && <span>🏆 {student.portfolioCount} portfolio piece{student.portfolioCount === 1 ? '' : 's'}</span>}
      </div>
      {student.matchReasons?.length > 0 && (
        <ul className="match-reasons">
          {student.matchReasons.slice(0, 3).map((r) => <li key={r}>✓ {r}</li>)}
        </ul>
      )}
      <div className="skill-group">
        <h4>Can teach</h4>
        <div className="skill-tags">
          {student.skillsOffered?.length
            ? student.skillsOffered.map((s) => <SkillTag key={s.name} skill={s} tone="offer" />)
            : <span className="muted small">No skills listed yet</span>}
        </div>
      </div>
      <div className="skill-group">
        <h4>Wants to learn</h4>
        <div className="skill-tags">
          {student.skillsWanted?.length
            ? student.skillsWanted.map((s) => <SkillTag key={s.name} skill={s} tone="want" />)
            : <span className="muted small">Nothing listed yet</span>}
        </div>
      </div>
      {(social.github || social.linkedin || social.portfolio) && (
        <div className="social-row">
          {social.github && <a href={social.github} target="_blank" rel="noreferrer">GitHub</a>}
          {social.linkedin && <a href={social.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>}
          {social.portfolio && <a href={social.portfolio} target="_blank" rel="noreferrer">Portfolio</a>}
        </div>
      )}
      {!open ? (
        <button className="btn btn-primary btn-block" onClick={() => setOpen(true)}>Propose a swap</button>
      ) : (
        <form className="swap-form" onSubmit={submit}>
          <label>I offer
            <input value={offeredSkill} onChange={(e) => setOfferedSkill(e.target.value)} required placeholder="Skill you teach" />
          </label>
          <label>I want to learn
            <input value={wantedSkill} onChange={(e) => setWantedSkill(e.target.value)} required placeholder="Skill you want" />
          </label>
          <label>Message (optional)
            <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={2} maxLength={500} />
          </label>
          <div className="row-gap">
            <button className="btn btn-primary" disabled={sending}>{sending ? 'Sending…' : 'Send request'}</button>
            <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </form>
      )}
    </article>
  );
}
