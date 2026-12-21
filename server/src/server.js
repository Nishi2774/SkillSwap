require('dotenv').config();
const http=require('http');
const app=require('./app');
const connectDB=require('./config/db');
const {initSocket}=require('./realtime');
const {bootstrapAdmin}=require('./services/adminBootstrap');

const PORT=process.env.PORT||5000;
const server=http.createServer(app);
initSocket(server);
connectDB()
  .then(async()=>{
    // Optional env-based admin bootstrap (ADMIN_EMAIL/ADMIN_PASSWORD).
    // Log-and-continue: a bad admin env value must never take the API down.
    try { await bootstrapAdmin(); }
    catch (err) { console.error('[admin-bootstrap] Failed (API will still start):', err.message); }
    server.listen(PORT,()=>console.log(`SkillSwap API + Socket.IO running on http://localhost:${PORT}`));
  })
  .catch((err)=>{console.error('Failed to start server:',err.message);process.exit(1);});

// Graceful shutdown so redeploys don't hard-kill in-flight requests/sockets.
const mongoose = require('mongoose');
process.on('SIGTERM', () => {
  server.close(async () => { await mongoose.disconnect().catch(() => {}); process.exit(0); });
  setTimeout(() => process.exit(0), 10000).unref();
});
