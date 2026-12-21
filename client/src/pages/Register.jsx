import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth, homeForRole } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ORG_TYPES } from '../services/api';
import SkillInput from '../components/SkillInput';

export default function Register() {
  const { register } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [accountType, setAccountType] = useState(
    searchParams.get('type') === 'organisation' ? 'organisation' : 'student');
  const [form, setForm] = useState({ name:'', email:'', password:'', college:'' });
  const [org, setOrg] = useState({
    name:'', type:'small-business', description:'', website:'', city:'Pune', area:'',
    contactEmail:'', registrationNumber:'', proofLink:'',
  });
  const [skillsOffered, setSkillsOffered] = useState([{ name:'', category:'Programming', level:'Intermediate' }]);
  const [skillsWanted, setSkillsWanted] = useState([{ name:'', category:'Music', level:'Beginner' }]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const clean = (list) => list.filter((s) => s.name.trim());
  const isOrg = accountType === 'organisation';
  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 6) { setError('Password must be at least 6 characters'); return; }
    if (isOrg && !org.name.trim()) { setError('Organisation name is required'); return; }
    setBusy(true);
    try {
      let payload;
      if (isOrg) {
        const organisation = { ...org, name: org.name.trim(), city: org.city.trim() || 'Pune' };
        ['website', 'registrationNumber', 'proofLink', 'description', 'area', 'contactEmail']
          .forEach((k) => { if (!organisation[k]?.trim()) delete organisation[k]; });
        payload = { name: form.name, email: form.email, password: form.password, role: 'organisation', organisation };
      } else {
        payload = { ...form, role: 'student', skillsOffered: clean(skillsOffered), skillsWanted: clean(skillsWanted) };
      }
      const user = await register(payload);
      toast(isOrg
        ? 'Organisation account created! Verification is pending — you can draft challenges now and publish once verified.'
        : 'Account created! Check your email to verify your account.');
      navigate(homeForRole(user?.role || accountType));
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  const set = (field) => (e) => setForm({ ...form, [field]:e.target.value });
  const setOrgField = (field) => (e) => setOrg({ ...org, [field]:e.target.value });
  return (
    <main className="page auth-page">
      <div className="auth-shell wide">
        <aside className="auth-aside">
          <h2>Join SkillSwap</h2>
          {isOrg ? (
            <>
              <p>Join as an optional extension of the student community: post real-world challenges for student teams, with compensation and terms stated up front.</p>
              <ul>
                <li>1. Create your organisation profile</li>
                <li>2. Get verified by SkillSwap admins</li>
                <li>3. Publish challenges and pick your team</li>
              </ul>
            </>
          ) : (
            <>
              <p>Learn something. Teach something. Build something. Tell us what you can teach and what you want to learn — matching finds your swap.</p>
              <ul>
                <li>1. Create your profile</li>
                <li>2. Get matched by skill fit</li>
                <li>3. Swap, chat and review</li>
              </ul>
            </>
          )}
        </aside>
        <form className="card auth-card" onSubmit={submit}>
          <h1>Create your account</h1>
          {error && <p className="form-error" role="alert">{error}</p>}
          <fieldset className="account-type">
            <legend>I am joining as</legend>
            <div className="account-type-options">
              <label className={`account-type-card ${!isOrg ? 'selected' : ''}`}>
                <input type="radio" name="accountType" value="student"
                  checked={!isOrg} onChange={() => setAccountType('student')} />
                <strong>🎓 Student</strong>
                <span className="muted small">Exchange skills with other students, build projects together, and grow verified experience.</span>
              </label>
              <label className={`account-type-card ${isOrg ? 'selected' : ''}`}>
                <input type="radio" name="accountType" value="organisation"
                  checked={isOrg} onChange={() => setAccountType('organisation')} />
                <strong>🏢 Organisation</strong>
                <span className="muted small">Small business, startup or NGO joining the optional Opportunities extension.</span>
              </label>
            </div>
          </fieldset>
          <div className="form-grid">
            <label>{isOrg ? 'Your name (contact person)' : 'Full name'}
              <input value={form.name} onChange={set('name')} required minLength={2} placeholder="Your name" /></label>
            {!isOrg && (
              <label>College<input value={form.college} onChange={set('college')} placeholder="Your college" /></label>
            )}
            <label>Email<input type="email" value={form.email} onChange={set('email')} required placeholder={isOrg ? 'you@organisation.org' : 'you@college.edu'} /></label>
            <label>Password<input type="password" value={form.password} onChange={set('password')} required minLength={6} placeholder="At least 6 characters" /></label>
          </div>
          {isOrg ? (
            <>
              <div className="banner" role="status">
                <span>🛡️ Verification required before publishing: SkillSwap admins review every organisation first. You can set up your profile and draft challenges right away.</span>
              </div>
              <div className="form-grid">
                <label>Organisation name
                  <input value={org.name} onChange={setOrgField('name')} required placeholder="e.g. Sunrise Bakery" /></label>
                <label>Organisation type
                  <select value={org.type} onChange={setOrgField('type')}>
                    {ORG_TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select></label>
                <label>City<input value={org.city} onChange={setOrgField('city')} placeholder="Pune" /></label>
                <label>Area<input value={org.area} onChange={setOrgField('area')} placeholder="e.g. Koregaon Park" /></label>
                <label>Contact email
                  <input type="email" value={org.contactEmail} onChange={setOrgField('contactEmail')} placeholder="hello@organisation.org" /></label>
                <label>Website
                  <input value={org.website} onChange={setOrgField('website')} placeholder="https://…" /></label>
                <label>Registration number (optional)
                  <input value={org.registrationNumber} onChange={setOrgField('registrationNumber')} placeholder="Helps verification" /></label>
                <label>Proof link (optional)
                  <input value={org.proofLink} onChange={setOrgField('proofLink')} placeholder="Link to registration / official page" /></label>
              </div>
              <label>About your organisation
                <textarea rows={3} maxLength={1000} value={org.description} onChange={setOrgField('description')}
                  placeholder="What you do, and the kind of student help you are looking for" /></label>
            </>
          ) : (
            <>
              <SkillInput label="Skills I can teach" skills={skillsOffered} onChange={setSkillsOffered} />
              <SkillInput label="Skills I want to learn" skills={skillsWanted} onChange={setSkillsWanted} />
            </>
          )}
          <button className="btn btn-primary btn-block" disabled={busy}>
            {busy ? 'Creating account…' : isOrg ? 'Create organisation account' : 'Create account'}
          </button>
          <p className="muted small center">Already have an account? <Link to="/login">Log in</Link></p>
        </form>
      </div>
    </main>
  );
}
