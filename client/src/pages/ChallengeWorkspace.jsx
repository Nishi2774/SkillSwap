import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { challengesApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import StatusBadge from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';
import Skeleton from '../components/Skeleton';
import { CompensationBadge, idOf } from '../components/ChallengeBadges';

export default function ChallengeWorkspace() {
  const { id } = useParams();
  const { user } = useAuth();
  const { toast } = useToast();
  const role = user?.role || 'student';
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [taskForm, setTaskForm] = useState({ title: '', description: '', assignee: '' });
  const [announcementForm, setAnnouncementForm] = useState({ title: '', body: '' });
  const [submissionForm, setSubmissionForm] = useState({ title: '', link: '', note: '' });
  const [reviewFeedback, setReviewFeedback] = useState({});
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await challengesApi.workspace(id);
      setData(d.workspace || d);
      setError('');
    } catch (err) { setError(err.message); }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  if (error) {
    return (
      <main className="page narrow-page">
        <div className="card">
          <EmptyState icon="🔒" title="Workspace not available yet"
            message={`${error} If you were accepted, make sure you have accepted the challenge terms first.`}
            actionLabel="Go to challenge" actionTo={`/challenges/${id}`} />
        </div>
      </main>
    );
  }
  if (!data) return <main className="page"><Skeleton rows={4} label="Loading workspace…" /></main>;

  const challenge = data.challenge || {};
  const team = data.team || challenge.teamMembers || [];
  const tasks = data.tasks || challenge.tasks || [];
  const submissions = data.submissions || [];
  const announcements = data.announcements || challenge.announcements || [];
  const doneTasks = tasks.filter((t) => t.status === 'done').length;
  const progress = typeof data.progressPercent === 'number'
    ? data.progressPercent
    : (tasks.length ? Math.round((doneTasks / tasks.length) * 100) : 0);
  const isOrg = role === 'organisation'; // workspace access itself is backend-gated
  const isAdmin = role === 'admin';

  const act = async (fn, success) => {
    setBusy(true);
    try { await fn(); toast(success); await load(); }
    catch (err) { toast(err.message, 'error'); }
    finally { setBusy(false); }
  };
  const review = (submission, status) => {
    const feedback = (reviewFeedback[submission._id] || '').trim();
    if (status === 'changes-requested' && !feedback) {
      toast('Tell the student what to change — feedback is required', 'error');
      return;
    }
    act(() => challengesApi.reviewSubmission(submission._id, { status, feedback: feedback || undefined }),
      status === 'approved' ? 'Submission approved' : 'Changes requested');
  };

  return (
    <main className="page">
      <Link to={`/challenges/${id}`}>← Back to challenge</Link>
      <div className="page-head">
        <div>
          <h1>{challenge.title || 'Challenge workspace'}</h1>
          <p className="muted">Team workspace · tasks, announcements and submissions in one place.</p>
        </div>
        <div className="row-gap align-center wrap">
          <CompensationBadge compensation={challenge.compensation} />
          {challenge.status && <StatusBadge status={challenge.status} />}
          <Link className="btn btn-ghost" to="/chat">💬 Chat</Link>
        </div>
      </div>

      <section className="card section-gap">
        <div className="row-between">
          <strong>Progress</strong><span>{progress}% · {doneTasks}/{tasks.length} tasks done</span>
        </div>
        <div className="progress"><span style={{ width: `${Math.min(100, Math.max(0, progress))}%` }} /></div>
      </section>

      <div className="workspace-grid">
        <div>
          <section className="card section-gap">
            <h2>Tasks</h2>
            {tasks.length === 0 ? (
              <EmptyState icon="📋" title="No tasks yet"
                message={isOrg ? 'Break the deliverables into tasks and assign them to team members.' : 'The organisation has not added tasks yet.'} />
            ) : tasks.map((task) => (
              <div className="review-row workspace-row" key={task._id}>
                <div className="grow">
                  <strong className={task.status === 'done' ? 'task-done' : ''}>{task.title}</strong>
                  {task.description && <p className="small muted">{task.description}</p>}
                  <p className="small muted">
                    {task.assignee ? `Assigned to ${task.assignee.name || 'team member'}` : 'Unassigned'}
                  </p>
                </div>
                <StatusBadge status={task.status} />
                <label className="inline-select">Status
                  <select value={task.status || 'todo'} disabled={busy}
                    onChange={(e) => act(
                      () => challengesApi.updateTask(id, task._id, { status: e.target.value }),
                      'Task updated')}>
                    <option value="todo">To do</option>
                    <option value="doing">Doing</option>
                    <option value="done">Done</option>
                  </select>
                </label>
                {isOrg && (
                  <label className="inline-select">Assignee
                    <select value={idOf(task.assignee)} disabled={busy}
                      onChange={(e) => act(
                        () => challengesApi.updateTask(id, task._id, { assignee: e.target.value || null }),
                        'Task reassigned')}>
                      <option value="">Unassigned</option>
                      {team.map((m) => (
                        <option key={idOf(m.student)} value={idOf(m.student)}>
                          {m.student?.name || 'Student'}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            ))}
            {isOrg && (
              <form className="task-form" onSubmit={(e) => {
                e.preventDefault();
                act(() => challengesApi.createTask(id, {
                  title: taskForm.title, description: taskForm.description,
                  assignee: taskForm.assignee || undefined,
                }), 'Task added').then(() => setTaskForm({ title: '', description: '', assignee: '' }));
              }}>
                <h3>Add a task</h3>
                <div className="form-grid">
                  <label>Title<input required maxLength={160} value={taskForm.title}
                    onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })} /></label>
                  <label>Assign to
                    <select value={taskForm.assignee}
                      onChange={(e) => setTaskForm({ ...taskForm, assignee: e.target.value })}>
                      <option value="">Unassigned</option>
                      {team.map((m) => (
                        <option key={idOf(m.student)} value={idOf(m.student)}>
                          {m.student?.name || 'Student'}
                        </option>
                      ))}
                    </select></label>
                </div>
                <label>Description<textarea rows={2} maxLength={500} value={taskForm.description}
                  onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })} /></label>
                <button className="btn btn-primary" disabled={busy}>Add task</button>
              </form>
            )}
          </section>

          <section className="card section-gap">
            <h2>Submissions</h2>
            {submissions.length === 0 ? (
              <EmptyState icon="📦" title="No submissions yet"
                message={role === 'student' ? 'Submit links to your work for organisation review.' : 'Student work will appear here for review.'} />
            ) : submissions.map((s) => (
              <article className="review-row workspace-row" key={s._id}>
                <div className="grow">
                  <strong>{s.title}</strong>{' '}
                  {s.status && <StatusBadge status={s.status} />}
                  <p className="small muted">
                    {s.student?.name ? `by ${s.student.name}` : ''}
                    {s.createdAt ? ` · ${new Date(s.createdAt).toLocaleDateString('en-IN')}` : ''}
                  </p>
                  {s.link && <p className="small"><a href={s.link} target="_blank" rel="noreferrer">{s.link} ↗</a></p>}
                  {s.note && <p className="small">{s.note}</p>}
                  {s.feedback && <p className="small"><strong>Organisation feedback:</strong> {s.feedback}</p>}
                  {isOrg && s.status !== 'approved' && (
                    <div className="review-actions">
                      <label>Review feedback
                        <textarea rows={2} maxLength={1000} value={reviewFeedback[s._id] || ''}
                          onChange={(e) => setReviewFeedback({ ...reviewFeedback, [s._id]: e.target.value })}
                          placeholder="Required when requesting changes" /></label>
                      <div className="row-gap wrap">
                        <button className="btn btn-primary btn-small" disabled={busy}
                          onClick={() => review(s, 'approved')}>Approve</button>
                        <button className="btn btn-ghost btn-small" disabled={busy}
                          onClick={() => review(s, 'changes-requested')}>Request changes</button>
                      </div>
                    </div>
                  )}
                </div>
              </article>
            ))}
            {role === 'student' && (
              <form className="task-form" onSubmit={(e) => {
                e.preventDefault();
                act(() => challengesApi.submitWork(id, submissionForm), 'Work submitted for review')
                  .then(() => setSubmissionForm({ title: '', link: '', note: '' }));
              }}>
                <h3>Submit work</h3>
                <div className="form-grid">
                  <label>Title<input required maxLength={160} value={submissionForm.title}
                    onChange={(e) => setSubmissionForm({ ...submissionForm, title: e.target.value })}
                    placeholder="e.g. Ordering page v1" /></label>
                  <label>Link<input required value={submissionForm.link}
                    onChange={(e) => setSubmissionForm({ ...submissionForm, link: e.target.value })}
                    placeholder="https://github.com/… or live demo" /></label>
                </div>
                <label>Note<textarea rows={2} maxLength={1000} value={submissionForm.note}
                  onChange={(e) => setSubmissionForm({ ...submissionForm, note: e.target.value })}
                  placeholder="What is done, what is pending" /></label>
                <button className="btn btn-primary" disabled={busy}>Submit for review</button>
              </form>
            )}
          </section>
        </div>

        <div>
          <section className="card section-gap">
            <h2>Team</h2>
            {team.length === 0 ? (
              <EmptyState icon="👥" title="No team members yet"
                message="Accepted students who accept the terms will appear here." />
            ) : team.map((m, i) => (
              <div className="review-row workspace-row" key={idOf(m.student) || i}>
                <Avatar user={typeof m.student === 'object' ? m.student : { name: 'Student' }} size={40} />
                <div className="grow">
                  <strong>{m.student?.name || 'Student'}</strong>
                  <p className="muted small">{m.role || 'Team member'}</p>
                </div>
                <span className={`badge ${m.termsAcceptedAt ? 'badge-accepted' : 'badge-pending'}`}>
                  {m.termsAcceptedAt ? 'Terms accepted' : 'Terms pending'}
                </span>
              </div>
            ))}
            <p className="small muted">Coordinate day-to-day in <Link to="/chat">Chat</Link>.</p>
          </section>

          <section className="card section-gap">
            <h2>Announcements</h2>
            {announcements.length === 0 ? (
              <EmptyState icon="📣" title="No announcements yet"
                message={isOrg ? 'Post updates the whole team should see.' : 'Organisation updates will appear here.'} />
            ) : announcements.map((a, i) => (
              <article className="review-row" key={a._id || i}>
                <div>
                  <strong>{a.title}</strong>
                  <p className="small">{a.body}</p>
                  {a.createdAt && <p className="muted small">{new Date(a.createdAt).toLocaleDateString('en-IN')}</p>}
                </div>
              </article>
            ))}
            {(isOrg || isAdmin) && (
              <form className="task-form" onSubmit={(e) => {
                e.preventDefault();
                act(() => challengesApi.announce(id, announcementForm), 'Announcement posted')
                  .then(() => setAnnouncementForm({ title: '', body: '' }));
              }}>
                <h3>Post announcement</h3>
                <label>Title<input required maxLength={160} value={announcementForm.title}
                  onChange={(e) => setAnnouncementForm({ ...announcementForm, title: e.target.value })} /></label>
                <label>Message<textarea required rows={3} maxLength={2000} value={announcementForm.body}
                  onChange={(e) => setAnnouncementForm({ ...announcementForm, body: e.target.value })} /></label>
                <button className="btn btn-primary" disabled={busy}>Post announcement</button>
              </form>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
