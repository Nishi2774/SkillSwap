import { useCallback, useEffect, useState } from 'react';
import { portfolioApi, resolveAvatar } from '../services/api';
import { useToast } from '../context/ToastContext';
import Avatar from './Avatar';
import EmptyState from './EmptyState';
import ConfirmDialog from './ConfirmDialog';
import Skeleton from './Skeleton';

// Proof of skills: portfolio items + verified collaborator endorsements.
// Used on the owner's profile (add/delete) and on student profiles (endorse).
export default function PortfolioSection({ userId, isOwn = false }) {
  const { toast } = useToast();
  const [items, setItems] = useState(null);
  const [form, setForm] = useState({ title: '', description: '', skills: '', link: '' });
  const [image, setImage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState({});
  const [confirmDelete, setConfirmDelete] = useState(null);

  const load = useCallback(() => {
    portfolioApi.forUser(userId).then((d) => setItems(d.items)).catch((err) => toast(err.message, 'error'));
  }, [userId, toast]);
  useEffect(() => { load(); }, [load]);

  const addItem = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const data = new FormData();
      Object.entries(form).forEach(([k, v]) => { if (v) data.append(k, v); });
      if (image) data.append('image', image);
      await portfolioApi.create(data);
      toast('Portfolio item added — proof of your skills');
      setForm({ title: '', description: '', skills: '', link: '' });
      setImage(null);
      load();
    } catch (err) { toast(err.message, 'error'); }
    finally { setBusy(false); }
  };

  const endorse = async (item) => {
    const text = (feedback[item._id] || '').trim();
    if (text.length < 3) { toast('Write a short endorsement first', 'error'); return; }
    try {
      await portfolioApi.endorse(item._id, text);
      toast('Endorsement published as verified feedback');
      setFeedback({ ...feedback, [item._id]: '' });
      load();
    } catch (err) { toast(err.message, 'error'); }
  };

  const remove = async () => {
    try {
      await portfolioApi.remove(confirmDelete._id);
      toast('Portfolio item deleted');
      setConfirmDelete(null);
      load();
    } catch (err) { toast(err.message, 'error'); }
  };

  return (
    <section className="portfolio-section">
      <h2>Proof of skills {items ? `(${items.length})` : ''}</h2>
      {items === null ? <Skeleton rows={2} label="Loading portfolio…" />
        : items.length === 0 ? (
          <EmptyState icon="🏆" title="No portfolio items yet"
            message={isOwn
              ? 'Add real work — a project, design or demo — so students can see what you can do.'
              : 'This student has not added portfolio work yet.'} />
        ) : (
          <div className="card-grid">
            {items.map((item) => (
              <article className="card portfolio-card" key={item._id}>
                {item.imageUrl && (
                  <img className="portfolio-image" src={resolveAvatar(item.imageUrl)} alt={item.title} />
                )}
                <h3>{item.title}</h3>
                {item.description && <p className="muted">{item.description}</p>}
                {item.skills?.length > 0 && (
                  <div className="skill-tags">
                    {item.skills.map((s) => <span className="skill-tag offer" key={s}>{s}</span>)}
                  </div>
                )}
                <div className="row-gap align-center wrap">
                  {item.link && <a href={item.link} target="_blank" rel="noreferrer">View work ↗</a>}
                  {item.project?.title && <span className="badge badge-accepted">from project: {item.project.title}</span>}
                </div>
                {item.endorsements?.length > 0 && (
                  <div className="endorsement-list">
                    <h4>✓ Verified endorsements ({item.endorsementCount})</h4>
                    {item.endorsements.map((e) => (
                      <div className="review-row" key={e._id}>
                        <Avatar user={e.endorser} size={36} />
                        <div>
                          <strong>{e.endorser?.name}</strong>{' '}
                          <span className="badge badge-completed">verified {e.sourceType}</span>
                          <p className="small">{e.feedback}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {isOwn ? (
                  <button className="btn btn-ghost btn-small" onClick={() => setConfirmDelete(item)}>Delete</button>
                ) : (
                  <div className="endorse-form">
                    <label>Endorse this work (collaborators only)
                      <textarea rows={2} maxLength={600}
                        placeholder="What did they deliver when you worked together?"
                        value={feedback[item._id] || ''}
                        onChange={(e) => setFeedback({ ...feedback, [item._id]: e.target.value })} />
                    </label>
                    <button className="btn btn-primary btn-small" onClick={() => endorse(item)}>
                      Publish verified endorsement
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}

      {isOwn && (
        <form className="card auth-card" onSubmit={addItem}>
          <h3>Add portfolio work</h3>
          <label>Title<input required minLength={3} maxLength={120} value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="e.g. Bakery website built with React" /></label>
          <label>Description<textarea rows={3} maxLength={1000} value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
          <div className="form-grid">
            <label>Skills demonstrated (comma separated)
              <input value={form.skills} onChange={(e) => setForm({ ...form, skills: e.target.value })}
                placeholder="React, UI Design" /></label>
            <label>Link (GitHub / live demo)
              <input value={form.link} onChange={(e) => setForm({ ...form, link: e.target.value })}
                placeholder="https://github.com/you/project" /></label>
          </div>
          <label>Image (optional, PNG/JPG/WebP, max 2MB)
            <input type="file" accept="image/png,image/jpeg,image/webp"
              onChange={(e) => setImage(e.target.files?.[0] || null)} /></label>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Adding…' : 'Add to portfolio'}</button>
        </form>
      )}
      <ConfirmDialog open={Boolean(confirmDelete)} title="Delete this portfolio item?"
        message="Its endorsements will be deleted too. This cannot be undone."
        confirmLabel="Delete item" danger
        onCancel={() => setConfirmDelete(null)} onConfirm={remove} />
    </section>
  );
}
