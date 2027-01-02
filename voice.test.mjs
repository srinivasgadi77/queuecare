import assert from 'node:assert/strict'
import {spokenVisit,speakVisit} from './app/visit/readout.js'
import {alertFor} from './app/reminder.js'
const x={state:'waiting',position:2,minutes:10,token:'B-04',room:'Room # 101 · Floor 1'}
const calls=[],errors=[],seen=new Set()
let done=0
globalThis.window={SpeechSynthesisUtterance:class{constructor(text){this.text=text}},speechSynthesis:{
 getVoices:()=>[{lang:'en-IN'},{lang:'te-IN'}],speak:u=>calls.push(u),cancel:()=>{}
}}
const read=()=>speakVisit(x,'both',e=>errors.push(e),()=>done++)
assert.match(spokenVisit(x,'en'),/10 minutes/)
assert.match(spokenVisit(x,'te'),/10 నిమిషాలు/)
for(const state of ['paused','held','break'])assert.doesNotMatch(spokenVisit({...x,state},'en'),/your turn/)
function update(){
 const stage=alertFor(x,seen)
 if(stage){seen.add(stage);read();calls.at(-1).onend()}
}
update();x.position=1;update();update()
assert.equal(calls.length,2)
assert.match(calls[0].text,/next/)
assert.match(calls[1].text,/తర్వాత/)
x.state='called';x.position=null;update();update()
assert.equal(done,2)
assert.deepEqual(calls.map(u=>u.lang),['en-IN','te-IN','en-IN','te-IN'])
assert.match(calls[2].text,/Room 101, Floor 1/)
assert.match(calls[3].text,/రూమ్ నంబర్ 101/)
window.speechSynthesis.getVoices=()=>[{lang:'en-US'}]
read()
assert.equal(calls.length,4)
assert.match(errors[0],/Telugu/)
console.log('Bilingual patient announcements, duplicate suppression and unavailable voice checks passed')
const {recording,parts,playRecording}=await import('./app/visit/recordings.js')
const waiting={...x,state:'waiting',position:24,minutes:125}
assert.deepEqual(parts(waiting),['token','B','0','4','position',20,4,'wait',1,'hundred',20,5,'minutes'])
assert.deepEqual(parts(x),['token','B','0','4','called','room','1','0','1','floor','1'])
for(const visit of [x,waiting,{...waiting,position:1},...['break','paused','held'].map(state=>({...x,state}))]){
 const blob=recording(visit)
 assert(blob.size>5000)
 assert.equal(blob.type,'audio/mpeg')
}
delete window.speechSynthesis
let plays=0,finished=false
const audio={play(){plays++;return Promise.resolve()},pause(){},removeAttribute(){}}
speakVisit(x,'en',()=>playRecording(audio,x,assert.fail,()=>{finished=true}),assert.fail)
assert.equal(plays,1)
audio.onended()
assert(finished)
assert.equal(audio.onerror,null)
console.log('English playback without speech synthesis passed')
const sample={state:'waiting',position:1,minutes:5,token:'A-19',room:'Room # 506 · Floor 2'}
assert.deepEqual(parts(sample,true),['token','A',19,'next'])
assert.deepEqual(parts({...sample,state:'called'},true),['token','A',19,'called','floor2','room','5','0','6','go'])
for(const item of [sample,{...sample,state:'called'},waiting,{...waiting,minutes:1},{...waiting,position:100,minutes:18000},...['break','paused','held'].map(state=>({...sample,state}))]){
 const bytes=async lang=>Buffer.from(await recording(item,lang).arrayBuffer())
 const te=await bytes('te'),en=await bytes('en')
 assert(te.length>4000&&!te.equals(en))
 assert.deepEqual(await bytes('both'),Buffer.concat([te,en]))
}
for(const lang of ['te','both']){
 finished=false
 playRecording(audio,sample,assert.fail,()=>{finished=true},lang)
 assert(audio.src.startsWith('blob:'))
 audio.onended()
 assert(finished)
}
assert.equal(plays,3)
console.log('Telugu and both languages without device voices passed')
import {shouldSpeak,phoneEvent} from './app/visit/phone-call.js'
const phoneSeen=new Set(),spoken=[]
function receiveVisit(visit,visible=true,language='both'){
 if(!shouldSpeak(visit,visible,language,phoneSeen))return
 phoneSeen.add(phoneEvent(visit))
 playRecording(audio,visit,assert.fail,()=>spoken.push(phoneEvent(visit)),language)
 audio.onended()
}
receiveVisit(waiting)
receiveVisit(sample)
receiveVisit(sample)
const calledVisit={...sample,state:'called',position:null,recalls:0}
receiveVisit(calledVisit)
receiveVisit(calledVisit)
const repeated={...calledVisit,recalls:1}
receiveVisit(repeated,false)
receiveVisit(repeated,true,'')
assert.deepEqual(spoken,['next','called-0'])
receiveVisit(repeated,true,'te')
receiveVisit(repeated)
receiveVisit({...repeated,recalls:2},true,'en')
assert.deepEqual(spoken,['next','called-0','called-1','called-2'])
console.log('Phone calls, recall, visibility, mute and duplicate handling passed')
import {callAudio} from './app/visit/phone-call.js'
let playedVoice=0,blockedVoice=0,completeVoice=0
const context=callAudio({AudioContext:class{
 state='suspended'
 async resume(){this.state='running'}
 async decodeAudioData(bytes){assert(bytes.byteLength>5000);return bytes}
 createBufferSource(){return {connect(){},start(){playedVoice++;this.onended()},stop(){},disconnect(){}}}
 async close(){}
}})
const clip=recording(calledVisit,'both')
await context.fallback(clip,assert.fail,()=>blockedVoice++)
assert.equal(blockedVoice,1)
context.unlock()
await context.fallback(clip,()=>completeVoice++,assert.fail)
assert.equal(completeVoice,1)
const pending=context.fallback(clip,assert.fail,assert.fail)
context.stop()
await pending
assert.equal(playedVoice,1)
context.close()
console.log('Backup speech and stale call cancellation passed')
const stalledMedia={play(){return Promise.resolve()},currentTime:0,pause(){},removeAttribute(){}}
let reported=0,starts=0
playRecording(stalledMedia,calledVisit,()=>reported++,assert.fail,'te',()=>starts++)
stalledMedia.ontimeupdate()
assert.equal(starts,0)
await new Promise(resolve=>setTimeout(resolve,2600))
assert.equal(reported,1)
const cancelSound=playRecording(stalledMedia,calledVisit,assert.fail,assert.fail,'both',()=>starts++)
stalledMedia.currentTime=.1
stalledMedia.ontimeupdate()
stalledMedia.ontimeupdate()
assert.equal(starts,1)
cancelSound()
let unlocked=0
const suspended=callAudio({AudioContext:class{
 state='suspended'
 async resume(){if(++unlocked===2)this.state='running'}
 async decodeAudioData(){return {}}
 async close(){}
 createBufferSource(){return {connect(){},start(){this.onended()},stop(){},disconnect(){}}}
}})
suspended.unlock()
await suspended.fallback(clip,()=>completeVoice++,assert.fail)
assert.equal(completeVoice,2)
suspended.close()
console.log('Stalled playback, actual audio progress and suspended context recovery passed')

