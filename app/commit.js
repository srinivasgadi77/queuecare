import {env} from 'cloudflare:workers'
import {dispatch} from './notifications'
import {active,status,change,visitId} from './model'
export const live=()=>!!(env.WA_TOKEN&&env.WA_PHONE_ID&&env.WA_VERSION&&env.WA_TEMPLATE&&env.WA_LANGUAGE&&env.WA_ENABLED==='yes')
async function save(s,registryRev){
 const check=registryRev===undefined?'':' AND EXISTS(SELECT 1 FROM registry WHERE id=1 AND rev=?)'
 const r=await env.DB.prepare('update desk set data=?,rev=rev+1 where id=? and rev=?'+check).bind(JSON.stringify(s),s.hospitalId||1,s.rev,...(check?[registryRev]:[])).run()
 s.rev++
 return r.meta.changes===1
}
async function send(m,p){
 try{
 const res=await fetch('https://graph.facebook.com/'+env.WA_VERSION+'/'+env.WA_PHONE_ID+'/messages',{method:'POST',signal:AbortSignal.timeout(8000),headers:{Authorization:'Bearer '+env.WA_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({messaging_product:'whatsapp',to:'91'+p.phone,type:'template',template:{name:env.WA_TEMPLATE,language:{code:env.WA_LANGUAGE},components:[{type:'body',parameters:[m.token,m.info].map(text=>({type:'text',text}))}]}})})
 m.state=res.ok&&(await res.json()).messages?.[0]?.id?'Accepted':'Failed'
 }catch{m.state='Unconfirmed'}
}
export async function commit(s,b,now,origin,registryRev){
 const before=new Map()
 for(const doc of s.docs)for(const person of active(doc))if(person.key)before.set(person.key,status(doc,person,now))
 let d=s.docs[b.doc];const previous=new Set(d?.log.map(m=>m.id))
 try{change(s,b,now);d=s.docs[b.doc]}catch(e){return {error:e.message}}
 const jobs=d&&live()&&!s.demo?d.log.filter(m=>!previous.has(m.id)):[]
 for(const m of jobs)m.state='Pending'
 s.lock=jobs.length?now+60000:0
 if(JSON.stringify(s).length>550000)return {error:'Storage full. Clear completed sessions.'}
 if(!await save(s,registryRev))return {conflict:true}
 let failures=0
 try{failures=await dispatch(before,s,now,origin)}catch{failures=1}
 if(failures){
 try{
 await env.DB.prepare('INSERT INTO push_issues(hospital,at,failures) VALUES (?,?,?)').bind(s.hospitalId||1,now,failures).run()
 await env.DB.prepare('DELETE FROM push_issues WHERE at<?').bind(now-86400000).run()
 }catch{}
 }
 if(jobs.length){
 const patients=[...d.q,...d.held,...d.past,d.current]
 for(let i=0;i<jobs.length;i+=5)await Promise.all(jobs.slice(i,i+5).map(m=>{
  if(Date.now()>now+49000){m.state='Unconfirmed';return}
  const recipient=patients.find(p=>p&&visitId(p)===m.visitId)
  if(!recipient?.phone){m.state='Failed';return}
  return send(m,recipient)
 }))
 s.lock=0
 if(!await save(s))return {conflict:true}
 }
 return {failures}
}
