import { useState } from 'react';
import StarRating from './StarRating';
import { reviewsApi } from '../services/api';
import { useToast } from '../context/ToastContext';

// Rate + review the other student after a completed exchange (once per exchange).
export default function ReviewForm({ exchange, otherName, onDone }) {
  const { toast } = useToast();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await reviewsApi.create({ exchangeRequestId: exchange._id, rating, comment });
      toast(`Thanks! You rated ${otherName} ${rating}/5`);
      onDone && onDone();
    } catch (err) { toast(err.message, 'error'); }
    finally { setBusy(false); }
  };
  return (
    <form className="review-form" onSubmit={submit}>
      <span id="review-rating-label">Rate {otherName}</span>
      <StarRating value={rating} onRate={setRating} />
      <textarea aria-label={`Review comment for ${otherName}`} value={comment} onChange={(e) => setComment(e.target.value)} rows={2}
        maxLength={600} placeholder="How was the swap? (optional)" />
      <button className="btn btn-primary btn-small" disabled={busy}>{busy ? 'Submitting…' : 'Submit review'}</button>
    </form>
  );
}
