"use client"
import {useState,useEffect,useRef} from 'react'
import {Volume2,VolumeX} from 'lucide-react'
import {alertFor} from '../reminder'
import {playRecording} from './recordings'

export default function Voice({visit,language,select}){
 const [message,set]=useState(''),[playing,active]=useState(false)
 const media=useRef(null)
 const recall=useRef(0)
 const stop=useRef(),seen=useRef(new Set()),last=useRef()
 function cancel(){stop.current?.();stop.current=null;active(false)}
 function read(lang){
  cancel()
  select(lang);set('');active(true)
  const stage=alertFor(visit,new Set())
  if(stage)seen.current.add(stage)
  if(stage==='called')recall.current=visit.recalls||0
  last.current=visit.state+'-'+visit.position
  const fail=error=>{select('');active(false);set(error)}
  const done=()=>active(false)
  stop.current=playRecording(media.current,visit,fail,done,lang)
 }
 useEffect(()=>()=>stop.current?.(),[])
 useEffect(()=>{
  if(!visit||last.current!==visit.state+'-'+visit.position)cancel()
  if(language&&visit&&document.visibilityState==='visible'&&(alertFor(visit,seen.current)||(visit.state==='called'&&visit.recalls>recall.current)))read(language)
 },[visit,language])
 return <div className="patientVoice panel" aria-label="Voice announcements">
 <audio hidden playsInline ref={media}/>
 <div className="line"><Volume2/><b>Read my token aloud</b><span className="spacer"/>
 {language&&<button onClick={()=>{cancel();select('');set('')}}><VolumeX/>Off</button>}</div>
 <div className="voiceChoices">{[['en','English'],['te','తెలుగు'],['both','Both']].map(([id,label])=>
 <button type="button" key={id} lang={id==='te'?'te':'en'} disabled={!visit} aria-pressed={id===language} onClick={()=>read(id)}>{label}</button>)}</div>
 <small role="status">{message||(playing?'Reading your queue status…':language?'Voice on while this page is visible. Tap your language to replay.':'Tap a language to hear your status and enable voice alerts while this page is visible.')}</small>
 </div>
}
