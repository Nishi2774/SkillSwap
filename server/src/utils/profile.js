// Profile completion: percentage of profile fields the student has filled in.
// Kept as a pure function so it is easy to explain and unit-test.
const profileCompletion = (user) => {
  if (!user) return 0;
  const checks = [
    Boolean(user.name),
    Boolean(user.email),
    Boolean(user.college),
    Boolean(user.bio),
    Boolean(user.experience),
    Boolean(user.avatarUrl),
    Array.isArray(user.skillsOffered) && user.skillsOffered.length > 0,
    Array.isArray(user.skillsWanted) && user.skillsWanted.length > 0,
    Boolean(user.socialLinks && (user.socialLinks.github || user.socialLinks.linkedin || user.socialLinks.portfolio)),
    Boolean(user.isEmailVerified),
    Array.isArray(user.availability) && user.availability.length > 0,
    Array.isArray(user.learningGoals) && user.learningGoals.length > 0,
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
};
module.exports = { profileCompletion };
