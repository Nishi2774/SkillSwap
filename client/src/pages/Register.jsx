import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import SkillInput from '../components/SkillInput';

export default function Register() {
  const { register } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', college: '' });
  const [skillsOffered, setSkillsOffered] = useState([{ name: '', category: 'Programming', level: 'Intermediate' }]);
  const [skillsWanted, setSkillsWanted] = useState([{ name: '', category: 'Music', level: 'Beginner' }]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      await register({
        ...form,
        skillsOffered: skillsOffered.filter((s) => s.name.trim()),
        skillsWanted: skillsWanted.filter((s) => s.name.trim()),
      });
      toast('Account created — welcome to SkillSwap!');
      navigate('/browse');
    } catch (err) {
      setError(err.message);
    } finally { setBusy(false); }
  };

  return (
    <main className="page narrow">
      <form className="card form-card" onSubmit={submit}>
        <h1>Create your account</h1>
        {error && <p className="alert alert-error" role="alert">{error}</p>}
        <label>Full name<input required value={form.name} onChange={set('name')} placeholder="Nishi Agarwal" /></label>
        <label>Email<input type="email" required value={form.email} onChange={set('email')} placeholder="you@college.edu" /></label>
        <label>Password<input type="password" required minLength={6} value={form.password} onChange={set('password')} placeholder="At least 6 characters" /></label>
        <label>College<input value={form.college} onChange={set('college')} placeholder="Your college" /></label>
        <SkillInput label="Skills I can teach" skills={skillsOffered} onChange={setSkillsOffered} />
        <SkillInput label="Skills I want to learn" skills={skillsWanted} onChange={setSkillsWanted} />
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
        <p className="muted">Already have an account? <Link to="/login">Log in</Link></p>
      </form>
    </main>
  );
}
