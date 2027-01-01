import {env} from 'cloudflare:workers'
import {buildPushPayload} from '@block65/webcrypto-web-push'
import {isNext} from './reminder'
import {active,status,summary} from './model'
export async function keys(){
 const read=()=>env.DB.prepare('SELECT data FROM desk WHERE id=2').first('data')
 let pair=await read()
 if(!pair){
 const kp=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify'])
 const priv=await crypto.subtle.exportKey('jwk',kp.privateKey)
 const raw=new Uint8Array(await crypto.subtle.exportKey('raw',kp.publicKey))
 const publicKey=btoa(String.fromCharCode(...raw)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
 await env.DB.prepare('INSERT OR IGNORE INTO desk VALUES (2,0,?)').bind(JSON.stringify({privateKey:priv.d,publicKey})).run()
 pair=await read()
 }
 return JSON.parse(pair)
}
export function valid(sub){
 try{
 const u=new URL(sub.endpoint)
 return u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com','wns2-bl2p.notify.windows.com'].includes(u.hostname)&&sub.endpoint.length<2048&&/^[\w-]{87}$/.test(sub.keys.p256dh)&&/^[\w-]{22}$/.test(sub.keys.auth)
 }catch{return false}
}
export async function sendPush(sub,config,message){
 try{
 const urgent=message.test||message.called||message.reminder
 const payload=await buildPushPayload({data:JSON.stringify(message),options:{ttl:90,urgency:urgent?'high':'normal'}},sub,config)
 const res=await fetch(sub.endpoint,{...payload,redirect:'error',signal:AbortSignal.timeout(7000)})
 if(res.ok)return {ok:true}
 if([404,410].includes(res.status)){
 await env.DB.prepare("DELETE FROM devices WHERE ticket=? AND json_extract(subscription,'$.endpoint')=?").bind(message.key,sub.endpoint).run()
 return {reason:'expired'}
 }
 return {reason:'rejected',status:res.status}
 }catch{return {reason:'network'}}
}
export async function dispatch(before,s,now,origin){
 const db=env.DB
 const live=new Map()
 for(const d of s.docs)for(const p of active(d))if(p.key&&p.expires>now)live.set(p.key,status(d,p,now))
 if(!before&&![...live.values()].some(x=>isNext(x)||x.state==='called'))return 0
 if(before)await db.prepare('DELETE FROM devices WHERE expires<=?').bind(now).run()
 const rows=(await (s.hospitalId>2?db.prepare("SELECT * FROM devices WHERE ticket LIKE ?").bind(s.hospitalId+'.%'):db.prepare('SELECT * FROM devices WHERE length(ticket)=36')).all()).results
 if(!rows.length)return
 const config={...await keys(),subject:origin}

 const jobs=[]
 for(const row of rows){
 const x=live.get(row.ticket),prev=before?.get(row.ticket)
 if(!x&&before&&prev?.current&&s.docs.some(d=>d.past[0]?.key===row.ticket&&d.past[0].status==='Completed')){
 jobs.push(async()=>{
 const sub=JSON.parse(row.subscription)
 const result=valid(sub)&&await sendPush(sub,config,{title:'QSaathi',body:'Visit complete. Tap to rate your experience.',key:row.ticket,at:now})
 await db.prepare('DELETE FROM devices WHERE ticket=?').bind(row.ticket).run()
 return !!result?.ok
 })
 continue
 }
 if(!x){if(before)await db.prepare('DELETE FROM devices WHERE ticket=?').bind(row.ticket).run();continue}
 const called=x.state==='called'
 const reminder=isNext(x)&&!row.reminded
 const stage=called?2+x.recalls:reminder?1:0
 if(called&&row.reminded>=stage)continue
 if(!stage&&(!prev||summary(prev)===summary(x)))continue
 jobs.push(async()=>{
 try{
 const sub=JSON.parse(row.subscription)
 if(!valid(sub))return
 if(stage){
 const claim=await db.prepare('UPDATE devices SET reminded=? WHERE ticket=? AND reminded=? AND expires>? AND subscription=? AND EXISTS(SELECT 1 FROM desk WHERE id=? AND rev=?)').bind(stage,row.ticket,row.reminded,now,row.subscription,s.hospitalId,s.rev).run()
 if(!claim.meta.changes)return true
 }
 const body=reminder?'You’re next in line. Please be ready.':summary(x)
 const result=await sendPush(sub,config,{title:'QSaathi · '+x.token,body,key:row.ticket,at:now,reminder,called})
 if(stage&&!result.ok)await db.prepare('UPDATE devices SET reminded=? WHERE ticket=? AND reminded=? AND subscription=?').bind(row.reminded,row.ticket,stage,row.subscription).run()
 return !!result.ok
 }catch{return false}
 })
 }
 let failed=0
 for(let i=0;i<jobs.length;i+=6)failed+=(await Promise.all(jobs.slice(i,i+6).map(job=>job()))).filter(x=>!x).length
 return failed
}
