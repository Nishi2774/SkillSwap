import { useEffect, useState } from 'react';
import { reportsApi, REPORT_REASONS } from '../services/api';
import { useToast } from '../context/ToastContext';

// Report an organisation or challenge. Admins review reports in /admin.
export default function ReportDialog({ open, targetType, targetId, targetLabel, onClose }) {
  const { toast } = useToast();
  const [reason, setReason] = useState('suspicious');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) { setReason('suspicious'); setDetails(''); }
    const onKey = (e) => { if (e.key === 'Escape' && open) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await reportsApi.create({ targetType, targetId, reason, details: details.trim() });
      toast('Report sent — SkillSwap admins will review it');
      onClose();
    } catch (err) { toast(err.message, 'error'); }
    finally { setBusy(false); }
  };
  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <form className="dialog card" role="alertdialog" aria-modal="true" aria-labelledby="report-title"
        onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <h3 id="report-title">Report {targetType === 'organisation' ? 'organisation' : 'challenge'}</h3>
        {targetLabel && <p className="muted small">{targetLabel}</p>}
        <label>Reason
          <select value={reason} onChange={(e) => setReason(e.target.value)}>
            {REPORT_REASONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label>Details
          <textarea rows={3} maxLength={1000} value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder="What looks wrong? Links or specifics help admins act faster." />
        </label>
        <div className="row-gap dialog-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button className="btn btn-danger" disabled={busy}>{busy ? 'Sending…' : 'Send report'}</button>
        </div>
      </form>
    </div>
  );
}
