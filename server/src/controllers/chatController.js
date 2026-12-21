const Conversation=require('../models/Conversation');
const Message=require('../models/Message');
const ExchangeRequest=require('../models/ExchangeRequest');
const Mentorship=require('../models/Mentorship');
const ApiError=require('../utils/ApiError');
const asyncHandler=require('../utils/asyncHandler');
const chatService=require('../services/chatService');
const {isOnline}=require('../realtime');

const PUBLIC='name college avatarUrl skillsOffered skillsWanted averageRating ratingCount';

// Students the current user may chat with (accepted/completed exchange partners),
// including partners with no conversation yet.
const eligiblePartners=asyncHandler(async(req,res)=>{
  const exchanges=await ExchangeRequest.find({
    status:{$in:['accepted','completed']},
    $or:[{from:req.user._id},{to:req.user._id}],
  }).populate('from',PUBLIC).populate('to',PUBLIC).sort({updatedAt:-1});
  const seen=new Map();
  exchanges.forEach((ex)=>{
    const partner=String(ex.from._id)===String(req.user._id)?ex.to:ex.from;
    if(!seen.has(String(partner._id))){
      seen.set(String(partner._id),{partner:{...partner.toJSON(),isOnline:isOnline(partner._id)},
        exchangeRequestId:ex._id,exchangeStatus:ex.status,
        offeredSkill:ex.offeredSkill,wantedSkill:ex.wantedSkill});
    }
  });
  // Active mentorship partners can chat too.
  const mentorships=await Mentorship.find({
    status:'active',
    $or:[{mentor:req.user._id},{mentee:req.user._id}],
  }).populate('mentor',PUBLIC).populate('mentee',PUBLIC).sort({updatedAt:-1});
  mentorships.forEach((m)=>{
    const partner=String(m.mentor._id)===String(req.user._id)?m.mentee:m.mentor;
    if(!seen.has(String(partner._id))){
      seen.set(String(partner._id),{partner:{...partner.toJSON(),isOnline:isOnline(partner._id)},
        mentorshipId:m._id,exchangeStatus:'mentorship',
        offeredSkill:m.skill,wantedSkill:m.skill});
    }
  });
  res.json({success:true,count:seen.size,partners:[...seen.values()]});
});

const listConversations=asyncHandler(async(req,res)=>{
  const conversations=await Conversation.find({participants:req.user._id})
    .populate('participants',PUBLIC).sort({lastMessageAt:-1});
  const result=[];
  for(const c of conversations){
    const other=c.participants.find((p)=>String(p._id)!==String(req.user._id));
    const unreadCount=await Message.countDocuments({conversation:c._id,recipient:req.user._id,readAt:null});
    result.push({_id:c._id,partner:other?{...other.toJSON(),isOnline:isOnline(other._id)}:null,
      lastMessage:c.lastMessage,lastMessageAt:c.lastMessageAt,lastMessageBy:c.lastMessageBy,unreadCount});
  }
  const totalUnread=result.reduce((s,c)=>s+c.unreadCount,0);
  res.json({success:true,count:result.length,totalUnread,conversations:result});
});

const getMessages=asyncHandler(async(req,res)=>{
  const conversation=await Conversation.findById(req.params.id);
  if(!conversation) throw new ApiError(404,'Conversation not found');
  if(!conversation.participants.some((p)=>String(p)===String(req.user._id)))
    throw new ApiError(403,'You are not part of this conversation');
  const messages=await Message.find({conversation:conversation._id}).sort({createdAt:1}).limit(200);
  await chatService.markConversationRead(conversation._id,req.user._id);
  res.json({success:true,count:messages.length,messages});
});

// Messages with a partner (creates the conversation view on first open).
const getMessagesWithPartner=asyncHandler(async(req,res)=>{
  const exchange=await chatService.assertCanChat(req.user._id,req.params.userId);
  const conversation=await chatService.getOrCreateConversation(req.user._id,req.params.userId,exchange);
  const messages=await Message.find({conversation:conversation._id}).sort({createdAt:1}).limit(200);
  await chatService.markConversationRead(conversation._id,req.user._id);
  res.json({success:true,conversationId:conversation._id,count:messages.length,messages});
});

const sendMessage=asyncHandler(async(req,res)=>{
  const {conversation,message}=await chatService.sendMessage({
    senderId:req.user._id,recipientId:req.body.recipientId,text:req.body.text});
  res.status(201).json({success:true,conversationId:conversation._id,message});
});

const markRead=asyncHandler(async(req,res)=>{
  const conversation=await Conversation.findById(req.params.id);
  if(!conversation) throw new ApiError(404,'Conversation not found');
  if(!conversation.participants.some((p)=>String(p)===String(req.user._id)))
    throw new ApiError(403,'You are not part of this conversation');
  await chatService.markConversationRead(conversation._id,req.user._id);
  res.json({success:true,message:'Conversation marked as read'});
});
module.exports={eligiblePartners,listConversations,getMessages,getMessagesWithPartner,sendMessage,markRead};
