import { Link } from 'react-router-dom';
import { useAuth, homeForRole } from '../context/AuthContext';
import StatsBar from '../components/StatsBar';

const FEATURES = [
  ['🎯','Intelligent matching','Skills, availability, experience and learning goals — with reasons for every match, not just keywords.'],
  ['🪙','Skill credits','Teach for an hour, earn 1 credit. Spend it learning from someone else. Fair even when skills differ.'],
  ['🛠️','Project collaboration','Form a team, split responsibilities into tasks, and build something real together.'],
  ['🏆','Proof of skills','Portfolio work endorsed by verified collaborators — not just claims on a profile.'],
  ['🧭','Mentorship & sessions','Request a mentor, schedule sessions, track goals and progress.'],
  ['🏫','Campus communities','Verified clubs and colleges organising skill-sharing events across institutions.'],
  ['🏢','Organisation challenges','Verified small businesses, startups and NGOs post real challenges — compensation and terms stated up front, completed work verified on your profile.'],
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
          whose skills complement yours, pays you in skill credits for teaching, and helps
          you turn swaps into projects and portfolio-ready work.
        </p>
        <div className="row-gap hero-cta">
          {user ? (
            <><Link className="btn btn-primary btn-large" to="/challenges">Browse challenges</Link>
              <Link className="btn btn-ghost btn-large" to={homeForRole(user.role)}>My dashboard</Link></>
          ) : (
            <><Link className="btn btn-primary btn-large" to="/register">Create free account</Link>
              <Link className="btn btn-ghost btn-large" to="/login">Log in</Link></>
          )}
        </div>
        <div className="hero-stats">
          <div><strong>1 hour taught</strong><span>= 1 skill credit</span></div>
          <div><strong>Explainable</strong><span>match reasons</span></div>
          <div><strong>Verified</strong><span>work & reviews</span></div>
        </div>
      </section>
      <StatsBar />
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
          <li><strong>Build your profile</strong> — skills, availability and learning goals. You start with 2 welcome credits.</li>
          <li><strong>Get matched intelligently</strong> — a React developer who wants UI design meets a designer who wants React, both free Saturday evenings.</li>
          <li><strong>Learn in sessions</strong> — schedule mentorship sessions; credits move from learner to teacher on completion.</li>
          <li><strong>Build together</strong> — collaborate on a real project, then add it to your portfolio with verified endorsements.</li>
        </ol>
      </section>
    </main>
  );
}
