const pool=require('../db/pool');
const {logEvent}=require('./audit.service');
const OFFER_MINUTES=Number(process.env.OFFER_WINDOW_MINUTES||10);

async function offerNext(client,tripId,seatId,reason='Seat released') {
  // Trip lock serializes all allocations for this trip.
  const q=await client.query(
    `SELECT w.* FROM waitlist_entries w
     WHERE w.trip_id=$1 AND w.status='WAITING'
       AND NOT EXISTS (SELECT 1 FROM bookings b WHERE b.trip_id=w.trip_id
         AND b.user_id=w.rider_id AND b.status='CONFIRMED')
     ORDER BY w.priority_rank ASC,w.joined_at ASC,w.id ASC
     LIMIT 1 FOR UPDATE`,[tripId]
  );
  if(!q.rowCount){
    await client.query(`UPDATE seats SET status='AVAILABLE' WHERE id=$1`,[seatId]);
    await logEvent(client,{tripId,seatId,eventType:'ALLOCATION_SKIPPED',reason:'No eligible waitlisted rider'});
    return null;
  }
  const entry=q.rows[0];
  const exp=new Date(Date.now()+OFFER_MINUTES*60000);
  await client.query(`UPDATE seats SET status='OFFERED' WHERE id=$1`,[seatId]);
  await client.query(`UPDATE waitlist_entries SET status='OFFERED',updated_at=NOW() WHERE id=$1`,[entry.id]);
  const offer=await client.query(
    `INSERT INTO seat_offers(waitlist_entry_id,trip_id,rider_id,seat_id,expires_at)
     VALUES($1,$2,$3,$4,$5) RETURNING *`,
    [entry.id,tripId,entry.rider_id,seatId,exp]
  );
  await logEvent(client,{tripId,riderId:entry.rider_id,seatId,entryId:entry.id,eventType:'SEAT_OFFERED',reason,metadata:{offerId:offer.rows[0].id,expiresAt:exp}});
  return offer.rows[0];
}

async function releaseSeat(tripId,seatId) {
  const client=await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT id FROM trips WHERE id=$1 FOR UPDATE',[tripId]);
    const seat=await client.query(`SELECT * FROM seats WHERE id=$1 AND trip_id=$2 FOR UPDATE`,[seatId,tripId]);
    if(!seat.rowCount) throw Object.assign(new Error('Seat not found on trip'),{status:404});
    const active=await client.query(`SELECT 1 FROM seat_offers WHERE seat_id=$1 AND status='PENDING' AND expires_at>NOW()`,[seatId]);
    if(active.rowCount) throw Object.assign(new Error('Seat already has an active offer'),{status:409});
    const offer=await offerNext(client,tripId,seatId,'Seat released after cancellation');
    await client.query('COMMIT');
    return offer;
  }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
}

