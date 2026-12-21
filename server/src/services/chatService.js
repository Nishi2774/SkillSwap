const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const ExchangeRequest = require('../models/ExchangeRequest');
const User = require('../models/User');
const Mentorship = require('../models/Mentorship');
const Challenge = require('../models/Challenge');
const ApiError = require('../utils/ApiError');
const { emitToUser, isOnline } = require('../realtime');
const { notify } = require('./notificationService');

// Chat is unlocked only for pairs with an accepted (or completed) exchange.
const findAcceptedExchange = (a,b) => ExchangeRequest.findOne({
  status: {$in:['accepted','completed']},
  $or:[{from:a,to:b},{from:b,to:a}],
}).sort({createdAt:-1});

const assertCanChat = async (a,b) => {
  if (String(a)===String(b)) throw new ApiError(400,'You cannot message yourself');
  const exchange = await findAcceptedExchange(a,b);
  if (exchange) return exchange;
  // An active mentorship also unlocks chat between mentor and mentee.
  const mentorship = await Mentorship.findOne({
    status: 'active',
    $or: [{ mentor: a, mentee: b }, { mentor: b, mentee: a }],
  });
  if (mentorship) return null;
  // An accepted challenge team also unlocks chat: organisation <-> active
  // member, and active member <-> active member (completed teams keep it).
  const teamStatuses = ['active', 'completed'];
  const challengeTeam = await Challenge.findOne({
    $or: [
      { organisation: a, teamMembers: { $elemMatch: { student: b, status: { $in: teamStatuses } } } },
      { organisation: b, teamMembers: { $elemMatch: { student: a, status: { $in: teamStatuses } } } },
      { $and: [
        { teamMembers: { $elemMatch: { student: a, status: { $in: teamStatuses } } } },
        { teamMembers: { $elemMatch: { student: b, status: { $in: teamStatuses } } } },
      ] },
    ],
  });
  if (!challengeTeam) throw new ApiError(403,'Chat unlocks after an exchange, mentorship or challenge team is accepted');
  return null;
};

const getOrCreateConversation = async (a,b,exchange) => {
  const pairKey = Conversation.pairKeyFor(a,b);
  let conversation = await Conversation.findOne({pairKey});
  if (!conversation) {
    conversation = await Conversation.create({participants:[a,b],pairKey,exchangeRequest:exchange?._id});
  }
  return conversation;
};

const sendMessage = async ({senderId, recipientId, text}) => {
  const clean = String(text||'').trim();
  if (!clean) throw new ApiError(400,'Message text is required');
  if (clean.length>2000) throw new ApiError(400,'Message is too long');
  const exchange = await assertCanChat(senderId, recipientId);
  const recipient = await User.findById(recipientId);
  if (!recipient) throw new ApiError(404,'Recipient user not found');
  const conversation = await getOrCreateConversation(senderId, recipientId, exchange);
  const message = await Message.create({conversation:conversation._id,sender:senderId,recipient:recipientId,text:clean});
  conversation.lastMessage = clean;
  conversation.lastMessageAt = message.createdAt;
  conversation.lastMessageBy = senderId;
  await conversation.save();
  const payload = {...message.toJSON(), conversation: String(conversation._id)};
  emitToUser(recipientId,'message:new',payload);
  emitToUser(senderId,'message:new',payload);
  const sender = await User.findById(senderId).select('name');
  await notify({user:recipientId,actor:senderId,type:'new_message',
    title:`New message from ${sender?.name||'a student'}`,body:clean.slice(0,120),link:'/chat'});
  return {conversation, message};
};

const markConversationRead = async (conversationId, userId) => {
  await Message.updateMany(
    {conversation:conversationId,recipient:userId,readAt:null},
    {readAt:new Date()}
  );
};

// Socket handlers: message:send (with ack), message:read.
const registerChatHandlers = (socket) => {
  socket.on('message:send', async (data, ack) => {
    try {
      const {message, conversation} = await sendMessage({
        senderId:socket.userId, recipientId:data?.recipientId, text:data?.text});
      if (typeof ack==='function') ack({success:true,message,conversationId:String(conversation._id)});
    } catch (err) {
      if (typeof ack==='function') ack({success:false,message:err.message||'Could not send message'});
    }
  });
  socket.on('message:read', async (data) => {
    if (data?.conversationId) await markConversationRead(data.conversationId, socket.userId);
  });
};

module.exports = {findAcceptedExchange,assertCanChat,getOrCreateConversation,sendMessage,markConversationRead,registerChatHandlers,isOnline};
