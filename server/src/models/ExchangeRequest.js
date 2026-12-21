const mongoose = require('mongoose');
const exchangeRequestSchema = new mongoose.Schema({
  from:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true},
  to:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true},
  offeredSkill:{type:String,required:true,trim:true,maxlength:60},
  wantedSkill:{type:String,required:true,trim:true,maxlength:60},
  message:{type:String,trim:true,maxlength:500,default:''},
  status:{type:String,enum:['pending','accepted','rejected','cancelled','completed'],default:'pending'},
  completedAt:{type:Date,default:null},
  completedBy:{type:mongoose.Schema.Types.ObjectId,ref:'User',default:null},
},{timestamps:true});
exchangeRequestSchema.index({from:1,to:1,status:1});
exchangeRequestSchema.index({to:1,status:1,createdAt:-1});
exchangeRequestSchema.index({from:1,status:1,createdAt:-1});
module.exports = mongoose.model('ExchangeRequest', exchangeRequestSchema);
