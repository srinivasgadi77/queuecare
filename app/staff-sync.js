import {registry} from './registry.js'
import {sitesLogin} from './login.js'

const name='QSaathi Staff'
const address=value=>String(value||'').trim().toLowerCase()
const exact=email=>email.length<=200&&/^[^\s@*,;<>]+@[^\s@*,;<>]+\.[^\s@*,;<>]+$/.test(email)
function configured(env){
 return /^[a-f0-9]{32}$/i.test(env.CF_ACCOUNT_ID)&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(env.CF_STAFF_GROUP_ID)&&!!env.CF_STAFF_TOKEN&&exact(address(env.STAFF_EMAIL))
}
export function syncStatus(r,env){
 if(sitesLogin)return null
 if(!configured(env))return 'manual'
 return r.staffSync?.target===env.CF_STAFF_GROUP_ID?r.staffSync.status:'pending'
}
export function markPending(r,env){
 if(!sitesLogin)r.staffSync={...r.staffSync,status:'pending',target:env.CF_STAFF_GROUP_ID||''}
}

class SyncError extends Error {}
async function reconcile(env,r){
 const emails=new Set([address(env.STAFF_EMAIL)])
 for(const h of r.hospitals)if(h.enabled)for(const m of h.members){
  if(['Manager','Doctor','Reception'].includes(m.role))emails.add(address(m.email))
 }
 const desired=[...emails].sort()
 if(!desired.every(exact))throw new SyncError('Invalid staff address')
 const url='https://api.cloudflare.com/client/v4/accounts/'+env.CF_ACCOUNT_ID+'/access/groups/'+env.CF_STAFF_GROUP_ID
 async function request(body){
  const res=await fetch(url,{method:body?'PUT':'GET',redirect:'manual',signal:AbortSignal.timeout(4500),
   headers:{Authorization:'Bearer '+env.CF_STAFF_TOKEN,'Content-Type':'application/json'},body:body&&JSON.stringify(body)})
  if(!res.ok)throw new SyncError((body?'Update':'Read')+' returned HTTP '+res.status)
  const {success,result:g}=await res.json()
  if(!success||g?.id!==env.CF_STAFF_GROUP_ID||g.name!==name)throw new SyncError('Check the group name and ID')
  if((g.is_default??false)!==false||(g.require??[]).length!==0||(g.exclude??[]).length!==0)
   throw new SyncError('Check default, require and exclude settings')
  if(!Array.isArray(g.include)||!g.include.every(rule=>Object.keys(rule).length===1&&exact(rule.email?.email||'')))
   throw new SyncError('Check group email rules')
  return JSON.stringify(g.include.map(rule=>address(rule.email.email)).sort())===JSON.stringify(desired)
 }
 if(await request())return
 if(!await request({name,is_default:false,include:desired.map(email=>({email:{email}})),require:[],exclude:[]}))throw new SyncError('Membership mismatch')
}

async function save(db,r){
 const res=await db.prepare('UPDATE registry SET data=?,rev=rev+1 WHERE id=1 AND rev=?').bind(JSON.stringify(r),r.rev).run()
 if(!res.meta.changes)return false
 r.rev++
 return true
}

// A concurrent edit preserves the lease and marks the directory pending again.
// An interrupted request releases its lease by expiry on the next attempt.
export async function syncStaff(env,force=false){
 const db=env.DB
 let r=await registry(db)
 const status=syncStatus(r,env)
 if(!status||status==='manual'||(!force&&status==='synced')||r.staffSync?.until>Date.now())return r
 const lease=crypto.randomUUID()
 r.staffSync={target:env.CF_STAFF_GROUP_ID,status:'updating',lease,until:Date.now()+60000}
 if(!await save(db,r))return registry(db)
 let issue=''
 try{await reconcile(env,r)}catch(e){issue=e instanceof SyncError?e.message:'Cloudflare request interrupted'}
 const ok=!issue
 for(let attempt=0;attempt<3;attempt++){
  r=await registry(db)
  if(r.staffSync?.lease!==lease)return r
  const pending=r.staffSync.status==='pending'
  r.staffSync={target:env.CF_STAFF_GROUP_ID,status:pending?'pending':ok?'synced':'failed',issue,at:Date.now()}
  const action=pending?'Staff email list changed during sync':ok?'Staff email list synced':'Staff email sync failed'
  if(force||r.events[0]?.action!==action){
   r.events.unshift({at:Date.now(),hospital:'Platform',action})
   r.events.length=Math.min(250,r.events.length)
  }
  if(await save(db,r))return r
 }
 return registry(db)
}
