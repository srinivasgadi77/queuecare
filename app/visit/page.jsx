"use client"
import {useEffect,useRef,useState} from 'react'
import PatientHeader from '../patient-header'
import {Clock3,CheckCircle2,MapPin,RefreshCw} from 'lucide-react'
import {lateOptions,summary,time} from '../model'
import {watchVisit} from './refresh'
import Feedback from './feedback'
import Voice from './voice'
import Alerts from './alerts'
async function request(action,sub,duration){
 const key=location.hash.slice(1)
 const res=await fetch('/track',{cache:'no-store',keepalive:action==='test'||action==='receipt',method:'POST',headers:{'content-type':'application/json','x-queue':'ticket'},body:JSON.stringify({key,action,sub,duration}),signal:AbortSignal.timeout(action==='status'?8000:25000)})
 if(res.status===410)return null
 if(!res.ok)throw Error(String(res.status))
 return res.json()
}
function reportCall(id,phase){
 return request('receipt',{id,phase}).then(r=>!!r?.ok).catch(()=>false)
}
export default function Visit(){
 const [language,setLanguage]=useState('both')
 useEffect(()=>{
  try{
   const saved=sessionStorage.getItem('visitVoice:'+location.hash)
   if(['en','te','both',''].includes(saved))setLanguage(saved)
  }catch{}
 },[])
 function select(value){
  setLanguage(value)
  try{sessionStorage.setItem('visitVoice:'+location.hash,value)}catch{}
 }
 const [x,set]=useState(),[old,O]=useState(),[offline,F]=useState(false),[mode,M]=useState(''),[duration,D]=useState(20),[busy,B]=useState(false),[msg,H]=useState('')
 const changing=useRef(false),version=useRef(0),cancelled=useRef(false)
 useEffect(()=>{
 let prev
 const stop=watchVisit(async()=>{
 const v=version.current
 const value=await request('status')
 return {v,value}
 },({v,value:y})=>{
 if(v!==version.current)return
 F(false);set(y)
 if(y?.state==='called'&&(!prev||prev.state!=='called'||y.callId!==prev.callId)){
  window.scrollTo?.({top:0,behavior:'instant'})
 }
 if(!y||y.completed){cancelled.current=true;return}
 if(prev&&summary(prev)!==summary(y)){
 O(prev.position!==y.position?prev.position:null)
 if(document.visibilityState==='visible'&&navigator.vibrate)navigator.vibrate(150)
 }
 prev=y
 },()=>F(true),()=>changing.current||cancelled.current)
 const reload=()=>location.reload()
 window.addEventListener('hashchange',reload)
 return()=>{stop();window.removeEventListener('hashchange',reload)}
 },[])
 async function update(action){
 if(changing.current)return
 changing.current=true;version.current++;B(true);H('')
 try{
 const y=await request(action,null,duration)
 if(y?.cancelled)cancelled.current=true
 set(y);O(null);M('')
 if(action==='arrive')H('Checked in. You have rejoined the queue.')
 }catch(e){H(e.message==='409'?'The queue changed. Check your current status and try again.':'Could not confirm the change. Check your status or contact reception.');M('')}
 finally{B(false);changing.current=false}
 }
 return <main className="visit"><link rel="manifest" href="/visit.webmanifest"/><PatientHeader hospital={x?.hospital} now={x?.now}/>
 {x?.state==='called'&&!offline&&<div className="callNotice" role="alert" key={x.callId||x.recalls}>
 <strong>{x.token} · Your turn</strong>
 <span>Please go to {x.room}</span>
 <small>{x.recalls?'Called again · Call '+(x.recalls+1):'Called'}{x.calledAt?' at '+time(x.calledAt)+' IST':''}</small>
 </div>}
 {x&&!x.completed&&!x.cancelled&&!offline&&<section><div><div className="ticketIdentity"><div><label>YOUR TOKEN</label><h1>{x.token}</h1></div>{x.patientName&&<div><label>PATIENT</label><strong>{x.patientName}</strong></div>}</div><h2>Doctor : {x.doctor}</h2><div className="visitRoom"><MapPin size={18} aria-hidden="true"/>{x.room}</div></div></section>}
 {x&&!x.completed&&!x.cancelled&&<Voice report={reportCall} visit={offline?null:x} language={language} select={select}/>}
 {offline?<p className="warn">Connection interrupted. Retrying… <button className="outline" onClick={()=>window.dispatchEvent(new Event('visit-refresh'))}>Reconnect</button></p>:x===undefined?<p>Checking your visit…</p>:x?.completed?<Feedback visit={x} request={request}/>:x?.cancelled?<div className="panel pad"><h2>Visit cancelled</h2><p>Your token has been removed. Contact reception if you need a new visit.</p></div>:!x?<div className="panel pad"><h2>Visit link closed</h2><p>This visit has ended, or the link is invalid or expired. Please ask reception for assistance.</p></div>:<>
 <div className="panel pad"><div className="line" style={{flexWrap:'wrap'}}><button type="button" className="green" aria-label="Refresh queue status" onClick={()=>window.dispatchEvent(new Event('visit-refresh'))}><RefreshCw size={16}/>Updated {time(x.now)} IST</button><span className="spacer"/>{x.here&&<small><CheckCircle2/>Arrived</small>}</div>
 <div role="status" aria-live="polite"><h2>{x.state==='waiting'?(x.position===1?'You’re next':'Position '+x.position):x.state==='break'?'Doctor on break':x.state==='paused'?'Queue paused':x.state==='held'?'On hold':'Your turn'}</h2>
 {x.until&&<p className="steps">Resumes at <b>{time(x.until)} IST</b>. {x.position?'Your position is '+x.position+'. The wait includes the break.':'Your visit stays active.'}</p>}
 {x.late&&<p className="steps">The current consultation is taking longer. Estimates adjust in 5-minute steps. Wait for your turn to be called.</p>}
 {old&&x.position&&<small>Previously position {old}</small>}
 {x.minutes!==null?<><div className="line eta"><Clock3/>{x.minutes?'About '+x.minutes+' min':'Ready to be called'}</div><div className="line split">Estimated turn <b>{time(x.turn)}</b></div><div className="line split">{x.here?'Check-in':'Arrive by'} <b>{x.here?'Confirmed':x.arrival===x.now?'Check in now':time(x.arrival)}</b></div></>:!x.until&&<p>{summary(x)}</p>}</div>
 </div>
 </>}
 {x&&!x.completed&&!x.cancelled&&<Alerts request={request} visit={offline?null:x}/>}
 {x&&!x.completed&&!x.cancelled&&!offline&&<><div className="panel pad">
 {x.expected&&<button className="primary full" disabled={busy} onClick={()=>update('arrive')}>I’ve arrived · Rejoin at back</button>}
 {!x.current&&<div className="manage">
 {mode==='cancel'?<><b>Cancel this visit?</b><p>This removes token {x.token} and closes your link. You’ll need a new token to return.</p><button disabled={busy} className="danger full" onClick={()=>update('cancel')}>Yes, cancel visit</button></>:mode==='late'&&x.position?<><b>How late will you be?</b><div className="quickTimes">{lateOptions.map(m=><button type="button" key={m} disabled={busy} aria-pressed={duration===m} onClick={()=>D(m)}>{m} min</button>)}</div><p>We’ll expect you around {time(x.now+duration*60000)} IST. Others will move ahead. You’ll stay on hold until you check in and rejoin at the back.</p><button className="primary full" disabled={busy} onClick={()=>update('late')}>Confirm {duration} min delay</button></>:<div className="line tools">{x.position&&<button className="outline" disabled={busy} onClick={()=>{M('late');H('')}}>I’m running late</button>}<button className="warn outline" disabled={busy} onClick={()=>{M('cancel');H('')}}>Cancel visit</button></div>}
 {mode&&<button className="full" disabled={busy} onClick={()=>M('')}>Keep my visit unchanged</button>}
 </div>}
 {busy&&<p>Updating…</p>}{msg&&<p role="status">{msg}</p>}
 <p>Keep this page visible for live updates and voice calls. For lock-screen notifications, enable phone alerts.</p>
 </div>
 <p className="foot">Anyone with this link can manage this visit. Keep it private. After consultation, use this link for feedback within 24 hours of issue.</p></>}</main>
}
