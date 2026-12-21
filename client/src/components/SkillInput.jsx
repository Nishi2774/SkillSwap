import { CATEGORIES } from '../services/api';

// Editable list of { name, category, level } skills used on Register and Profile.
export default function SkillInput({ label, skills, onChange }) {
  const update = (i, field, value) =>
    onChange(skills.map((s, idx) => (idx === i ? { ...s, [field]: value } : s)));
  const add = () => onChange([...skills, { name: '', category: 'Programming', level: 'Intermediate' }]);
  const remove = (i) => onChange(skills.filter((_, idx) => idx !== i));

  return (
    <fieldset className="skill-input">
      <legend>{label}</legend>
      {skills.map((skill, i) => (
        <div className="skill-input-row" key={i}>
          <input value={skill.name} placeholder="Skill name" aria-label={`${label} ${i + 1} name`} required
            onChange={(e) => update(i, 'name', e.target.value)} />
          <select aria-label={`${label} ${i + 1} category`} value={skill.category} onChange={(e) => update(i, 'category', e.target.value)}>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
          <select aria-label={`${label} ${i + 1} level`} value={skill.level} onChange={(e) => update(i, 'level', e.target.value)}>
            {['Beginner', 'Intermediate', 'Advanced'].map((l) => <option key={l}>{l}</option>)}
          </select>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => remove(i)} aria-label={`Remove skill ${skill.name || i + 1}`}>✕</button>
        </div>
      ))}
      <button type="button" className="btn btn-ghost btn-small" onClick={add}>+ Add skill</button>
    </fieldset>
  );
}
