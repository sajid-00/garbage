const router=require('express').Router();
const c=require('../controllers/priority.controller');
const {requireAdmin}=require('../middleware/auth');
router.get('/',requireAdmin,c.list);
router.put('/',requireAdmin,c.replace);
module.exports=router;
