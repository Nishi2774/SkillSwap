import { Link } from 'react-router-dom';
import { useAuth, homeForRole } from '../context/AuthContext';
import StatsBar from '../components/StatsBar';

// Vision order matters: student skill exchange is the core product.
// Projects are how students grow together; organisation challenges are an
// optional extension that comes later — never the headline.
const PILLARS = [
  {
    label: 'Core',
    icon: '⇄',
    title: 'Student Skill Exchange',
    text: 'Discover students in Pune whose skills complement yours. You teach what you know, '
      + 'they teach what you want to learn, and skill credits keep it fair — teach for an hour, '
      + 'earn 1 credit, spend it learning from someone else. A Perfect Swap is when you can '
      + 'teach each other.',
  },
  {
    label: 'Growth',
    icon: '🛠️',
    title: 'Collaborative Learning Projects',
    text: 'Turn swaps into something real. Form a team with students you have learned with, '
      + 'split responsibilities into tasks, and build projects together in campus communities.',
  },
  {
    label: 'Expansion · optional extension',
    icon: '🌍',
    title: 'Real-World Opportunities',
    text: 'Later, verified small businesses, startups and NGOs can post real-world challenges '
      + 'for student teams. This is an extension of the student community — SkillSwap starts '
      + 'with students exchanging first.',
  },
];

const JOURNEY = [
  ['Discover complementary students', 'Matching looks at what you can teach, what you want to learn, availability and goals — with reasons for every match.'],
  ['Exchange knowledge using skill credits', 'Schedule sessions and teach each other. Credits release when the learner confirms, so teaching time is always recognised.'],
  ['Build projects together', 'Take the skills you exchanged into a team project with shared tasks and responsibilities.'],
  ['Solve real-world challenges', 'As an optional extension, apply your team’s skills to challenges from verified organisations.'],
  ['Build verified experience', 'Sessions, projects, endorsements and completed work become a verified record of what you can actually do.'],
];

export default function Landing() {
  const { user } = useAuth();
  const isStudent = user && (user.role || 'student') === 'student';
  return (
    <main className="page landing">
      <section className="hero">
        <p className="eyebrow">Student-powered skill exchange · starting in Pune</p>
        <h1>Learn something. Teach something. Build something.</h1>
        <p className="hero-sub">
          SkillSwap is a practical learning community where students exchange skills with
          each other first. Find a student who teaches what you want to learn — and who wants
          to learn what you can teach — then grow together into projects and verified experience.
        </p>
        <div className="row-gap hero-cta">
          {user ? (
            <>
              {isStudent && <Link className="btn btn-primary btn-large" to="/browse">Find your swap</Link>}
              <Link className={`btn ${isStudent ? 'btn-ghost' : 'btn-primary'} btn-large`} to={homeForRole(user.role)}>
                My dashboard
              </Link>
            </>
          ) : (
            <>
              <Link className="btn btn-primary btn-large" to="/register">Join as a student</Link>
              <Link className="btn btn-ghost btn-large" to="/login">Log in</Link>
            </>
          )}
        </div>
        <div className="hero-stats">
          <div><strong>1 hour taught</strong><span>= 1 skill credit</span></div>
          <div><strong>Perfect Swaps</strong><span>you teach each other</span></div>
          <div><strong>Pune first</strong><span>student to student</span></div>
        </div>
      </section>

      <StatsBar />

      <section aria-labelledby="pillars-heading">
        <h2 id="pillars-heading" className="section-heading">Built student-first, in this order</h2>
        <div className="feature-grid pillars-grid">
          {PILLARS.map((pillar) => (
            <article className="card feature-card pillar-card" key={pillar.title}>
              <span className="pill pillar-label">{pillar.label}</span>
              <span className="feature-icon" aria-hidden="true">{pillar.icon}</span>
              <h3>{pillar.title}</h3>
              <p className="muted">{pillar.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="card how-it-works" aria-labelledby="journey-heading">
        <h2 id="journey-heading">One connected journey</h2>
        <ol className="journey-steps">
          {JOURNEY.map(([title, text], i) => (
            <li key={title}>
              <span className="journey-number" aria-hidden="true">{i + 1}</span>
              <div>
                <strong>{title}</strong>
                <p className="muted small">{text}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="muted small">
          New students start with 2 welcome credits, so you can learn before you teach.
          Credits have no cash value and cannot be bought — they only recognise teaching time
          inside the student community.
        </p>
      </section>

      <section className="card org-extension" aria-labelledby="org-heading">
        <p className="eyebrow">For organisations · secondary</p>
        <h2 id="org-heading">Real-world challenges, once students are exchanging</h2>
        <p className="muted">
          SkillSwap is not built around organisations. After the student exchange community is
          working in Pune, verified small businesses, startups and NGOs can join as an optional
          extension and post challenges for student teams — with compensation and terms stated
          up front, and completed work verified on students’ profiles.
        </p>
        {!user && (
          <Link className="btn btn-ghost" to="/register?type=organisation">
            Register your organisation
          </Link>
        )}
      </section>
    </main>
  );
}
