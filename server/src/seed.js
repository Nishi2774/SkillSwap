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
const Challenge=require('./models/Challenge');
const ChallengeApplication=require('./models/ChallengeApplication');
const ChallengeSubmission=require('./models/ChallengeSubmission');
const VerifiedCompletion=require('./models/VerifiedCompletion');
const Report=require('./models/Report');
const {grantStarterCredits,transferCredits}=require('./services/creditService');

// Demo data. Every seeded account uses the password: Demo@123
const DEMO_PASSWORD='Demo@123';
const s=(name,category,level='Intermediate')=>({name,category,level});
const social=(gh)=>({github:`https://github.com/${gh}`,linkedin:`https://www.linkedin.com/in/${gh}`,portfolio:''});

const users=[
 {name:'Demo Student',email:'demo@skillswap.dev',college:'Pune Pilot College',
  bio:'Final-year CSE student. I teach React and want to finally learn the guitar.',
  experience:'2 years building React projects; hackathon finalist',socialLinks:social('demo-student'),
  skillsOffered:[s('React','Programming','Advanced'),s('JavaScript','Programming')],
  skillsWanted:[s('Guitar','Music','Beginner'),s('Spanish','Languages','Beginner')]},
 {name:'Aarav Mehta',email:'aarav@skillswap.dev',college:'Pune Pilot College',
  bio:'DSA enthusiast, competitive programmer.',experience:'Codeforces Expert; 500+ problems solved',
  socialLinks:social('aarav-mehta'),
  skillsOffered:[s('Data Structures','Programming','Advanced'),s('Python','Programming')],
  skillsWanted:[s('UI Design','Design'),s('Public Speaking','Business')]},
 {name:'Priya Sharma',email:'priya@skillswap.dev',college:'City Arts College',
  bio:'Design student who loves teaching Figma basics.',experience:'Freelance UI designer, 10+ projects',
  socialLinks:social('priya-sharma'),
  skillsOffered:[s('UI Design','Design','Advanced'),s('Figma','Design')],
  skillsWanted:[s('React','Programming'),s('Data Structures','Programming','Beginner')]},
 {name:'Kabir Singh',email:'kabir@skillswap.dev',college:'Pune Pilot College',
  bio:'Playing guitar for 6 years, happy to swap lessons for coding help.',
  experience:'6 years guitar; college band lead',socialLinks:social('kabir-singh'),
  skillsOffered:[s('Guitar','Music','Advanced'),s('Music Theory','Music')],
  skillsWanted:[s('JavaScript','Programming'),s('Node.js','Programming','Beginner')]},
 {name:'Ananya Iyer',email:'ananya@skillswap.dev',college:'City Arts College',
  bio:'Language nerd. Fluent in Spanish and French.',experience:'DELE B2 Spanish; language club president',
  socialLinks:social('ananya-iyer'),
  skillsOffered:[s('Spanish','Languages','Advanced'),s('French','Languages')],
  skillsWanted:[s('Photography','Other'),s('React','Programming','Beginner')]},
 {name:'Rohan Verma',email:'rohan@skillswap.dev',college:'Pune Pilot College',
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
  const PILOT_COLLEGE='Pune Pilot College';
  // Organisation/admin demo accounts (password Demo@123, like students):
  //   admin@skillswap.dev (admin), ngo@skillswap.dev (verified NGO),
  //   startup@skillswap.dev (verified startup),
  //   smallbiz@skillswap.dev (pending small business)
  const orgEmails=['admin@skillswap.dev','ngo@skillswap.dev','startup@skillswap.dev','smallbiz@skillswap.dev'];
  const emails=[...users.map((u)=>u.email),...orgEmails];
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
    () => Report.deleteMany({reporter:{$in:oldIds}}),
    () => VerifiedCompletion.deleteMany({$or:[{student:{$in:oldIds}},{organisation:{$in:oldIds}}]}),
    () => ChallengeSubmission.deleteMany({submittedBy:{$in:oldIds}}),
    () => ChallengeApplication.deleteMany({student:{$in:oldIds}}),
    () => Challenge.deleteMany({organisation:{$in:oldIds}}),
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

  // Perfect Swap counterparts for Demo (teaches React/JavaScript, wants
  // Guitar/Spanish): Kabir teaches Guitar and wants JavaScript, Ananya
  // teaches Spanish and wants React — both directions match.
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
  // Kabir mentors Demo in guitar: one completed 1h session already moved
  // 1 credit Demo -> Kabir (Demo back to 2 credits, Kabir: 3), so Demo's
  // outcomes show both sides — taught 1h, learned 1h — plus a proposed
  // follow-up session. (Perfect Swap pair: Guitar <-> JavaScript.)
  const guitarMentorship=await Mentorship.create({
    mentor:kabir._id,mentee:demo._id,skill:'Guitar',status:'active',
    message:'Finally learning guitar!',
    goals:[{text:'Play 4 basic chords',done:true},{text:'Strum a full song',done:false}],
  });
  const guitarSession=await LearningSession.create({
    mentorship:guitarMentorship._id,teacher:kabir._id,learner:demo._id,
    topic:'Holding the guitar + first chord changes',scheduledAt:new Date(Date.now()-3*86400000),
    durationHours:1,mode:'in-person',location:'Campus music room',status:'completed',proposedBy:demo._id,
    progressNotes:'Demo can change between G and C cleanly.',
    creditsTransferred:true,completedAt:new Date(Date.now()-3*86400000),completedBy:demo._id,
  });
  await transferCredits({from:demo._id,to:kabir._id,amount:1,session:guitarSession._id,
    reference:`session:${guitarSession._id}`,note:'Session: Holding the guitar + first chord changes (1h) — learner-confirmed teaching'});
  await User.findByIdAndUpdate(kabir._id,{$inc:{hoursTaught:1}});
  await User.findByIdAndUpdate(demo._id,{$inc:{hoursLearned:1}});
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
    owner:demo._id,name:'Pune Pilot Coding Club',institution:'Pune Pilot College',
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


  // --- Organisations, admin + challenges (Pune pilot) -------------------------
  // Demo logins (all password Demo@123):
  //   admin@skillswap.dev    — platform admin (verifies orgs, moderates)
  //   ngo@skillswap.dev      — Pune Community Trust, verified NGO
  //   startup@skillswap.dev  — QuickKart Labs, verified startup
  //   smallbiz@skillswap.dev — Sharma General Store, pending small business
  const orgAccount=(name,email,type,org,creditBalance)=>({
    name,email,password:DEMO_PASSWORD,isEmailVerified:true,role:'organisation',
    creditBalance,organisation:{name,type,city:'Pune',contactEmail:email,...org},
  });
  const [adminUser,ngo,startup,smallbiz]=await User.create([
    {name:'SkillSwap Admin',email:'admin@skillswap.dev',password:DEMO_PASSWORD,
     isEmailVerified:true,role:'admin'},
    // Org credit balances fund credit-based challenge payouts on completion.
    orgAccount('Pune Community Trust','ngo@skillswap.dev','ngo',{
      description:'Community kitchen and education NGO working across Pune since 2015.',
      website:'https://example.org/pune-community-trust',area:'Kothrud',
      registrationNumber:'MH-NGO-2015-0042',proofLink:'https://example.org/proof/ngo',
      verificationStatus:'verified',verifiedAt:new Date(Date.now()-20*86400000),
    },100),
    orgAccount('QuickKart Labs','startup@skillswap.dev','startup',{
      description:'Early-stage startup building inventory tools for kirana stores.',
      website:'https://example.com/quickkart',area:'Baner',
      registrationNumber:'U72900MH2023PTC000001',proofLink:'https://example.com/proof/startup',
      verificationStatus:'verified',verifiedAt:new Date(Date.now()-15*86400000),
    },100),
    orgAccount('Sharma General Store','smallbiz@skillswap.dev','small-business',{
      description:'Family-run general store in Aundh, serving the neighbourhood for 20 years.',
      area:'Aundh',registrationNumber:'MH-SHOP-8841',proofLink:'',
      verificationStatus:'pending',
    },20),
  ]);
  for(const org of [ngo,startup,smallbiz]){
    await CreditTransaction.create({
      user:org._id,type:'grant',amount:org.creditBalance,balanceAfter:org.creditBalance,
      reference:`seed:org-credits:${org.email}`,
      note:'Seeded organisation credit balance for credit-based challenges',
    });
  }
  const inDays=(d)=>new Date(Date.now()+d*86400000);
  const terms='By accepting, you agree to work in good faith, communicate through SkillSwap, '
    +'submit deliverables by the deadline, and let the organisation use the submitted work '
    +'for the purpose described. Compensation and any certificate are as stated.';

  // Open, unpaid + certificate, pilot-college only (demo student is eligible).
  const ngoChallenge=await Challenge.create({
    organisation:ngo._id,title:'Donation tracker for our community kitchen',
    problemDescription:'Our kitchen serves 300 meals a day but donations are tracked in a paper register. Build a simple web app to record donations, show monthly totals and export a report for our trustees.',
    requiredSkills:['React','UI Design'],category:'Programming',deadline:inDays(30),
    deliverables:['Donation entry form','Monthly totals dashboard','CSV export'],
    teamSize:4,location:{city:'Pune',area:'Kothrud',mode:'hybrid'},
    eligibility:'pilot-college',pilotCollege:PILOT_COLLEGE,
    compensation:{type:'unpaid',note:'Unpaid; certificate and recommendation letter provided'},
    certificateOffered:true,certificateIssuer:'Pune Community Trust',termsText:terms,
    status:'open',
  });
  // Open, paid, all students.
  const paidChallenge=await Challenge.create({
    organisation:startup._id,title:'Kirana inventory dashboard MVP',
    problemDescription:'Small stores lose track of stock. Build a dashboard where a shopkeeper can add products, see low-stock alerts and view daily sales summaries.',
    requiredSkills:['React','Node.js','MongoDB'],category:'Programming',deadline:inDays(45),
    deliverables:['Product CRUD','Low-stock alerts','Sales summary view'],
    teamSize:3,location:{city:'Pune',area:'Baner',mode:'remote'},
    eligibility:'all',
    compensation:{type:'paid',amount:15000,note:'Rs 15,000 paid on completion (recorded on SkillSwap, paid by the startup directly)'},
    certificateOffered:true,certificateIssuer:'QuickKart Labs',termsText:terms,
    status:'open',
  });
  // Open, credit-based, all students.
  const creditChallenge=await Challenge.create({
    organisation:ngo._id,title:'Social media kit for our education drive',
    problemDescription:'Design a reusable set of social media templates and a one-page impact report for our back-to-school drive.',
    requiredSkills:['UI Design','Figma','Marketing'],category:'Design',deadline:inDays(21),
    deliverables:['10 social media templates','One-page impact report'],
    teamSize:2,location:{city:'Pune',area:'Kothrud',mode:'remote'},
    eligibility:'all',
    compensation:{type:'credit-based',credits:10,note:'10 skill credits per student on completion'},
    certificateOffered:true,certificateIssuer:'Pune Community Trust',termsText:terms,
    status:'open',
  });
  // Pending small business: draft only (cannot publish until verified).
  await Challenge.create({
    organisation:smallbiz._id,title:'WhatsApp ordering page for our store',
    problemDescription:'A simple page listing our products with a WhatsApp order button for regular customers.',
    requiredSkills:['React'],category:'Programming',deadline:inDays(30),
    deliverables:['Product listing page','WhatsApp order link'],
    teamSize:2,location:{city:'Pune',area:'Aundh',mode:'on-site'},
    eligibility:'all',
    compensation:{type:'paid',amount:5000,note:'Rs 5,000 on completion'},
    certificateOffered:false,termsText:terms,status:'draft',
  });

  // Applications on the open challenges.
  await ChallengeApplication.create([
    {challenge:ngoChallenge._id,student:demo._id,status:'applied',
     coverNote:'I built a React dashboard for our college fest and would love to help the kitchen go digital.',
     skillsExplanation:'React + JavaScript, comfortable with forms and charts.',
     portfolioItems:[demoPortfolio._id],availability:'Weekends'},
    {challenge:ngoChallenge._id,student:kabir._id,status:'shortlisted',
     coverNote:'I can help with data entry flows and testing with the kitchen staff.',
     skillsExplanation:'JavaScript basics; strong communicator in Hindi and Marathi.',
     availability:'Evenings'},
    {challenge:paidChallenge._id,student:rohan._id,status:'applied',
     coverNote:'Backend is my strength — Node and MongoDB APIs for inventory are right in my lane.',
     skillsExplanation:'Node.js, MongoDB, REST APIs.',availability:'10 hrs/week'},
    {challenge:creditChallenge._id,student:priya._id,status:'applied',
     coverNote:'I design social kits for college events; happy to make templates the NGO can reuse.',
     skillsExplanation:'Figma and UI design, 10+ freelance projects.',
     portfolioItems:[priyaPortfolio._id],availability:'Weekends'},
  ]);

  // In-progress challenge: active team (terms accepted), workspace + submission.
  const activeChallenge=await Challenge.create({
    organisation:startup._id,title:'Delivery partner onboarding flow',
    problemDescription:'Design and prototype a simple onboarding flow for delivery partners: documents, vehicle details and first-shift scheduling.',
    requiredSkills:['React','UI Design'],category:'Programming',deadline:inDays(14),
    deliverables:['Onboarding screens','Clickable prototype','Handover notes'],
    teamSize:3,location:{city:'Pune',area:'Baner',mode:'hybrid'},
    eligibility:'all',
    compensation:{type:'paid',amount:10000,note:'Rs 10,000 split across the team on completion'},
    certificateOffered:true,certificateIssuer:'QuickKart Labs',termsText:terms,
    status:'in-progress',
    teamMembers:[
      {student:demo._id,role:'Frontend developer',status:'active',termsAcceptedAt:inDays(-5)},
      {student:priya._id,role:'UI Designer',status:'active',termsAcceptedAt:inDays(-5)},
    ],
    announcements:[{title:'Kickoff done — first screens by Friday',
      body:'Please share the document-upload screen first; that is our riskiest step.',
      createdBy:startup._id}],
  });
  const workspace=await Project.create({
    owner:startup._id,title:activeChallenge.title,
    description:activeChallenge.problemDescription,category:'Programming',
    skillsNeeded:['React','UI Design'],maxTeamSize:4,status:'in-progress',
    challenge:activeChallenge._id,
    members:[{user:startup._id,role:'Organisation lead'},
             {user:demo._id,role:'Frontend developer'},
             {user:priya._id,role:'UI Designer'}],
    tasks:[
      {title:'Design document-upload screen',description:'Aadhaar, licence, vehicle RC uploads.',
       assignee:priya._id,status:'done',createdBy:startup._id},
      {title:'Build onboarding form in React',description:'Multi-step form with validation.',
       assignee:demo._id,status:'doing',createdBy:startup._id},
      {title:'First-shift scheduling view',description:'Pick a date and slot.',
       assignee:null,status:'todo',createdBy:demo._id},
    ],
  });
  activeChallenge.workspaceProject=workspace._id;
  await activeChallenge.save();
  await ChallengeApplication.create([
    {challenge:activeChallenge._id,student:demo._id,status:'accepted',
     coverNote:'React forms are my thing.',termsAcceptedAt:inDays(-5)},
    {challenge:activeChallenge._id,student:priya._id,status:'accepted',
     coverNote:'I will design the full flow in Figma first.',termsAcceptedAt:inDays(-5)},
  ]);
  await ChallengeSubmission.create({
    challenge:activeChallenge._id,submittedBy:priya._id,
    title:'Onboarding flow — Figma v1',link:'https://www.figma.com/community',
    note:'Document upload + vehicle details screens ready for review.',
    status:'submitted',
  });

  // Completed challenge with verified completion + portfolio + endorsement.
  const completedChallenge=await Challenge.create({
    organisation:ngo._id,title:'Impact report design for annual fundraiser',
    problemDescription:'Turn our yearly numbers into a clear, donor-ready impact report.',
    requiredSkills:['UI Design','Figma'],category:'Design',deadline:inDays(-7),
    deliverables:['12-page impact report PDF'],
    teamSize:2,location:{city:'Pune',area:'Kothrud',mode:'remote'},
    eligibility:'all',
    compensation:{type:'credit-based',credits:8,note:'8 skill credits on completion'},
    certificateOffered:true,certificateIssuer:'Pune Community Trust',termsText:terms,
    status:'completed',completedAt:inDays(-2),
    teamMembers:[{student:priya._id,role:'Designer',status:'completed',termsAcceptedAt:inDays(-20)}],
  });
  await ChallengeApplication.create({
    challenge:completedChallenge._id,student:priya._id,status:'accepted',
    coverNote:'Happy to design the report.',termsAcceptedAt:inDays(-20),
  });
  const verifiedItem=await PortfolioItem.create({
    user:priya._id,title:completedChallenge.title,
    description:'Designed a 12-page donor impact report for Pune Community Trust.',
    skills:['UI Design','Figma'],link:'https://www.figma.com/community',
    source:'organisation-challenge',verified:true,
    organisation:ngo._id,challenge:completedChallenge._id,
  });
  await Endorsement.create({
    portfolioItem:verifiedItem._id,owner:priya._id,endorser:ngo._id,
    feedback:'Priya turned our messy spreadsheets into a report our donors loved. Clear, patient and fast.',
    sourceType:'organisation-challenge',sourceId:completedChallenge._id,
  });
  await VerifiedCompletion.create({
    challenge:completedChallenge._id,organisation:ngo._id,student:priya._id,
    role:'Designer',skills:['UI Design','Figma'],rating:5,
    feedback:'Priya turned our messy spreadsheets into a report our donors loved. Clear, patient and fast.',
    compensation:{type:'credit-based',credits:8,note:'8 skill credits on completion',
      certificateOffered:true,certificateIssuer:'Pune Community Trust'},
    portfolioItem:verifiedItem._id,completedAt:inDays(-2),
  });
  // The seeded completion already paid Priya 8 credits from the NGO balance.
  await transferCredits({from:ngo._id,to:priya._id,amount:8,
    reference:`challenge:${completedChallenge._id}:student:${priya._id}`,
    note:`Challenge completion: ${completedChallenge.title}`});

  // One open report for the admin queue.
  await Report.create({
    reporter:demo._id,targetType:'organisation',targetId:smallbiz._id,
    reason:'suspicious',
    details:'This store asked me to pay a registration fee outside SkillSwap before starting. Please check.',
    status:'open',
  });
  await Notification.create([
    {user:ngo._id,actor:demo._id,type:'challenge_application',
     title:'Demo Student applied to “Donation tracker for our community kitchen”',
     body:'I built a React dashboard for our college fest…',link:`/challenges/${ngoChallenge._id}/applications`},
    {user:priya._id,actor:ngo._id,type:'challenge_completed',
     title:'“Impact report design for annual fundraiser” is complete — 5/5 from the organisation',
     body:'You earned 8 skill credits.',link:`/challenges/${completedChallenge._id}`,isRead:true},
  ]);

  console.log(`Seeded ${created.length} users (starter credits granted), exchanges, reviews, chat, mentorships + sessions, 2 projects, portfolio + endorsements, 2 communities + events.`);
  console.log(`Demo login -> email: demo@skillswap.dev  password: ${DEMO_PASSWORD}`);
  console.log(`Org/admin logins (password ${DEMO_PASSWORD}): admin@skillswap.dev, ngo@skillswap.dev (verified NGO), startup@skillswap.dev (verified startup), smallbiz@skillswap.dev (pending)`);
  console.log('Challenges: open unpaid pilot-college, open paid, open credit-based, in-progress with workspace, completed with verified portfolio, 1 draft, 1 open report.');
  await mongoose.disconnect();
})().catch((err)=>{console.error(err);process.exit(1);});
