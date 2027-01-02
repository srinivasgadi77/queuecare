import {identity} from '../identity'
import {team} from './team'
import {env} from 'cloudflare:workers'
import {registry,desk,access,can,visible} from '../registry'
import {withReceipts} from '../delivery'
import {dispatch} from '../notifications'
import {commit,live} from '../commit'
export const dynamic='force-dynamic'
const result=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}})
const denied=(signedIn=true,reason)=>result({error:'Staff sign-in required',signedIn,reason},403)
async function handle(req,write){
 const info={},headers=await identity(req,env,info)
 if(!headers?.get('oai-authenticated-user-id')||!headers.get('oai-authenticated-user-email'))return denied(false,info.reason)
 const r=await registry(env.DB)
 const id=new URL(req.url).searchParams.get('hospital')
 const h=id?r.hospitals.find(x=>x.id===Number(id)):r.hospitals.find(x=>access(headers,env.STAFF_EMAIL,x))
 const m=access(headers,env.STAFF_EMAIL,h)
 if(!m)return denied()
 const s=await desk(env.DB,h)
 if(m.role==='Doctor'&&(!s.docs[m.doc]||s.docs[m.doc].archived))return denied()
 let failures=0
 if(write){
 if(req.headers.get('x-queue')!=='desk')return denied()
 const b=await req.json(),now=Date.now()
 if(b.action==='team')return team(env.DB,r,h,s,m,b,env.STAFF_EMAIL,env)
 if(b.action==='reminders'){
 if(b.hospitalId!==h.id)return denied()
 if(m.role==='Doctor')s.docs=[s.docs[m.doc]]
 const count=await dispatch(null,s,now,new URL(req.url).origin)
 if(count)await env.DB.prepare('INSERT INTO push_issues(hospital,at,failures) VALUES (?,?,?)').bind(h.id,now,count).run()
 return result({ok:true})
 }
 if(!can(m.role,b.action)||!Number.isInteger(b.doc))return denied()
 if(m.role==='Doctor')b.doc=m.doc
 else b.doc=s.docs.map((d,i)=>d.archived?null:i).filter(i=>i!==null)[b.doc]
 b.allowedDoctors=h.limit??26
 if(b.action==='archive'&&h.members.some(x=>x.role==='Doctor'&&x.doc===b.doc))return result({error:'Revoke this doctor’s sign-in access under Staff access first.'},400)
 const conflict=()=>result({error:'Queue changed. Refresh and check before retrying.'},409)
 if(b.rev!==s.rev||s.lock>now||(b.action!=='doctor'&&!s.docs[b.doc])||b.hospitalId!==h.id)return conflict()
 const out=await commit(s,b,now,new URL(req.url).origin,r.rev)
 if(out.conflict)return conflict()
 if(out.error)return result(out,400)
 failures=out.failures
 }
 return result({...await withReceipts(env.DB,visible(s,h,m)),live:live()&&!s.demo,now:Date.now(),failures})
}
export const GET=req=>handle(req,false)
export const POST=req=>handle(req,true)
