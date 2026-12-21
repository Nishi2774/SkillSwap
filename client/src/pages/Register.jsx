import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import SkillInput from '../components/SkillInput';

export default function Register() {
  const { register } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name:'', email:'', password:'', college:'' });
  const [skillsOffered, setSkillsOffered] = useState([{ name:'', category:'Programming', level:'Intermediate' }]);
  const [skillsWanted, setSkillsWanted] = useState([{ name:'', category:'Music', level:'Beginner' }]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const clean = (list) => list.filter((s) => s.name.trim());
  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 6) { setError('Password must be at least 6 characters'); return; }
    setBusy(true);
    try {
      await register({ ...form, skillsOffered:clean(skillsOffered), skillsWanted:clean(skillsWanted) });
      toast('Account created! Check your email to verify your account.');
      navigate('/dashboard');
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  const set = (field) => (e) => setForm({ ...form, [field]:e.target.value });
  return (
    <main className="page auth-page">
      <div className="auth-shell wide">
        <aside className="auth-aside">
          <h2>Join SkillSwap</h2>
          <p>Tell us what you can teach and what you want to learn — matching does the rest.</p>
          <ul>
            <li>1. Create your profile</li>
            <li>2. Get matched by skill fit</li>
            <li>3. Swap, chat and review</li>
          </ul>
        </aside>
        <form className="card auth-card" onSubmit={submit}>
          <h1>Create your account</h1>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="form-grid">
            <label>Full name<input value={form.name} onChange={set('name')} required minLength={2} placeholder="Your name" /></label>
            <label>College<input value={form.college} onChange={set('college')} placeholder="Your college" /></label>
            <label>Email<input type="email" value={form.email} onChange={set('email')} required placeholder="you@college.edu" /></label>
            <label>Password<input type="password" value={form.password} onChange={set('password')} required minLength={6} placeholder="At least 6 characters" /></label>
          </div>
          <SkillInput label="Skills I can teach" skills={skillsOffered} onChange={setSkillsOffered} />
          <SkillInput label="Skills I want to learn" skills={skillsWanted} onChange={setSkillsWanted} />
          <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
          <p className="muted small center">Already have an account? <Link to="/login">Log in</Link></p>
        </form>
      </div>
    </main>
  );
}
