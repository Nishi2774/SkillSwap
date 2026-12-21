// Read-only stars for display; pass onRate to make it an interactive picker.
export default function StarRating({ value=0, count, onRate }) {
  if (!onRate) {
    return (
      <span className="stars" role="img" aria-label={`Rated ${value} out of 5`}>
        <span aria-hidden="true">
          {[1,2,3,4,5].map((star) => (
            <span key={star} className={`star ${star <= Math.round(value) ? 'filled' : ''}`}>★</span>
          ))}
        </span>
        {count !== undefined && <span className="stars-count">{value ? value.toFixed(1) : 'New'}{count ? ` (${count})` : ''}</span>}
      </span>
    );
  }
  return (
    <span className="stars" role="radiogroup" aria-label="Your rating">
      {[1,2,3,4,5].map((star) => (
        <button key={star} type="button" role="radio" aria-checked={star === value}
          className={`star clickable ${star <= Math.round(value) ? 'filled' : ''}`}
          onClick={() => onRate(star)} aria-label={`${star} star`}>
          ★
        </button>
      ))}
      {count !== undefined && <span className="stars-count">{value ? value.toFixed(1) : 'New'}{count ? ` (${count})` : ''}</span>}
    </span>
  );
}
