const ExchangeRequest=require('../models/ExchangeRequest');
const User=require('../models/User');
const ApiError=require('../utils/ApiError');
const asyncHandler=require('../utils/asyncHandler');
const {notify}=require('../services/notificationService');

const PUBLIC='name email college avatarUrl skillsOffered skillsWanted averageRating ratingCount completedExchangesCount';
const populate=(q)=>q.populate('from',PUBLIC).populate('to',PUBLIC);

const createRequest=asyncHandler(async(req,res)=>{
  const {to,offeredSkill,wantedSkill,message}=req.body;
  if(String(to)===String(req.user._id)) throw new ApiError(400,'You cannot send an exchange request to yourself');
  const recipient=await User.findById(to);
  if(!recipient) throw new ApiError(404,'Recipient user not found');
  const duplicate=await ExchangeRequest.findOne({from:req.user._id,to,status:'pending'});
  if(duplicate) throw new ApiError(409,'You already have a pending request with this student');
  const request=await ExchangeRequest.create({from:req.user._id,to,offeredSkill,wantedSkill,message});
  await notify({user:to,actor:req.user._id,type:'exchange_request',
    title:`${req.user.name} wants to swap skills with you`,
    body:`They offer ${offeredSkill} and want to learn ${wantedSkill}.`,link:'/dashboard'});
  res.status(201).json({success:true,request:await populate(ExchangeRequest.findById(request._id))});
});

const listRequests=asyncHandler(async(req,res)=>{
  const {box,status}=req.query;
  const filter=box==='sent'?{from:req.user._id}:box==='received'?{to:req.user._id}
    :{$or:[{from:req.user._id},{to:req.user._id}]};
  if(status) filter.status=status;
  const requests=await populate(ExchangeRequest.find(filter).sort({createdAt:-1}));
  res.json({success:true,count:requests.length,requests});
});

// PATCH /api/requests/:id {status}
// pending: recipient accepts/rejects, sender cancels.
// accepted: either party marks completed (unlocks reviews, counts as verified).
const updateRequestStatus=asyncHandler(async(req,res)=>{
  const {status}=req.body;
  const request=await ExchangeRequest.findById(req.params.id);
  if(!request) throw new ApiError(404,'Exchange request not found');
  const isRecipient=String(request.to)===String(req.user._id);
  const isSender=String(request.from)===String(req.user._id);
  if(!isRecipient&&!isSender) throw new ApiError(403,'You are not part of this request');

  if(request.status==='pending'){
    if((status==='accepted'||status==='rejected')&&!isRecipient)
      throw new ApiError(403,'Only the recipient can accept or reject this request');
    if(status==='cancelled'&&!isSender)
      throw new ApiError(403,'Only the sender can cancel this request');
    if(status==='completed')
      throw new ApiError(409,'A pending request must be accepted before it can be completed');
  } else if(request.status==='accepted'){
    if(status!=='completed')
      throw new ApiError(409,`Request is already ${request.status} and cannot be changed`);
  } else {
    throw new ApiError(409,`Request is already ${request.status} and cannot be changed`);
  }

  request.status=status;
  if(status==='completed'){
    request.completedAt=new Date();
    request.completedBy=req.user._id;
    await User.updateMany({_id:{$in:[request.from,request.to]}},{$inc:{completedExchangesCount:1}});
  }
  await request.save();

  const other=isSender?request.to:request.from;
  const notes={
    accepted:['request_accepted',`${req.user.name} accepted your exchange request`,'You can now chat and plan your swap.','/chat'],
    rejected:['request_rejected',`${req.user.name} declined your exchange request`,'Browse other students to find another match.','/browse'],
    cancelled:['request_cancelled',`${req.user.name} cancelled the exchange request`,'','/dashboard'],
    completed:['exchange_completed',`${req.user.name} marked your exchange complete`,'You can now leave a rating and review.','/dashboard'],
  };
  if(notes[status]){
    const [type,title,body,link]=notes[status];
    await notify({user:other,actor:req.user._id,type,title,body,link});
  }
  res.json({success:true,request:await populate(ExchangeRequest.findById(request._id))});
});
module.exports={createRequest,listRequests,updateRequestStatus};
