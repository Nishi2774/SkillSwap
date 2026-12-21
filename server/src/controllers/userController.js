const User=require('../models/User');
const ApiError=require('../utils/ApiError');
const asyncHandler=require('../utils/asyncHandler');
const {computeMatch}=require('../utils/matching');
const {isOnline}=require('../realtime');
const storage=require('../services/storage');
const PortfolioItem=require('../models/PortfolioItem');
const VerifiedCompletion=require('../models/VerifiedCompletion');
const {STUDENT_FILTER}=require('./statsController');

const escapeRegex=(s)=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const withMatch=(me,user,portfolioCount=0)=>{
  const obj=user.toJSON ? user.toJSON() : user;
  const match=computeMatch(me,obj);
  return {...obj,...match,isOnline:isOnline(obj._id),portfolioCount};
};
const portfolioCounts=async(userIds)=>{
  const rows=await PortfolioItem.aggregate([
    {$match:{user:{$in:userIds}}},{$group:{_id:'$user',count:{$sum:1}}},
  ]);
  return new Map(rows.map((r)=>[String(r._id),r.count]));
};

// GET /api/users?search=&category=&page=1&limit=12&sort=match|perfectSwap|newest|rating&minMatch=0&perfectSwap=true
// Every card carries the computeMatch fields incl. isPerfectSwap +
// reciprocalSkills {theyTeachYou, youTeachThem} (see utils/matching.js).
const browseUsers=asyncHandler(async(req,res)=>{
  const {search='',category='',sort='match'}=req.query;
  const page=Math.max(1,parseInt(req.query.page,10)||1);
  const limit=Math.min(50,Math.max(1,parseInt(req.query.limit,10)||12));
  const minMatch=Math.min(100,Math.max(0,parseInt(req.query.minMatch,10)||0));
  const filter={_id:{$ne:req.user._id},...STUDENT_FILTER};
  const conditions=[];
  if(search.trim()){
    const rx=new RegExp(escapeRegex(search.trim()),'i');
    conditions.push({$or:[{name:rx},{college:rx},{'skillsOffered.name':rx},{'skillsWanted.name':rx}]});
  }
  if(category) conditions.push({$or:[{'skillsOffered.category':category},{'skillsWanted.category':category}]});
  if(conditions.length) filter.$and=conditions;

  // Match % depends on the current user, so it is computed then sorted/paginated.
  const found=await User.find(filter);
  const counts=await portfolioCounts(found.map((u)=>u._id));
  let users=found.map((u)=>withMatch(req.user,u,counts.get(String(u._id))||0));
  if(minMatch>0) users=users.filter((u)=>u.matchPercentage>=minMatch);
  if(req.query.perfectSwap==='true') users=users.filter((u)=>u.isPerfectSwap);
  if(sort==='perfectSwap') users.sort((a,b)=>(b.isPerfectSwap-a.isPerfectSwap)||b.matchPercentage-a.matchPercentage||b.averageRating-a.averageRating);
  else if(sort==='newest') users.sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt));
  else if(sort==='rating') users.sort((a,b)=>b.averageRating-a.averageRating||b.ratingCount-a.ratingCount);
  else users.sort((a,b)=>b.matchPercentage-a.matchPercentage||b.averageRating-a.averageRating);

  const total=users.length;
  const pages=Math.max(1,Math.ceil(total/limit));
  const pageUsers=users.slice((page-1)*limit,page*limit);
  res.json({success:true,count:pageUsers.length,total,page,pages,limit,users:pageUsers});
});

// GET /api/users/recommendations?limit=6
const recommendations=asyncHandler(async(req,res)=>{
  const limit=Math.min(20,Math.max(1,parseInt(req.query.limit,10)||6));
  const found=await User.find({_id:{$ne:req.user._id},...STUDENT_FILTER});
  const counts=await portfolioCounts(found.map((u)=>u._id));
  const users=found
    .map((u)=>withMatch(req.user,u,counts.get(String(u._id))||0))
    .filter((u)=>u.matchPercentage>0)
    .sort((a,b)=>(b.isPerfectSwap-a.isPerfectSwap)||b.matchPercentage-a.matchPercentage||b.averageRating-a.averageRating)
    .slice(0,limit);
  res.json({success:true,count:users.length,users});
});

const getUser=asyncHandler(async(req,res)=>{
  const user=await User.findById(req.params.id);
  if(!user) throw new ApiError(404,'User not found');
  const count=await PortfolioItem.countDocuments({user:user._id});
  const verifiedCompletions=await VerifiedCompletion.find({student:user._id})
    .sort({completedAt:-1})
    .populate('organisation','name avatarUrl role organisation')
    .populate('challenge','title status category');
  const {publicOrganisation}=require('../utils/organisation');
  const completions=verifiedCompletions.map((r)=>{
    const obj=r.toJSON();
    if(obj.organisation) obj.organisation=publicOrganisation(obj.organisation);
    return obj;
  });
  res.json({success:true,user:{...withMatch(req.user,user,count),verifiedCompletions:completions},verifiedCompletions:completions});
});

const updateProfile=asyncHandler(async(req,res)=>{
  const allowed=['name','college','bio','experience','skillsOffered','skillsWanted','socialLinks','availability','learningGoals','sessionMode'];
  allowed.forEach((f)=>{if(req.body[f]!==undefined) req.user[f]=req.body[f];});
  await req.user.save();
  res.json({success:true,user:req.user});
});

// POST /api/users/me/avatar (multipart, field "avatar")
const uploadAvatar=asyncHandler(async(req,res)=>{
  if(!req.file) throw new ApiError(400,'Please choose an image to upload');
  const old=req.user.avatarUrl;
  req.user.avatarUrl=await storage.saveAvatar(req.file,req.user._id);
  await req.user.save();
  if(old && old!==req.user.avatarUrl) await storage.deleteAvatar(old);
  res.json({success:true,message:'Profile picture updated',user:req.user});
});

// DELETE /api/users/me/avatar
const deleteAvatar=asyncHandler(async(req,res)=>{
  const old=req.user.avatarUrl;
  req.user.avatarUrl='';
  await req.user.save();
  await storage.deleteAvatar(old);
  res.json({success:true,message:'Profile picture removed',user:req.user});
});
module.exports={browseUsers,recommendations,getUser,updateProfile,uploadAvatar,deleteAvatar};
