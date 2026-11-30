const svc=require('../services/waitlist.service');
exports.join=async(req,res,next)=>{try{const category=req.body?.priorityCategory||'GENERAL';res.status(201).json(await svc.join(Number(req.params.tripId),req.user.id,category));}catch(e){next(e)}};
exports.me=async(req,res,next)=>{try{const data=await svc.getMyStatus(Number(req.params.tripId),req.user.id);if(!data)return res.status(404).json({error:'No active waitlist entry'});res.json(data);}catch(e){next(e)}};
exports.leave=async(req,res,next)=>{try{res.json(await svc.leave(Number(req.params.tripId),req.user.id));}catch(e){next(e)}};
