"use client"
import {useEffect,useRef,useState} from 'react'
import {Activity,Maximize,Volume2,VolumeX} from 'lucide-react'
import {station} from '../station-api'
import {time} from '../model'
import {calls,announce} from '../announcer'
export default function Screen(){
 const [data,set]=useState(),[error,fail]=useState(''),[hint,report]=useState(''),[language,choose]=useState('both'),[page,turn]=useState(0),[on,start]=useState(false)
 const voice=useRef(''),prior=useRef(null)
 useEffect(()=>{
  let stop=false,timer
  window.speechSynthesis?.getVoices()
  async function refresh(){
   try{
    const r=await station('tv')
    if(stop)return
    const newCalls=calls(prior.current,r.docs)
    prior.current=r.docs
    set(r);fail('')
    if(newCalls.length)turn(Math.floor(r.docs.indexOf(newCalls[0])/5))
    if(voice.current)for(const d of newCalls)announce(d,voice.current,report)
   }catch(e){if(!stop){set(null);fail(e.name==='Error'?e.message:'Connection interrupted. Reconnecting…');window.speechSynthesis?.cancel()}}
   if(!stop)timer=setTimeout(refresh,4000)
  }
  const reset=()=>location.reload()
  window.addEventListener('hashchange',reset)
  refresh()
  const rotation=setInterval(()=>turn(i=>i+1),14000)
  return()=>{stop=true;clearTimeout(timer);clearInterval(rotation);window.speechSynthesis?.cancel();window.removeEventListener('hashchange',reset)}
 },[])
 function toggle(){
  report('');window.speechSynthesis?.cancel()
  voice.current=on?'':language
  start(!on)
  if(!on)announce(null,language,report)
 }
 const pages=Math.ceil((data?.docs.length||1)/5),offset=(page%pages)*5
 return <div className="tv">
 <div className="tvTop"><i><Activity/></i><strong>{data?.hospital||'QSaathi'}</strong><span className="spacer"/>{data&&<span>{time(data.now)} IST</span>}</div>
 <div className="tvHeading"><span className="dot"/>{error||(!data?'Connecting…':'Live queue · ప్రత్యక్ష క్యూ')}{pages>1&&<span>{offset/5+1} / {pages}</span>}</div>
 {!!data?.docs.length&&<>
 <div className="tvRow tvLabels"><div>Doctor / Room</div><div>Now serving</div><div>Up next</div><div>Waiting</div></div>
 {data.docs.slice(offset,offset+5).map(d=><div key={d.code} className="tvRow">
 <div><b>{d.name}</b><div>{d.location}</div></div>
 <strong className={d.pause?'tvPause':''}>{d.pause||d.current||'—'}</strong>
 <b>{d.next||'—'}</b><span>{d.waiting}</span></div>)}</>}
 {data&&!data.docs.length&&<p>Waiting for doctors</p>}
 <div className="tvControls">
 <select aria-label="Announcement language" value={language} onChange={e=>{choose(e.target.value);report('');if(on)voice.current=e.target.value}}>
 <option value="both">English + తెలుగు</option><option value="te">తెలుగు</option><option value="en">English</option></select>
 <button onClick={toggle}>{on?<VolumeX/>:<Volume2/>}{on?'Mute':'Enable & test voice'}</button>
 {on&&<button disabled={!data?.docs.some(d=>d.current&&!d.pause)} onClick={()=>{const d=data.docs.filter(d=>d.current&&!d.pause).sort((a,b)=>b.called-a.called)[0];if(d)announce(d,language,report)}}>Repeat latest</button>}
 <span className="spacer"/>
 <button onClick={async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{report('Use your browser’s full screen option.')}}}><Maximize/>Full screen</button>
 </div>{hint&&<p role="status">{hint}</p>}
 </div>
}
