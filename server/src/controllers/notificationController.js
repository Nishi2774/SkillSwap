const Notification=require('../models/Notification');
const ApiError=require('../utils/ApiError');
const asyncHandler=require('../utils/asyncHandler');

const listNotifications=asyncHandler(async(req,res)=>{
  const page=Math.max(1,parseInt(req.query.page,10)||1);
  const limit=Math.min(50,Math.max(1,parseInt(req.query.limit,10)||20));
  const filter={user:req.user._id};
  if(req.query.unreadOnly==='true') filter.isRead=false;
  const total=await Notification.countDocuments(filter);
  const unreadCount=await Notification.countDocuments({user:req.user._id,isRead:false});
  const notifications=await Notification.find(filter).populate('actor','name avatarUrl')
    .sort({createdAt:-1}).skip((page-1)*limit).limit(limit);
  res.json({success:true,count:notifications.length,total,unreadCount,page,
    pages:Math.max(1,Math.ceil(total/limit)),limit,notifications});
});
const markRead=asyncHandler(async(req,res)=>{
  const notification=await Notification.findOneAndUpdate(
    {_id:req.params.id,user:req.user._id},{isRead:true},{new:true});
  if(!notification) throw new ApiError(404,'Notification not found');
  res.json({success:true,notification});
});
const markAllRead=asyncHandler(async(req,res)=>{
  await Notification.updateMany({user:req.user._id,isRead:false},{isRead:true});
  res.json({success:true,message:'All notifications marked as read'});
});
module.exports={listNotifications,markRead,markAllRead};
