const express=require('express');
const {body}=require('express-validator');
const c=require('../controllers/reviewController');
const {protect}=require('../middleware/auth');
const validate=require('../middleware/validate');
const router=express.Router();
router.use(protect);
router.post('/',[
  body('exchangeRequestId').isMongoId().withMessage('Exchange request id must be valid'),
  body('rating').isInt({min:1,max:5}).withMessage('Rating must be between 1 and 5'),
  body('comment').optional().isString().trim().isLength({max:600}),
],validate,c.createReview);
router.get('/user/:id',c.reviewsForUser);
module.exports=router;
