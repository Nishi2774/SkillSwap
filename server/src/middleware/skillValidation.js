const {body}=require('express-validator');
const User=require('../models/User');
// Shared skill-array validation (used by auth + profile routes).
const skillArray=(field)=>[
  body(field).optional().isArray().withMessage(`${field} must be an array`),
  body(`${field}.*.name`).optional().isString().trim().notEmpty().withMessage('Skill name is required'),
  body(`${field}.*.category`).optional().isIn(User.CATEGORIES).withMessage('Invalid skill category'),
  body(`${field}.*.level`).optional().isIn(['Beginner','Intermediate','Advanced']).withMessage('Invalid skill level'),
];
const optionalUrl=(field)=>body(field).optional({values:'falsy'}).isURL().withMessage(`${field} must be a valid URL`);
const availabilityValidation=[
  body('availability').optional().isArray({max:7}).withMessage('availability must be an array of up to 7 days'),
  body('availability.*.day').optional().isIn(User.DAYS).withMessage('Invalid availability day'),
  body('availability.*.slots').optional().isArray().withMessage('availability slots must be an array'),
  body('availability.*.slots.*').optional().isIn(User.TIME_SLOTS).withMessage('Invalid time slot'),
];
const learningGoalsValidation=[
  body('learningGoals').optional().isArray({max:8}).withMessage('learningGoals must be an array of up to 8 goals'),
  body('learningGoals.*').optional().isString().trim().notEmpty().isLength({max:80}).withMessage('Each learning goal must be 1-80 characters'),
];
const sessionModeValidation=body('sessionMode').optional().isIn(['online','in-person','both']).withMessage('Invalid session mode');
module.exports={skillArray,optionalUrl,availabilityValidation,learningGoalsValidation,sessionModeValidation};
