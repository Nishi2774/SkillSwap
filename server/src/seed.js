require('dotenv').config();
const mongoose=require('mongoose');
const connectDB=require('./config/db');
const User=require('./models/User');
const ExchangeRequest=require('./models/ExchangeRequest');
const Conversation=require('./models/Conversation');
const Message=require('./models/Message');
const Notification=require('./models/Notification');
const Review=require('./models/Review');

// Demo data. Every seeded account uses the password: Demo@123
const DEMO_PASSWORD='Demo@123';
const s=(name,category,level='Intermediate')=>({name,category,level});
const social=(gh)=>({github:`https://github.com/${gh}`,linkedin:`https://www.linkedin.com/in/${gh}`,portfolio:''});

const users=[
 {name:'Demo Student',email:'demo@skillswap.dev',college:'Frigga Institute of Technology',
  bio:'Final-year CSE student. I teach React and want to finally learn the guitar.',
  experience:'2 years building React projects; hackathon finalist',socialLinks:social('demo-student'),
  skillsOffered:[s('React','Programming','Advanced'),s('JavaScript','Programming')],
  skillsWanted:[s('Guitar','Music','Beginner'),s('Spanish','Languages','Beginner')]},
 {name:'Aarav Mehta',email:'aarav@skillswap.dev',college:'Frigga Institute of Technology',
  bio:'DSA enthusiast, competitive programmer.',experience:'Codeforces Expert; 500+ problems solved',
  socialLinks:social('aarav-mehta'),
  skillsOffered:[s('Data Structures','Programming','Advanced'),s('Python','Programming')],
  skillsWanted:[s('UI Design','Design'),s('Public Speaking','Business')]},
 {name:'Priya Sharma',email:'priya@skillswap.dev',college:'City Arts College',
  bio:'Design student who loves teaching Figma basics.',experience:'Freelance UI designer, 10+ projects',
  socialLinks:social('priya-sharma'),
  skillsOffered:[s('UI Design','Design','Advanced'),s('Figma','Design')],
  skillsWanted:[s('React','Programming'),s('Data Structures','Programming','Beginner')]},
 {name:'Kabir Singh',email:'kabir@skillswap.dev',college:'Frigga Institute of Technology',
  bio:'Playing guitar for 6 years, happy to swap lessons for coding help.',
  experience:'6 years guitar; college band lead',socialLinks:social('kabir-singh'),
  skillsOffered:[s('Guitar','Music','Advanced'),s('Music Theory','Music')],
  skillsWanted:[s('JavaScript','Programming'),s('Node.js','Programming','Beginner')]},
 {name:'Ananya Iyer',email:'ananya@skillswap.dev',college:'City Arts College',
  bio:'Language nerd. Fluent in Spanish and French.',experience:'DELE B2 Spanish; language club president',
  socialLinks:social('ananya-iyer'),
  skillsOffered:[s('Spanish','Languages','Advanced'),s('French','Languages')],
  skillsWanted:[s('Photography','Other'),s('React','Programming','Beginner')]},
 {name:'Rohan Verma',email:'rohan@skillswap.dev',college:'Frigga Institute of Technology',
  bio:'Backend developer, MongoDB and Node are my thing.',experience:'Backend intern; built 3 production APIs',
  socialLinks:social('rohan-verma'),
  skillsOffered:[s('Node.js','Programming','Advanced'),s('MongoDB','Programming')],
  skillsWanted:[s('Guitar','Music','Beginner'),s('UI Design','Design','Beginner')]},
 {name:'Sneha Patel',email:'sneha@skillswap.dev',college:'National Business School',
  bio:'Marketing student, can help with pitches and presentations.',
  experience:'Won 2 inter-college pitch competitions',socialLinks:social('sneha-patel'),
  skillsOffered:[s('Public Speaking','Business','Advanced'),s('Marketing','Business')],
  skillsWanted:[s('Python','Programming','Beginner'),s('Spanish','Languages')]},
 {name:'Meera Nair',email:'meera@skillswap.dev',college:'City Arts College',
  bio:'Photographer and Spanish learner.',experience:'Campus photography club lead',
  socialLinks:social('meera-nair'),
  skillsOffered:[s('Photography','Other','Advanced'),s('Guitar','Music')],
  skillsWanted:[s('Spanish','Languages'),s('Marketing','Business','Beginner')]},
];

