import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { projectsApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import StatusBadge from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';
import Skeleton from '../components/Skeleton';
import ConfirmDialog from '../components/ConfirmDialog';

export default function ProjectDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const { toast } = useToast();
  const [project, setProject] = useState(null);
  const [error, setError] = useState('');
  const [applyForm, setApplyForm] = useState({ role: '', message: '' });
  const [taskForm, setTaskForm] = useState({ title: '', description: '', assignee: '' });
  const [confirmComplete, setConfirmComplete] = useState(false);
  const [declineApp, setDeclineApp] = useState(null);

  const load = useCallback(() => {
    projectsApi.get(id).then((d) => setProject(d.project)).catch((err) => setError(err.message));
  }, [id]);
  useEffect(() => { load(); }, [load]);

  if (error) return <main className="page"><p className="form-error">{error}</p></main>;
  if (!project) return <main className="page"><Skeleton rows={4} label="Loading project…" /></main>;

  const isOwner = String(project.owner?._id || project.owner) === String(user._id);
  const isMember = isOwner || project.members.some((m) => String(m.user?._id || m.user) === String(user._id));
  const myApplication = project.applications.find(
    (a) => String(a.user?._id || a.user) === String(user._id) && a.status === 'pending'
  );
  const done = project.tasks.filter((t) => t.status === 'done').length;

  const act = async (fn, success) => {
    try { const d = await fn(); setProject(d.project); toast(success); }
    catch (err) { toast(err.message, 'error'); }
  };

  return (
    <main className="page">
      <Link to="/projects">← Back to projects</Link>
      <div className="page-head">
        <div>
          <h1>{project.title}</h1>
          <p className="muted">{project.category} · led by {project.owner?.name}</p>
        </div>
        <StatusBadge status={project.status} />
      </div>
      <p>{project.description}</p>
      <div className="meta-row">
        <span>👥 {project.members.length}/{project.maxTeamSize} on team</span>
        {project.tasks.length > 0 && <span>✓ {done}/{project.tasks.length} tasks done</span>}
        {project.skillsNeeded?.length > 0 && <span>Skills: {project.skillsNeeded.join(', ')}</span>}
      </div>
      {project.tasks.length > 0 && (
        <div className="progress"><span style={{ width: `${Math.round((done / project.tasks.length) * 100)}%` }} /></div>
      )}

      <section className="card">
        <h2>Team</h2>
        <div className="member-list">
          {project.members.map((m) => (
            <div className="row-gap align-center" key={String(m.user?._id || m.user)}>
              <Avatar user={m.user} size={38} />
              <div>
                <strong>{m.user?.name}</strong>
                <p className="muted small">{m.role}</p>
              </div>
            </div>
          ))}
        </div>
        {isOwner && project.status !== 'completed' && (
          <button className="btn btn-primary" onClick={() => setConfirmComplete(true)}>
            Mark project complete
          </button>
        )}
      </section>

      {!isMember && project.status === 'open' && !myApplication && (
        <form className="card auth-card" onSubmit={(e) => {
          e.preventDefault();
          act(() => projectsApi.apply(id, applyForm), 'Application sent to the project lead');
        }}>
          <h2>Apply to join</h2>
          <label>Role you want
            <input value={applyForm.role} maxLength={80}
              onChange={(e) => setApplyForm({ ...applyForm, role: e.target.value })}
              placeholder={project.rolesNeeded?.[0] || 'Contributor'} /></label>
          <label>Why you?
            <textarea rows={3} maxLength={500} value={applyForm.message}
              onChange={(e) => setApplyForm({ ...applyForm, message: e.target.value })}
              placeholder="Skills you bring and what you want to learn" /></label>
          <button className="btn btn-primary">Send application</button>
        </form>
      )}
      {myApplication && <p className="form-success">Your application is pending with the project lead.</p>}

      {isOwner && project.applications.some((a) => a.status === 'pending') && (
        <section className="card">
          <h2>Applications</h2>
          {project.applications.filter((a) => a.status === 'pending').map((a) => (
            <div className="review-row" key={a._id}>
              <Avatar user={a.user} size={42} />
              <div className="grow">
                <strong>{a.user?.name}</strong> <span className="muted small">wants role: {a.role}</span>
                {a.message && <p className="small">{a.message}</p>}
                <div className="row-gap">
                  <button className="btn btn-primary btn-small"
                    onClick={() => act(() => projectsApi.decide(id, a._id, 'accepted'), `${a.user?.name} joined the team`)}>
                    Accept
                  </button>
                  <button className="btn btn-ghost btn-small"
                    onClick={() => setDeclineApp(a)}>
                    Decline
                  </button>
                </div>
              </div>
            </div>
          ))}
        </section>
      )}

      <section className="card">
        <h2>Tasks & responsibilities</h2>
        {project.tasks.length === 0 ? (
          <EmptyState icon="📋" title="No tasks yet"
            message={isMember ? 'Break the project into responsibilities and assign them.' : 'The team has not added tasks yet.'} />
        ) : project.tasks.map((task) => (
          <div className="review-row" key={task._id}>
            <div className="grow">
              <strong className={task.status === 'done' ? 'task-done' : ''}>{task.title}</strong>
              {task.description && <p className="small muted">{task.description}</p>}
              <p className="small muted">
                {task.assignee ? `Assigned to ${task.assignee.name}` : 'Unassigned'}
              </p>
            </div>
            <StatusBadge status={task.status} />
            {isMember && task.status !== 'done' && (
              <button className="btn btn-ghost btn-small"
                onClick={() => act(
                  () => projectsApi.updateTask(id, task._id, { status: task.status === 'todo' ? 'doing' : 'done' }),
                  task.status === 'todo' ? 'Task started' : 'Task done — nice work'
                )}>
                {task.status === 'todo' ? 'Start' : 'Mark done'}
              </button>
            )}
          </div>
        ))}
        {isMember && (
          <form className="task-form" onSubmit={(e) => {
            e.preventDefault();
            act(() => projectsApi.createTask(id, {
              title: taskForm.title, description: taskForm.description,
              assignee: taskForm.assignee || undefined,
            }), 'Task added');
            setTaskForm({ title: '', description: '', assignee: '' });
          }}>
            <h3>Add a task</h3>
            <div className="form-grid">
              <label>Title<input required maxLength={160} value={taskForm.title}
                onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })} /></label>
              <label>Assign to
                <select value={taskForm.assignee}
                  onChange={(e) => setTaskForm({ ...taskForm, assignee: e.target.value })}>
                  <option value="">Unassigned</option>
                  {project.members.map((m) => (
                    <option key={String(m.user?._id || m.user)} value={m.user?._id || m.user}>{m.user?.name}</option>
                  ))}
                </select></label>
            </div>
            <label>Description<textarea rows={2} maxLength={500} value={taskForm.description}
              onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })} /></label>
            <button className="btn btn-primary">Add task</button>
          </form>
        )}
      </section>

      <ConfirmDialog open={Boolean(declineApp)} danger title="Decline this application?"
        message={declineApp ? `${declineApp.user?.name} will be notified. This cannot be undone.` : ''}
        confirmLabel="Decline application" onCancel={() => setDeclineApp(null)}
        onConfirm={async () => { const a = declineApp; setDeclineApp(null); await act(() => projectsApi.decide(id, a._id, 'rejected'), 'Application declined'); }} />
      <ConfirmDialog open={confirmComplete} title="Mark this project complete?"
        message="The team will be notified and can add the work to their portfolios as proof of skills."
        confirmLabel="Complete project"
        onCancel={() => setConfirmComplete(false)}
        onConfirm={() => {
          setConfirmComplete(false);
          act(() => projectsApi.update(id, { status: 'completed' }), 'Project complete — portfolio-ready work for the whole team');
        }} />
    </main>
  );
}
