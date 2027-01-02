import {roomLabel,doctor,sample,atTime,wait,active} from './model.js'
import {staff} from './access.js'

export function initial(){
 return {threshold:30,trial:30,next:3,hospitals:[{id:1,name:'Main clinic',area:'',enabled:true,plan:'Internal',rate:0,due:'',members:[]}],events:[]}
}
export async function registry(db){
 const read=()=>db.prepare('SELECT * FROM registry WHERE id=1').first()
 let r=await read()
 if(!r){
 await db.prepare('INSERT OR IGNORE INTO registry VALUES (1,0,?)').bind(JSON.stringify(initial())).run()
 r=await read()
 }
 return {...JSON.parse(r.data),rev:r.rev}
}
export async function desk(db,h){
 const read=()=>db.prepare('SELECT * FROM desk WHERE id=?').bind(h.id).first()
 let r=await read()
 if(!r){
 const s=h.id===1?sample(Date.now()):{demo:false,docs:h.first?[doctor(h.first,h.room,'A',h.minutes)]:[]}
 await db.prepare('INSERT OR IGNORE INTO desk VALUES (?,0,?)').bind(h.id,JSON.stringify(s)).run()
 r=await read()
 }
 return {...JSON.parse(r.data),rev:r.rev,hospitalId:h.id}
}
export function access(headers,owner,h){
 if(!h?.enabled||!owner||!headers.get('oai-authenticated-user-id'))return null
 if(staff(headers,owner))return {role:'Owner'}
 return h.members.find(m=>m.email===headers.get('oai-authenticated-user-email')?.toLowerCase())||null
}
export function can(role,action){
 if(role==='Owner')return true
 if(role==='Manager')return action!=='clear'
 if(role==='Reception')return ['doctor','add','next','finish','recall','pause','resume','break','delay','hold','return','cancel','ticket','here','stop','update'].includes(action)
 return role==='Doctor'&&['pause','resume','break','delay','hold','return','next','finish','recall'].includes(action)
}
export function visible(s,h,m){
 const {docs,rev,lock,demo}=s
 const info={rev,lock,demo,hospital:h.name,hospitalId:h.id,role:m.role}
 if(['Reception','Manager'].includes(m.role))info.profile={name:m.displayName||'',email:m.email}
 if(m.role!=='Doctor')return {...info,joinKey:s.joinKey,tvKey:s.tvKey,limit:h.limit??26,docs:docs.filter(d=>!d.archived).map(d=>({...d,mobile:m.role==='Reception'?undefined:d.mobile,past:d.past.map(({key,feedback,...p})=>m.role==='Reception'?p:{...p,feedback})}))}
 const d=docs[m.doc]
 const brief=p=>p&&({name:p.name,token:p.token,visitId:p.visitId,callId:p.callId,recalledAt:p.recalledAt,expected:p.expected,here:p.here})
 return {...info,docs:[{...d,mobile:undefined,current:brief(d.current),q:d.q.map(brief),held:d.held.map(brief),log:[],past:d.past.map(p=>({status:p.status}))}]}
}
export function metrics(s,now){
 let total=0,count=0,waiting=0,paused=0,consulting=0,held=0,preview=0,failed=0,accepted=0
 const doctors=s.docs.map((raw,i)=>{
 if(raw.archived)return null
 const d=atTime(raw,now)
 if(d.pause)paused++
 else if(d.current)consulting++
 held+=d.held.length;waiting+=d.q.length
 if(!d.pause||d.until)d.q.forEach((p,j)=>{total+=wait(d,j,now);count++})
 for(const m of d.log){
 if(m.state==='Preview')preview++
 if(['Failed','Unconfirmed'].includes(m.state))failed++
 if(m.state==='Accepted')accepted++
 }
 return {id:i,name:d.name,room:roomLabel(d),minutes:d.minutes,waiting:d.q.length,state:d.pause?'Paused':d.current?'Consulting':'Available'}
 })
 return {demo:s.demo,doctors:doctors.filter(Boolean),waiting,paused,consulting,held,total,count,avg:count?Math.round(total/count):null,preview,failed,accepted}
}
export function edit(r,b,now,s,owner){
 const check=(v,m)=>{if(!v)throw Error(m)}
 const str=(v,max=64)=>String(v||'').trim().slice(0,max)
 function num(v,max,min=0){const n=Number(v);check(Number.isInteger(n)&&n>=min&&n<=max,'Check numeric values');return n}
 let h=r.hospitals.find(x=>x.id===b.id),event
 function loginEmail(value){
 const email=String(value??'').trim().toLowerCase()
 check(email.length<=200&&/^[^\s@*,;<>]+@[^\s@*,;<>]+\.[^\s@*,;<>]+$/.test(email)&&email!==owner.toLowerCase(),'Use a valid email other than the owner account')
 return email
 }
 function displayName(value){
  if(value===undefined)return ''
  check(typeof value==='string'&&value.length<=64,'Enter a staff name of up to 64 characters')
  const text=value.trim().replace(/\s+/g,' ')
  check(text&&!/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(text),'Enter a valid staff name')
  return text
 }
 const name=str(b.name),area=str(b.area)
 if(b.action==='create'||b.action==='edit'){
 check(name,'Enter the hospital name')
 const supervisor=str(b.supervisor)
 const phone=String(b.phone||'').trim().replace(/[ +()-]/g,'').replace(/^91(?=\d{10}$)/,'')
 check(/^[6-9]\d{9}$/.test(phone),'Enter a valid 10-digit Indian manager mobile number')
 const limit=num(b.limit,999,1)
 check(limit>=(s?.docs.filter(d=>!d.archived).length||0),'The limit cannot be lower than the number of active doctors')
 check(!r.hospitals.some(x=>x!==h&&x.name.toLowerCase()===name.toLowerCase()&&x.area.toLowerCase()===area.toLowerCase()),'This hospital already exists')
 if(b.action==='create'){
 check(!h,'Invalid hospital')
 h={id:r.next++,enabled:true,members:[],plan:'Trial',rate:0,due:new Date(now+19800000+86400000*r.trial).toISOString().slice(0,10)}
 if(String(b.managerEmail??'').trim()){
 const email=loginEmail(b.managerEmail)
 h.members.push({email,role:'Manager',doc:null,displayName:displayName(b.displayName??(supervisor||undefined))})
 r.events.unshift({at:now,action:'Granted Manager access to '+email,hospital:name})
 }
 r.hospitals.push(h);event='Added hospital'
 }else event='Updated hospital details'
 Object.assign(h,{name,area,supervisor,phone,limit})
 }else if(b.action==='settings'){
 r.threshold=num(b.threshold,360,1);r.trial=num(b.trial,365,1);event='Changed wait threshold and trial defaults'
 }else{
 check(h&&s,'Hospital not found')
 if(b.action==='toggle'){
 check(!h.enabled||!s.docs.some(d=>active(d).length),'Close all active and held visits before deactivating.')
 h.enabled=!h.enabled;event=h.enabled?'Activated hospital':'Deactivated hospital'
 }else if(b.action==='plan'){
 check(['Internal','Trial','Paid','Overdue','Cancelled'].includes(b.plan),'Select a plan status')
 const due=str(b.due,10)
 check((!due&&['Internal','Cancelled'].includes(b.plan))||(/^\d{4}-\d\d-\d\d$/.test(due)&&Number.isFinite(Date.parse(due))),'Select a valid date')
 Object.assign(h,{plan:b.plan,due,rate:num(b.rate,10000000,b.plan==='Paid'?1:0)})
 event='Changed subscription to '+h.plan
 }else if(b.action==='grant'){
 const email=loginEmail(b.email)
 check(['Doctor','Manager','Reception'].includes(b.role),'Choose a role')
 check(!h.members.some(m=>m.email===email),'This person already has access. Revoke their role before replacing it.')
 check(h.enabled,'Reactivate this hospital first')
 check(!s.demo,'Clear demo data in Reception before adding staff.')
 const doc=b.role==='Doctor'?num(b.doc,s.docs.length-1):null
 if(b.role==='Doctor')check(b.doc!==''&&s.docs[doc]&&!s.docs[doc].archived,'Select an active doctor first')
 h.members.push({email,role:b.role,doc,...(b.role==='Doctor'?{}:{displayName:displayName(b.displayName)})});event='Granted '+b.role+' access to '+email
 }else if(b.action==='renameStaff'){
 const target=h.members.find(m=>m.email===b.email)
 check(target&&['Manager','Reception'].includes(target.role),'Choose a manager or receptionist')
 check(b.displayName!==undefined,'Enter a staff name')
 target.displayName=displayName(b.displayName)
 event='Updated '+target.role+' display name for '+target.email
 }else if(b.action==='revoke'){
 check(h.members.some(m=>m.email===b.email),'User not found')
 h.members=h.members.filter(m=>m.email!==b.email);event='Revoked access for '+b.email
 }else throw Error('Unknown action')
 }
 r.events.unshift({at:now,action:event,hospital:h?.name||'Platform'})
 r.events.length=Math.min(250,r.events.length)
 check(JSON.stringify(r).length<500000,'Directory capacity reached')
 return h
}
export function ticketHospital(key){
 if(typeof key!=='string')return null
 const match=/^(?:(\d{1,8})\.)?[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.exec(key)
 if(!match)return null
 return match[1]?(Number(match[1])>=3?Number(match[1]):null):1
}
