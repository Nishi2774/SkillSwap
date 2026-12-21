import Avatar from './Avatar';
import StatusBadge from './StatusBadge';

// One learning session. Actions are supplied by the parent page.
// Credit states: awaiting_confirmation = taught, credits pending the
// learner's confirmation (or auto-confirm); disputed = frozen for admin.
export default function SessionCard({ session, currentUserId, children }) {
  const iTeach = String(session.teacher?._id || session.teacher) === String(currentUserId);
  const partner = iTeach ? session.learner : session.teacher;
  const when = new Date(session.scheduledAt);
  const credits = `${session.durationHours} credit${session.durationHours === 1 ? '' : 's'}`;
  const creditNote = {
    completed: ' transferred',
    awaiting_confirmation: ' pending learner confirmation',
    disputed: ' frozen while disputed',
  }[session.status] || ' on completion';
  const disputeReason = session.disputeReason || session.disputedReason || session.dispute?.reason;
  return (
    <article className="card session-card">
      <div className="row-between align-center wrap">
        <h3>{session.topic}</h3>
        <StatusBadge status={session.status} />
      </div>
      <p className="muted small">
        {session.mentorship?.skill ? `${session.mentorship.skill} · ` : ''}
        {iTeach ? 'You teach' : 'You learn'} · {session.durationHours}h · {session.mode}
        {session.location ? ` · ${session.location}` : ''}
      </p>
      <p className="small">
        📅 {when.toLocaleDateString()} at {when.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
        {' '}· 🪙 {credits}{creditNote}
      </p>
      <div className="row-gap align-center">
        <Avatar user={partner} size={30} />
        <span className="small muted">with {partner?.name}</span>
      </div>
      {session.status === 'awaiting_confirmation' && (
        <p className="session-state-note" role="status">
          {iTeach
            ? 'Waiting for learner confirmation — your credits release when they confirm, or automatically after the confirmation window.'
            : 'Your teacher marked this session complete. Confirm it to release their credits — or dispute it if the session did not happen as agreed. If you do nothing, credits auto-confirm after the confirmation window.'}
        </p>
      )}
      {session.status === 'disputed' && (
        <p className="session-state-note disputed" role="status">
          This session is disputed, so its credits are frozen. An admin will review
          {disputeReason ? <> the reason (“{disputeReason}”)</> : ' it'} and either release
          the credits to the teacher or cancel the session.
        </p>
      )}
      {session.progressNotes && <p className="small">📝 {session.progressNotes}</p>}
      {children && <div className="row-gap session-actions">{children}</div>}
    </article>
  );
}
