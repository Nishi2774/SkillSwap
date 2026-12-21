// Intelligent skill matching (v2).
//
// A match is scored from several explainable signals, each 0..1, combined with
// fixed weights. Signals with no data (e.g. neither student listed availability)
// are excluded and the remaining weights are renormalised, so a perfect skill
// swap still scores 100 even with a sparse profile. If there is no skill
// overlap at all the score is 0 — availability alone is not a match.
//
//   skillFit       35  they teach what I want to learn
//   reciprocalFit  25  I teach what they want to learn
//   availability   15  overlapping free day/time slots (+ session-mode fit)
//   experienceFit  10  teacher level vs learner level on matched skills
//   goals          10  shared learning goals
//   reputation      5  ratings + verified completed exchanges
const norm = (s) => String(s || '').trim().toLowerCase();
const names = (skills = []) => skills.map((s) => norm(s.name)).filter(Boolean);
const overlap = (a, b) => [...new Set(a.filter((x) => b.includes(x)))];
const display = (list, source = []) =>
  source.filter((s) => list.includes(norm(s.name))).map((s) => s.name);

const LEVELS = { Beginner: 1, Intermediate: 2, Advanced: 3 };
const levelOf = (skills, name) => {
  const skill = (skills || []).find((s) => norm(s.name) === name);
  return skill && LEVELS[skill.level] ? LEVELS[skill.level] : null;
};

// Teacher should ideally be at or above the learner's current level.
const experienceScore = (pairs) => {
  const scores = [];
  for (const { teacherLevel, learnerLevel } of pairs) {
    if (!teacherLevel || !learnerLevel) continue;
    const diff = teacherLevel - learnerLevel;
    scores.push(diff >= 1 ? 1 : diff === 0 ? 0.8 : diff === -1 ? 0.5 : 0.25);
  }
  return scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null;
};

const availabilitySlots = (user) => {
  const slots = [];
  for (const entry of user.availability || []) {
    for (const slot of entry.slots || []) slots.push(`${entry.day}-${slot}`);
  }
  return slots;
};
const prettySlot = (slot) => {
  const [day, part] = slot.split('-');
  return `${day} ${part}s`;
};

const computeMatch = (me, other) => {
  const myWanted = names(me.skillsWanted);
  const myOffered = names(me.skillsOffered);
  const theirWanted = names(other.skillsWanted);
  const theirOffered = names(other.skillsOffered);

  const theyTeachMe = overlap(theirOffered, myWanted);
  const iTeachThem = overlap(myOffered, theirWanted);
  const matchedSkills = [...new Set([
    ...display(theyTeachMe, other.skillsOffered),
    ...display(iTeachThem, me.skillsOffered),
  ])];

  const empty = {
    matchPercentage: 0, matchedSkills: [], matchReasons: [],
    matchBreakdown: { skillFit: 0, reciprocalFit: 0, availability: null, experienceFit: null, goals: null, reputation: null },
  };
  if (!theyTeachMe.length && !iTeachThem.length) return empty;

  const reasons = [];
  const components = [];
  const add = (key, score, weight) => {
    if (score !== null && score !== undefined) components.push({ key, score, weight });
  };

  if (myWanted.length) add('skillFit', theyTeachMe.length / myWanted.length, 35);
  if (theirWanted.length) add('reciprocalFit', iTeachThem.length / theirWanted.length, 25);
  for (const skill of display(theyTeachMe, other.skillsOffered)) {
    reasons.push(`Teaches ${skill}, which you want to learn`);
  }
  for (const skill of display(iTeachThem, me.skillsOffered)) {
    reasons.push(`Wants to learn ${skill}, which you can teach`);
  }

  const mySlots = availabilitySlots(me);
  const theirSlots = availabilitySlots(other);
  if (mySlots.length && theirSlots.length) {
    const shared = overlap(mySlots, theirSlots);
    let score = shared.length / Math.min(mySlots.length, theirSlots.length);
    const myMode = me.sessionMode || 'both';
    const theirMode = other.sessionMode || 'both';
    const modeFit = myMode === 'both' || theirMode === 'both' || myMode === theirMode;
    if (!modeFit) score *= 0.5;
    add('availability', score, 15);
    if (shared.length) reasons.push(`Both free ${shared.slice(0, 2).map(prettySlot).join(' and ')}`);
    if (modeFit && myMode !== 'both') reasons.push(`Both prefer ${myMode} sessions`);
  }

  const expScore = experienceScore([
    ...theyTeachMe.map((n) => ({
      teacherLevel: levelOf(other.skillsOffered, n), learnerLevel: levelOf(me.skillsWanted, n),
    })),
    ...iTeachThem.map((n) => ({
      teacherLevel: levelOf(me.skillsOffered, n), learnerLevel: levelOf(other.skillsWanted, n),
    })),
  ]);
  add('experienceFit', expScore, 10);
  if (expScore !== null && expScore >= 0.8) reasons.push('Experience levels fit well for teaching each other');

  const myGoals = (me.learningGoals || []).map(norm).filter(Boolean);
  const theirGoals = (other.learningGoals || []).map(norm).filter(Boolean);
  if (myGoals.length && theirGoals.length) {
    const sharedGoals = overlap(myGoals, theirGoals);
    add('goals', sharedGoals.length / Math.min(myGoals.length, theirGoals.length), 10);
    for (const goal of sharedGoals.slice(0, 2)) {
      const original = (other.learningGoals || []).find((g) => norm(g) === goal);
      reasons.push(`Shared learning goal: ${original || goal}`);
    }
  }

  if ((other.ratingCount || 0) > 0 || (other.completedExchangesCount || 0) > 0) {
    const ratingPart = other.ratingCount ? (other.averageRating || 0) / 5 : 0.5;
    const historyPart = Math.min((other.completedExchangesCount || 0) / 3, 1);
    add('reputation', 0.7 * ratingPart + 0.3 * historyPart, 5);
    if ((other.averageRating || 0) >= 4.5 && other.ratingCount) {
      reasons.push(`Highly rated (${other.averageRating}/5 from ${other.ratingCount} review${other.ratingCount === 1 ? '' : 's'})`);
    }
    if (other.completedExchangesCount) {
      reasons.push(`${other.completedExchangesCount} verified completed exchange${other.completedExchangesCount === 1 ? '' : 's'}`);
    }
  }

  const totalWeight = components.reduce((sum, c) => sum + c.weight, 0);
  const weighted = components.reduce((sum, c) => sum + c.score * c.weight, 0) / totalWeight;
  const breakdown = { skillFit: 0, reciprocalFit: 0, availability: null, experienceFit: null, goals: null, reputation: null };
  for (const c of components) breakdown[c.key] = Math.round(c.score * 100);

  return {
    matchPercentage: Math.min(100, Math.round(weighted * 100)),
    matchedSkills,
    matchReasons: reasons,
    matchBreakdown: breakdown,
  };
};

module.exports = { computeMatch, availabilitySlots };
