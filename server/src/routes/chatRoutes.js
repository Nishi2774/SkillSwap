const express=require('express');
const {body}=require('express-validator');
const c=require('../controllers/chatController');
const {protect}=require('../middleware/auth');
const validate=require('../middleware/validate');
const router=express.Router();
router.use(protect);
router.get('/partners',c.eligiblePartners);
router.get('/conversations',c.listConversations);
router.get('/conversations/:id/messages',c.getMessages);
router.patch('/conversations/:id/read',c.markRead);
router.get('/with/:userId',c.getMessagesWithPartner);
router.post('/messages',[
  body('recipientId').isMongoId().withMessage('Recipient id must be a valid user id'),
  body('text').trim().notEmpty().withMessage('Message text is required').isLength({max:2000}),
],validate,c.sendMessage);
module.exports=router;
