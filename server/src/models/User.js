const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { profileCompletion } = require('../utils/profile');
const CATEGORIES = ['Programming','Design','Music','Languages','Academics','Sports','Business','Other'];
const skillSchema = new mongoose.Schema({
  name:{type:String,required:true,trim:true,maxlength:60},
  category:{type:String,enum:CATEGORIES,default:'Other'},
  level:{type:String,enum:['Beginner','Intermediate','Advanced'],default:'Intermediate'},
},{_id:false});
const DAYS = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const TIME_SLOTS = ['morning','afternoon','evening'];
const availabilitySchema = new mongoose.Schema({
  day:{type:String,enum:DAYS,required:true},
  slots:{type:[{type:String,enum:TIME_SLOTS}],default:[]},
},{_id:false});
const userSchema = new mongoose.Schema({
  name:{type:String,required:[true,'Name is required'],trim:true,minlength:2,maxlength:80},
  email:{type:String,required:[true,'Email is required'],unique:true,lowercase:true,trim:true,match:[/^\S+@\S+\.\S+$/,'Please provide a valid email']},
  password:{type:String,required:[true,'Password is required'],minlength:6,select:false},
  college:{type:String,trim:true,maxlength:120,default:''},
  bio:{type:String,trim:true,maxlength:400,default:''},
  experience:{type:String,trim:true,maxlength:200,default:''},
  avatarUrl:{type:String,trim:true,default:''},
  socialLinks:{
    github:{type:String,trim:true,maxlength:200,default:''},
    linkedin:{type:String,trim:true,maxlength:200,default:''},
    portfolio:{type:String,trim:true,maxlength:200,default:''},
  },
  skillsOffered:{type:[skillSchema],default:[]},
  skillsWanted:{type:[skillSchema],default:[]},
  availability:{type:[availabilitySchema],default:[]},
  learningGoals:{type:[{type:String,trim:true,maxlength:80}],default:[]},
  sessionMode:{type:String,enum:['online','in-person','both'],default:'both'},
  creditBalance:{type:Number,default:0,min:0},
  hoursTaught:{type:Number,default:0,min:0},
  hoursLearned:{type:Number,default:0,min:0},
  averageRating:{type:Number,default:0,min:0,max:5},
  ratingCount:{type:Number,default:0,min:0},
  completedExchangesCount:{type:Number,default:0,min:0},
  isEmailVerified:{type:Boolean,default:false},
  emailVerificationTokenHash:{type:String,select:false,default:null},
  emailVerificationExpires:{type:Date,select:false,default:null},
  passwordResetTokenHash:{type:String,select:false,default:null},
  passwordResetExpires:{type:Date,select:false,default:null},
},{timestamps:true});
userSchema.index({'skillsOffered.name':1});
userSchema.index({'skillsOffered.category':1});
userSchema.index({'skillsWanted.name':1});
userSchema.index({'skillsWanted.category':1});
userSchema.index({averageRating:-1});
userSchema.index({name:'text',college:'text',bio:'text','skillsOffered.name':'text','skillsWanted.name':'text'},{name:'user_search_text'});
userSchema.pre('save', async function hashPassword(next){
  if(!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password,10);
  return next();
});
userSchema.methods.matchPassword = function(entered){ return bcrypt.compare(entered,this.password); };
userSchema.methods.toJSON = function(){
  const obj=this.toObject();
  delete obj.password; delete obj.emailVerificationTokenHash; delete obj.emailVerificationExpires;
  delete obj.passwordResetTokenHash; delete obj.passwordResetExpires; delete obj.__v;
  obj.profileCompletion = profileCompletion(obj);
  return obj;
};
userSchema.statics.CATEGORIES = CATEGORIES;
userSchema.statics.DAYS = DAYS;
userSchema.statics.TIME_SLOTS = TIME_SLOTS;
module.exports = mongoose.model('User', userSchema);
