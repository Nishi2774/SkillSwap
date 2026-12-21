export default function SkillTag({ skill, tone='offer' }) {
  return (
    <span className={`skill-tag ${tone}`} title={`${skill.category} · ${skill.level || 'Intermediate'}`}>
      {skill.name}
      <small>{skill.level || 'Intermediate'}</small>
    </span>
  );
}
