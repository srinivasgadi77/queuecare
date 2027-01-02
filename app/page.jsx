"use client"
import {portal,method,signIn,signOut,sitesLogin,loginHelp} from './login'
import Team from './team'
import DoctorForm from './doctor-form'
import Recall from './recall'
import Station from './station'
import {Ticket,Doctor} from './doctor'
import {QrCode} from 'lucide-react'
import {useState,useEffect,useRef} from 'react'
import {Activity,LayoutList,History,Settings2,Plus,Clock3,Users,Pause,Play,Check,MessageCircle,Search,Ellipsis,X,ChevronsUpDown,Stethoscope,Send,Timer,CalendarDays,UserRoundCheck,CheckCheck} from 'lucide-react'
import {atTime,schedule,breaks,wait,time,minute,token,nextNumber,visitId,visitRef,visitDate,roomLabel,roomNumber} from './model'
function HospitalHeader({s}){
 const profile=s.profile
 const label=profile?.name||profile?.email||''
 const parts=label.split(/\s+/)
 const initials=[parts[0],...(parts.length>1?[parts.at(-1)]:[])].map(word=>Array.from(word)[0]).join('').toUpperCase()
 return <div className="hospitalName">
  {s.hospital}{!profile&&<span>{s.role}</span>}
  {s.role==='Manager'&&!s.demo&&<Team key={s.hospitalId} hospital={s.hospital} hospitalId={s.hospitalId}/>}
  {profile&&<details className="staffProfile">
   <summary><i aria-hidden="true">{initials}</i><div><strong dir="auto">{label}</strong><small>{s.role==='Reception'?'Receptionist':'Manager'}</small></div><ChevronsUpDown size={15}/></summary>
   <div className="profileInfo"><small>Signed in as</small>{profile.email}<small>Hospital</small>{s.hospital}</div>
  </details>}
  <a className="staffExit" target="_top" href={signOut}>Sign out</a>
 </div>
}
export default function Page(){
 const [s,S]=useState(),[idx,I]=useState(0),[view,V]=useState('Queue'),[tab,T]=useState('Waiting'),[query,Q]=useState(''),[modal,M]=useState(''),[selection,P]=useState(null),[error,E]=useState(''),[busy,B]=useState(false),[now,N]=useState(0)
 const reason=useRef(),reads=useRef(0),lock=useRef(false),offset=useRef(0),dialog=useRef()
 function api(){return '/api'+location.search}
 function receive(x){reads.current++;if(x.role==='Doctor')V('Doctor');offset.current=x.now-Date.now();N(x.now);S(x);I(prev=>x.docs[prev]?prev:0)}
 async function denied(r){
 if(![401,403].includes(r.status)&&!r.redirected)return false
 const info=await r.json().catch(()=>({}))
 reason.current=info.reason;lock.current=true;S(null);M('');E(info.signedIn?'denied':'auth')
 return true
 }
 async function refresh(){
  if(lock.current)return
  const id=reads.current
  try{
   const r=await fetch(api(),{cache:'no-store',signal:AbortSignal.timeout(12000)})
   if(id!==reads.current||lock.current||await denied(r))return
   if(!r.ok)throw Error()
   const x=await r.json()
   if(id===reads.current&&!lock.current){receive(x);E('')}
  }catch{if(id===reads.current&&!lock.current)E('Connection lost. Check the queue before continuing.')}
 }
 useEffect(()=>{const u=new URLSearchParams(location.search);if(u.has('doctor')){V('Doctor');I(Math.max(0,Number(u.get('doctor'))||0))}refresh();let a=setInterval(refresh,5000),b=setInterval(()=>N(Date.now()+offset.current),1000);return()=>{clearInterval(a);clearInterval(b)}},[])
 useEffect(()=>{
 const hospitalId=s?.hospitalId
 if(!hospitalId)return
 let running=false
 async function check(){
 if(running)return
 running=true
 try{const res=await fetch(api(),{method:'POST',headers:{'x-queue':'desk','content-type':'application/json'},body:JSON.stringify({action:'reminders',hospitalId}),signal:AbortSignal.timeout(12000)});await denied(res)}
 catch{}finally{running=false}
 }
 check()
 const timer=setInterval(check,15000)
 return()=>clearInterval(timer)
 },[s?.hospitalId])
 useEffect(()=>{if(modal){dialog.current?.showModal();if(modal==='Add patient')dialog.current?.querySelector('input[name=name]')?.focus()}else dialog.current?.close()},[modal])
 function open(m,p){E('');M(m);P(p?visitRef(p):null);lock.current=!!m}
 function switchTo(v,i=idx){V(v);Q('');const params=new URLSearchParams(location.search);if(v==='Doctor')params.set('doctor',i);else params.delete('doctor');history.replaceState(null,'',portal+'?'+params)}
 function home(i){I(i);T('Waiting');switchTo(view==='Doctor'?'Doctor':'Queue',i)}
 async function run(action,data={}){
 if(busy)return
 B(true);reads.current++;lock.current=true;E('')
 try{
 const r=await fetch(api(),{method:'POST',headers:{'content-type':'application/json','x-queue':'desk'},body:JSON.stringify({action,doc:idx,rev:s.rev,hospitalId:s.hospitalId,...selection,...data})})
 if(await denied(r))return
 const x=await r.json()
 if(!r.ok){if(r.status===409){open('');B(false);await refresh()}E(x.error);return}
 receive(x);open(action==='links'&&x.joinKey?'Registration & TV':'')
 if(['clear','doctor','add','return'].includes(action))home(action==='doctor'?x.docs.length-1:idx)
 if(action==='clear'||action==='archive')home(0)
 if(action==='ticket'||action==='add'){
 const doc=x.docs[idx];open('Visit QR code',action==='add'?doc.q.at(-1):[...doc.q,...doc.held,doc.current].find(a=>a&&visitId(a)===visitId(data.token?data:selection)))
 }
 if(x.failures)E('Queue updated. Some phone alerts could not be confirmed.')
 return true
 }catch{E('Could not confirm. Close and refresh before retrying.')}
 finally{B(false);if(!modal&&!dialog.current?.open)lock.current=false}
 }
 if(!s&&['auth','denied'].includes(error))return <main className="visit"><div className="line brand"><i><Activity/></i>QSaathi</div><div className="panel pad"><h2>{error==='denied'?'No access to this hospital':'Staff sign-in'}</h2>{error==='denied'?<><p>Check that you used the invited email address and the correct hospital link. Ask your administrator to verify your role.</p><a className="primary full" target="_top" href={signOut}>Sign out</a></>:<><p>{sitesLogin?'Use the email address your hospital administrator registered with QSaathi.':loginHelp(reason.current)}</p><a className="primary full" target="_top" href={signIn(portal+location.search)}>{sitesLogin?'Sign in with '+method:'Sign out and restart sign-in'}</a></>}<p>Here for a visit? Scan the QR code provided by reception to see your personal queue status.</p></div></main>
 if(!s)return <main>{error||'Opening reception…'}</main>
 const form=a=>e=>{e.preventDefault();run(a,{...Object.fromEntries(new FormData(e.target)),...(a==='add'?{here:e.nativeEvent.submitter?.value==='arrived'}:{})})}
 const canAdd=s.docs.length<s.limit
 const inputs=(d)=><>
 <label>Doctor name<input name="name" maxLength={50} defaultValue={d?.name||''} placeholder="Dr. …" required/></label>
 <label>Doctor mobile (optional)<input type="tel" name="mobile" inputMode="tel" maxLength={20} defaultValue={d?.mobile||''} placeholder="10-digit mobile number"/></label>
 <div className="roomFields">
 <label>Room number<input name="room" maxLength={50} defaultValue={roomNumber(d?.room)} placeholder="101" required/></label>
 <label>Floor<input name="floor" maxLength={24} defaultValue={d?.floor||''} placeholder="1 or Ground" required/></label>
 </div>
 <label>Average minutes per consultation<input type="number" min="1" max="180" name="minutes" required defaultValue={d?.minutes??10}/></label>
 <label>Ask patients to arrive how many minutes early?<input type="number" min="0" max="120" name="lead" required defaultValue={d?.lead??10}/></label>
 <small>QSaathi uses the consultation length to estimate each waiting patient’s turn.</small>
 {!d&&s.role==='Reception'&&<small>Check the details before saving. Only a manager or the owner can change them later.</small>}</>
 if(!s.docs.length)return <><header><nav><b><i><Activity/></i>QSaathi</b><span className="spacer"/>{s.role==='Owner'&&<a className="ownerLink" href="/admin">Super Admin</a>}</nav></header>
 <main className="visit"><HospitalHeader s={s}/>
 <div className="panel pad"><h2>Add the first doctor</h2><p>0 of {s.limit} doctor slots used. Add a doctor to start registering patients.</p>
 <form onSubmit={form('doctor')}>{inputs()}<button className="primary" disabled={busy}><Plus/>Add doctor</button></form>
 {error&&<p role="alert" className="warn">{error}</p>}</div></main></>
 const d=atTime(s.docs[idx]||s.docs[0],now),c=d.current,next=d.q[0],p=[...d.q,...d.held,...d.past,c].find(x=>x&&selection&&visitId(x)===visitId(selection))
 const {late,remaining}=schedule(d,now),indefinite=d.pause&&!d.until,seconds=Math.ceil((d.until-now)/1000)
 const elapsed=c?Math.floor(((d.pause||now)-d.start)/minute):0
 const rows=(view==='History'?d.past:tab==='Waiting'?d.q:d.held).filter(x=>(x.name+' '+x.token+' '+x.phone).toLowerCase().includes(query.toLowerCase()))
 const messages=modal==='Patient'?d.log.filter(m=>p&&visitId(m)===visitId(p)):d.log
 const feed=list=>list.map(m=><article key={m.id}><div className="line"><strong>{m.token}</strong><small>{visitDate(m.at)} · {time(m.at)}</small></div><p>{m.info}</p><small className={m.state==='Preview'||m.state==='Accepted'?'green':'warn'}><CheckCheck size={15}/>{m.state==='Preview'?'Preview only':m.state}</small></article>)
 const clinical=view==='Doctor'||s.role==='Doctor',manager=['Owner','Manager'].includes(s.role)
 const addDoc=modal==='Add doctor'
 return <><header><nav><b><i><Activity/></i>QSaathi</b>{['Queue','Doctor','History','WhatsApp'].map((v,j)=>s.role==='Doctor'&&j!==1?null:<button key={v} className={v===view?'active':''} onClick={()=>switchTo(v)}>{[<LayoutList/>,<Stethoscope/>,<History/>,<MessageCircle/>][j]}{j===0?'Reception':j===3?'Messages':v}</button>)}<span className="spacer"/><small className="clock"><Clock3/>{time(now)} IST</small>{s.role==='Owner'&&<a href="/admin" className="ownerLink">Super Admin</a>}{!clinical&&manager&&<button className="avatar"  onClick={()=>open('Settings')} title="Reception settings"><Settings2 size={18}/></button>}</nav></header>
 <main><HospitalHeader s={s}/><div className="line title"><h1>{clinical?'Doctor console':view==='Queue'?'Patient queue':view==='History'?'Visit history':'WhatsApp updates'}</h1>{s.demo&&!clinical&&<button className="demo" onClick={()=>open('Demo mode')}>Demo mode</button>}<span className="spacer"/> {view==='Queue'&&<button className="outline stationBtn" onClick={()=>open('Registration & TV')}><QrCode/>Registration & TV</button>}{clinical?<small className="green"><span className="dot"/>Sync every 5s</small>:<button className="primary" onClick={()=>open('Add patient')}><Plus/>Add patient</button>}</div>
 {!clinical&&<div className="roster"><small>{s.docs.length} of {s.limit} doctor slots used{!canAdd?' · Limit reached':''}</small><button className="outline" disabled={busy||!canAdd} onClick={()=>open('Add doctor')}><Plus/>Add doctor</button></div>}
 <div className="line doctor"><Stethoscope/><select aria-label="Select doctor" value={idx} onChange={e=>home(+e.target.value)}>{s.docs.map((x,j)=><option value={j} key={j}>{x.name} · Queue {x.code} · {roomLabel(x)}</option>)}</select><ChevronsUpDown/>{!clinical&&manager&&<button className="square" onClick={()=>open('Settings')} aria-label="Doctor settings"><Settings2/></button>}<span className="spacer"/><small><Timer/>{d.minutes} min per visit</small>{!d.pause&&<button className="outline" disabled={busy} onClick={()=>run('break',{duration:10})}>10 min break</button>}{!d.pause&&<div className="breakPicker"><select aria-label="Take a doctor break" value="" disabled={busy} onChange={e=>run('break',{duration:Number(e.target.value)})}><option disabled value="">Break length</option>{breaks.map(m=><option key={m} value={m}>{m} min</option>)}</select><ChevronsUpDown/></div>}<button className="outline" onClick={()=>run(d.pause?'resume':'pause')} disabled={busy}>{d.pause?<Play/>:<Pause/>}{d.pause?'Resume now':'Pause queue'}</button></div>
 {error&&!modal&&<p className="warn">{error}</p>}
 {s.lock>now&&<p>Sending updates. Queue changes will resume shortly.</p>}
  {d.until>0?<div className="breaknote"><strong>Doctor on break until {time(d.until)} IST · {Math.floor(seconds/60)}:{String(seconds%60).padStart(2,'0')} left</strong><p>The queue resumes automatically. {c?'The current visit stays open. ':''}Patients keep their places.</p></div>:d.pause?<div className="breaknote">Paused until you select Resume now. Arrival estimates are on hold.</div>:late>0?<div className="breaknote"><strong>Consultation running longer · {remaining} min estimated left</strong><p>We extend the estimate in 5-minute steps until you finish this visit. The next patient is never called automatically.</p></div>:null}
 {view==='Queue'&&<section>
 <div className="current"><label><span className="dot"/>{d.until?'ON BREAK':d.pause?'PAUSED':c?'IN CONSULTATION':'AVAILABLE'}</label><h2>{c?<><em>{c.token}</em>{c.name}</>:'Ready for a patient'}</h2><div className="line">{c&&<><small><Clock3/>{elapsed} min elapsed{d.extra?' · +'+d.extra+' min delay':''}</small><button disabled={busy||!!d.pause} onClick={()=>run('delay')}>+5 min</button></>}</div>{c&&<Recall key={visitId(c)} {...{d,busy,run,now}} showQR/>}</div>
 <svg className="pulse" viewBox="0 0 220 130"><path d="M0 75H60L71 58 83 87 101 13 119 117 134 50 146 75H220" fill="none" stroke="currentColor" strokeWidth="2.5"/></svg>
 <div className="count"><label><Users/>WAITING</label><h2>{d.q.length}</h2><small>{next?'Next up · '+next.token:'No one waiting'}</small></div>
 <div className="actions"><button disabled={busy||!!d.pause||!next} onClick={()=>!c&&next?.here?run('next'):open('Call next patient')}><UserRoundCheck/>{next?'Call '+next.token:'Call next'}</button>{c&&<button disabled={busy||!!d.pause} onClick={()=>open('Finish visit')}><Check/>Finish visit</button>}</div>
 </section>}
 {clinical?<Doctor {...{d,now,busy,open,run}}/>:<div className={view==='Queue'?'grid':''}>
 {view!=='WhatsApp'&&<div className="panel"><div className="line bar">{view==='Queue'?['Waiting','On hold'].map((t,j)=><button key={t} className={tab===t?'active':''} onClick={()=>{T(t);Q('')}}>{t} <u>{j?d.held.length:d.q.length}</u></button>):<b>Closed visits ({d.past.length})</b>}<span className="spacer"/><div className="search"><Search/><input placeholder="Search patients" value={query} onChange={e=>Q(e.target.value)}/></div></div>
 <div className="scroll"><table><thead><tr>{(view==='History'?['Token','Patient','Outcome','Closed (IST)']:tab==='Waiting'?['Pos.','Token','Patient','Est. wait','Est. turn','Status','QR']:['Token','Patient','Action']).map(t=><th key={t}>{t}</th>)}</tr></thead><tbody>
 {rows.map(x=>{const i=d.q.indexOf(x),w=wait(d,i,now);return <tr key={visitId(x)} onClick={()=>open('Patient',x)}>
 {i>=0&&<td>{i+1}</td>}<td><em>{x.token}</em>{view==='History'&&<small>{visitDate(x.registeredAt??x.joined??x.at)}</small>}</td><td><button className="name">{x.name}{x.opt&&<MessageCircle size={15}/>}</button>{x.expected&&<small>Late · expected {time(x.expected)}</small>}</td>
 {view==='History'?<><td>{x.status}{manager&&x.feedback&&<small className="green">★ {x.feedback.rating}/5 · View</small>}</td><td>{visitDate(x.at)}<small>{time(x.at)}</small></td></>:i<0?<td><button>Manage</button></td>:<><td>{indefinite?'—':w?w+' min':'Now'}</td><td>{indefinite?'—':time(now+w*minute)}</td><td>{x.here?<span className="arrived">Arrived</span>:<button className="away" disabled={busy} aria-label={'Check in '+x.token} onClick={e=>{e.stopPropagation();run('here',visitRef(x))}}>Check in</button>}</td><td className="quickQR"><button title="Show visit QR code" aria-label={'QR for '+x.token} disabled={busy} onClick={e=>{e.stopPropagation();run('ticket',visitRef(x))}}><QrCode/></button></td></>}</tr>})}
 </tbody></table></div>{!rows.length&&<p className="empty">{query?'No matching patients':'No patients here yet'}</p>}</div>}
 {view!=='History'&&<aside className="panel"><div className="line bar"><MessageCircle className="green"/><b>WhatsApp {view==='Queue'?'updates':'log'}</b><span className="spacer"/><button className="demo" onClick={()=>open('Messaging')}>{s.live?'Live':'Preview'}</button></div>
 <div className="feed">{feed(view==='Queue'?messages.slice(0,3):messages)}{!messages.length&&<p className="empty">No updates yet</p>}</div>
 {view==='Queue'&&<button className="all" onClick={()=>V('WhatsApp')}>View all updates</button>}</aside>}
 </div>}</main>
 <dialog className={modal==='Registration & TV'?'poster':''} ref={dialog} onCancel={e=>{e.preventDefault();if(!busy)open('')}}><div className="hospitalName">{s.hospital}</div><div className="line"><h2>{modal}</h2><span className="spacer"/><button disabled={busy} onClick={()=>open('')} aria-label="Close"><X/></button></div>
 {modal==='Registration & TV'&&<Station {...{s,manager,run,busy}}/>}
 {modal==='Add patient'&&<form onSubmit={form('add')}><p>{d.name} · {token(d,nextNumber(d,now))} · Position {d.q.length+1} · {indefinite?'Paused':wait(d,d.q.length,now)+' min estimated'}</p><label>Patient name or alias<input name="name" required maxLength={50}/></label><label>Mobile (+91, optional)<input type="tel" name="phone" placeholder="10 digits" inputMode="tel"/></label><label><input type="checkbox" name="opt"/> Patient agreed to WhatsApp updates {s.live?'':'(preview only)'}</label><small>{s.demo?'Demo only. Use fictional details.':s.live?'Updates will be sent automatically.':'Patients can enable phone alerts on their visit page. WhatsApp is in preview.'}</small><small>Generate token & QR for</small><div className="line tools"><button className="outline" value="expected" disabled={busy}>Expected patient</button><button className="primary" value="arrived" disabled={busy}>Patient here</button></div></form>}
 {(modal==='Settings'&&manager||addDoc)&&<DoctorForm key={modal} docs={s.docs} index={addDoc?null:idx} run={run} busy={busy}>
 {inputs(addDoc?null:d)}
 <button className="primary" disabled={busy}>{addDoc?'Add doctor':'Save changes'}</button>
 {!addDoc&&<><button type="button" onClick={()=>open(s.demo?'Demo mode':'Clear history')}>{s.demo?'Remove demo data':'Clear visit and message history'}</button>
 {!s.demo&&<button type="button" className="warn" onClick={()=>open('Remove doctor')}>Remove doctor</button>}</>}</DoctorForm>}
 {modal==='Remove doctor'&&manager&&<><p>Remove {d.name} from the active list and free one doctor slot? This archives the profile and its visit history. You must close all visits and revoke any assigned doctor login first.</p><button className="primary" disabled={busy} onClick={()=>run('archive')}>Confirm removal</button></>}
 {modal==='Visit QR code'&&p&&<><Ticket p={p} d={d}/><button className="primary full" disabled={busy} onClick={()=>open('Add patient')}><Plus/>Register next patient</button></>}
 {modal==='Patient'&&p&&<><p>{p.token} · {p.name} · {p.phone?'+91 '+p.phone:'No mobile'}</p>
 {manager&&p.feedback&&<div className="panel pad"><b>Patient feedback · ★ {p.feedback.rating}/5</b><p style={{overflowWrap:'anywhere'}}>{p.feedback.comment}</p></div>}{!p.status&&<div className="stack"><button className="outline" disabled={busy} onClick={()=>run('ticket')}><QrCode/>Show visit QR code</button>{d.q.includes(p)?<><button className="primary" onClick={()=>run('here')}>{p.here?'Mark expected':'Mark arrived'}</button><button onClick={()=>run('hold')}>Move to hold</button>{p.opt&&<button onClick={()=>run('update')}>Generate latest update</button>}</>:<button className="primary" onClick={()=>run('return')}>{p.expected?'Check in at the back':'Rejoin at the back'}</button>}
 {p.opt&&<button onClick={()=>run('stop')}>Stop WhatsApp updates</button>}<button className="warn" onClick={()=>open('Cancel entry',p)}>Cancel entry</button></div>}{feed(messages)}</>}
 {modal==='Messaging'&&<p>{s.live?'Accepted means WhatsApp received the request. Delivery is unverified. Check failed or pending updates with reception.':'No messages are sent. Live use requires a configured WhatsApp Business sender and approved template. Only patients who agree receive updates.'}</p>}
 {({'Hold next patient':['hold','Move '+p?.name+' to the hold list? The current consultation will continue.'],'Call next patient':['next',(c?'Complete '+c.name+'’s visit and call ':'Call ')+next?.token+' · '+next?.name+'? '+(next?.here?'':'Confirm the patient is present first.')],'Finish visit':['finish','Complete this visit without starting the next one?'],'Cancel entry':['cancel','Remove '+p?.name+' from this queue?'],'Demo mode':['clear','All sample doctors and any entries added during the demo will be erased. Start with an empty doctor list?'],'Clear history':['reset','Erase closed visits and messages for this doctor? The queue must be empty.']}[modal]||[]).map((x,i,arr)=>i===0?<p key={i}>{arr[1]}</p>:<button key={i} className="primary" disabled={busy} onClick={()=>run(arr[0])}>{modal==='Demo mode'?'Start empty queue':'Confirm'}</button>)}
 {busy&&<p>Saving updates…</p>}{error&&<p className="warn">{error}</p>}</dialog></>
}
