const router=require('express').Router();
const c=require('../controllers/offers.controller');
router.get('/me',c.mine);
router.post('/:offerId/accept',c.accept);
router.post('/:offerId/reject',c.reject);
module.exports=router;
