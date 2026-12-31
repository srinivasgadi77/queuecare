"use client"
import {useState,useEffect,useRef} from 'react'
import {Volume2,VolumeX} from 'lucide-react'
import {phoneEvent,shouldSpeak} from './phone-call'
import {playRecording} from './recordings'

export default function Voice({visit,language,select}){
 const [message,set]=useState(''),[playing,active]=useState(false),[tested,confirm]=useState(false)
 const media=useRef(null),stop=useRef(),seen=useRef(new Set()),last=useRef()
 function cancel(){stop.current?.();stop.current=null;active(false)}
 function read(lang,manual=false){
  cancel()
  if(manual)select(lang)
  set('');active(true)
  const stage=phoneEvent(visit)
  if(stage)seen.current.add(stage)
  last.current=visit.state+'-'+visit.position
  const fail=()=>{confirm(false);active(false);set('Tap a language to allow audio and hear your call.')}
  const done=()=>{confirm(true);active(false)}
  stop.current=playRecording(media.current,visit,fail,done,lang)
 }
 useEffect(()=>()=>stop.current?.(),[])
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
 <small role="status">{message||(playing?'Reading your queue status…':!language?'Voice off. Tap a language to turn it back on.':tested?'Keep this page visible to hear when you’re next and when staff call your token.':'Tap a language once to test sound. Keep this page visible to hear your call.')}</small>
 {message&&visit&&language&&<button className="primary full" onClick={()=>read(language,true)}>Play announcement</button>}
 </div>
}
