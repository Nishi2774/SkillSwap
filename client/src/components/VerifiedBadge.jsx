// Trust indicator: shown only when a student has completed real exchanges
// on SkillSwap (both parties confirmed completion, so it cannot be faked).
export default function VerifiedBadge({ count = 0 }) {
  if (!count) return null;
  return (
    <span className="verified-badge" title="Verified completed exchanges — both students confirmed the swap happened">
      ✓ {count} verified swap{count === 1 ? '' : 's'}
    </span>
  );
}
