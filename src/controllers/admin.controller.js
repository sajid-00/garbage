const pool=require('../db/pool');
exports.waitlist=async(req,res,next)=>{try{
 const tripId=Number(req.params.tripId);
 const r=await pool.query(
 `SELECT w.id,w.rider_id,u.category AS user_category,w.priority_category,w.priority_rank,w.status,w.joined_at,
  CASE WHEN w.status='WAITING' THEN
   (SELECT COUNT(*)+1 FROM waitlist_entries x WHERE x.trip_id=w.trip_id AND x.status='WAITING'
    AND (x.priority_rank<w.priority_rank OR (x.priority_rank=w.priority_rank AND x.joined_at<w.joined_at)
    OR (x.priority_rank=w.priority_rank AND x.joined_at=w.joined_at AND x.id<w.id)))
  ELSE NULL END AS position
  FROM waitlist_entries w LEFT JOIN users u ON u.id=w.rider_id
  WHERE w.trip_id=$1 ORDER BY w.priority_rank,w.joined_at`,[tripId]);
 res.json(r.rows);
}catch(e){next(e)}};
exports.audit=async(req,res,next)=>{try{
 const tripId=req.query.tripId?Number(req.query.tripId):null;
 const r=await pool.query(`SELECT * FROM allocation_audit_logs WHERE ($1::bigint IS NULL OR trip_id=$1)
 ORDER BY created_at DESC LIMIT 200`,[tripId]);res.json(r.rows);
}catch(e){next(e)}};
