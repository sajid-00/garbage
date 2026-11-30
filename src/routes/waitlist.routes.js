const router=require('express').Router();
const c=require('../controllers/waitlist.controller');
router.post('/:tripId/waitlist',c.join);
router.get('/:tripId/waitlist/me',c.me);
router.delete('/:tripId/waitlist/me',c.leave);
module.exports=router;
