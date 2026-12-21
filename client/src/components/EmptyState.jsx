import { Link } from 'react-router-dom';

// Consistent empty state: icon, heading, explanation, optional call to action.
export default function EmptyState({ icon = '🌱', title, message, actionLabel, actionTo, onAction }) {
  return (
    <div className="empty-state" role="status">
      <div className="empty-icon" aria-hidden="true">{icon}</div>
      <h3>{title}</h3>
      {message && <p className="muted">{message}</p>}
      {actionLabel && actionTo && <Link className="btn btn-primary" to={actionTo}>{actionLabel}</Link>}
      {actionLabel && onAction && <button className="btn btn-primary" onClick={onAction}>{actionLabel}</button>}
    </div>
  );
}
