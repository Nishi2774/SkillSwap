import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function Login() {
  const { login } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      await login(form);
      toast('Welcome back!');
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    } finally { setBusy(false); }
  };

  return (
    <main className="page narrow">
      <form className="card form-card" onSubmit={submit}>
        <h1>Log in</h1>
        {error && <p className="alert alert-error" role="alert">{error}</p>}
        <label>Email
          <input type="email" required value={form.email} autoComplete="email"
            onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@college.edu" />
        </label>
        <label>Password
          <input type="password" required value={form.password} autoComplete="current-password"
            onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="••••••••" />
        </label>
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
        <p className="muted small">Demo account: demo@skillswap.dev / Demo@123</p>
        <p className="muted">New here? <Link to="/register">Create an account</Link></p>
      </form>
    </main>
  );
}
