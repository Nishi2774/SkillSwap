require('dotenv').config();
const mongoose=require('mongoose');
// Seeding does not need index builds (the API server creates indexes on boot);
// skipping them keeps seeding fast on small/local MongoDB instances.
mongoose.set('autoIndex',false);
const connectDB=require('./config/db');
const User=require('./models/User');
const ExchangeRequest=require('./models/ExchangeRequest');
const Conversation=require('./models/Conversation');
const Message=require('./models/Message');
const Notification=require('./models/Notification');
const Review=require('./models/Review');
const CreditTransaction=require('./models/CreditTransaction');
const Mentorship=require('./models/Mentorship');
const LearningSession=require('./models/LearningSession');
const Project=require('./models/Project');
const PortfolioItem=require('./models/PortfolioItem');
const Endorsement=require('./models/Endorsement');
const Community=require('./models/Community');
const CommunityEvent=require('./models/CommunityEvent');
const {grantStarterCredits,transferCredits}=require('./services/creditService');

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
  // Sequential deletes: parallel ops can overwhelm a small/local MongoDB.
  for (const op of [
    () => Message.deleteMany({$or:[{sender:{$in:oldIds}},{recipient:{$in:oldIds}}]}),
    () => Conversation.deleteMany({participants:{$in:oldIds}}),
    () => Notification.deleteMany({user:{$in:oldIds}}),
    () => Review.deleteMany({$or:[{reviewer:{$in:oldIds}},{reviewee:{$in:oldIds}}]}),
    () => ExchangeRequest.deleteMany({$or:[{from:{$in:oldIds}},{to:{$in:oldIds}}]}),
    () => CreditTransaction.deleteMany({user:{$in:oldIds}}),
    () => LearningSession.deleteMany({$or:[{teacher:{$in:oldIds}},{learner:{$in:oldIds}}]}),
    () => Mentorship.deleteMany({$or:[{mentor:{$in:oldIds}},{mentee:{$in:oldIds}}]}),
    () => Endorsement.deleteMany({$or:[{owner:{$in:oldIds}},{endorser:{$in:oldIds}}]}),
    () => PortfolioItem.deleteMany({user:{$in:oldIds}}),
    () => Project.deleteMany({owner:{$in:oldIds}}),
    () => CommunityEvent.deleteMany({organizer:{$in:oldIds}}),
    () => Community.deleteMany({owner:{$in:oldIds}}),
  ]) await op();
  await User.deleteMany({email:{$in:emails}});
  const extras={
 'demo@skillswap.dev':{availability:[{day:'Sat',slots:['evening']},{day:'Sun',slots:['morning','afternoon']}],learningGoals:['Build a portfolio','Learn UI design'],sessionMode:'both'},
 'priya@skillswap.dev':{availability:[{day:'Sat',slots:['evening']},{day:'Wed',slots:['evening']}],learningGoals:['Build a portfolio','Ship a real product'],sessionMode:'both'},
 'kabir@skillswap.dev':{availability:[{day:'Sun',slots:['morning']},{day:'Fri',slots:['evening']}],learningGoals:['Learn to code'],sessionMode:'in-person'},
 'ananya@skillswap.dev':{availability:[{day:'Sat',slots:['morning','evening']}],learningGoals:['Build a portfolio'],sessionMode:'online'},
 'aarav@skillswap.dev':{availability:[{day:'Mon',slots:['evening']},{day:'Sat',slots:['afternoon']}],learningGoals:['Get an internship'],sessionMode:'online'},
 'rohan@skillswap.dev':{availability:[{day:'Sun',slots:['afternoon']}],learningGoals:['Learn UI design'],sessionMode:'both'},
 'sneha@skillswap.dev':{availability:[{day:'Tue',slots:['evening']}],learningGoals:['Build a portfolio'],sessionMode:'online'},
 'meera@skillswap.dev':{availability:[{day:'Sat',slots:['evening']}],learningGoals:['Grow my photography'],sessionMode:'in-person'},
 };
 const created=await User.create(users.map((u)=>({...u,...(extras[u.email]||{}),password:DEMO_PASSWORD,isEmailVerified:true})));
 // Everyone starts with the same welcome grant as a real registration.
 for(const u of created) await grantStarterCredits(u);
  const byEmail=(e)=>created.find((u)=>u.email===e);
  const demo=byEmail('demo@skillswap.dev'),kabir=byEmail('kabir@skillswap.dev'),
        priya=byEmail('priya@skillswap.dev'),ananya=byEmail('ananya@skillswap.dev'),
        aarav=byEmail('aarav@skillswap.dev'),rohan=byEmail('rohan@skillswap.dev'),
        sneha=byEmail('sneha@skillswap.dev'),meera=byEmail('meera@skillswap.dev');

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


  // --- Mentorships + sessions + credits -------------------------------------
  // Demo teaches React to Priya; one completed 1h session already moved
  // 1 credit Priya -> Demo (Demo: 3 credits, Priya: 1 credit).
  const reactMentorship=await Mentorship.create({
    mentor:demo._id,mentee:priya._id,skill:'React',status:'active',
    message:'I want to build real React UIs for my designs.',
    goals:[{text:'Understand components and props',done:true},
           {text:'Build a portfolio site in React',done:false},
           {text:'Learn hooks and state',done:false}],
  });
  const completedSession=await LearningSession.create({
    mentorship:reactMentorship._id,teacher:demo._id,learner:priya._id,
    topic:'React components and props',scheduledAt:new Date(Date.now()-2*86400000),
    durationHours:1,mode:'online',status:'completed',proposedBy:priya._id,
    progressNotes:'Priya built her first reusable card component.',
    creditsTransferred:true,completedAt:new Date(Date.now()-2*86400000),completedBy:demo._id,
  });
  await transferCredits({from:priya._id,to:demo._id,amount:1,session:completedSession._id,
    reference:`session:${completedSession._id}`,note:'Session: React components and props (1h)'});
  await User.findByIdAndUpdate(demo._id,{$inc:{hoursTaught:1}});
  await User.findByIdAndUpdate(priya._id,{$inc:{hoursLearned:1}});
  await LearningSession.create({
    mentorship:reactMentorship._id,teacher:demo._id,learner:priya._id,
    topic:'Hooks: useState and useEffect',scheduledAt:new Date(Date.now()+2*86400000),
    durationHours:1,mode:'online',status:'confirmed',proposedBy:demo._id,
  });
  // Kabir mentors Demo in guitar (proposed session, not yet confirmed).
  const guitarMentorship=await Mentorship.create({
    mentor:kabir._id,mentee:demo._id,skill:'Guitar',status:'active',
    message:'Finally learning guitar!',
    goals:[{text:'Play 4 basic chords',done:false},{text:'Strum a full song',done:false}],
  });
  await LearningSession.create({
    mentorship:guitarMentorship._id,teacher:kabir._id,learner:demo._id,
    topic:'First chords: G, C, D, Em',scheduledAt:new Date(Date.now()+4*86400000),
    durationHours:1,mode:'in-person',location:'Campus music room',status:'proposed',proposedBy:kabir._id,
  });

  // --- Projects ---------------------------------------------------------------
  const websiteProject=await Project.create({
    owner:demo._id,title:'Website for a local bakery',
    description:'A designer and a developer team up to build a real website for a neighbourhood bakery: menu, gallery and online orders enquiry form.',
    category:'Programming',skillsNeeded:['React','UI Design','Figma'],
    rolesNeeded:['UI Designer','Backend Developer'],maxTeamSize:4,status:'in-progress',
    members:[{user:demo._id,role:'Project lead / React developer'},{user:priya._id,role:'UI Designer'}],
    applications:[{user:rohan._id,role:'Backend Developer',message:'I can build the orders API with Node and MongoDB.',status:'pending'}],
    tasks:[
      {title:'Design homepage in Figma',description:'Hero, menu section, gallery.',assignee:priya._id,status:'done',createdBy:demo._id},
      {title:'Build React homepage',description:'Components from Priya\'s Figma design.',assignee:demo._id,status:'doing',createdBy:demo._id},
      {title:'Orders enquiry form + API',description:'Form validation and email notification.',assignee:null,status:'todo',createdBy:demo._id},
    ],
  });
  const algoProject=await Project.create({
    owner:aarav._id,title:'DSA visualiser for juniors',
    description:'Interactive visualisations of sorting and graph algorithms for first-year students.',
    category:'Programming',skillsNeeded:['React','Data Structures'],rolesNeeded:['Developer'],
    maxTeamSize:3,status:'completed',completedAt:new Date(Date.now()-7*86400000),
    members:[{user:aarav._id,role:'Project lead'},{user:demo._id,role:'React developer'}],
    tasks:[{title:'Bubble sort animation',assignee:demo._id,status:'done',createdBy:aarav._id}],
  });

  // --- Proof of skills ---------------------------------------------------------
  const demoPortfolio=await PortfolioItem.create({
    user:demo._id,title:'DSA visualiser — sorting animations',
    description:'Built interactive sorting visualisations used by 200+ first-year students.',
    skills:['React','JavaScript'],link:'https://github.com/demo-student/dsa-visualiser',
    project:algoProject._id,
  });
  await Endorsement.create({
    portfolioItem:demoPortfolio._id,owner:demo._id,endorser:aarav._id,
    feedback:'Demo Student turned my algorithm notes into smooth, clear animations. Reliable and fast.',
    sourceType:'project',sourceId:algoProject._id,
  });
  const priyaPortfolio=await PortfolioItem.create({
    user:priya._id,title:'Bakery website UI design',
    description:'Full Figma design system and homepage for the bakery website project.',
    skills:['UI Design','Figma'],link:'https://www.figma.com/community',
    project:websiteProject._id,
  });
  await Endorsement.create({
    portfolioItem:priyaPortfolio._id,owner:priya._id,endorser:demo._id,
    feedback:'Priya\'s design made the React build effortless — clean components, thoughtful spacing.',
    sourceType:'project',sourceId:websiteProject._id,
  });

  // --- Campus communities -------------------------------------------------------
  const codingClub=await Community.create({
    owner:demo._id,name:'Frigga Coding Club',institution:'Frigga Institute of Technology',
    description:'Weekly skill-sharing: coding, design and everything in between. All years welcome.',
    type:'club',isVerified:true,
    members:[{user:demo._id,role:'owner'},{user:priya._id,role:'admin'},
             {user:kabir._id,role:'member'},{user:aarav._id,role:'member'}],
  });
  await CommunityEvent.create({
    community:codingClub._id,organizer:demo._id,
    title:'React + Design skill-share evening',
    description:'Pair up: developers teach React basics, designers teach Figma. Bring a laptop!',
    startsAt:new Date(Date.now()+5*86400000),mode:'in-person',location:'Library hall, Block B',
    capacity:40,attendees:[demo._id,priya._id,kabir._id],
  });
  const designCircle=await Community.create({
    owner:priya._id,name:'City Arts Design Circle',institution:'City Arts College',
    description:'Portfolio reviews and design critiques every fortnight.',
    type:'campus',isVerified:false,
    members:[{user:priya._id,role:'owner'},{user:meera._id,role:'member'},{user:sneha._id,role:'member'}],
  });
  await CommunityEvent.create({
    community:designCircle._id,organizer:priya._id,title:'Portfolio review night',
    description:'Bring one piece of work for friendly, structured feedback.',
    startsAt:new Date(Date.now()+9*86400000),mode:'hybrid',location:'Studio 2 + online',
    capacity:25,attendees:[priya._id,meera._id],
  });

  console.log(`Seeded ${created.length} users (starter credits granted), exchanges, reviews, chat, mentorships + sessions, 2 projects, portfolio + endorsements, 2 communities + events.`);
  console.log(`Demo login -> email: demo@skillswap.dev  password: ${DEMO_PASSWORD}`);
  await mongoose.disconnect();
})().catch((err)=>{console.error(err);process.exit(1);});
