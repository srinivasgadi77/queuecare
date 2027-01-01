import {env} from 'cloudflare:workers'
import {ticketHospital,registry} from '../registry'
import {completed,feedback} from '../lobby-model'
import {receipt} from '../delivery'
import {commit} from '../commit'
import {active,status,visitAction} from '../model'
import {keys,valid,sendPush} from '../notifications'
export const dynamic='force-dynamic'
export async function POST(req){
 const result=(data,code=200)=>Response.json(data,{status:code,headers:{'Cache-Control':'private, no-store'}})
 if(req.headers.get('x-queue')!=='ticket')return result({},403)
 const {key,action,sub,duration}=await req.json()
 const hospitalId=ticketHospital(key)
 if(!hospitalId)return result({},410)
 const db=env.DB,now=Date.now()
 const row=await db.prepare('SELECT data,rev FROM desk WHERE id=?').bind(hospitalId).first()
 if(!row)return result({},410)
 const s={...JSON.parse(row.data),rev:row.rev,hospitalId}
 const visit=async data=>{
 const h=(await registry(db)).hospitals.find(h=>h.id===hospitalId)
 return h?result({...data,hospital:h.name}):result({},410)
 }
 const done=completed(s,key,now)
 if(done){
 const {p,d}=done
 if(action==='feedback'&&!p.feedback){
 const value=feedback(sub)
 if(!value)return result({},400)
 p.feedback=value
 if(s.lock>now||JSON.stringify(s).length>550000)return result({},409)
 const saved=await db.prepare('UPDATE desk SET data=?,rev=rev+1 WHERE id=? AND rev=?').bind(JSON.stringify(s),hospitalId,s.rev).run()
 if(!saved.meta.changes)return result({},409)
 }
 if(!['feedback','status'].includes(action))return result({},410)
 return visit({completed:true,submitted:!!p.feedback,token:p.token,doctor:d.name,now})
 }
 if(action==='feedback')return result({},409)
 if(['cancel','late','arrive'].includes(action)){
 const b=visitAction(s,key,action,duration,now)
 if(!b||s.lock>now)return result({},409)
 const out=await commit(s,b,now,new URL(req.url).origin)
 if(out.conflict||out.error)return result({},409)
 if(action==='cancel')return visit({cancelled:true})
 const d=s.docs[b.doc]
 const patient=active(d).find(x=>x.key===key)
 return visit({...status(d,patient,now),patientName:patient.name})
 }
 for(const d of s.docs){
 const p=active(d).find(x=>x.key===key&&x.expires>now)
 if(!p)continue
 if(action==='receipt'){
 if(d.current!==p||!await receipt(db,p,sub,now))return result({},409)
 return result({ok:true})
 }
 if(action==='key')return result({publicKey:(await keys()).publicKey})
 if(action==='check'){const stored=await db.prepare('SELECT subscription FROM devices WHERE ticket=?').bind(key).first('subscription');return result({ok:!!stored&&valid(sub)&&JSON.parse(stored).endpoint===sub.endpoint})}
 if(action==='test'){
 const device=await db.prepare('SELECT subscription FROM devices WHERE ticket=? AND expires>?').bind(key,now).first()
 if(!device||!valid(sub))return result({reason:'expired'})
 const saved=JSON.parse(device.subscription)
 if(saved.endpoint!==sub.endpoint||saved.keys.auth!==sub.keys.auth||saved.keys.p256dh!==sub.keys.p256dh)return result({reason:'expired'})
 const claim=await db.prepare('UPDATE devices SET tested=? WHERE ticket=? AND subscription=? AND tested<?').bind(now,key,device.subscription,now-30000).run()
 if(!claim.meta.changes)return result({reason:'wait'})
 if(duration===8){
 await new Promise(resolve=>setTimeout(resolve,8000))
 const current=await db.prepare('SELECT subscription FROM devices WHERE ticket=? AND expires>?').bind(key,Date.now()).first()
 if(current?.subscription!==device.subscription)return result({reason:'expired'})
 }
 const config={...await keys(),subject:new URL(req.url).origin}
 const outcome=await sendPush(saved,config,{key,title:'QSaathi · Test',body:'Phone notifications are working for this visit.',test:true,at:Date.now()})
 return result(outcome)
 }
 if(action==='enable'){
 if(!valid(sub)||JSON.stringify(sub).length>4096)return result({},400)
 await db.prepare('INSERT INTO devices(ticket,subscription,expires) VALUES(?,?,?) ON CONFLICT(ticket) DO UPDATE SET subscription=excluded.subscription,expires=excluded.expires,reminded=CASE WHEN devices.subscription=excluded.subscription THEN devices.reminded ELSE 0 END').bind(key,JSON.stringify(sub),p.expires).run()
 return result({ok:true})
 }
 if(action==='disable'){await db.prepare('DELETE FROM devices WHERE ticket=?').bind(key).run();return result({ok:true})}
 return visit({...status(d,p,now),patientName:p.name})
 }
 return result({},410)
}
