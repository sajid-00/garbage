const router=require('express').Router();
const pool=require('../db/pool');
const allocation=require('../services/allocation.service');
const {requireAdmin}=require('../middleware/auth');
router.post('/trips/:tripId/release-seat',requireAdmin,async(req,res,next)=>{
 try{
  const tripId=Number(req.params.tripId);
  const seatId=Number(req.body.seatId);
  // Demonstration endpoint: mark seat released. Real integration should be called by Group 4 cancellation.
  await pool.query(`UPDATE bookings SET status='CANCELLED' WHERE trip_id=$1 AND seat_id=$2 AND status='CONFIRMED'`,[tripId,seatId]);
  const offer=await allocation.releaseSeat(tripId,seatId);
  res.json({releasedSeatId:seatId,offer});
 }catch(e){next(e)}
});
module.exports=router;