async function respond(offerId,riderId,action) {
  const client=await pool.connect();
  try {
    await client.query('BEGIN');
    const offerR=await client.query(`SELECT * FROM seat_offers WHERE id=$1 AND rider_id=$2 FOR UPDATE`,[offerId,riderId]);
    if(!offerR.rowCount) throw Object.assign(new Error('Offer not found'),{status:404});
    const offer=offerR.rows[0];
    await client.query('SELECT id FROM trips WHERE id=$1 FOR UPDATE',[offer.trip_id]);
    await client.query('SELECT id FROM seats WHERE id=$1 FOR UPDATE',[offer.seat_id]);
    if(offer.status!=='PENDING') throw Object.assign(new Error(`Offer is ${offer.status}`),{status:409});
    if(new Date(offer.expires_at)<=new Date()){
      await client.query(`UPDATE seat_offers SET status='EXPIRED',responded_at=NOW() WHERE id=$1`,[offerId]);
      await client.query(`UPDATE waitlist_entries SET status='EXPIRED',updated_at=NOW() WHERE id=$1`,[offer.waitlist_entry_id]);
      await logEvent(client,{tripId:offer.trip_id,riderId,seatId:offer.seat_id,entryId:offer.waitlist_entry_id,eventType:'OFFER_EXPIRED',reason:'Expired during response'});
      const next=await offerNext(client,offer.trip_id,offer.seat_id,'Previous offer expired');
      await client.query('COMMIT');
      return {expired:true,nextOffer:next};
    }
    if(action==='reject'){
      await client.query(`UPDATE seat_offers SET status='REJECTED',responded_at=NOW() WHERE id=$1`,[offerId]);
      await client.query(`UPDATE waitlist_entries SET status='REMOVED',updated_at=NOW() WHERE id=$1`,[offer.waitlist_entry_id]);
      await logEvent(client,{tripId:offer.trip_id,riderId,seatId:offer.seat_id,entryId:offer.waitlist_entry_id,eventType:'OFFER_REJECTED',reason:'Rider rejected offer'});
      const next=await offerNext(client,offer.trip_id,offer.seat_id,'Previous offer rejected');
      await client.query('COMMIT');
      return {rejected:true,nextOffer:next};
    }
    const seat=await client.query(`SELECT * FROM seats WHERE id=$1`,[offer.seat_id]);
    if(seat.rows[0].status!=='OFFERED') throw Object.assign(new Error('Seat is no longer offered'),{status:409});
    const already=await client.query(`SELECT 1 FROM bookings WHERE trip_id=$1 AND user_id=$2 AND status='CONFIRMED'`,[offer.trip_id,riderId]);
    if(already.rowCount) throw Object.assign(new Error('Rider already has a confirmed booking on this trip'),{status:409});
    const booking=await client.query(
      `INSERT INTO bookings(trip_id,user_id,seat_id,status) VALUES($1,$2,$3,'CONFIRMED') RETURNING *`,
      [offer.trip_id,riderId,offer.seat_id]
    );
    await client.query(`UPDATE seats SET status='BOOKED' WHERE id=$1`,[offer.seat_id]);
    await client.query(`UPDATE seat_offers SET status='ACCEPTED',responded_at=NOW() WHERE id=$1`,[offerId]);
    await client.query(`UPDATE waitlist_entries SET status='ACCEPTED',updated_at=NOW() WHERE id=$1`,[offer.waitlist_entry_id]);
    await logEvent(client,{tripId:offer.trip_id,riderId,seatId:offer.seat_id,entryId:offer.waitlist_entry_id,eventType:'SEAT_ALLOCATED',reason:'Rider accepted offer',metadata:{bookingId:booking.rows[0].id}});
    await client.query('COMMIT');
    return {accepted:true,booking:booking.rows[0]};
  }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
}

async function expirePending() {
  const client=await pool.connect();
  let processed=0;
  try {
    const expired=await client.query(
      `SELECT * FROM seat_offers WHERE status='PENDING' AND expires_at<=NOW()
       ORDER BY expires_at LIMIT 50 FOR UPDATE SKIP LOCKED`
    );
    for(const o of expired.rows){
      await client.query('BEGIN');
      await client.query('SELECT id FROM trips WHERE id=$1 FOR UPDATE',[o.trip_id]);
      const current=await client.query(`SELECT * FROM seat_offers WHERE id=$1 FOR UPDATE`,[o.id]);
      if(!current.rowCount||current.rows[0].status!=='PENDING'||new Date(current.rows[0].expires_at)>new Date()){
        await client.query('COMMIT'); continue;
      }
      await client.query(`UPDATE seat_offers SET status='EXPIRED',responded_at=NOW() WHERE id=$1`,[o.id]);
      await client.query(`UPDATE waitlist_entries SET status='EXPIRED',updated_at=NOW() WHERE id=$1`,[o.waitlist_entry_id]);
      await logEvent(client,{tripId:o.trip_id,riderId:o.rider_id,seatId:o.seat_id,entryId:o.waitlist_entry_id,eventType:'OFFER_EXPIRED',reason:'Offer acceptance window elapsed'});
      const nxt=await offerNext(client,o.trip_id,o.seat_id,'Previous offer expired');
      await client.query('COMMIT'); processed++;
    }
  }catch(e){try{await client.query('ROLLBACK')}catch{};console.error('[expiry worker]',e);}
  finally{client.release();}
  return processed;
}
module.exports={releaseSeat,respond,expirePending,offerNext};
