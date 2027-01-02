import {syncStaff,markPending,syncStatus} from '../../staff-sync.js'
import {identity} from '../../identity'
import {env} from 'cloudflare:workers'
import {directory,reveal} from '../directory'
import {staff} from '../../access'
import {registry,desk,edit,metrics,ticketHospital} from '../../registry'
export const dynamic='force-dynamic'
const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}})
async function overview(r){
 const now=Date.now(),db=env.DB
 const rows=(await db.prepare("SELECT id, data FROM desk WHERE id<>2").all()).results
 const desks=new Map(rows.map(x=>[x.id,x.data]))
 const issues=(await db.prepare('SELECT hospital,sum(failures) AS n FROM push_issues WHERE at>? GROUP BY hospital').bind(now-86400000).all()).results
 const alerts=(await db.prepare('SELECT ticket FROM devices WHERE expires>?').bind(now).all()).results
 const subscribed={}
 for(const a of alerts){const id=ticketHospital(a.ticket);subscribed[id]=(subscribed[id]||0)+1}
 const hospitals=[]
 for(const h of r.hospitals){
 const s=desks.has(h.id)?JSON.parse(desks.get(h.id)):await desk(db,h)
 hospitals.push({limit:26,...h,...metrics(s,now),devices:subscribed[h.id]||0,issues:issues.find(i=>i.hospital===h.id)?.n||0})
 }
 const {staffSync,...data}=r
 return reply({...data,hospitals,now,emailIssue:staffSync?.status==='failed'?staffSync.issue:undefined,emailSync:syncStatus(r,env)})
}
export async function GET(req){
 const info={},headers=await identity(req,env,info)
 if(!staff(headers,env.STAFF_EMAIL))return reply({reason:info.reason||'owner'},403)
 return overview(await registry(env.DB))
}
export async function POST(req){
 if(!staff(await identity(req,env),env.STAFF_EMAIL)||req.headers.get('x-queue')!=='owner')return reply({},403)
 const db=env.DB,b=await req.json(),r=await registry(db)
 if(b.action==='contacts'){
  const rows=(await db.prepare('SELECT id,rev,data FROM desk WHERE id<>2 ORDER BY id').all()).results
  return reply(directory(rows,r.hospitals,b,Date.now()))
 }
 if(b.action==='reveal')return reveal(db,r,b.ref,reply)
 const conflict=()=>reply({error:'The directory changed. Reload and retry.'},409)
 if(r.rev!==b.rev)return conflict()
 if(b.action==='sync'&&syncStatus(r,env)&&syncStatus(r,env)!=='manual')return overview(await syncStaff(env,true))
 const h=r.hospitals.find(h=>h.id===b.id),s=h?await desk(db,h):null
 try{edit(r,b,Date.now(),s,env.STAFF_EMAIL)}catch(e){return reply({error:e.message},400)}
 const changed=['toggle','grant','revoke'].includes(b.action)||(b.action==='create'&&b.managerEmail)
 if(changed)markPending(r,env)
 const guard=!!h&&['toggle','edit','grant'].includes(b.action)
 const sql='UPDATE registry SET data=?,rev=rev+1 WHERE id=1 AND rev=?'+(guard?' AND EXISTS(SELECT 1 FROM desk WHERE id=? AND rev=?)':'')
 const res=await db.prepare(sql).bind(JSON.stringify(r),r.rev,...(guard?[h.id,s.rev]:[])).run()
 if(!res.meta.changes)return conflict()
 r.rev++
 return overview(changed?await syncStaff(env):r)
}
