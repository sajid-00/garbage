const pool=require('../db/pool');
exports.list=async(req,res,next)=>{try{const r=await pool.query('SELECT * FROM priority_rules ORDER BY priority_rank');res.json(r.rows);}catch(e){next(e)}};
exports.replace=async(req,res,next)=>{try{
 const rules=req.body?.rules;
 if(!Array.isArray(rules)||rules.length===0) return res.status(400).json({error:'rules must be a non-empty array'});
 const client=await pool.connect();
 try{await client.query('BEGIN');
  for(const r of rules){
   if(!r.category||!Number.isInteger(r.priorityRank)||r.priorityRank<1) throw new Error('Each rule requires category and priorityRank >= 1');
   await client.query(`INSERT INTO priority_rules(category,priority_rank,enabled,updated_at)
    VALUES($1,$2,$3,NOW()) ON CONFLICT(category) DO UPDATE
    SET priority_rank=EXCLUDED.priority_rank,enabled=EXCLUDED.enabled,updated_at=NOW()`,
    [String(r.category).toUpperCase(),r.priorityRank,r.enabled!==false]);
  }
  // Refresh ranks for currently waiting entries
  await client.query(`UPDATE waitlist_entries w SET priority_rank=p.priority_rank,updated_at=NOW()
   FROM priority_rules p WHERE w.priority_category=p.category AND w.status='WAITING' AND p.enabled=true`);
  await client.query('COMMIT');res.json({updated:true,rules});
 }catch(e){await client.query('ROLLBACK');throw e}finally{client.release()}
}catch(e){next(e)}};
