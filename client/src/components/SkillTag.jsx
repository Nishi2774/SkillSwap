export default function SkillTag({ skill, tone = 'offer' }) {
  return (
    <span className={`skill-tag skill-${tone}`} title={`${skill.category} · ${skill.level || 'Intermediate'}`}>
      {skill.name}
      <small>{skill.category}</small>
    </span>
  );
}
