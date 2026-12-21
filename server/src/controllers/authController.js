const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const generateToken = require('../utils/generateToken');
const { createToken, hashToken } = require('../utils/tokens');
const { sendVerificationEmail, sendPasswordResetEmail } = require('../services/mailer');
const { grantStarterCredits } = require('../services/creditService');

const authResponse=(res,status,user)=>res.status(status).json({success:true,token:generateToken(user),user});

const issueVerification=async(user)=>{
  const {raw,hash}=createToken();
  user.emailVerificationTokenHash=hash;
  user.emailVerificationExpires=new Date(Date.now()+24*60*60*1000);
  await user.save();
  await sendVerificationEmail(user,raw);
};

// POST /api/auth/register — unverified users may log in, but the UI shows a
// verification banner with a resend button until the email is verified.
const register=asyncHandler(async(req,res)=>{
  const {name,email,password,college,skillsOffered,skillsWanted,availability,learningGoals,sessionMode}=req.body;
  const role=req.body.role||'student';
  // Admin accounts are created by the platform (seed/ops), never self-registered.
  if(role==='admin') throw new ApiError(400,'Admin accounts cannot self-register');
  if(!['student','organisation'].includes(role)) throw new ApiError(400,'role must be student or organisation');
  if(await User.findOne({email})) throw new ApiError(409,'An account with this email already exists');
  let organisation=null;
  if(role==='organisation'){
    const org=req.body.organisation||{};
    organisation={
      name:org.name||name, type:org.type||'small-business',
      description:org.description||'', website:org.website||'',
      city:org.city||'Pune', area:org.area||'',
      contactEmail:org.contactEmail||email, logoUrl:org.logoUrl||'',
      registrationNumber:org.registrationNumber||'', proofLink:org.proofLink||'',
      // New organisations always start pending admin verification, whatever
      // the client sends.
      verificationStatus:'pending', reviewNotes:'', verifiedAt:null,
    };
  }
  const user=await User.create({name,email,password,college,skillsOffered,skillsWanted,availability,learningGoals,sessionMode,role,organisation});
  await grantStarterCredits(user);
  const fresh=await User.findById(user._id);
  await issueVerification(user);
  authResponse(res,201,fresh);
});
const login=asyncHandler(async(req,res)=>{
  const {email,password}=req.body;
  const user=await User.findOne({email}).select('+password');
  if(!user||!(await user.matchPassword(password))) throw new ApiError(401,'Invalid email or password');
  authResponse(res,200,user);
});
const getMe=asyncHandler(async(req,res)=>{res.json({success:true,user:req.user});});

// POST /api/auth/verify-email {token}
const verifyEmail=asyncHandler(async(req,res)=>{
  const user=await User.findOne({
    emailVerificationTokenHash:hashToken(req.body.token),
    emailVerificationExpires:{$gt:new Date()},
  }).select('+emailVerificationTokenHash +emailVerificationExpires');
  if(!user) throw new ApiError(400,'Verification link is invalid or has expired');
  user.isEmailVerified=true;
  user.emailVerificationTokenHash=null;
  user.emailVerificationExpires=null;
  await user.save();
  res.json({success:true,message:'Email verified successfully',user});
});
// POST /api/auth/resend-verification (protected)
const resendVerification=asyncHandler(async(req,res)=>{
  if(req.user.isEmailVerified) return res.json({success:true,message:'Email is already verified'});
  const user=await User.findById(req.user._id).select('+emailVerificationTokenHash +emailVerificationExpires');
  await issueVerification(user);
  return res.json({success:true,message:'Verification email sent'});
});
// POST /api/auth/forgot-password — always the same response (no user enumeration).
const forgotPassword=asyncHandler(async(req,res)=>{
  const user=await User.findOne({email:req.body.email})
    .select('+passwordResetTokenHash +passwordResetExpires');
  if(user){
    const {raw,hash}=createToken();
    user.passwordResetTokenHash=hash;
    user.passwordResetExpires=new Date(Date.now()+60*60*1000);
    await user.save();
    await sendPasswordResetEmail(user,raw);
  }
  res.json({success:true,message:'If an account with that email exists, a password reset link has been sent'});
});
// POST /api/auth/reset-password {token,password}
const resetPassword=asyncHandler(async(req,res)=>{
  const user=await User.findOne({
    passwordResetTokenHash:hashToken(req.body.token),
    passwordResetExpires:{$gt:new Date()},
  }).select('+password +passwordResetTokenHash +passwordResetExpires');
  if(!user) throw new ApiError(400,'Reset link is invalid or has expired');
  user.password=req.body.password;
  user.passwordResetTokenHash=null;
  user.passwordResetExpires=null;
  await user.save();
  res.json({success:true,message:'Password reset successfully. Please log in.'});
});
module.exports={register,login,getMe,verifyEmail,resendVerification,forgotPassword,resetPassword};
