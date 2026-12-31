"use client"
import {useState,useEffect,useRef} from 'react'
import {Volume2,VolumeX} from 'lucide-react'
import {phoneEvent,shouldSpeak,callAudio} from './phone-call'
import {playRecording,recording} from './recordings'

export default function Voice({visit,language,select}){
 const [message,set]=useState(''),[playing,active]=useState(false),[tested,confirm]=useState(false)
 const audio=useRef(null)
 const media=useRef(null),stop=useRef(),seen=useRef(new Set()),last=useRef()
 function cancel(){audio.current?.stop();stop.current?.();stop.current=null;active(false)}
 function read(lang,manual=false){
  cancel()
  if(manual){audio.current?.unlock();select(lang)}
  set('');active(true)
  const stage=phoneEvent(visit)
  if(stage)seen.current.add(stage)
  last.current=visit.state+'-'+visit.position
  const fail=()=>{confirm(false);active(false);set('Your phone requires a tap to play speech.')}
  const done=()=>{confirm(true);active(false)}
  const backup=()=>audio.current?.fallback(recording(visit,lang),done,fail)
  stop.current=playRecording(media.current,visit,backup,done,lang)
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
  }
 },[])
 useEffect(()=>{
  if(!visit||last.current!==visit.state+'-'+visit.position)cancel()
  if(shouldSpeak(visit,document.visibilityState==='visible',language,seen.current))read(language)
 },[visit,language])
 return <div className="patientVoice panel" aria-label="Voice announcements">
 <audio hidden playsInline ref={media}/>
 <div className="line"><Volume2/><b>Hear your call on this phone</b><span className="spacer"/>
 {language&&<button onClick={()=>{cancel();select('');set('');confirm(false)}}><VolumeX/>Off</button>}</div>
 <div className="voiceChoices">{[['en','English'],['te','తెలుగు'],['both','Both']].map(([id,label])=>
 <button type="button" key={id} lang={id==='te'?'te':'en'} disabled={!visit} aria-pressed={id===language} onClick={()=>read(id,true)}>{label}</button>)}</div>
 <small role="status">{message||(playing?'Reading your queue status…':!language?'Voice muted. Tap a language to enable calls.':tested?'Keep this page visible to hear when you’re next and when staff call your token.':'Voice calls are on. Tap a language once to allow playback, then keep this page visible.')}</small>
 {message&&visit&&language&&<button className="primary full" onClick={()=>read(language,true)}>Play voice announcement</button>}
 </div>
}
