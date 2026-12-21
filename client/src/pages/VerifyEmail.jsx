import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { authApi } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function VerifyEmail() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const { user, refreshUser } = useAuth();
  const [state, setState] = useState({ status:'working', message:'Verifying your email…' });
  useEffect(() => {
    if (!token) { setState({ status:'error', message:'This verification link is missing its token.' }); return; }
    authApi.verifyEmail(token)
      .then(async (d) => {
        setState({ status:'done', message:d.message });
        if (user) { try { await refreshUser(); } catch { /* ignore */ } }
      })
      .catch((err) => setState({ status:'error', message:err.message }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);
  return (
    <main className="page auth-page">
      <div className="card auth-card narrow center">
        <h1>Email verification</h1>
        <p className={state.status === 'error' ? 'form-error' : 'form-success'}>{state.message}</p>
        <Link className="btn btn-primary" to={user ? '/dashboard' : '/login'}>
          {user ? 'Go to dashboard' : 'Go to log in'}
        </Link>
      </div>
    </main>
  );
}
