import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { creditsApi } from '../services/api';
import { useToast } from '../context/ToastContext';
import WalletSummary from '../components/WalletSummary';
import EmptyState from '../components/EmptyState';
import Skeleton from '../components/Skeleton';

const TYPE_LABEL = { grant: 'Welcome grant', earn: 'Earned teaching', spend: 'Spent learning', adjust: 'Adjustment' };
const TYPE_WHY = {
  grant: 'Free starter credits so you can learn before you teach.',
  earn: 'A learner confirmed a session you taught.',
  spend: 'You confirmed a session you learned in.',
  adjust: 'Adjusted by SkillSwap (for example after a dispute review).',
};

// Plain-language credit rules. Values come from GET /api/credits/me `rules`
// when the API provides them; fallbacks keep the card honest if it does not.
export function CreditRules({ rules }) {
  const r = rules || {};
  const perHour = r.creditsPerHour ?? 1;
  const welcome = r.welcomeGrant ?? 2;
  return (
    <section className="card credit-rules" aria-label="How skill credits work">
      <h2>How skill credits work</h2>
      <ul className="rules-list">
        <li><strong>Teach 1 hour = earn {perHour} credit{perHour === 1 ? '' : 's'}.</strong>{' '}
          Spend credits learning from other students, so exchanges stay fair even when skills differ.</li>
        <li><strong>Welcome grant:</strong> new students start with {welcome} free credits,
          so you can learn before you teach.</li>
        <li><strong>Confirm to release:</strong> when a teacher marks a session taught, credits
          stay pending until the learner confirms it happened
          {r.autoConfirmHours
            ? <> — or auto-confirm after {r.autoConfirmHours} hours if the learner does nothing</>
            : ' — or auto-confirm after the confirmation window if the learner does nothing'}.
          Learners can dispute a session instead; disputed credits freeze until an admin reviews.</li>
        {(r.dailyEarnCap || r.weeklyEarnCap || r.pairDailyCap) && (
          <li><strong>Fair-use caps:</strong>{' '}
            {[
              r.dailyEarnCap && `up to ${r.dailyEarnCap} credits earned per day`,
              r.weeklyEarnCap && `up to ${r.weeklyEarnCap} per week`,
              r.pairDailyCap && `up to ${r.pairDailyCap} per day with the same student`,
            ].filter(Boolean).join(', ')}. Caps stop credit farming so credits keep meaning
            real teaching time.</li>
        )}
        <li><strong>No cash value:</strong> credits cannot be bought, sold or cashed out.
          They only recognise teaching time inside the student community.</li>
      </ul>
    </section>
  );
}

// Taught-vs-learned fairness view with a gentle nudge, never a penalty.
export function FairnessView({ fairness, wallet }) {
  const f = fairness || {};
  const hoursTaught = f.hoursTaught ?? wallet?.hoursTaught ?? 0;
  const hoursLearned = f.hoursLearned ?? wallet?.hoursLearned ?? 0;
  const creditsEarned = f.creditsEarned ?? wallet?.totalEarned ?? 0;
  const creditsSpent = f.creditsSpent ?? wallet?.totalSpent ?? 0;
  const maxHours = Math.max(hoursTaught, hoursLearned, 1);
  const balance = hoursTaught - hoursLearned;
  const bar = (label, value, max, suffix) => (
    <div className="fairness-row">
      <span className="fairness-label">{label}</span>
      <div className="progress fairness-bar" aria-hidden="true">
        <span style={{ width: `${Math.min(100, (value / max) * 100)}%` }} />
      </div>
      <strong>{value}{suffix}</strong>
    </div>
  );
  return (
    <section className="card fairness" aria-label="Your exchange fairness">
      <h2>Your exchange balance</h2>
      {bar('Hours taught', hoursTaught, maxHours, 'h')}
      {bar('Hours learned', hoursLearned, maxHours, 'h')}
      <div className="meta-row">
        <span>Credits earned {creditsEarned}</span>
        <span>Credits spent {creditsSpent}</span>
        <span>
          {balance > 0
            ? `You have taught ${balance}h more than you have learned — spend some credits on yourself.`
            : balance < 0
              ? `You have learned ${Math.abs(balance)}h more than you have taught.`
              : 'Perfectly balanced teaching and learning.'}
        </span>
      </div>
      {hoursLearned - hoursTaught >= 3 && (
        <p className="fairness-nudge" role="status">
          🌱 You have been learning a lot — nice. When you are ready, teaching a session
          keeps the exchange going for the next student and refills your credits.{' '}
          <Link to="/browse">Find a student who wants your skill</Link>
        </p>
      )}
    </section>
  );
}

