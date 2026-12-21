export default function SkillTag({ skill, tone = 'offer', matched = false }) {
  return (
    <span
      className={`skill-tag ${tone}${matched ? ' matched' : ''}`}
      title={matched
        ? `Complementary match · ${skill.category || ''} · ${skill.level || 'Intermediate'}`
        : `${skill.category || ''} · ${skill.level || 'Intermediate'}`}
    >
      {skill.name}
      <small>{matched ? '✓ match' : (skill.level || 'Intermediate')}</small>
    </span>
  );
}
