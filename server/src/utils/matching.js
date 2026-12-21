// Smart skill matching.
// A good swap is two-directional: they can teach me something I want (60% weight)
// and I can teach them something they want (40% weight). Skill names are compared
// case-insensitively; exact-name overlap keeps the score explainable.
const names = (skills = []) => skills.map((s) => String(s.name || '').trim().toLowerCase()).filter(Boolean);

const overlap = (a, b) => a.filter((x) => b.includes(x));

const computeMatch = (me, other) => {
  const myWanted = names(me.skillsWanted);
  const myOffered = names(me.skillsOffered);
  const theirWanted = names(other.skillsWanted);
  const theirOffered = names(other.skillsOffered);

  const theyTeachMe = overlap(theirOffered, myWanted);
  const iTeachThem = overlap(myOffered, theirWanted);

  const parts = [];
  if (myWanted.length) parts.push({ score: theyTeachMe.length / myWanted.length, weight: 0.6 });
  if (theirWanted.length) parts.push({ score: iTeachThem.length / theirWanted.length, weight: 0.4 });
  if (!parts.length) return { matchPercentage: 0, matchedSkills: [] };

  const totalWeight = parts.reduce((sum, p) => sum + p.weight, 0);
  const weighted = parts.reduce((sum, p) => sum + p.score * p.weight, 0) / totalWeight;
  const display = (list, source) => source.filter((s) => list.includes(String(s.name).trim().toLowerCase())).map((s) => s.name);
  return {
    matchPercentage: Math.min(100, Math.round(weighted * 100)),
    matchedSkills: [...new Set([...display(theyTeachMe, other.skillsOffered || []), ...display(iTeachThem, me.skillsOffered || [])])],
  };
};
module.exports = { computeMatch };
