const LABELS = {
  awaiting_confirmation: 'Awaiting confirmation',
  disputed: 'Disputed',
  'in-progress': 'In progress',
  'no-show': 'No-show',
  'changes-requested': 'Changes requested',
};
export default function StatusBadge({ status }) {
  if (!status) return null;
  return <span className={`badge badge-${status}`}>{LABELS[status] || status}</span>;
}
