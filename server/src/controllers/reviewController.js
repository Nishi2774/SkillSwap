const Review=require('../models/Review');
const ExchangeRequest=require('../models/ExchangeRequest');
const User=require('../models/User');
const ApiError=require('../utils/ApiError');
const asyncHandler=require('../utils/asyncHandler');
const {notify}=require('../services/notificationService');

// POST /api/reviews {exchangeRequestId, rating, comment}
const createReview=asyncHandler(async(req,res)=>{
  const {exchangeRequestId,rating,comment}=req.body;
  const exchange=await ExchangeRequest.findById(exchangeRequestId);
  if(!exchange) throw new ApiError(404,'Exchange request not found');
  const isParty=[exchange.from,exchange.to].some((id)=>String(id)===String(req.user._id));
  if(!isParty) throw new ApiError(403,'Only the two students in this exchange can review it');
  if(exchange.status!=='completed')
    throw new ApiError(409,'You can rate this exchange after it is marked completed');
  const reviewee=String(exchange.from)===String(req.user._id)?exchange.to:exchange.from;
  const existing=await Review.findOne({exchangeRequest:exchange._id,reviewer:req.user._id});
  if(existing) throw new ApiError(409,'You have already reviewed this exchange');
  const review=await Review.create({exchangeRequest:exchange._id,reviewer:req.user._id,reviewee,rating,comment});
  // Refresh the reviewee's denormalised aggregates from source reviews.
  const reviews=await Review.find({reviewee});
  const average=reviews.reduce((s,r)=>s+r.rating,0)/reviews.length;
  await User.findByIdAndUpdate(reviewee,{
    averageRating:Math.round(average*10)/10,ratingCount:reviews.length});
  await notify({user:reviewee,actor:req.user._id,type:'new_review',
    title:`${req.user.name} rated your exchange ${rating}/5`,body:comment||'',link:`/students/${reviewee}`});
  res.status(201).json({success:true,review:await Review.findById(review._id)
    .populate('reviewer','name avatarUrl college')});
});

// GET /api/reviews/user/:id
const reviewsForUser=asyncHandler(async(req,res)=>{
  const reviews=await Review.find({reviewee:req.params.id})
    .populate('reviewer','name avatarUrl college').sort({createdAt:-1});
  const user=await User.findById(req.params.id).select('averageRating ratingCount completedExchangesCount');
  if(!user) throw new ApiError(404,'User not found');
  res.json({success:true,count:reviews.length,averageRating:user.averageRating,
    ratingCount:user.ratingCount,completedExchangesCount:user.completedExchangesCount,reviews});
});
module.exports={createReview,reviewsForUser};
