import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Landing() {
  const { user } = useAuth();
  return (
    <main className="page">
      <section className="hero">
        <p className="eyebrow">Peer learning for students</p>
        <h1>Trade skills, not money.</h1>
        <p className="hero-sub">
          You know React. Someone on campus knows guitar. SkillSwap matches students who want
          to teach what they know and learn what they don't — no fees, just a fair swap.
        </p>
        <div className="hero-actions">
          {user ? (
            <Link to="/browse" className="btn btn-primary btn-large">Browse students</Link>
          ) : (
            <>
              <Link to="/register" className="btn btn-primary btn-large">Create free account</Link>
              <Link to="/login" className="btn btn-ghost btn-large">Log in</Link>
            </>
          )}
        </div>
        <p className="muted small">Try the demo: demo@skillswap.dev / Demo@123 (after running the seed script)</p>
      </section>
      <section className="steps">
        <div className="card step"><span className="step-num">1</span><h3>List your skills</h3><p>Add what you can teach and what you want to learn, with categories and levels.</p></div>
        <div className="card step"><span className="step-num">2</span><h3>Find a match</h3><p>Search and filter students by skill or category to find your swap partner.</p></div>
        <div className="card step"><span className="step-num">3</span><h3>Swap &amp; learn</h3><p>Send a request, get accepted, and start teaching each other.</p></div>
      </section>
    </main>
  );
}