// Preparing the audio path must never start the announcement on its own.
const readiness=[]
let prepared,permitted=false
const automatic=callAudio({AudioContext:class {
 constructor(){prepared=this;this.state='suspended'}
 async resume(){if(permitted)this.state='running'}
 async close(){this.state='closed'}
}},state=>readiness.push(state))
automatic.unlock()
await Promise.resolve()
assert.equal(automatic.ready(),false)
assert.equal(readiness.at(-1),false)
permitted=true
automatic.unlock()
await Promise.resolve()
assert.equal(readiness.at(-1),true)
prepared.state='interrupted'
prepared.onstatechange()
assert.equal(readiness.at(-1),false)
automatic.close()
assert.equal(prepared.onstatechange,null)
console.log('Automatic audio readiness, gesture recovery and interruption monitoring passed')

import {playAlert} from './app/visit/phone-call.js'
let allowed=false,androidContext
const androidPlayer=callAudio({AudioContext:class {
 constructor(){androidContext=this;this.state='suspended'}
 async resume(){if(allowed)this.state='running'}
 async decodeAudioData(bytes){assert(bytes.byteLength>5000);return bytes}
 createBufferSource(){return {connect(){},start(){this.onended()},stop(){},disconnect(){}}}
 async close(){}
}})
androidPlayer.unlock()
const events=[],heard=new Set()
async function dispatch(visit,gesture=false){
 const event=phoneEvent(visit)
 if(!gesture&&!shouldSpeak(visit,true,'both',heard))return
 await new Promise(resolve=>{
  const played=via=>{events.push([event,via]);if(event)heard.add(event);resolve()}
  playAlert({android:true,gesture,player:androidPlayer,
   element:error=>gesture?played('tap'):error(),
   buffer:error=>androidPlayer.fallback(recording(visit,'both'),()=>played('context'),error),
   fail:()=>{events.push([event,'blocked']);resolve()}})
 })
}
await dispatch(sample)
assert.deepEqual(events.pop(),['next','blocked'])
allowed=true
androidPlayer.unlock()
await dispatch(waiting,true)
await dispatch(sample)
await dispatch(sample)
androidContext.state='suspended'
await dispatch({...calledVisit,callId:'a'})
await dispatch({...calledVisit,callId:'a'})
await dispatch({...calledVisit,callId:'b'})
assert.deepEqual(events,[['','tap'],['next','context'],['called-a','context'],['called-b','context']])
androidPlayer.close()
let alternative=false
playAlert({android:true,gesture:false,player:{ready:()=>true},buffer:fail=>fail(),element:()=>{alternative=true},fail:assert.fail})
assert(alternative)
console.log('Android blocked playback, one-tap preparation, next, call, resume, fallback and recall passed')