export default function Wallet() {
  const { toast } = useToast();
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [page, setPage] = useState(1);

  const load = useCallback(() => {
    creditsApi.wallet(page).then((d) => { setData(d); setLoadError(''); }).catch((err) => { setLoadError(err.message); toast(err.message, 'error'); });
  }, [page, toast]);
  useEffect(() => { load(); }, [load]);

  const transactions = data?.transactions || data?.ledger || [];
  return (
    <main className="page narrow-page">
      <h1>Skill credit wallet</h1>
      <p className="muted">
        Credits make exchanges fair even when skills differ: teach for an hour, earn 1 credit,
        then spend it learning from someone else. New students start with a welcome grant.
      </p>
      {loadError && !data ? (
        <section className="card" role="alert">
          <h2>Couldn't load your wallet</h2>
          <p className="muted">{loadError}</p>
          <button className="btn btn-primary" onClick={load}>Try again</button>
        </section>
      ) : !data ? <Skeleton rows={3} label="Loading wallet…" /> : (
        <>
          <WalletSummary wallet={data.wallet} />
          <CreditRules rules={data.rules} />
          <FairnessView fairness={data.fairness} wallet={data.wallet} />
          <section className="card">
            <h2>How to earn more</h2>
            <ol>
              <li>Accept a <Link to="/sessions">mentorship</Link> in a skill you teach.</li>
              <li>Confirm a session and teach it.</li>
              <li>Mark it taught — credits release when your learner confirms
                (or auto-confirm after the confirmation window).</li>
            </ol>
          </section>
          <h2>Credit history</h2>
          {transactions.length === 0 ? (
            <EmptyState icon="🪙" title="No credit activity yet"
              message="Your welcome grant and session earnings will appear here." />
          ) : (
            <section className="card">
              {transactions.map((t) => {
                const counterpartyName = typeof t.counterparty === 'string'
                  ? t.counterparty : t.counterparty?.name;
                return (
                  <div className="review-row" key={t._id}>
                    <div className="grow">
                      <strong>{TYPE_LABEL[t.type] || t.type}</strong>
                      {counterpartyName && <span className="muted small"> · with {counterpartyName}</span>}
                      <p className="small muted">{t.note || TYPE_WHY[t.type] || ''}</p>
                      <p className="small muted">
                        {new Date(t.createdAt).toLocaleString()}
                        {typeof t.balanceAfter === 'number' && <> · balance after: {t.balanceAfter}</>}
                      </p>
                    </div>
                    <strong className={t.amount >= 0 ? 'credit-plus' : 'credit-minus'}>
                      {t.amount >= 0 ? '+' : ''}{t.amount}
                    </strong>
                  </div>
                );
              })}
              {data.pages > 1 && (
                <div className="row-gap">
                  <button className="btn btn-ghost btn-small" disabled={page <= 1}
                    onClick={() => setPage(page - 1)}>Previous</button>
                  <span className="small muted">Page {data.page} of {data.pages}</span>
                  <button className="btn btn-ghost btn-small" disabled={page >= data.pages}
                    onClick={() => setPage(page + 1)}>Next</button>
                </div>
              )}
            </section>
          )}
        </>
      )}
    </main>
  );
}
