const express=require('express');
const cors=require('cors');
const path=require('path');
const swaggerUi=require('swagger-ui-express');
const openapi=require('./docs/openapi');
const authRoutes=require('./routes/authRoutes');
const userRoutes=require('./routes/userRoutes');
const requestRoutes=require('./routes/requestRoutes');
const chatRoutes=require('./routes/chatRoutes');
const notificationRoutes=require('./routes/notificationRoutes');
const reviewRoutes=require('./routes/reviewRoutes');
const creditRoutes=require('./routes/creditRoutes');
const mentorshipRoutes=require('./routes/mentorshipRoutes');
const sessionRoutes=require('./routes/sessionRoutes');
const projectRoutes=require('./routes/projectRoutes');
const portfolioRoutes=require('./routes/portfolioRoutes');
const communityRoutes=require('./routes/communityRoutes');
const statsRoutes=require('./routes/statsRoutes');
const organisationRoutes=require('./routes/organisationRoutes');
const challengeRoutes=require('./routes/challengeRoutes');
const applicationRoutes=require('./routes/applicationRoutes');
const submissionRoutes=require('./routes/submissionRoutes');
const reportRoutes=require('./routes/reportRoutes');
const adminRoutes=require('./routes/adminRoutes');
const verifiedCompletionRoutes=require('./routes/verifiedCompletionRoutes');
const {apiLimiter,authLimiter}=require('./middleware/rateLimit');
const {errorHandler,notFound}=require('./middleware/errorHandler');

const app=express();
if (process.env.NODE_ENV==='production') app.set('trust proxy',1); // behind Render/Vercel-style proxies (rate limiting, IPs)
const origins=(process.env.CLIENT_ORIGIN||'http://localhost:5173').split(',').map((s)=>s.trim().replace(/\/$/,''));
app.use(cors({origin:origins,credentials:true}));
app.use(express.json({limit:'1mb'}));
app.use('/uploads',express.static(path.join(__dirname,'..','uploads')));

app.get('/api/health',(req,res)=>{
  const dbReady=require('mongoose').connection.readyState===1;
  res.status(dbReady?200:503).json({success:dbReady,status:dbReady?'ok':'degraded',service:'skillswap-api',
    database:dbReady?'connected':'disconnected',
    timestamp:new Date().toISOString(),uptime:Math.round(process.uptime())});
});
app.get('/api/docs.json',(req,res)=>res.json(openapi));
app.use('/api/docs',swaggerUi.serve,swaggerUi.setup(openapi));

app.use('/api',apiLimiter);
app.use('/api/auth',authLimiter,authRoutes);
app.use('/api/users',userRoutes);
app.use('/api/requests',requestRoutes);
app.use('/api/chat',chatRoutes);
app.use('/api/notifications',notificationRoutes);
app.use('/api/reviews',reviewRoutes);
app.use('/api/credits',creditRoutes);
app.use('/api/mentorships',mentorshipRoutes);
app.use('/api/sessions',sessionRoutes);
app.use('/api/projects',projectRoutes);
app.use('/api/portfolio',portfolioRoutes);
app.use('/api/communities',communityRoutes);
app.use('/api/stats',statsRoutes);
app.use('/api/organisations',organisationRoutes);
app.use('/api/challenges',challengeRoutes);
app.use('/api/applications',applicationRoutes);
app.use('/api/submissions',submissionRoutes);
app.use('/api/reports',reportRoutes);
app.use('/api/admin',adminRoutes);
app.use('/api/verified-completions',verifiedCompletionRoutes);

app.use(notFound);
app.use(errorHandler);
module.exports=app;
