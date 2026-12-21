import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { usersApi, reviewsApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import Avatar from '../components/Avatar';
import SkillTag from '../components/SkillTag';
import StarRating from '../components/StarRating';
import UserCard from '../components/UserCard';
import VerifiedBadge from '../components/VerifiedBadge';
import EmptyState from '../components/EmptyState';
import Skeleton from '../components/Skeleton';

export default function StudentProfile() {
  const { id } = useParams();
  const { user } = useAuth();
  const { onlineIds } = useSocket();
  const [student, setStudent] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [error, setError] = useState('');
  useEffect(() => {
    Promise.all([usersApi.get(id), reviewsApi.forUser(id)])
      .then(([u, r]) => { setStudent(u.user); setReviews(r.reviews); })
      .catch((err) => setError(err.message));
  }, [id]);
  if (error) return <main className="page"><p className="form-error">{error}</p></main>;
  if (!student) return <main className="page"><Skeleton rows={4} label="Loading profile…" /></main>;
  const online = student.isOnline || onlineIds.has(String(student._id));
  const social = student.socialLinks || {};
  return (
    <main className="page">
      <Link to="/browse">← Back to explore</Link>
      <div className="profile-layout">
        <section className="card profile-detail">
          <div className="row-gap align-center wrap">
            <Avatar user={student} size={96} showOnline online={online} />
            <div>
              <h1>{student.name}</h1>
              <p className="muted">{student.college || 'Student'}{online ? ' · Online now' : ''}</p>
              <StarRating value={student.averageRating || 0} count={student.ratingCount || 0} />
              <p className="row-gap align-center"><VerifiedBadge count={student.completedExchangesCount || 0} /><span className="muted small">Profile {student.profileCompletion ?? 0}% complete</span></p>
              {typeof student.matchPercentage === 'number' && (
                <span className="match-badge strong">{student.matchPercentage}% match with you</span>
              )}
            </div>
          </div>
          {student.bio && <p>{student.bio}</p>}
          {student.experience && <p className="muted">Experience: {student.experience}</p>}
          {(social.github || social.linkedin || social.portfolio) && (
            <div className="social-row">
              {social.github && <a href={social.github} target="_blank" rel="noreferrer">GitHub</a>}
              {social.linkedin && <a href={social.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>}
              {social.portfolio && <a href={social.portfolio} target="_blank" rel="noreferrer">Portfolio</a>}
            </div>
          )}
          <h3>Can teach</h3>
          <div className="skill-tags">{student.skillsOffered.map((s) => <SkillTag key={s.name} skill={s} />)}</div>
          <h3>Wants to learn</h3>
          <div className="skill-tags">{student.skillsWanted.map((s) => <SkillTag key={s.name} skill={s} tone="want" />)}</div>

          <h2 className="reviews-title">Reviews ({reviews.length})</h2>
          {reviews.length === 0 ? <EmptyState icon="⭐" title="No reviews yet" message="Complete a swap with this student to leave the first review." />
            : reviews.map((r) => (
              <article className="review-row" key={r._id}>
                <Avatar user={r.reviewer} size={42} />
                <div>
                  <div className="row-gap align-center wrap">
                    <strong>{r.reviewer?.name}</strong>
                    <StarRating value={r.rating} />
                    <span className="badge badge-completed">verified swap</span>
                  </div>
                  {r.comment && <p>{r.comment}</p>}
                  <p className="muted small">{new Date(r.createdAt).toLocaleDateString()}</p>
                </div>
              </article>
            ))}
        </section>
        <aside>
          {String(student._id) !== String(user._id) && <UserCard student={student} currentUser={user} />}
        </aside>
      </div>
    </main>
  );
}
