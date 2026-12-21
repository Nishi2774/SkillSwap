const { rateLimit } = require('express-rate-limit');
// Sensible production limits; relaxed under tests so the suite is not throttled.
const isTest = process.env.NODE_ENV==='test';
const limits = {
  api:{windowMs:15*60*1000, max:isTest?10000:Number(process.env.API_RATE_LIMIT||300)},
  auth:{windowMs:15*60*1000, max:isTest?10000:Number(process.env.AUTH_RATE_LIMIT||30)},
};
const make = (cfg,message)=>rateLimit({...cfg,standardHeaders:true,legacyHeaders:false,
  message:{success:false,message}});
const apiLimiter = make(limits.api,'Too many requests, please try again later');
const authLimiter = make(limits.auth,'Too many authentication attempts, please try again later');
module.exports = {apiLimiter,authLimiter,limits};
