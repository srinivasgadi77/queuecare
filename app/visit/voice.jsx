"use client"
import {useState,useEffect,useRef} from 'react'
import {Volume2,VolumeX} from 'lucide-react'
import {phoneEvent,shouldSpeak,callAudio,playAlert} from './phone-call'
import {playRecording,recording} from './recordings'

export default function Voice({visit,language,select,report}){
 const [phase,set]=useState('idle'),[tested,confirm]=useState(false)
 const [ready,setReady]=useState(false)
 const retried=useRef('')
 const audio=useRef(null),media=useRef(null),stop=useRef()
 const seen=useRef(new Set()),attempt=useRef(''),last=useRef('')
 const receipts=useRef(new Set())
 function notify(phase){
  if(!report||!visit?.callId||visit.state!=='called'||document.visibilityState!=='visible')return
  const key=visit.callId+phase
  if(receipts.current.has(key))return
  receipts.current.add(key)
  report(visit.callId,phase).then(ok=>{if(!ok)receipts.current.delete(key)})
 }
 const event=phoneEvent(visit)
 const status=visit?visit.state+'-'+visit.position+'-'+event:''
 const called=visit?.state==='called'
 function cancel(){
  audio.current?.stop()
  stop.current?.()
  stop.current=null
  set('idle')
 }
 function read(lang,manual=false,gesture=manual){
  if(!visit||!lang)return
  cancel()
  if(gesture)audio.current.unlock()
  if(manual)select(lang)
  last.current=status
  attempt.current=event
  set('starting')
  function started(){
   if(event)seen.current.add(event)
   notify('playing');confirm(true);set('playing')
  }
  function done(){started();set('done')}
  function fail(){
   if(event)seen.current.delete(event)
   notify('blocked');confirm(false);set('blocked')
  }
  function element(onError){
   stop.current=playRecording(media.current,visit,onError,done,lang,started)
  }
  function buffer(onError){
   try{audio.current.fallback(recording(visit,lang),done,onError,started)}
   catch{onError()}
  }
  playAlert({android:/Android/i.test(navigator.userAgent),gesture,player:audio.current,element,buffer,fail})
 }
 useEffect(()=>{
  const player=callAudio(window,setReady)
  audio.current=player
  return ()=>{
   stop.current?.()
   player.close()
   audio.current=null
   seen.current.clear()
   attempt.current=''
  }
 },[])
 useEffect(()=>{
  if(!language)return
  const prepare=e=>{
   // Keep the setup button mounted until its own click starts playback.
   if(e?.target?.closest?.('[data-voice-setup]'))return
   if(document.visibilityState==='visible')audio.current?.unlock()
  }
  // Try immediately, then use normal interactions on the visit page when
  // the browser requires a gesture. No sound is played just for opening it.
  prepare()
  const gestures=['pointerup','touchend','click','keydown']
  for(const name of gestures)document.addEventListener(name,prepare,{capture:true})
  document.addEventListener('visibilitychange',prepare)
  window.addEventListener('pageshow',prepare)
  window.addEventListener('focus',prepare)
  return ()=>{
   for(const name of gestures)document.removeEventListener(name,prepare,{capture:true})
   document.removeEventListener('visibilitychange',prepare)
   window.removeEventListener('pageshow',prepare)
   window.removeEventListener('focus',prepare)
  }
 },[!!language])
 useEffect(()=>{
  if(phase!=='blocked'||!language||!event||attempt.current!==event)return
  // Retry only this outstanding alert, once. Dedicated controls always
  // handle their own gesture, including stopping, muting or changing language.
  function retry(e){
   if(document.visibilityState!=='visible'||retried.current===event||
      e.target?.closest?.('button,a,input,textarea,select,summary,[role="button"]'))return
   retried.current=event
   read(called?'both':language,false,true)
  }
  if(ready&&retried.current!==event&&document.visibilityState==='visible'){
   retried.current=event
   read(called?'both':language)
   return
  }
  document.addEventListener('click',retry,{capture:true})
  document.addEventListener('touchend',retry,{capture:true})
  return ()=>{
   document.removeEventListener('click',retry,{capture:true})
   document.removeEventListener('touchend',retry,{capture:true})
  }
 },[phase,visit,language,event,ready])
 useEffect(()=>{
  if(!visit){cancel();attempt.current='';return}
  notify(!language?'muted':'received')
  if(last.current!==status){cancel();attempt.current='';retried.current='';last.current=status}
  if(last.current===status&&seen.current.has(event))notify('playing')
  if(attempt.current!==event&&shouldSpeak(visit,document.visibilityState==='visible',language,seen.current))read(called?'both':language)
 },[visit,language])
 const busy=phase==='playing'||phase==='starting'
 const blocked=phase==='blocked'
 function toggle(){
  if(language){cancel();select('');confirm(false)}
  else if(event)read('both',true)
  else{audio.current.unlock();select('both')}
 }
 const hint=!language?'Voice alerts are off for this visit. Switch them on to hear calls.':
  blocked?'Sound didn’t start. Tap below to play the announcement.':
  phase==='starting'?'Starting voice…':phase==='playing'?'Playing your announcement…':
  !ready&&!tested?'Your browser may need one tap to allow automatic voice calls. Keep this page open.':
  'Keep this page visible for alerts when you’re next and when you’re called.'
 return <div className="patientVoice panel" aria-label="Voice announcements">
 <audio playsInline ref={media} hidden/>
 <div className="line">{language?<Volume2/>:<VolumeX/>}<b>Voice alerts</b><span className="spacer"/>
 <button type="button" role="switch" className="voiceSwitch" aria-label="Voice alerts" aria-checked={!!language} disabled={!visit} onClick={toggle}>
 {language?'On':'Off'}<span aria-hidden="true"/></button></div>
 <small role="status">{hint}</small>
 {visit&&language&&!event&&!busy&&!blocked&&!ready&&!tested&&
  <button type="button" data-voice-setup="" className="primary full" onClick={()=>read(language,true)}>Enable calls &amp; hear my token</button>}
 {busy?<button className="outline full" onClick={cancel}>Stop this message</button>:
 visit&&(blocked||event)&&<button className="primary full" onClick={()=>read(called?'both':language||'both',true)}>
 {!language?(called?'Unmute & play my call':'Unmute & play reminder'):called?(phase==='done'?'Replay call':'Play my call'):event?'Play reminder':'Try voice again'}
 </button>}
 <div className="voiceChoices" role="group" aria-label="Play my token aloud">{[['te','తెలుగు'],['en','English'],['both','Both']].map(([id,label])=>
 <button type="button" key={id} lang={id==='te'?'te':'en'} disabled={!visit} aria-pressed={id===language} onClick={()=>read(id,true)}>{label}</button>)}</div>
 <small>Tap a language to hear your token now. Staff calls play in Telugu and English.</small>
 </div>
}
