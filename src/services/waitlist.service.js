const pool = require('../db/pool');
const { logEvent } = require('./audit.service');

async function join(tripId, riderId, category='GENERAL') {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const trip = await client.query('SELECT id,status FROM trips WHERE id=$1 FOR UPDATE', [tripId]);
    if (!trip.rowCount) throw Object.assign(new Error('Trip not found'), {status:404});
    if (trip.rows[0].status !== 'ACTIVE') throw Object.assign(new Error('Trip is not active'), {status:409});
    const booked = await client.query(
      `SELECT 1 FROM bookings WHERE trip_id=$1 AND user_id=$2 AND status='CONFIRMED' LIMIT 1`,
      [tripId,riderId]
    );
    if (booked.rowCount) throw Object.assign(new Error('You already have a confirmed booking for this trip'), {status:409});
    const available = await client.query(
      `SELECT COUNT(*)::int AS count FROM seats WHERE trip_id=$1 AND status='AVAILABLE'`, [tripId]
    );
    if (available.rows[0].count > 0) throw Object.assign(new Error('Seats are available; use the booking flow instead'), {status:409});
    const rule = await client.query(
      `SELECT priority_rank FROM priority_rules WHERE category=$1 AND enabled=true`, [category]
    );
    if (!rule.rowCount) throw Object.assign(new Error('Priority category is not configured or enabled'), {status:400});
    const inserted = await client.query(
      `INSERT INTO waitlist_entries(trip_id,rider_id,priority_category,priority_rank,status)
       VALUES($1,$2,$3,$4,'WAITING')
       ON CONFLICT(trip_id,rider_id) DO UPDATE
       SET priority_category=EXCLUDED.priority_category,
           priority_rank=EXCLUDED.priority_rank,
           status='WAITING', updated_at=NOW()
       WHERE waitlist_entries.status IN ('REMOVED','CANCELLED','EXPIRED')
       RETURNING *`,
      [tripId,riderId,category,rule.rows[0].priority_rank]
    );
    if (!inserted.rowCount) throw Object.assign(new Error('You already have an active waitlist entry for this trip'), {status:409});
    const entry=inserted.rows[0];
    await logEvent(client,{tripId,riderId,entryId:entry.id,eventType:'WAITLIST_JOINED',reason:'Rider joined waitlist',metadata:{category}});
    const position=await positionFor(client,tripId,entry);
    await client.query('COMMIT');
    return {...entry,position};
  } catch(e) { await client.query('ROLLBACK'); throw e; }
  finally { client.release(); }
}

async function positionFor(client, tripId, entry) {
  const result = await client.query(
    `SELECT COUNT(*)::int AS ahead FROM waitlist_entries
     WHERE trip_id=$1 AND status='WAITING'
       AND (priority_rank < $2 OR (priority_rank=$2 AND joined_at < $3)
         OR (priority_rank=$2 AND joined_at=$3 AND id < $4))`,
    [tripId,entry.priority_rank,entry.joined_at,entry.id]
  );
  return result.rows[0].ahead + 1;
}
async function getMyStatus(tripId,riderId) {
  const client=await pool.connect();
  try {
    const result=await client.query(
      `SELECT * FROM waitlist_entries WHERE trip_id=$1 AND rider_id=$2
       AND status IN ('WAITING','OFFERED') ORDER BY joined_at DESC LIMIT 1`,[tripId,riderId]
    );
    if(!result.rowCount) return null;
    const entry=result.rows[0];
    const pos=entry.status==='WAITING' ? await positionFor(client,tripId,entry) : null;
    return {...entry,position:pos};
  } finally {client.release();}
}
async function leave(tripId,riderId) {
  const client=await pool.connect();
  try {
    await client.query('BEGIN');
    const r=await client.query(
      `SELECT * FROM waitlist_entries WHERE trip_id=$1 AND rider_id=$2 AND status='WAITING' FOR UPDATE`,
      [tripId,riderId]
    );
    if(!r.rowCount) throw Object.assign(new Error('No WAITING entry found. You cannot leave after an offer has been issued.'),{status:404});
    const e=r.rows[0];
    await client.query(`UPDATE waitlist_entries SET status='REMOVED',updated_at=NOW() WHERE id=$1`,[e.id]);
    await logEvent(client,{tripId,riderId,entryId:e.id,eventType:'WAITLIST_LEFT',reason:'Rider voluntarily left'});
    await client.query('COMMIT');
    return {success:true};
  }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
}
module.exports={join,getMyStatus,leave,positionFor};
