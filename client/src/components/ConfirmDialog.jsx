import { useEffect, useId, useRef } from 'react';

// Accessible confirmation dialog for destructive/irreversible actions.
// Focus starts on Cancel for danger dialogs, Tab is trapped inside, focus
// returns to the trigger on close, Escape/backdrop are ignored while busy.
// Usage: <ConfirmDialog open title message confirmLabel danger onConfirm onCancel />
export default function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', cancelLabel = 'Cancel', danger = false, busy = false, onConfirm, onCancel }) {
  const cancelRef = useRef(null);
  const confirmRef = useRef(null);
  const dialogRef = useRef(null);
  const uid = useId();
  const titleId = `confirm-title-${uid}`;
  const messageId = `confirm-message-${uid}`;
  useEffect(() => {
    if (!open) return undefined;
    const previouslyFocused = document.activeElement;
    (danger ? cancelRef.current : confirmRef.current)?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape' && !busy) onCancel();
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll('button:not([disabled])');
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (previouslyFocused?.focus) previouslyFocused.focus();
    };
  }, [open, busy, danger, onCancel]);
  if (!open) return null;
  return (
    <div className="dialog-backdrop" onClick={() => { if (!busy) onCancel(); }}>
      <div ref={dialogRef} className="dialog card" role="alertdialog" aria-modal="true" aria-labelledby={titleId}
        aria-describedby={messageId} onClick={(e) => e.stopPropagation()}>
        <h3 id={titleId}>{title}</h3>
        <p id={messageId} className="muted">{message}</p>
        <div className="row-gap dialog-actions">
          <button ref={cancelRef} className="btn btn-ghost" onClick={onCancel} disabled={busy}>{cancelLabel}</button>
          <button ref={confirmRef} className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
            onClick={onConfirm} disabled={busy}>{busy ? 'Working…' : confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}
