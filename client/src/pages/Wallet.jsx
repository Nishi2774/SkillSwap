import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { creditsApi } from '../services/api';
import { useToast } from '../context/ToastContext';
import WalletSummary from '../components/WalletSummary';
import EmptyState from '../components/EmptyState';
import Skeleton from '../components/Skeleton';

const TYPE_LABEL = { grant: 'Welcome grant', earn: 'Earned teaching', spend: 'Spent learning', adjust: 'Adjustment' };

export default function Wallet() {
  const { toast } = useToast();
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);

  const load = useCallback(() => {
    creditsApi.wallet(page).then(setData).catch((err) => toast(err.message, 'error'));
  }, [page, toast]);
  useEffect(() => { load(); }, [load]);

  return (
    <main className="page narrow-page">
      <h1>Skill credit wallet</h1>
      <p className="muted">
        Credits make exchanges fair even when skills differ: teach for an hour, earn 1 credit,
        then spend it learning from someone else. New students start with a welcome grant.
      </p>
      {!data ? <Skeleton rows={3} label="Loading wallet…" /> : (
        <>
          <WalletSummary wallet={data.wallet} />
          <section className="card">
            <h2>How to earn more</h2>
            <ol>
              <li>Accept a <Link to="/sessions">mentorship</Link> in a skill you teach.</li>
              <li>Confirm a session and teach it.</li>
              <li>Mark it complete — credits land here instantly.</li>
            </ol>
          </section>
          <h2>Credit history</h2>
          {data.transactions.length === 0 ? (
            <EmptyState icon="🪙" title="No credit activity yet"
              message="Your welcome grant and session earnings will appear here." />
          ) : (
            <section className="card">
              {data.transactions.map((t) => (
                <div className="review-row" key={t._id}>
                  <div className="grow">
                    <strong>{TYPE_LABEL[t.type] || t.type}</strong>
                    {t.counterparty?.name && <span className="muted small"> · with {t.counterparty.name}</span>}
                    {t.note && <p className="small muted">{t.note}</p>}
                    <p className="small muted">{new Date(t.createdAt).toLocaleString()} · balance after: {t.balanceAfter}</p>
                  </div>
                  <strong className={t.amount >= 0 ? 'credit-plus' : 'credit-minus'}>
                    {t.amount >= 0 ? '+' : ''}{t.amount}
                  </strong>
                </div>
              ))}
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
