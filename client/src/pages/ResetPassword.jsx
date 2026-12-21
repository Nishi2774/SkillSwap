import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { authApi } from '../services/api';
import { useToast } from '../context/ToastContext';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const navigate = useNavigate();
  const { toast } = useToast();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setError('');
    if (password.length < 6) { setError('Password must be at least 6 characters'); return; }
    if (password !== confirm) { setError('Passwords do not match'); return; }
    setBusy(true);
    try {
      await authApi.resetPassword(token, password);
      toast('Password reset. Please log in with your new password.');
      navigate('/login');
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  return (
    <main className="page auth-page">
      <form className="card auth-card narrow" onSubmit={submit}>
        <h1>Reset password</h1>
        {!token && <p className="form-error">This reset link is missing its token. Request a new one.</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <label>New password<input type="password" value={password} required onChange={(e) => setPassword(e.target.value)} /></label>
        <label>Confirm password<input type="password" value={confirm} required onChange={(e) => setConfirm(e.target.value)} /></label>
        <button className="btn btn-primary btn-block" disabled={busy || !token}>{busy ? 'Resetting…' : 'Reset password'}</button>
        <p className="muted small center"><Link to="/forgot-password">Request a new link</Link></p>
      </form>
    </main>
  );
}
