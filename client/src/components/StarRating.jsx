// Read-only stars for display; pass onRate to make it an interactive picker.
export default function StarRating({ value=0, count, onRate }) {
  return (
    <span className="stars" aria-label={`Rated ${value} out of 5`}>
      {[1,2,3,4,5].map((star) => (
        <button key={star} type="button" disabled={!onRate}
          className={`star ${star <= Math.round(value) ? 'filled' : ''} ${onRate ? 'clickable' : ''}`}
          onClick={() => onRate && onRate(star)} aria-label={`${star} star`}>
          ★
        </button>
      ))}
      {count !== undefined && <span className="stars-count">{value ? value.toFixed(1) : 'New'}{count ? ` (${count})` : ''}</span>}
    </span>
  );
}
