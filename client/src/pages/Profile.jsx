import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { usersApi } from '../services/api';
import SkillInput from '../components/SkillInput';

export default function Profile() {
  const { user, setUser } = useAuth();
  const { toast } = useToast();
  const [form, setForm] = useState({ name: user.name, college: user.college || '', bio: user.bio || '' });
  const [skillsOffered, setSkillsOffered] = useState(user.skillsOffered?.length ? user.skillsOffered : [{ name: '', category: 'Programming', level: 'Intermediate' }]);
  const [skillsWanted, setSkillsWanted] = useState(user.skillsWanted?.length ? user.skillsWanted : [{ name: '', category: 'Music', level: 'Beginner' }]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const data = await usersApi.updateProfile({
        ...form,
        skillsOffered: skillsOffered.filter((s) => s.name.trim()),
        skillsWanted: skillsWanted.filter((s) => s.name.trim()),
      });
      setUser(data.user);
      toast('Profile saved');
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  return (
    <main className="page narrow">
      <form className="card form-card" onSubmit={submit}>
        <h1>Your profile</h1>
        <p className="muted small">Signed in as {user.email}</p>
        {error && <p className="alert alert-error" role="alert">{error}</p>}
        <label>Full name<input required value={form.name} onChange={set('name')} /></label>
        <label>College<input value={form.college} onChange={set('college')} /></label>
        <label>Bio<textarea rows={3} maxLength={400} value={form.bio} onChange={set('bio')} placeholder="Tell other students about yourself" /></label>
        <SkillInput label="Skills I can teach" skills={skillsOffered} onChange={setSkillsOffered} />
        <SkillInput label="Skills I want to learn" skills={skillsWanted} onChange={setSkillsWanted} />
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button>
      </form>
    </main>
  );
}
