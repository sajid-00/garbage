const pool = require('../db/pool');
async function logEvent(client, {tripId, riderId=null, seatId=null, entryId=null, eventType, reason, metadata={}}) {
  await client.query(
    `INSERT INTO allocation_audit_logs
     (trip_id,rider_id,seat_id,waitlist_entry_id,event_type,reason,metadata)
     VALUES($1,$2,$3,$4,$5,$6,$7::jsonb)`,
    [tripId,riderId,seatId,entryId,eventType,reason,JSON.stringify(metadata)]
  );
}
module.exports = { logEvent };
