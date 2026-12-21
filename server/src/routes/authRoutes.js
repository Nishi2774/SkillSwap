const express=require('express');
const {body}=require('express-validator');
const c=require('../controllers/authController');
const {protect}=require('../middleware/auth');
const validate=require('../middleware/validate');
const {skillArray,availabilityValidation,learningGoalsValidation,sessionModeValidation}=require('../middleware/skillValidation');
const router=express.Router();
router.post('/register',[
  body('name').trim().isLength({min:2}).withMessage('Name must be at least 2 characters'),
  body('email').isEmail().withMessage('Provide a valid email').normalizeEmail(),
  body('password').isLength({min:6}).withMessage('Password must be at least 6 characters'),
  body('college').optional().isString().trim(),
  body('role').optional().isIn(['student','organisation','admin']).withMessage('role must be student or organisation'),
  body('organisation').optional().isObject().withMessage('organisation must be an object'),
  body('organisation.name').optional().isString().trim().isLength({min:2,max:120}),
  body('organisation.type').optional().isIn(['small-business','startup','ngo']).withMessage('Invalid organisation type'),
  body('organisation.description').optional().isString().trim().isLength({max:1000}),
  body('organisation.website').optional({values:'falsy'}).isString().trim().isLength({max:300}),
  body('organisation.city').optional().isString().trim().isLength({max:80}),
  body('organisation.area').optional().isString().trim().isLength({max:80}),
  body('organisation.contactEmail').optional({values:'falsy'}).isEmail().withMessage('Provide a valid contact email'),
  body('organisation.logoUrl').optional({values:'falsy'}).isString().trim().isLength({max:500}),
  body('organisation.registrationNumber').optional().isString().trim().isLength({max:80}),
  body('organisation.proofLink').optional({values:'falsy'}).isString().trim().isLength({max:300}),
  ...skillArray('skillsOffered'),...skillArray('skillsWanted'),
  ...availabilityValidation,...learningGoalsValidation,sessionModeValidation,
],validate,c.register);
router.post('/login',[
  body('email').isEmail().withMessage('Provide a valid email').normalizeEmail(),
  body('password').notEmpty().withMessage('Password is required'),
],validate,c.login);
router.get('/me',protect,c.getMe);
router.post('/verify-email',[body('token').notEmpty().withMessage('Token is required')],validate,c.verifyEmail);
router.post('/resend-verification',protect,c.resendVerification);
router.post('/forgot-password',[
  body('email').isEmail().withMessage('Provide a valid email').normalizeEmail(),
],validate,c.forgotPassword);
router.post('/reset-password',[
  body('token').notEmpty().withMessage('Token is required'),
  body('password').isLength({min:6}).withMessage('Password must be at least 6 characters'),
],validate,c.resetPassword);
module.exports=router;
