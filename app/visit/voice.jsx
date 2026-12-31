"use client"
import {useState,useEffect,useRef} from 'react'
import {Volume2,VolumeX} from 'lucide-react'
import {phoneEvent,shouldSpeak,callAudio} from './phone-call'
import {playRecording,recording} from './recordings'

export default function Voice({visit,language,select,report}){
 const [phase,set]=useState('idle'),[tested,confirm]=useState(false)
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
 function read(lang,manual=false){
  if(!visit||!lang)return
  cancel()
  if(manual){audio.current.unlock();select(lang)}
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
  // Use the context the patient unlocked for staff calls. Keep direct taps
  // synchronous for iOS and retry via the other path if playback stalls.
  if(!manual&&audio.current.ready())buffer(()=>element(fail))
  else element(()=>buffer(fail))
 }
 useEffect(()=>{
  const player=callAudio(window)
  audio.current=player
  document.addEventListener('click',player.unlock,true)
  return ()=>{
   document.removeEventListener('click',player.unlock,true)
   stop.current?.()
   player.close()
   audio.current=null
   seen.current.clear()
   attempt.current=''
  }
 },[])
 useEffect(()=>{
  if(!visit)return
  notify(!language?'muted':'received')
  if(last.current!==status){cancel();attempt.current='';last.current=status}
  if(last.current===status&&seen.current.has(event))notify('playing')
  if(attempt.current!==event&&shouldSpeak(visit,document.visibilityState==='visible',language,seen.current))read(language)
 },[visit,language])
 const busy=phase==='playing'||phase==='starting'
 const blocked=phase==='blocked'
 return <div className="patientVoice panel" aria-label="Voice announcements">
 <audio playsInline ref={media} hidden/>
 <div className="line"><Volume2/><b>{called?'Your token has been called':'Voice on this phone'}</b><span className="spacer"/>
 {language&&<button onClick={()=>{cancel();select('');confirm(false)}}><VolumeX/>Mute</button>}</div>
 <div className="voiceChoices">{[['en','English'],['te','తెలుగు'],['both','Both']].map(([id,label])=>
 <button type="button" key={id} lang={id==='te'?'te':'en'} disabled={!visit} aria-pressed={id===language} onClick={()=>read(id,true)}>{label}</button>)}</div>
 {language&&visit&&!busy&&(!tested||called)&&<button className="primary full" onClick={()=>read(language,true)}>{called?(phase==='done'?'Replay call':'Play my call'):blocked?'Tap to play voice':'Enable & test voice'}</button>}
 <small role="status" style={{marginTop:8}}>{!language?'Voice muted. Choose a language to enable calls.':blocked?'Playback didn’t start. Tap above to hear your token and check your media volume.':phase==='starting'?'Starting voice…':phase==='playing'?'Playing your announcement…':tested?'Voice enabled. Keep this page visible to hear calls.':'Tap once to test the sound before your turn. Keep the page visible.'}</small>
 </div>
}
