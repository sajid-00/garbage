const router=require('express').Router();
const c=require('../controllers/admin.controller');
const {requireAdmin}=require('../middleware/auth');
router.get('/trips/:tripId/waitlist',requireAdmin,c.waitlist);
router.get('/audit-logs',requireAdmin,c.audit);
module.exports=router;
