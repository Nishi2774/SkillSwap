import { Link } from 'react-router-dom';

// Credit wallet summary. Teach 1 hour = earn 1 credit; spend credits to learn.
export default function WalletSummary({ wallet, balance }) {
  const amount = wallet?.balance ?? balance ?? 0;
  return (
    <section className="card wallet-summary" aria-label="Skill credit wallet">
      <div className="row-between align-center wrap">
        <h3>🪙 Skill credits</h3>
        <strong className="wallet-balance">{amount}</strong>
      </div>
      <p className="muted small">
        Teach for an hour to earn 1 credit. Spend credits on learning sessions with other students.
      </p>
      {wallet && (
        <div className="meta-row">
          <span>Earned {wallet.totalEarned}</span>
          <span>Spent {wallet.totalSpent}</span>
          <span>Taught {wallet.hoursTaught}h</span>
          <span>Learned {wallet.hoursLearned}h</span>
        </div>
      )}
      <Link className="btn btn-ghost btn-small" to="/wallet">View wallet & history</Link>
    </section>
  );
}
