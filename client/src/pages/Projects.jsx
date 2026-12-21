import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { projectsApi, CATEGORIES } from '../services/api';
import { useToast } from '../context/ToastContext';
import ProjectCard from '../components/ProjectCard';
import EmptyState from '../components/EmptyState';
import Skeleton from '../components/Skeleton';

const split = (s) => s.split(',').map((x) => x.trim()).filter(Boolean);

export default function Projects() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [projects, setProjects] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [mine, setMine] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    title: '', description: '', category: 'Programming',
    skillsNeeded: '', rolesNeeded: '', maxTeamSize: 5,
  });

  const load = useCallback(() => {
    projectsApi.list({ search, category, status, mine })
      .then((d) => { setProjects(d.projects); setLoadError(''); })
      .catch((err) => { setLoadError(err.message); toast(err.message, 'error'); });
  }, [search, category, status, mine, toast]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);

  const create = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const d = await projectsApi.create({
        ...form, skillsNeeded: split(form.skillsNeeded),
        rolesNeeded: split(form.rolesNeeded), maxTeamSize: Number(form.maxTeamSize),
      });
      toast('Project created — students can now apply to join');
      navigate(`/projects/${d.project._id}`);
    } catch (err) { toast(err.message, 'error'); }
    finally { setBusy(false); }
  };

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1>Project collaboration</h1>
          <p className="muted">Build something real with complementary skills — a designer and a developer, a writer and a marketer.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowForm((v) => !v)}>
          {showForm ? 'Close form' : 'Start a project'}
        </button>
      </div>

      {showForm && (
        <form className="card auth-card" onSubmit={create}>
          <label>Project title<input required minLength={3} maxLength={120} value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="e.g. Website for a local organisation" /></label>
          <label>Description<textarea required rows={3} maxLength={1500} value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="What will you build, and what will teammates gain?" /></label>
          <div className="form-grid">
            <label>Category
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select></label>
            <label>Max team size
              <input type="number" min={2} max={20} value={form.maxTeamSize}
                onChange={(e) => setForm({ ...form, maxTeamSize: e.target.value })} /></label>
            <label>Skills needed (comma separated)
              <input value={form.skillsNeeded} onChange={(e) => setForm({ ...form, skillsNeeded: e.target.value })}
                placeholder="React, UI Design" /></label>
            <label>Roles needed (comma separated)
              <input value={form.rolesNeeded} onChange={(e) => setForm({ ...form, rolesNeeded: e.target.value })}
                placeholder="UI Designer, Backend Developer" /></label>
          </div>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Creating…' : 'Create project'}</button>
        </form>
      )}

      <section className="card filter-bar" aria-label="Project filters">
        <label className="filter-search">Search
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Title, skill or role" /></label>
        <label>Category
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All categories</option>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select></label>
        <label>Status
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Any status</option>
            <option value="open">Open</option>
            <option value="in-progress">In progress</option>
            <option value="completed">Completed</option>
          </select></label>
        <label className="checkbox-label">
          <input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} /> My projects
        </label>
      </section>

      {loadError && projects === null ? (
          <EmptyState icon="⚠️" title="Couldn't load projects" message={loadError}
            actionLabel="Try again" onAction={load} />
        ) : projects === null ? <Skeleton rows={3} label="Loading projects…" />
        : projects.length === 0 ? (
          <EmptyState icon="🛠️" title="No projects found"
            message="Try a different search, or start the first project and invite complementary skills."
            actionLabel="Start a project" onAction={() => setShowForm(true)} />
        ) : (
          <div className="card-grid">
            {projects.map((p) => <ProjectCard key={p._id} project={p} />)}
          </div>
        )}
    </main>
  );
}