(async()=>{
  await connectDB();
  const emails=users.map((u)=>u.email);
  const old=await User.find({email:{$in:emails}}).select('_id');
  const oldIds=old.map((u)=>u._id);
  await Promise.all([
    Message.deleteMany({$or:[{sender:{$in:oldIds}},{recipient:{$in:oldIds}}]}),
    Conversation.deleteMany({participants:{$in:oldIds}}),
    Notification.deleteMany({user:{$in:oldIds}}),
    Review.deleteMany({$or:[{reviewer:{$in:oldIds}},{reviewee:{$in:oldIds}}]}),
    ExchangeRequest.deleteMany({$or:[{from:{$in:oldIds}},{to:{$in:oldIds}}]}),
  ]);
  await User.deleteMany({email:{$in:emails}});
  const created=await User.create(users.map((u)=>({...u,password:DEMO_PASSWORD,isEmailVerified:true})));
  const byEmail=(e)=>created.find((u)=>u.email===e);
  const demo=byEmail('demo@skillswap.dev'),kabir=byEmail('kabir@skillswap.dev'),
        priya=byEmail('priya@skillswap.dev'),ananya=byEmail('ananya@skillswap.dev');

  const [pending,accepted,completed]=await ExchangeRequest.create([
    {from:kabir._id,to:demo._id,offeredSkill:'Guitar',wantedSkill:'JavaScript',
     message:'Hi! I can teach you guitar basics if you help me with JavaScript.',status:'pending'},
    {from:demo._id,to:priya._id,offeredSkill:'React',wantedSkill:'UI Design',
     message:'Would love to swap React help for UI design feedback.',status:'accepted'},
    {from:demo._id,to:ananya._id,offeredSkill:'React',wantedSkill:'Spanish',
     message:'React basics for conversational Spanish?',status:'completed',
     completedAt:new Date(),completedBy:demo._id},
  ]);

  // Verified completed exchange + reviews both ways.
  await User.updateMany({_id:{$in:[demo._id,ananya._id]}},{$inc:{completedExchangesCount:1}});
  await Review.create([
    {exchangeRequest:completed._id,reviewer:demo._id,reviewee:ananya._id,rating:5,
     comment:'Ananya made Spanish conversation practice fun and structured. Highly recommended!'},
    {exchangeRequest:completed._id,reviewer:ananya._id,reviewee:demo._id,rating:5,
     comment:'Clear React explanations with great examples. I built my first component in one session.'},
  ]);
  await User.findByIdAndUpdate(demo._id,{averageRating:5,ratingCount:1});
  await User.findByIdAndUpdate(ananya._id,{averageRating:5,ratingCount:1});

  // Sample chat on the accepted exchange (demo <-> Priya).
  const conversation=await Conversation.create({
    participants:[demo._id,priya._id],pairKey:Conversation.pairKeyFor(demo._id,priya._id),
    exchangeRequest:accepted._id,lastMessage:'Perfect, see you at the library at 5!',
    lastMessageAt:new Date(),lastMessageBy:priya._id});
  await Message.create([
    {conversation:conversation._id,sender:demo._id,recipient:priya._id,
     text:'Hi Priya! Excited for our swap. I can start with React components and hooks.',readAt:new Date()},
    {conversation:conversation._id,sender:priya._id,recipient:demo._id,
     text:'Perfect, see you at the library at 5!'},
  ]);

  await Notification.create([
    {user:demo._id,actor:kabir._id,type:'exchange_request',
     title:'Kabir Singh wants to swap skills with you',
     body:'They offer Guitar and want to learn JavaScript.',link:'/dashboard'},
    {user:demo._id,actor:priya._id,type:'new_message',
     title:'New message from Priya Sharma',body:'Perfect, see you at the library at 5!',link:'/chat'},
    {user:demo._id,actor:ananya._id,type:'new_review',
     title:'Ananya Iyer rated your exchange 5/5',
     body:'Clear React explanations with great examples.',link:`/students/${demo._id}`,isRead:true},
  ]);

  console.log(`Seeded ${created.length} users, 3 exchange requests (pending/accepted/completed), 2 reviews, 1 conversation with 2 messages, 3 notifications.`);
  console.log(`Demo login -> email: demo@skillswap.dev  password: ${DEMO_PASSWORD}`);
  await mongoose.disconnect();
})().catch((err)=>{console.error(err);process.exit(1);});
