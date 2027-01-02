"use client"
import {portal,method,signIn,signOut,instructions,sitesLogin,loginHelp} from '../login'
import {useEffect,useRef,useState} from 'react'
import {Activity,LayoutDashboard,Hospital,Users,CreditCard,Bell,History,Settings,Plus,Clock3,Stethoscope,Search,X,ChevronDown,Ellipsis,CalendarDays,TriangleAlert,RefreshCw,ShieldCheck,CheckCircle2} from 'lucide-react'
import Contacts from './contacts'
import {ContactRound} from 'lucide-react'
import './admin.css'
const tabs=['Overview','Hospitals','Staff access','Subscriptions','Notifications','Audit log','Settings','Contacts']
const icons=[LayoutDashboard,Hospital,Users,CreditCard,Bell,History,Settings,ContactRound]
const forms={renameStaff:'Edit staff name',invite:'Staff sign-in details',create:'Add hospital',edit:'Edit hospital',plan:'Edit subscription',grant:'Grant staff access',revoke:'Revoke access',toggle:'Change hospital status',settings:'Platform settings'}
const money=n=>'₹'+n.toLocaleString('en-IN')
const date=t=>new Date(t+19800000).toISOString().slice(0,10)
const fmt=t=>new Date(t).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'})
function Drop({children,...props}){return <div className="adDrop"><select {...props}>{children}</select><ChevronDown/></div>}
function Badge({children,tone=''}){return <span className={'adBadge '+tone}>{children}</span>}
function Metric({Icon,label,value,color}){return <div className="adMetric"><span className={'adIcon '+color}><Icon/></span><div><small>{label}</small><strong>{value}</strong></div></div>}
function Table({heads,children}){return <div className="adScroll"><table><thead><tr>{heads.map((h,i)=><th key={i}>{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div>}
export default function Admin(){
 const [data,set]=useState(null),[tab,T]=useState(0),[search,Q]=useState(''),[page,P]=useState(0),[modal,M]=useState(null),[error,E]=useState(''),[notice,N]=useState(''),[busy,B]=useState(false),[filter,F]=useState('all'),[role,R]=useState('Reception'),[choice,C]=useState(1),[plan,L]=useState('Trial'),[copy,K]=useState('')
 const dialog=useRef(),seq=useRef(0),saving=useRef(false)
 async function load(body){
 if(!body&&saving.current)return
 const id=++seq.current
 if(body){saving.current=true;B(true)}
 try{
 const res=await fetch('/admin/api',{cache:'no-store',...(body?{method:'POST',headers:{'content-type':'application/json','x-queue':'owner'},body:JSON.stringify(body)}:{})})
 if(id!==seq.current)return
 if(res.redirected||[401,403].includes(res.status)){const info=await res.json().catch(()=>({}));if(id!==seq.current)return;E(info.reason);set(false);M(null);return}
 const a=await res.json()
 if(id!==seq.current)return
 if(!res.ok){E(a.error||'Could not load the dashboard.');return}
 set(a);E('')
 if(body){M(null);N(body.action==='sync'?'': 'Changes saved');if(body.action==='create'){go(1);open('details',a.hospitals.at(-1))}
 if(body.action==='grant'){
 const issued=a.hospitals.find(x=>x.id===body.id)
 open('invite',issued,issued.members.find(x=>x.email===body.email.trim().toLowerCase()))
 }}
 }catch{E('Connection interrupted. Refresh to check the latest information.')}
 finally{if(body){saving.current=false;B(false)}}
 }
 useEffect(()=>{load();const t=setInterval(()=>{if(!document.hidden&&!dialog.current?.open)load()},15000);return()=>clearInterval(t)},[])
 useEffect(()=>{if(modal)dialog.current?.showModal();else dialog.current?.close()},[modal])
 function go(i,f='all'){if(tab===7&&i!==7)load();T(i);Q('');F(f);P(0);M(null);N('');E('')}
 function open(action,h,member){E('');N('');K('');C(h?.id||data?.hospitals.find(x=>x.enabled&&!x.demo)?.id||1);R('Reception');L(h?.plan||'Trial');M({action,h,member,rev:data?.rev})}
 if(data===false)return <main className="visit"><div className="line brand"><i><Activity/></i>QSaathi</div><div className="panel pad"><ShieldCheck/><h2>Super Admin</h2><p>{sitesLogin?'Use the platform owner’s email to manage hospitals and staff.':loginHelp(error)}</p><a className="primary full" target="_top" href={signIn("/admin")}>{sitesLogin?'Sign in with '+method:'Sign out and restart sign-in'}</a><a href="/" className="full">Staff sign-in</a></div></main>
 const emailWarning=!data?.emailSync||data.emailSync==='synced'?null:<p className="warn" role="status">{data.emailSync==='manual'?'Automatic email setup is off. Check the Cloudflare email list before sharing sign-in details.':data.emailSync==='failed'?'Email sync failed. '+(data.emailIssue||'Check the Cloudflare group and Worker settings')+'. New staff may have to wait for a code.':'Email sync is pending. Wait for it to finish before requesting a code.'}</p>
 if(!data)return <main>{error||'Opening Super Admin…'}{error&&<button onClick={()=>load()}>Try again</button>}</main>
 const {hospitals:all,threshold,events,now}=data,enabled=all.filter(h=>h.enabled),sum=k=>enabled.reduce((n,h)=>n+h[k],0)
 const avg=sum('count')?Math.round(sum('total')/sum('count'))+' min':'—'
 const trial=h=>h.enabled&&h.plan==='Trial'&&h.due<=date(now+7*86400000)
 const attention=h=>h.enabled&&(h.issues||h.failed)
 const long=h=>h.enabled&&h.avg>=threshold
 const status=h=>!h.enabled?<Badge tone="grey">Inactive</Badge>:!h.doctors.length?<Badge tone="grey">Setup pending</Badge>:long(h)?<Badge tone="orange">Long wait</Badge>:h.paused?<Badge tone="orange">Paused · {h.paused}</Badge>:<Badge>Normal</Badge>
 const matches=all.filter(h=>(h.name+' '+h.area+' '+(h.phone||'')+' '+(h.supervisor||'')+' '+h.members.map(m=>[m.displayName,m.email].join(' ')).join(' ')).toLowerCase().includes(search.toLowerCase())&&(filter==='all'||(filter==='trial'?trial(h):filter==='issues'?attention(h):long(h))))
 const limit=6,last=Math.max(0,Math.ceil(matches.length/limit)-1),index=Math.min(page,last)
 const rows=matches.slice(index*limit,index*limit+limit)
 const {action,h,member}=modal||{},selected=all.find(h=>h.id===choice)||all[0]
 function submit(e){
 e.preventDefault()
 const values=Object.fromEntries(new FormData(e.target))
 load({rev:modal?.rev??data.rev,id:action==='grant'?choice:h?.id,action:action||'settings',...values,...(member?{email:member.email}:{})})
 }
 const hospital=x=><button className="adHospital" onClick={()=>open('details',x)}><span className={'adLetter c'+x.id%4}>{x.name[0].toUpperCase()}</span><div><b>{x.name}</b><small>{x.area||'Location not set'}{x.demo?' · Demo data':''}</small></div></button>
 const searchBox=<div className="adSearch"><Search/><input aria-label="Search hospitals" value={search} placeholder="Search hospitals…" onChange={e=>{Q(e.target.value);P(0)}}/></div>
 const empty=<p className="empty">No hospitals match this search.</p>
 const revenue=enabled.filter(h=>h.plan==='Paid').reduce((n,h)=>n+h.rate,0)
 const messages=sum('issues')+sum('failed')
 const url=h?.id?portal+'?hospital='+h.id:portal
 const link=hospital=>location.origin+portal+'?hospital='+hospital.id
 const invite=(hospital,m)=>['QSaathi · '+hospital.name,'Role · '+m.role,instructions,m.email,link(hospital)].join('\n')
 async function copyInvite(hospital,m){
 const text=invite(hospital,m)
 try{await navigator.clipboard.writeText(text);K('Invitation copied. Share it privately with '+m.email)}
 catch{K(text)}
 }
 const trials=enabled.filter(trial).length,delayed=enabled.filter(long).length
 return <div className="adminApp">
 <div className="adSide"><div className="adLogo"><i><Activity/></i><div>QSaathi<small>SUPER ADMIN</small></div></div>
 <div className="adNav">{[0,1,7,2,3,4,5,6].map(i=>{const t=tabs[i],Icon=icons[i];return <button key={t} aria-current={tab===i?'page':undefined} onClick={()=>go(i)}><Icon/>{t}</button>})}</div>
 <div className="adProfile"><span className="avatar">SG</span><div><b>Platform owner</b><a href={signOut} target="_top">Sign out</a></div></div></div>
 <div className="adBody">
 <div className="adFlex adTitle"><div><h1>{tab===0?'Hospital overview':tabs[tab]}</h1>{tab!==7&&<small><button aria-label="Refresh dashboard" onClick={()=>load()}><RefreshCw/></button>Updated {new Date(now).toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata'})} IST</small>}</div>
 {tab<4&&<button className="primary" onClick={()=>open(tab===2?'grant':'create')}><Plus/>{tab===2?'Grant access':'Add hospital'}</button>}</div>
 {error&&!modal&&<p className="warn">{error}</p>}{notice&&<p className="green" role="status">{notice}</p>}
 {tab===2&&<p className="adNote"><b>Staff sign in with {method}</b> using the email you register.</p>}
 {tab===2&&data.emailSync&&<div className="adFlex adNote">{emailWarning||<b role="status">Cloudflare email list synced</b>}{data.emailSync!=='manual'&&<button className="outline" disabled={busy} onClick={()=>load({action:'sync',rev:data.rev})}>Sync now</button>}</div>}
 {tab===0&&<div className="adMetrics"><Metric Icon={Hospital} label="Active hospitals" value={enabled.length} color="teal"/><Metric Icon={Stethoscope} label="Consulting now" value={sum('consulting')} color="blue"/><Metric Icon={Users} label="Patients waiting" value={sum('waiting')} color="violet"/><Metric Icon={Clock3} label="Avg. est. wait" value={avg} color="orange"/></div>}
 {tab===3&&<div className="adMetrics"><Metric Icon={CreditCard} label="Monthly fees" value={money(revenue)} color="teal"/><Metric Icon={Hospital} label="Paid hospitals" value={enabled.filter(x=>x.plan==='Paid').length} color="blue"/><Metric Icon={CalendarDays} label="Trials" value={enabled.filter(x=>x.plan==='Trial').length} color="violet"/><Metric Icon={TriangleAlert} label="Overdue" value={enabled.filter(x=>x.plan==='Overdue').length} color="orange"/></div>}
 {tab<5&&<div className="panel">
 <div className="adFlex adBar"><h2>{['Live queues','Hospital directory','Hospital roles','Plans & renewals','Notification activity'][tab]}</h2>{searchBox}</div>
 {filter!=='all'&&<button className="adFilter" onClick={()=>F('all')}>{filter==='trial'?'Trials due within 7 days or expired':filter==='issues'?'With alert issues':'Long waits'} <X/></button>}
 {tab===0&&<Table heads={['Hospital','Consulting','Waiting','Avg. wait','Status','']}>{rows.map(x=><tr key={x.id}><td>{hospital(x)}</td><td>{x.consulting} / {x.doctors.length}</td><td>{x.waiting}</td><td>{x.avg===null?'—':x.avg+' min'}</td><td>{status(x)}</td><td><button aria-label={'Manage '+x.name} onClick={()=>open('details',x)}><Ellipsis/></button></td></tr>)}</Table>}
 {tab===1&&<Table heads={['Hospital','Manager contact','Doctors / limit','Staff accounts','Status','Manage']}>{rows.map(x=><tr key={x.id}><td>{hospital(x)}</td><td>{x.supervisor&&<small>{x.supervisor}</small>}{x.phone?<a href={'tel:+91'+x.phone}>+91 {x.phone}</a>:'Not set'}</td><td>{x.doctors.length} / {x.limit}</td><td>{x.members.length}</td><td>{status(x)}</td><td><button className="outline" onClick={()=>open('details',x)}>Manage</button></td></tr>)}</Table>}
 {tab===2&&<>{rows.map(x=><div className="adStaff" key={x.id}><div className="adFlex">{hospital(x)}<button className="outline" disabled={!x.enabled||x.demo} onClick={()=>open('grant',x)}>Grant access</button></div>{x.demo?<p>Clear demo data in Reception before adding staff.</p>:!x.members.length?<p>Only the platform owner has access.</p>:x.members.map(m=><div className="adFlex adMember" key={m.email}><div><b>{m.displayName||m.email}</b>{m.displayName&&<small>{m.email}</small>}</div><small>{m.role}{m.role==='Doctor'?' · '+x.doctors.find(d=>d.id===m.doc)?.name:''}</small>{m.role!=='Doctor'&&<button className="outline" onClick={()=>open('renameStaff',x,m)}>{m.displayName?'Edit name':'Add name'}</button>}<button className="outline" disabled={!x.enabled} onClick={()=>open('invite',x,m)}>Sign-in details</button><button className="warn" onClick={()=>open('revoke',x,m)}>Revoke</button></div>)}</div>)}</>}
 {tab===3&&<Table heads={['Hospital','Status','Monthly fee','Renewal / end','']}>{rows.map(x=><tr key={x.id}><td>{hospital(x)}</td><td><Badge tone={x.plan==='Paid'?'':x.plan==='Overdue'||trial(x)?'orange':'grey'}>{x.plan}</Badge></td><td>{money(x.rate)}</td><td>{x.due||'—'}</td><td><button className="outline" onClick={()=>open('plan',x)}>Edit plan</button></td></tr>)}</Table>}
 {tab===4&&<Table heads={['Hospital','Push enabled','Push issues · 24h','WhatsApp previews','Accepted','Unconfirmed / failed']}>{rows.map(x=><tr key={x.id}><td>{hospital(x)}</td><td>{x.devices}</td><td>{x.issues}</td><td>{x.preview}</td><td>{x.accepted}</td><td>{x.failed}</td></tr>)}</Table>}
 {!rows.length&&empty}
 <div className="adFlex adFoot"><small>Showing {rows.length} of {matches.length} {matches.length===1?'hospital':'hospitals'}</small>{last>0&&<div className="line"><button disabled={index===0} onClick={()=>P(index-1)}>Previous</button>{index+1} / {last+1}<button disabled={index===last} onClick={()=>P(index+1)}>Next</button></div>}</div></div>}
 {tab===0&&<><h2 className="adHeading">Needs attention</h2><div className="adNotices">
 {[[Bell,messages+' notification issue'+(messages===1?'':'s'),4,'issues'],[CalendarDays,trials+' trial'+(trials===1?'':'s')+' due or expired',3,'trial'],[Clock3,delayed+' hospital'+(delayed===1?'':'s')+' with long waits',0,'long']].map(([Icon,label,i,f])=><button key={f} onClick={()=>go(i,f)}><Icon/>{label}<b>Review</b></button>)}</div>
 <p className="adNote">Active hospitals include any marked as demo. Average wait uses current estimates for waiting patients and excludes indefinite pauses. Long waits start at {threshold} minutes.</p></>}
 {tab===3&&<p className="adNote">Manual records only. Monthly fees total active paid plans. Changing a plan does not charge a hospital, send invoices or disable access.</p>}
 {tab===4&&<p className="adNote">Push enabled counts visits with an active subscription. Push issues include unconfirmed requests recorded since this dashboard was added. WhatsApp counts use the available message history. Acceptance does not confirm delivery.</p>}
 {tab===5&&<div className="panel"><div className="adBar"><h2>Owner activity</h2><p>Last 250 changes to the platform directory, staff access, plans, settings and mobile lookups.</p></div>{events.length?<Table heads={['When · IST','Hospital','Action']}>{events.map((e,i)=><tr key={i}><td>{fmt(e.at)}</td><td>{e.hospital}</td><td>{e.action}</td></tr>)}</Table>:<p className="empty">No administrative changes yet.</p>}</div>}
 {tab===7&&<Contacts hospitals={all}/>}
 {tab===6&&<form className="panel pad adForm" key={data.rev} onSubmit={submit}><h2>Overview & onboarding</h2><label>Long wait threshold in minutes<input type="number" min="1" max="360" name="threshold" defaultValue={threshold} required/></label><label>Default trial length for new hospitals in days<input type="number" min="1" max="365" name="trial" defaultValue={data.trial} required/></label><button className="primary" disabled={busy}>Save settings</button></form>}
 </div>
 <dialog ref={dialog} onCancel={e=>{e.preventDefault();if(!busy)M(null)}}><div className="adFlex"><h2>{action==='details'?h.name:forms[action]}</h2><button aria-label="Close dialog" disabled={busy} onClick={()=>M(null)}><X/></button></div>
 {['invite','details'].includes(action)&&emailWarning}
 {action==='invite'&&member&&<><p>{h.name} · {member.role}</p><div className="adContact"><b>{member.email}</b><p>{instructions.replace('below','above')}</p><code>{link(h)}</code></div><p>Only the assigned email can use this invitation. Share these details privately. No email has been sent.</p><button className="primary full" onClick={()=>copyInvite(h,member)}>Copy invitation</button><p className="inviteCopy" role="status">{copy}</p></>}
 {action==='details'&&<><p>{h.area||'Location not set'} · {h.plan} · {h.members.length} staff accounts</p>
 <div className="adContact"><small>Manager / supervisor</small>{h.supervisor&&<b>{h.supervisor} </b>}{h.phone?<a href={'tel:+91'+h.phone}>+91 {h.phone}</a>:'Contact not set'}<p>{h.doctors.length} of {h.limit} doctor slots in use</p></div>
 {h.enabled&&<><p>Staff sign in with {method} using their registered email. The hospital link alone does not grant access.</p><div className="adPair"><a className="primary" href={url}>Reception</a>{h.doctors.length?<a className="outline" href={url+'&doctor=0'}>Doctor console</a>:<button className="outline" onClick={()=>open('grant',h)}>Grant staff access</button>}</div>{h.members.filter(m=>m.role==='Manager').map(m=><button key={m.email} className="outline full" onClick={()=>copyInvite(h,m)}>Copy manager invitation · {m.email}</button>)}<button className="full" onClick={async()=>{try{await navigator.clipboard.writeText(location.origin+url);K('Staff link copied')}catch{K(location.origin+url)}}}>Copy staff sign-in link</button><small className="inviteCopy" role="status">{copy}</small></>}
 <div className="adList">{!h.doctors.length&&<p>Ready for setup. Reception or a manager can add the first doctor from Reception.</p>}{h.doctors.map(d=><div className="adFlex" key={d.id}><div><b>{d.name}</b><small>{d.room} · {d.minutes} min per visit</small></div><small>{d.state} · {d.waiting} waiting</small></div>)}</div>
 <div className="adPair"><button className="outline" onClick={()=>open('edit',h)}>Edit hospital</button><button className="outline" onClick={()=>open('plan',h)}>Edit plan</button></div>
 <button className="full" onClick={()=>{go(2);Q(h.name)}}>Manage staff access</button>
 <button className="full warn" onClick={()=>open('toggle',h)}>{h.enabled?'Deactivate':'Reactivate'} hospital</button></>}
 {action&&!['invite','details'].includes(action)&&<form className="adForm" key={action} onSubmit={submit}>
 {['edit','create'].includes(action)&&<><label>Hospital name<input name="name" required maxLength={64} defaultValue={h?.name}/></label><label>Area or city (optional)<input name="area" maxLength={64} defaultValue={h?.area}/></label>
 <label>{action==='create'?'Manager name (shown on their profile if invited)':'Manager or supervisor contact name'}<input name="supervisor" maxLength={64} defaultValue={h?.supervisor}/></label>
 <label>Manager mobile (+91)<input name="phone" type="tel" inputMode="tel" placeholder="10-digit Indian mobile number" required maxLength={20} defaultValue={h?.phone}/></label>
 <label>Maximum active doctors<input type="number" name="limit" min={Math.max(1,h?.doctors.length||0)} max="999" required defaultValue={h?.limit} placeholder="e.g. 5"/></label>
 {action==='create'&&<label>Manager’s sign-in email (optional)<input name="managerEmail" type="email" maxLength={200} placeholder="manager@hospital.in"/></label>}
 <small>The phone number is for contact only. {action==='create'?'Entering an email grants Manager access immediately. Leave blank to grant access later.':'Change access under Staff access.'}</small>
 {action==='create'&&<small>Starts with a {data.trial}-day trial and no doctors. Reception or a manager will set up doctors and consultation times.</small>}</>}
 {action==='plan'&&<><b>{h.name}</b><label>Plan status<Drop name="plan" value={plan} onChange={e=>L(e.target.value)}>{['Internal','Trial','Paid','Overdue','Cancelled'].map(t=><option key={t}>{t}</option>)}</Drop></label><label>Monthly fee (₹)<input type="number" required min={plan==='Paid'?1:0} name="rate" defaultValue={h.rate}/></label><label>Renewal or end date<input type="date" name="due" required={!['Cancelled','Internal'].includes(plan)} defaultValue={h.due}/></label></>}
 {action==='grant'&&<><label>Hospital<Drop value={choice} onChange={e=>{C(+e.target.value);R('Reception')}}>{all.map(x=><option key={x.id} value={x.id}>{x.name} · {x.area||'Main'}</option>)}</Drop></label>{role!=='Doctor'&&<label>Staff name<input name="displayName" required maxLength={64}/></label>}<label>Staff member’s sign-in email<input name="email" type="email" required/></label><label>Role<Drop name="role" value={role} onChange={e=>R(e.target.value)}>{['Reception','Doctor','Manager'].map(t=><option key={t} disabled={t==='Doctor'&&!selected.doctors.length}>{t}</option>)}</Drop></label>
 {role==='Doctor'&&<label>Assigned doctor<Drop key={choice} name="doc">{selected.doctors.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</Drop></label>}
 <small>{selected.demo?'Clear the demo data first.':!selected.enabled?'Reactivate this hospital first.':role==='Doctor'&&!selected.doctors.length?'Add a doctor in Reception first.':role==='Doctor'?'Only this doctor’s consultation controls and queue.':role==='Reception'?'Manage queues and add doctors. Only managers and the owner can edit or remove doctor profiles.':'All reception permissions, doctor settings and history clearing at this hospital.'}</small><small>Staff sign in with {method} using this email. {sitesLogin?'Use a matching ChatGPT account.':'Request a code at sign-in.'} Copy the invitation after saving.</small></>}
 {action==='renameStaff'&&<><p>{member.email} · {member.role}</p><label>Staff name<input name="displayName" defaultValue={member.displayName||''} required maxLength={64}/></label></>}
 {action==='revoke'&&<p>Remove {member.email} from {h.name}? Their next request will be denied.</p>}
 {action==='toggle'&&<p>{h.enabled?'Deactivate '+h.name+' and block staff access? Close all visits first. Existing records will be retained.':'Restore access to '+h.name+' for its assigned staff?'}</p>}
 <button className="primary" disabled={busy||action==='grant'&&(selected.demo||!selected.enabled||(role==='Doctor'&&!selected.doctors.length))}>{busy?'Saving…':action==='create'?'Create hospital':action==='grant'?'Grant access':action==='revoke'?'Revoke access':action==='toggle'?'Confirm':'Save changes'}</button>
 </form>}
 {error&&<p className="warn" role="alert">{error}</p>}</dialog>
 </div>
}
