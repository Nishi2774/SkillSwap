import { useState } from 'react';
import { Link } from 'react-router-dom';
import { authApi } from '../services/api';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      const d = await authApi.forgotPassword(email);
      setMessage(d.message);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  return (
    <main className="page auth-page">
      <form className="card auth-card narrow" onSubmit={submit}>
        <h1>Forgot password</h1>
        <p className="muted">Enter your account email and we will send a reset link (valid for 1 hour).</p>
        {message && <p className="form-success" role="status">{message}</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <label>Email<input type="email" value={email} required onChange={(e) => setEmail(e.target.value)} placeholder="you@college.edu" /></label>
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button>
        <p className="muted small center"><Link to="/login">Back to log in</Link></p>
      </form>
    </main>
  );
}
