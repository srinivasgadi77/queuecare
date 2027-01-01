"use client"
import {useEffect,useState} from 'react'
import {Eye,EyeOff,RefreshCw,Search,Stethoscope,Users,History,CalendarDays} from 'lucide-react'

const initial={search:'',hospital:'',doctor:'',date:'',view:'patients',page:0}
const stamp=t=>t?new Date(t).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'}):'Time unavailable'
async function request(body,signal){
 const res=await fetch('/admin/api',{method:'POST',cache:'no-store',signal,
  headers:{'content-type':'application/json','x-queue':'owner'},body:JSON.stringify(body)})
 if(res.redirected||res.status===403)throw Error('Owner sign-in required. Reload this page.')
 const data=await res.json()
 if(!res.ok)throw Error(data.error||'Could not load the contact. Refresh and try again.')
 return data
}
function Mobile({record}){
 const [phone,set]=useState(''),[busy,wait]=useState(false),[error,fail]=useState('')
 useEffect(()=>{
  if(!phone)return
  const timer=setTimeout(()=>set(''),30000)
  const hide=()=>{if(document.hidden)set('')}
  document.addEventListener('visibilitychange',hide)
  return ()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',hide)}
 },[phone])
 async function toggle(){
  if(phone){set('');return}
  wait(true);fail('')
  try{
   const result=await request({action:'reveal',ref:record.ref},AbortSignal.timeout(10000))
   if(!document.hidden)set(result.phone)
  }catch(e){fail(e.message)}
  finally{wait(false)}
 }
 if(!record.masked)return <small>No mobile recorded</small>
 return <div><button className="mobileLookup" onClick={toggle} disabled={busy}
  aria-label={(phone?'Hide':'Show')+' mobile for '+(record.name||record.doctor)}>
  {phone?<EyeOff/>:<Eye/>}{busy?'Checking…':phone||record.masked}</button>
  {error&&<small role="alert">{error}</small>}</div>
}
function Person({record:p}){
 const last=p.history[0]
 return <div className="contactItem">
  <div className="contactLine">
   <div><b>{p.name}</b>{p.returning&&<small className="green">Returning</small>}<Mobile record={p}/></div>
   <div><b>{last.doctor}</b><small>{last.hospital}</small><small>{last.room}</small></div>
   <div><b>{last.token} · {last.status}</b><small>{stamp(last.at)}</small></div>
  </div>
  <details><summary>Visit history ({p.history.length})</summary>
   {p.history.map(v=><div className="contactLine historyLine" key={v.ref.hospital+'-'+v.ref.visitId}>
    <span>{stamp(v.at)}</span><span>{v.doctor} · {v.hospital}</span><span>{v.token} · {v.status}</span>
   </div>)}
  </details>
 </div>
}
export default function Contacts({hospitals}){
 const [filters,set]=useState(initial),[result,receive]=useState(null),[error,fail]=useState('')
 const doctors=filters.view==='doctors'
 function change(patch){set(f=>({...f,page:0,...patch}));receive(null);fail('')}
 useEffect(()=>{
  const controller=new AbortController()
  const deadline=setTimeout(()=>{controller.abort();fail('Request timed out. Refresh contacts to try again.')},15000)
  const timeout=setTimeout(async()=>{
   try{
    const data=await request({action:'contacts',...filters},controller.signal)
    if(!controller.signal.aborted)receive(data)
   }catch(e){if(!controller.signal.aborted)fail(e.message)}
   finally{clearTimeout(deadline)}
  },filters.search?280:0)
  return ()=>{clearTimeout(timeout);clearTimeout(deadline);controller.abort()}
 },[filters])
 const [choices,options]=useState([])
 useEffect(()=>{if(result)options(result.options)},[result])
 const metrics=[['patients','Unique patients',Users,'teal'],['returning','Returning patients',History,'violet'],['doctors','Doctors',Stethoscope,'blue'],['visits','Visits',CalendarDays,'orange']]
 return <div className="directory">
  <div className="adMetrics">{metrics.map(([id,label,Icon,color])=>
   <div key={id} className="adMetric"><span className={'adIcon '+color}><Icon/></span><div><small>{label}</small><strong>{result?.[id]??'—'}</strong></div></div>)}</div>
  <div className="panel">
   <div className="adBar">
    <div className="contactViews">{metrics.slice(0,3).map(([view],i)=>
     <button key={view} aria-pressed={filters.view===view} onClick={()=>change({view,date:view==='doctors'?'':filters.date})}>{['Patients','Returning','Doctors'][i]}</button>)}</div>
    <button className="green" onClick={()=>change({page:result?.page||0})}><RefreshCw/>Refresh contacts</button>
   </div>
   <div className="contactFilters">
    <div className="adSearch"><Search/><input type="search" maxLength={100} aria-label="Name or mobile" placeholder="Name or mobile" autoComplete="off" value={filters.search} onChange={e=>change({search:e.target.value})}/></div>
    <select aria-label="Hospital" value={filters.hospital} onChange={e=>{options([]);change({hospital:e.target.value,doctor:''})}}>
     <option value="">All hospitals</option>{hospitals.filter(h=>!h.demo).map(h=><option key={h.id} value={h.id}>{h.name} {h.area}</option>)}
    </select>
    <select aria-label="Doctor" value={filters.doctor} onChange={e=>change({doctor:e.target.value})}>
     <option value="">All doctors</option>{choices.map(d=><option key={d.id} value={d.id}>{d.label}</option>)}
    </select>
    {!doctors&&<input type="date" aria-label="Visit date in India" value={filters.date} onChange={e=>change({date:e.target.value})}/>}
    <button className="green" onClick={()=>change(initial)}>Reset</button>
   </div>
   <small className="contactNote">Tap a masked mobile to view it for 30 seconds. Each lookup is logged. {result&&'Updated '+stamp(result.now)+' IST'}</small>
   {error?<p className="warn pad" role="alert">{error}</p>:!result?<p className="empty" role="status">Loading contacts…</p>:!result.total?<p className="empty">No matching records. Demo visits are excluded.</p>:<>
    <div className="contactLine contactHead"><span>{doctors?'Doctor':'Patient'} & mobile</span><span>{doctors?'Hospital & room':'Latest doctor & hospital'}</span><span>{doctors?'Availability':'Latest visit · IST'}</span></div>
    {result.rows.map(r=>doctors?<div className="contactLine contactItem" key={r.ref.hospital+'-'+r.ref.code}>
     <div><b>{r.doctor}</b><Mobile record={r}/></div><div>{r.hospital}<small>{r.room}</small></div><div>{r.state}<small>{r.minutes} min per visit · Arrive {r.lead} min early</small></div>
    </div>:<Person key={r.ref.hospital+'-'+r.ref.visitId} record={r}/>)}
    <div className="adFlex adFoot"><small>{result.total} results · Page {result.page+1} of {result.pages}</small><div className="adPair">
     <button disabled={!result.page} onClick={()=>change({page:result.page-1})}>Previous</button>
     <button disabled={result.page+1>=result.pages} onClick={()=>change({page:result.page+1})}>Next</button>
    </div></div>
   </>}
  </div>
  <p className="adNote">Counts use matching name and mobile within the filters. Visits without a number count separately. Returning means a completed visit plus another active or completed visit. History includes retained records only.</p>
 </div>
}
