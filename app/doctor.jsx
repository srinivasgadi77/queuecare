"use client"
import {useEffect,useState} from 'react'
import Recall from './recall'
import {QRCodeSVG} from 'qrcode.react'
import {Copy,ExternalLink,UserRoundCheck,Timer,CheckCircle2,Pause,Play} from 'lucide-react'
import {time,wait,roomLabel,visitRef,visitId} from './model'
export function Ticket({p,d}){
 const url=location.origin+'/visit#'+p.key
 const [copy,set]=useState('Copy link')
 return <div className="ticket"><h1>{p.token}</h1><p><strong>Doctor : {d.name}</strong><br/>{roomLabel(d)}</p>
 <QRCodeSVG value={url} size={232} level="M" marginSize={3}/>
 <p>Scan with your camera to track this visit.</p><small>Share only with this patient. No sign-in needed. The link supports feedback after consultation and expires in 24 hours.</small>
 <a className="primary full" href={url} target="_blank" rel="noreferrer"><ExternalLink/>Open patient view</a>
 <button className="full" onClick={async()=>{try{await navigator.clipboard.writeText(url);set('Link copied')}catch{set('Select the link below')}}}><Copy/>{copy}</button>{copy.startsWith('Select')&&<input readOnly value={url} onFocus={e=>e.target.select()}/>}</div>
}
export function Doctor({d,now,busy,open,run}){
 const c=d.current,n=d.q[0],elapsed=c?Math.floor(((d.pause||now)-d.start)/60000):0
 return <div className="clinical">
 <div className="panel pad">
 <small className="green"><span className="dot"/>{d.until?'On break':d.pause?'Paused':c?'In consultation':'Ready for next patient'}</small>
 <h1>{c?.name||'No active visit'}</h1>
 {c&&<><em>{c.token}</em><div className="line eta"><Timer/>{elapsed} min elapsed</div><small>Started {time(d.startedAt||d.start)} · {d.minutes} min planned{d.extra?' · +'+d.extra+' min delay':''}</small></>}
 {c&&<Recall key={visitId(c)} {...{d,busy,run,now}}/>}
 <div className="next"><small>Next patient</small><h2>{n?n.token+' · '+n.name:'Nobody waiting'}</h2>{n&&<span className={n.here?'arrived':'away'}>{n.here?'Arrived':'Expected · verify arrival'}</span>}</div>
 <button className="primary full" disabled={!n||busy||!!d.pause} onClick={()=>!c&&n?.here?run('next'):open('Call next patient')}><UserRoundCheck/>{n?(c?'Complete & call ':'Call ')+n.token:'Call next'}</button>
 {c&&<div className="line tools"><button className="outline" disabled={busy||!!d.pause} onClick={()=>open('Finish visit')}><CheckCircle2/>Finish only</button><button className="outline" disabled={busy||!!d.pause} onClick={()=>run('delay')}>+5 min delay</button></div>}
 {n&&<button className="full" disabled={busy} onClick={()=>open('Hold next patient',n)}>Put {n.token} on hold</button>}
 </div>
 <div className="panel"><div className="line bar"><b>Waiting ({d.q.length})</b><span className="spacer"/><small>{d.past.filter(x=>x.status==='Completed').length} completed</small></div>
 {d.q.map((p,i)=><div className="line patientrow" key={visitId(p)}><em>{p.token}</em><div><b>{p.name}</b><small>{d.pause&&!d.until?'Paused':wait(d,i,now)+' min est.'}</small></div><span className="spacer"/><span className={p.here?'arrived':'away'}>{p.here?'Arrived':'Expected'}</span></div>)}
 {!d.q.length&&<p className="empty">No patients waiting</p>}
 {d.held.length>0&&<div className="bar line"><b>On hold ({d.held.length})</b></div>}
 {d.held.map(p=><div key={visitId(p)} className="line patientrow"><div>{p.token} · {p.name}{p.expected&&<small>Late · expected {time(p.expected)}</small>}</div><span className="spacer"/><button disabled={busy} onClick={()=>run('return',visitRef(p))}>{p.expected?'Check in at back':'Rejoin at back'}</button></div>)}
 </div></div>
}
