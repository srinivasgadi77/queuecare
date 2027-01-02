import {syncStaff,markPending,syncStatus} from '../staff-sync.js'
import {edit} from '../registry.js'

const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}})
const permitted=role=>role==='Reception'||role==='Doctor'

export async function team(db,r,h,s,member,b,owner,env={DB:db}){
 const denied=()=>reply({error:'Manager access required for this hospital.'},403)
 if(member.role!=='Manager'||b.hospitalId!==h.id||!h.enabled||s.demo)return denied()
 const conflict=()=>reply({error:'Staff or doctor details changed. Reload the list and try again.'},409)
 if(b.operation!=='list'){
  if(b.directoryRev!==r.rev||b.deskRev!==s.rev)return conflict()
  const {operation,role,email,doc}=b
  if(operation==='grant'){
   if(!permitted(role))return denied()
   if(role==='Doctor'&&(!Number.isInteger(doc)||doc<0||!s.docs[doc]||s.docs[doc].archived))
    return reply({error:'Choose an active doctor.'},400)
  }else if(operation==='revoke'){
   if(!permitted(h.members.find(m=>m.email===email)?.role))return denied()
  }else return denied()
  try{
   edit(r,{id:h.id,action:operation,role,email,doc,displayName:b.displayName},Date.now(),s,owner)
  }catch(e){return reply({error:e.message},400)}
  r.events[0].action+=' by Manager '+member.email
  markPending(r,env)
  const saved=await db.prepare('UPDATE registry SET data=?,rev=rev+1 WHERE id=1 AND rev=? AND EXISTS(SELECT 1 FROM desk WHERE id=? AND rev=?)')
   .bind(JSON.stringify(r),r.rev,h.id,s.rev).run()
  if(!saved.meta.changes)return conflict()
  r=await syncStaff(env)
  h=r.hospitals.find(x=>x.id===h.id)
  if(!h?.enabled||!h.members.some(m=>m.role==='Manager'&&m.email===member.email))return denied()
 }
 return reply({
  emailSync:syncStatus(r,env),directoryRev:r.rev,deskRev:s.rev,
  members:h.members.filter(m=>permitted(m.role)).map(({email,role,doc,displayName})=>({email,role,doc,displayName})),
  doctors:s.docs.flatMap((d,id)=>d.archived?[]:[{id,name:d.name,code:d.code}])
 })
}
