import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth, homeForRole } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function Login() {
  const { login } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email:'', password:'' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!/^\S+@\S+\.\S+$/.test(form.email)) { setError('Please enter a valid email address'); return; }
    if (!form.password) { setError('Password is required'); return; }
    setBusy(true);
    try {
      const user = await login(form);
      toast(`Welcome back, ${user.name}!`);
      navigate(homeForRole(user.role));
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  return (
    <main className="page auth-page">
      <div className="auth-shell">
        <aside className="auth-aside">
          <h2>Welcome back to SkillSwap</h2>
          <p>Learn something. Teach something. Build something. Your swap partners, sessions and projects are waiting.</p>
          <ul>
            <li>🎯 New recommended partners</li>
            <li>💬 Real-time chat with swap partners</li>
            <li>⭐ Ratings from completed exchanges</li>
          </ul>
        </aside>
        <form className="card auth-card" onSubmit={submit} noValidate>
          <h1>Log in</h1>
          {error && <p className="form-error" role="alert">{error}</p>}
          <label>Email
            <input type="email" value={form.email} required autoComplete="email"
              onChange={(e) => setForm({ ...form, email:e.target.value })} placeholder="you@college.edu" />
          </label>
          <label>Password
            <input type="password" value={form.password} required autoComplete="current-password"
              onChange={(e) => setForm({ ...form, password:e.target.value })} placeholder="Your password" />
          </label>
          <div className="row-between">
            {import.meta.env.DEV
              ? <span className="muted small">Demo: demo@skillswap.dev / Demo@123</span>
              : <span className="muted small">New here? Register free to try SkillSwap.</span>}
            <Link to="/forgot-password">Forgot password?</Link>
          </div>
          <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
          <p className="muted small center">New here? <Link to="/register">Create an account</Link></p>
        </form>
      </div>
    </main>
  );
}
