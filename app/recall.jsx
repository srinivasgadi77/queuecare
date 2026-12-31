"use client"
import {useEffect,useRef,useState} from 'react'
import {Volume2,Square} from 'lucide-react'
import {recording,playRecording} from './visit/recordings'
import {roomLabel,time} from './model'

export default function Recall({d,busy,run,now}){
 const [lang,choose]=useState('both'),[playing,set]=useState(false),[error,show]=useState('')
 const ctx=useRef(null),media=useRef(null),cancel=useRef(),version=useRef(0)
 const patient=d.current
 const token=patient?.token
 const paused=!!d.pause
 const recent=patient?.recalledAt&&now-patient.recalledAt<10000
 function stop(){
  version.current++
  cancel.current?.()
  cancel.current=null
  set(false)
 }
 useEffect(()=>{
  show('')
  return ()=>{version.current++;cancel.current?.();ctx.current?.close().catch(()=>{});ctx.current=null}
 },[])
 useEffect(()=>{if(paused)stop()},[paused])
 if(!patient)return null
 async function call(){
  const v=++version.current
  show('')
  const info={state:'called',token,room:roomLabel(d)}
  // Unlock audio on the click, then wait for server confirmation before speaking.
  let ready
  if(lang!=='remote'){
   try{
    const Audio=window.AudioContext||window.webkitAudioContext
    ctx.current??=new Audio()
    ready=ctx.current.resume().then(()=>ctx.current?.state==='running').catch(()=>false)
   }catch{}
  }
  const ok=await run('recall',{token})
  if(!ok||v!==version.current||lang==='remote')return
  set(true)
  const finish=()=>{if(v===version.current)set(false)}
  try{
   if(!await ready)throw Error()
   const audio=ctx.current
   const buffer=await audio.decodeAudioData(await recording(info,lang).arrayBuffer())
   if(v!==version.current)return
   const source=audio.createBufferSource()
   source.buffer=buffer
   source.connect(audio.destination)
   source.onended=finish
   cancel.current=()=>source.stop()
   source.start()
  }catch{
   if(v!==version.current)return
   cancel.current=playRecording(media.current,info,()=>{finish();show('Call sent. This speaker could not play audio.')},finish,lang)
  }
 }
 return <div className="recall">
 <audio hidden playsInline ref={media}/>
 <div className="recallTools">
 {playing?<button type="button" onClick={stop}><Square/>Stop speaker</button>:
 <button type="button" disabled={busy||paused||!!recent} onClick={call}><Volume2/>Call {token} again</button>}
 <select aria-label="Voice on this device" disabled={busy||playing} value={lang} onChange={e=>choose(e.target.value)}>
 <option value="both">English + తెలుగు</option><option value="te">తెలుగు</option><option value="en">English</option><option value="remote">Mute here</option>
 </select>
 </div>
 <small role="status">{error||(patient.recalledAt?'Called again at '+time(patient.recalledAt):'Repeat the call without advancing the queue.')}</small>
 </div>
}
