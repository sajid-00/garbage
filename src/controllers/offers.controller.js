const pool=require('../db/pool');
const allocation=require('../services/allocation.service');
exports.mine=async(req,res,next)=>{try{const r=await pool.query(
 `SELECT o.*,s.seat_number,w.priority_category
  FROM seat_offers o JOIN seats s ON s.id=o.seat_id
  JOIN waitlist_entries w ON w.id=o.waitlist_entry_id
  WHERE o.rider_id=$1 AND o.status='PENDING' ORDER BY o.expires_at`,[req.user.id]);
 res.json(r.rows);}catch(e){next(e)}};
exports.accept=async(req,res,next)=>{try{res.json(await allocation.respond(Number(req.params.offerId),req.user.id,'accept'));}catch(e){next(e)}};
exports.reject=async(req,res,next)=>{try{res.json(await allocation.respond(Number(req.params.offerId),req.user.id,'reject'));}catch(e){next(e)}};
