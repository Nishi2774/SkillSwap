require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const User = require('./models/User');
const ExchangeRequest = require('./models/ExchangeRequest');

// Demo data. Every seeded account uses the password: Demo@123
const DEMO_PASSWORD = 'Demo@123';
const s = (name, category, level = 'Intermediate') => ({ name, category, level });

const users = [
  {
    name: 'Demo Student', email: 'demo@skillswap.dev', college: 'Frigga Institute of Technology',
    bio: 'Final-year CSE student. I teach React and want to finally learn the guitar.',
    skillsOffered: [s('React', 'Programming', 'Advanced'), s('JavaScript', 'Programming')],
    skillsWanted: [s('Guitar', 'Music', 'Beginner'), s('Spanish', 'Languages', 'Beginner')],
  },
  {
    name: 'Aarav Mehta', email: 'aarav@skillswap.dev', college: 'Frigga Institute of Technology',
    bio: 'DSA enthusiast, competitive programmer.',
    skillsOffered: [s('Data Structures', 'Programming', 'Advanced'), s('Python', 'Programming')],
    skillsWanted: [s('UI Design', 'Design'), s('Public Speaking', 'Business')],
  },
  {
    name: 'Priya Sharma', email: 'priya@skillswap.dev', college: 'City Arts College',
    bio: 'Design student who loves teaching Figma basics.',
    skillsOffered: [s('UI Design', 'Design', 'Advanced'), s('Figma', 'Design')],
    skillsWanted: [s('React', 'Programming'), s('Data Structures', 'Programming', 'Beginner')],
  },
  {
    name: 'Kabir Singh', email: 'kabir@skillswap.dev', college: 'Frigga Institute of Technology',
    bio: 'Playing guitar for 6 years, happy to swap lessons for coding help.',
    skillsOffered: [s('Guitar', 'Music', 'Advanced'), s('Music Theory', 'Music')],
    skillsWanted: [s('JavaScript', 'Programming'), s('Node.js', 'Programming', 'Beginner')],
  },
  {
    name: 'Ananya Iyer', email: 'ananya@skillswap.dev', college: 'City Arts College',
    bio: 'Language nerd. Fluent in Spanish and French.',
    skillsOffered: [s('Spanish', 'Languages', 'Advanced'), s('French', 'Languages')],
    skillsWanted: [s('Photography', 'Other'), s('React', 'Programming', 'Beginner')],
  },
  {
    name: 'Rohan Verma', email: 'rohan@skillswap.dev', college: 'Frigga Institute of Technology',
    bio: 'Backend developer, MongoDB and Node are my thing.',
    skillsOffered: [s('Node.js', 'Programming', 'Advanced'), s('MongoDB', 'Programming')],
    skillsWanted: [s('Guitar', 'Music', 'Beginner'), s('UI Design', 'Design', 'Beginner')],
  },
  {
    name: 'Sneha Patel', email: 'sneha@skillswap.dev', college: 'National Business School',
    bio: 'Marketing student, can help with pitches and presentations.',
    skillsOffered: [s('Public Speaking', 'Business', 'Advanced'), s('Marketing', 'Business')],
    skillsWanted: [s('Python', 'Programming', 'Beginner'), s('Spanish', 'Languages')],
  },
];

(async () => {
  await connectDB();
  await ExchangeRequest.deleteMany({});
  await User.deleteMany({ email: { $in: users.map((u) => u.email) } });
  const created = await User.create(users.map((u) => ({ ...u, password: DEMO_PASSWORD })));
  const demo = created[0];
  const kabir = created.find((u) => u.email === 'kabir@skillswap.dev');
  const priya = created.find((u) => u.email === 'priya@skillswap.dev');
  await ExchangeRequest.create([
    {
      from: kabir._id, to: demo._id, offeredSkill: 'Guitar', wantedSkill: 'JavaScript',
      message: 'Hi! I can teach you guitar basics if you help me with JavaScript.', status: 'pending',
    },
    {
      from: demo._id, to: priya._id, offeredSkill: 'React', wantedSkill: 'UI Design',
      message: 'Would love to swap React help for UI design feedback.', status: 'accepted',
    },
  ]);
  console.log(`Seeded ${created.length} users and 2 exchange requests.`);
  console.log(`Demo login -> email: demo@skillswap.dev  password: ${DEMO_PASSWORD}`);
  await mongoose.disconnect();
})().catch((err) => { console.error(err); process.exit(1); });
