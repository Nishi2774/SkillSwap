const express=require('express');
const {body,query}=require('express-validator');
const c=require('../controllers/userController');
const outcomes=require('../controllers/outcomesController');
const {protect}=require('../middleware/auth');
const validate=require('../middleware/validate');
const {skillArray,optionalUrl,availabilityValidation,learningGoalsValidation,sessionModeValidation}=require('../middleware/skillValidation');
const {uploadAvatar}=require('../middleware/upload');
const User=require('../models/User');
const router=express.Router();
router.use(protect);
router.get('/',[
  query('search').optional().isString().trim(),
  query('category').optional().isIn(['',...User.CATEGORIES]).withMessage('Invalid category'),
  query('sort').optional().isIn(['match','perfectSwap','newest','rating']).withMessage('Invalid sort'),
  query('perfectSwap').optional().isIn(['true','false']).withMessage('perfectSwap must be true or false'),
  query('page').optional().isInt({min:1}).withMessage('page must be a positive integer'),
  query('limit').optional().isInt({min:1,max:50}).withMessage('limit must be between 1 and 50'),
  query('minMatch').optional().isInt({min:0,max:100}).withMessage('minMatch must be between 0 and 100'),
],validate,c.browseUsers);
router.get('/recommendations',c.recommendations);
// Must be registered before GET /:id so "me" is not treated as a user id.
router.get('/me/outcomes',outcomes.getMyOutcomes);
router.put('/me',[
  body('name').optional().trim().isLength({min:2}).withMessage('Name must be at least 2 characters'),
  body('college').optional().isString().trim(),
  body('bio').optional().isString().trim().isLength({max:400}).withMessage('Bio is too long'),
  body('experience').optional().isString().trim().isLength({max:200}),
  optionalUrl('socialLinks.github'),optionalUrl('socialLinks.linkedin'),optionalUrl('socialLinks.portfolio'),
  ...skillArray('skillsOffered'),...skillArray('skillsWanted'),
  ...availabilityValidation,...learningGoalsValidation,sessionModeValidation,
],validate,c.updateProfile);
router.post('/me/avatar',uploadAvatar,c.uploadAvatar);
router.delete('/me/avatar',c.deleteAvatar);
router.get('/:id',c.getUser);
module.exports=router;
