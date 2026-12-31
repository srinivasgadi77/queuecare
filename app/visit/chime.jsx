import {useRef,useEffect,useState} from 'react'
import {createPortal} from 'react-dom'
import {Volume2,VolumeX} from 'lucide-react'
import {isNext,alertFor} from '../reminder'
import {player} from './player'

export default function Chime({voice,visit,combine,children,soundSlot,phoneEnabled}){
 const media=useRef(null),engine=useRef(null),played=useRef(new Set()),busy=useRef('')
 const [mode,setMode]=useState('auto'),[playing,setPlaying]=useState(''),[hint,message]=useState('')
 const [synth,alternate]=useState(false),[failed,error]=useState(false)
 const recall=useRef(0)
 const failedAlert=useRef('')
 const on=mode==='on'
 const called=visit?.state==='called'
 function idle(){busy.current='';setPlaying('')}
 function stop(){engine.current?.stop();idle()}
 function disable(){stop();setMode('off');message('');error(false)}
 async function play(useSynth,alarm,fromTap=false){
 if(busy.current)return
 busy.current=alarm||'test'
 setPlaying(busy.current)
 message('Starting sound…')
 engine.current??=player(media.current)
 if(fromTap&&!useSynth)engine.current.prepareBackup()
 const ok=await engine.current.start(useSynth,idle,e=>{
 idle()
 failedAlert.current=alarm
 setMode('blocked')
 error(true)
 alternate(e?.name==='NotAllowedError'?useSynth:!useSynth)
 message(e?.name==='NotAllowedError'?'Your browser needs a tap to allow sounds.':'This sound couldn’t start. Tap below to try another audio method.')
 },!!alarm)
 if(!ok)return
 if(alarm)played.current.add(alarm)
 setMode('on')
 error(false)
 alternate(useSynth)
 message(alarm?'':on?'If you didn’t hear the test, try the other sound.':'If you didn’t hear the test, turn up media volume or try the other sound.')
 }
 useEffect(()=>()=>{engine.current?.close();engine.current=null},[])
 useEffect(()=>{
 if(voice){
 if(busy.current)stop()
 engine.current?.close();engine.current=null
 return
 }
 if(called&&visit.recalls>recall.current){
 recall.current=visit.recalls
 played.current.delete('called')
 failedAlert.current=''
 }
 const active=busy.current
 if((active==='reminder'&&!isNext(visit))||(active==='called'&&!called)){stop();message('')}
 const next=alertFor(visit,played.current)
 if(!next||mode==='off'||(mode==='blocked'&&failedAlert.current===next)||(document.visibilityState!=='visible'&&(!on||phoneEnabled)))return
 if(next==='called'&&busy.current==='test')stop()
 if(!busy.current)play(synth,next)
 },[visit,mode,playing,phoneEnabled,voice])
 if(voice)return <>{soundSlot?createPortal(children,soundSlot):children}<audio hidden ref={media} preload="auto" playsInline src="/visit-chime.mp3"/></>
 const test=method=>play(method,alertFor(visit,played.current),true)
 return <div className="panel pad chime">
 {soundSlot&&visit&&mode!=='off'&&createPortal(
 <div className="soundStart" role="status">
 {playing?<button className="outline full" onClick={()=>{stop();message('Sound stopped.')}}><VolumeX/>Stop sound</button>
 :on?<div className="line green"><Volume2/>Page sound on{!called&&<span> · {played.current.has('reminder')?'Waiting for your call':'Next in line + your turn'}</span>}</div>
 :<><button className="primary full" onClick={()=>{test(synth);if(combine&&!failed)combine()}}><Volume2/>{failed?'Retry sound':called&&!combine?'Play turn alert':combine?'Enable sound & phone alerts':'Enable page sound'}</button>
 <small>{failed?'Sound didn’t start. Tap to retry.':called?'You’ve been called.':isNext(visit)?'You’re next. Tap to hear the alert and enable your call sound.':'Tap for a test chime. Page sound only works while this screen is visible.'}</small></>}
 </div>,soundSlot)}
 {soundSlot?createPortal(children,soundSlot):children}
 <audio hidden ref={media} preload="auto" playsInline src="/visit-chime.mp3"/>
 <div className="line"><Volume2/><b>Queue alerts</b><span className="spacer"/><small>{on?'Sound on':playing?'Starting…':mode==='auto'?'Not tested':mode==='blocked'?'Tap required':'Sound off'}</small></div>
 <p role="status">{called?'It’s your turn. Please go to '+visit.room+'.':!visit?'Waiting for a fresh estimate.':isNext(visit)?'You’re next in line. Please be ready.':played.current.has('reminder')?'Your first reminder played. The next alert is when you’re called.':'Hear a chime when you’re next in line and again when you’re called.'}</p>
 {mode==='auto'&&<small>Tap once to test the chime and enable both reminders.</small>}
 {playing?<button className="primary full" onClick={()=>{stop();message('Sound stopped.')}}><VolumeX/>Stop sound</button>:<>
 {combine&&!on&&!failed&&<button className="primary full" onClick={()=>{test(synth);combine()}}>Enable sound & phone alerts</button>}
 <div className="line"><button className={combine&&!on&&!failed?'outline full':'primary full'} onClick={()=>test(synth)}>{failed?'Retry sound':on?'Test sound':combine?'Sound only':'Enable sound & test'}</button>{mode!=='off'&&<button className="outline" onClick={disable}>Disable</button>}</div>
 {on&&<button className="outline full" onClick={()=>test(!synth)}>Try another sound</button>}</>}
 {hint&&<p role="status">{hint}</p>}
 {failed&&<p>On iPhone, scan the same QR code with Camera and open the link in Safari. You can also set up phone alerts below.</p>}
 <small>Keep this page visible and your volume up. For a locked screen, use phone alerts.</small>
 </div>
}
