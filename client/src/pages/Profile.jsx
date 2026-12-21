import { useRef, useState } from 'react';
import { usersApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import SkillInput from '../components/SkillInput';
import StarRating from '../components/StarRating';

export default function Profile() {
  const { user, setUser } = useAuth();
  const { toast } = useToast();
  const fileRef = useRef(null);
  const [form, setForm] = useState({
    name:user.name, college:user.college || '', bio:user.bio || '', experience:user.experience || '',
    socialLinks:{ github:'', linkedin:'', portfolio:'', ...(user.socialLinks || {}) },
  });
  const [skillsOffered, setSkillsOffered] = useState(user.skillsOffered?.length ? user.skillsOffered : [{ name:'', category:'Programming', level:'Intermediate' }]);
  const [skillsWanted, setSkillsWanted] = useState(user.skillsWanted?.length ? user.skillsWanted : [{ name:'', category:'Music', level:'Beginner' }]);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const clean = (list) => list.filter((s) => s.name.trim());
  const set = (field) => (e) => setForm({ ...form, [field]:e.target.value });
  const setSocial = (field) => (e) => setForm({ ...form, socialLinks:{ ...form.socialLinks, [field]:e.target.value } });

  const onAvatar = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png','image/jpeg','image/webp'].includes(file.type)) {
      toast('Avatar must be a PNG, JPG or WebP image', 'error'); return;
    }
    if (file.size > 2 * 1024 * 1024) { toast('Avatar image must be 2MB or smaller', 'error'); return; }
    setUploading(true);
    try {
      const d = await usersApi.uploadAvatar(file);
      setUser(d.user);
      toast('Profile picture updated');
    } catch (err) { toast(err.message, 'error'); }
    finally { setUploading(false); }
  };

  const submit = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const d = await usersApi.updateProfile({
        ...form, skillsOffered:clean(skillsOffered), skillsWanted:clean(skillsWanted),
      });
      setUser(d.user);
      toast('Profile saved');
    } catch (err) { toast(err.message, 'error'); }
    finally { setBusy(false); }
  };

  return (
    <main className="page narrow-page">
      <h1>My profile</h1>
      <section className="card profile-head-card">
        <Avatar user={user} size={88} />
        <div className="profile-head-main">
          <h2>{user.name}</h2>
          <p className="muted">{user.email} {user.isEmailVerified ? '· ✓ Verified' : '· Email not verified'}</p>
          <StarRating value={user.averageRating || 0} count={user.ratingCount || 0} />
          <p className="muted small">✓ {user.completedExchangesCount || 0} verified completed swaps</p>
          <div className="row-between"><span className="small">Profile completion</span><strong>{user.profileCompletion ?? 0}%</strong></div>
          <div className="progress"><span style={{ width:`${user.profileCompletion ?? 0}%` }} /></div>
        </div>
        <div>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={onAvatar} />
          <button className="btn btn-ghost" disabled={uploading} onClick={() => fileRef.current?.click()}>
            {uploading ? 'Uploading…' : 'Upload photo'}
          </button>
          <p className="muted small">PNG, JPG or WebP · max 2MB</p>
        </div>
      </section>

      <form className="card auth-card" onSubmit={submit}>
        <div className="form-grid">
          <label>Full name<input value={form.name} onChange={set('name')} required minLength={2} /></label>
          <label>College<input value={form.college} onChange={set('college')} /></label>
        </div>
        <label>Bio<textarea value={form.bio} onChange={set('bio')} rows={3} maxLength={400} placeholder="Tell other students about yourself" /></label>
        <label>Experience<input value={form.experience} onChange={set('experience')} maxLength={200} placeholder="e.g. 2 years of React, hackathon finalist" /></label>
        <div className="form-grid">
          <label>GitHub URL<input value={form.socialLinks.github} onChange={setSocial('github')} placeholder="https://github.com/you" /></label>
          <label>LinkedIn URL<input value={form.socialLinks.linkedin} onChange={setSocial('linkedin')} placeholder="https://www.linkedin.com/in/you" /></label>
          <label>Portfolio URL<input value={form.socialLinks.portfolio} onChange={setSocial('portfolio')} placeholder="https://your-site.dev" /></label>
        </div>
        <SkillInput label="Skills I can teach" skills={skillsOffered} onChange={setSkillsOffered} />
        <SkillInput label="Skills I want to learn" skills={skillsWanted} onChange={setSkillsWanted} />
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button>
      </form>
    </main>
  );
}
