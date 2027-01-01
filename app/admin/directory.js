import {roomLabel,atTime,visitId,istDay} from '../model.js'

const pageSize=12
const normalize=value=>String(value||'').trim().replace(/\s+/g,' ').toLowerCase()
const mask=phone=>phone?'•••••• '+phone.slice(-4):''
const dateIST=t=>t?istDay(t):''
function matches(name,phone,query){
 if(normalize(name).includes(query))return true
 const digits=query.replace(/[ +()-]/g,'').replace(/^91(?=\d{10}$)/,'')
 return !!digits&&!!phone&&phone.includes(digits)
}

// Project only administrative fields. Never serialize raw desks or ticket keys.
export function directory(rows,hospitals,filter,now){
 const people=new Map(),doctors=[],options=[]
 const byId=new Map(hospitals.map(h=>[h.id,h]))
 const search=normalize(filter.search).slice(0,100)
 let visits=0
 for(const row of rows){
  const h=byId.get(row.id)
  if(!h||h.id===2||(filter.hospital&&Number(filter.hospital)!==h.id))continue
  const desk=JSON.parse(row.data)
  if(desk.demo)continue
  for(const raw of desk.docs){
   const d=atTime(raw,now),id=h.id+'-'+d.code
   const facility=h.name+(h.area?' · '+h.area:'')+(h.enabled?'':' (inactive)')
   options.push({id,label:d.name+(d.archived?' (archived)':'')+' · '+facility+' · '+d.code})
   if(filter.doctor&&filter.doctor!==id)continue
   const ref={hospital:h.id,code:d.code,rev:row.rev}
   const info={hospital:facility,doctor:d.name,room:roomLabel(d)}
   const doctorMatch=matches(d.name,d.mobile,search)
   if(doctorMatch)doctors.push({...info,ref,masked:mask(d.mobile),minutes:d.minutes,lead:d.lead,
    state:d.archived?'Archived':d.pause?'Paused':d.current?'Consulting':'Available'})
   function add(p,status){
    const at=p.at||(p===d.current&&(d.startedAt||d.start))||p.registeredAt||p.joined||null
    if(filter.date&&dateIST(at)!==filter.date)return
    if(!doctorMatch&&!matches(p.name,p.phone,search))return
    const key=p.phone?JSON.stringify([normalize(p.name),p.phone]):id+'-'+visitId(p)
    if(!people.has(key))people.set(key,{name:p.name,masked:mask(p.phone),history:[]})
    people.get(key).history.push({...info,at,status,token:p.token,ref:{...ref,token:p.token,visitId:visitId(p)}})
    visits++
   }
   if(d.current)add(d.current,'In consultation')
   for(const p of d.q)add(p,'Waiting')
   for(const p of d.held)add(p,'On hold')
   for(const p of d.past)add(p,p.status)
  }
 }
 const patients=[...people.values()]
 for(const p of patients){
  p.history.sort((a,b)=>b.at-a.at)
  p.ref=p.history[0].ref
  const completed=p.history.filter(v=>v.status==='Completed').length
  p.returning=completed>1||(completed===1&&p.history.some(v=>!['Completed','Cancelled'].includes(v.status)))
 }
 patients.sort((a,b)=>b.history[0].at-a.history[0].at||a.name.localeCompare(b.name))
 const repeats=patients.filter(p=>p.returning)
 const list=filter.view==='doctors'?doctors:filter.view==='returning'?repeats:patients
 const pages=Math.max(1,Math.ceil(list.length/pageSize))
 const page=Number.isSafeInteger(filter.page)?Math.max(0,Math.min(pages-1,filter.page)):0
 return {options,patients:patients.length,returning:repeats.length,visits,doctors:doctors.length,
  page,pages,total:list.length,rows:list.slice(page*pageSize,(page+1)*pageSize),now}
}

export async function reveal(db,r,ref,reply){
 const h=r.hospitals.find(x=>x.id===ref?.hospital)
 if(!h||h.id===2)return reply({},404)
 const row=await db.prepare('SELECT rev,data FROM desk WHERE id=?').bind(h.id).first()
 const stale=()=>reply({error:'Records changed. Refresh contacts and try again.'},409)
 if(!row||row.rev!==ref.rev)return stale()
 const s=JSON.parse(row.data),d=s.docs.find(x=>x.code===ref.code)
 if(!d||s.demo)return reply({},404)
 const patient=ref.token!==undefined
 const phone=patient?[d.current,...d.q,...d.held,...d.past].find(p=>p&&p.token===ref.token&&visitId(p)===ref.visitId)?.phone:d.mobile
 if(!phone)return reply({},404)
 // Record the lookup without retaining a name, mobile number or private link.
 r.events.unshift({at:Date.now(),hospital:h.name,action:'Viewed '+(patient?'patient':'doctor')+' mobile · '+d.code})
 r.events.length=Math.min(r.events.length,250)
 if(JSON.stringify(r).length>=500000)return reply({error:'The activity log could not be updated.'},409)
 const saved=await db.prepare('UPDATE registry SET data=?,rev=rev+1 WHERE id=1 AND rev=? AND EXISTS(SELECT 1 FROM desk WHERE id=? AND rev=?)')
  .bind(JSON.stringify(r),r.rev,h.id,row.rev).run()
 return saved.meta.changes?reply({phone}):stale()
}
