// Receipt IDs are generated for each individual call and never identify the patient.
const phases=['received','muted','blocked','playing']
async function prepare(db){
 await db.prepare('CREATE TABLE IF NOT EXISTS call_receipts (id TEXT PRIMARY KEY, phase INTEGER NOT NULL, expires INTEGER NOT NULL)').run()
}
export async function receipt(db,p,data,now){
 const phase=phases.indexOf(data?.phase)
 if(!p?.callId||p.callId!==data?.id||phase<0||p.expires<=now)return false
 await prepare(db)
 await db.prepare('INSERT INTO call_receipts(id,phase,expires) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET phase=excluded.phase WHERE excluded.phase>call_receipts.phase').bind(p.callId,phase,p.expires).run()
 if(phase===0)await db.prepare('DELETE FROM call_receipts WHERE expires<=?').bind(now).run()
 return true
}
export async function withReceipts(db,view){
 const ids=view.docs.flatMap(d=>d.current?.callId?[d.current.callId]:[])
 if(!ids.length)return view
 try{
  const rows=await db.prepare('SELECT id,phase FROM call_receipts WHERE id IN (SELECT value FROM json_each(?)) AND expires>?').bind(JSON.stringify(ids),Date.now()).all()
  const states=new Map(rows.results.map(row=>[row.id,phases[row.phase]]))
  for(const d of view.docs)if(d.current?.callId)d.current.delivery=states.get(d.current.callId)||'pending'
 }catch{
  // The first visit creates the table. A receipt lookup must not block queue changes.
  for(const d of view.docs)if(d.current?.callId)d.current.delivery='pending'
 }
 return view
}
