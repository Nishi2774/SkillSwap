require('dotenv').config();
const http=require('http');
const app=require('./app');
const connectDB=require('./config/db');
const {initSocket}=require('./realtime');

const PORT=process.env.PORT||5000;
const server=http.createServer(app);
initSocket(server);
connectDB()
  .then(()=>server.listen(PORT,()=>console.log(`SkillSwap API + Socket.IO running on http://localhost:${PORT}`)))
  .catch((err)=>{console.error('Failed to start server:',err.message);process.exit(1);});
