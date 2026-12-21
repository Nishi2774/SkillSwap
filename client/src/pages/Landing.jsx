import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const FEATURES = [
  ['🎯','Smart matching','We compare what you teach and want to learn, then rank students by match percentage.'],
  ['💬','Real-time chat','Once a swap is accepted, chat instantly with online status and unread badges.'],
  ['⭐','Verified reviews','Completed exchanges unlock ratings, so great teachers build a reputation.'],
  ['🔔','Live notifications','Requests, acceptances, messages and reviews — pushed to you in real time.'],
];
export default function Landing() {
  const { user } = useAuth();
  return (
    <main className="page landing">
      <section className="hero">
        <p className="eyebrow">Peer skill exchange for students</p>
        <h1>Trade skills, not money.</h1>
        <p className="hero-sub">
          Teach what you know, learn what you love. SkillSwap matches you with students
          whose skills complement yours — no tutoring fees, just a fair swap.
        </p>
        <div className="row-gap hero-cta">
          {user ? (
            <><Link className="btn btn-primary btn-large" to="/browse">Explore students</Link>
              <Link className="btn btn-ghost btn-large" to="/dashboard">My dashboard</Link></>
          ) : (
            <><Link className="btn btn-primary btn-large" to="/register">Create free account</Link>
              <Link className="btn btn-ghost btn-large" to="/login">Log in</Link></>
          )}
        </div>
        <div className="hero-stats">
          <div><strong>2-way</strong><span>skill matching</span></div>
          <div><strong>Real-time</strong><span>chat & alerts</span></div>
          <div><strong>Verified</strong><span>completed swaps</span></div>
        </div>
      </section>
      <section className="feature-grid">
        {FEATURES.map(([icon,title,text]) => (
          <article className="card feature-card" key={title}>
            <span className="feature-icon" aria-hidden="true">{icon}</span>
            <h3>{title}</h3><p className="muted">{text}</p>
          </article>
        ))}
      </section>
      <section className="card how-it-works">
        <h2>How it works</h2>
        <ol>
          <li><strong>Build your profile</strong> — skills you can teach and want to learn.</li>
          <li><strong>Get matched</strong> — explore students ranked by match percentage.</li>
          <li><strong>Swap & chat</strong> — send a request; chat unlocks when it is accepted.</li>
          <li><strong>Complete & review</strong> — mark it done and rate your partner.</li>
        </ol>
      </section>
    </main>
  );
}
