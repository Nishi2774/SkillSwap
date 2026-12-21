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
module.exports={skillArray,optionalUrl};
