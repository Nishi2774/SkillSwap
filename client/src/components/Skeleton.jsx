// Simple loading placeholders so pages don't jump while data loads.
export default function Skeleton({ rows = 3, label = 'Loading…' }) {
  return (
    <div className="skeleton-wrap" role="status" aria-label={label}>
      {Array.from({ length: rows }).map((_, i) => <div key={i} className="skeleton-row" />)}
      <span className="muted small">{label}</span>
    </div>
  );
}
