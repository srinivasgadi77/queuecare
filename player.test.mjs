import assert from 'node:assert/strict'
import {player} from './app/visit/player.js'
let calls=0,errors=0,done=0,tones=0
const media={pause(){this.paused=true},play(){calls++;this.paused=false;return Promise.resolve()}}
const audio=player(media)
const run=(synth=false)=>audio.start(synth,()=>done++,()=>errors++)
const pending=run()
assert.equal(calls,1)
assert.ok(await pending)
media.onended()
assert.equal(done,1)
assert.ok(await run())
audio.stop()
media.onended()
assert.equal(done,1)
media.play=()=>Promise.reject(Error('blocked'))
assert.equal(await run(),false)
assert.equal(errors,1)
globalThis.window={AudioContext:class{
 state='running'
 currentTime=0
 async resume(){}
 async close(){}
 createGain(){return {connect(){},disconnect(){},gain:{setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}}}}
 createOscillator(){return {frequency:{},connect(){},start(){tones++},stop(){}}}
}}
assert.ok(await run(true))
assert.equal(tones,9)
audio.close()
media.play=()=>Promise.resolve()
const test=run()
audio.close()
assert.equal(await test,false)
assert.equal(errors,1)
console.log('Playback, repeat, stop, blocked audio, fallback and cleanup passed')
const {alertFor}=await import('./app/reminder.js')
const played=new Set()
function tick(state,minutes,position=1){
 const event=alertFor({state,minutes,position},played)
 if(event)played.add(event)
 return event
}
assert.equal(tick('waiting',5,2),'')
assert.equal(tick('break',4),'')
assert.equal(tick('waiting',15),'reminder')
assert.equal(tick('waiting',4),'')
assert.equal(tick('waiting',0),'')
assert.equal(tick('called',null),'called')
assert.equal(tick('called',null),'')
played.clear()
assert.equal(tick('waiting',10,2),'')
assert.equal(tick('called',null),'called')
console.log('Both alerts, repeat refreshes and early calls passed')
// Simulate a browser allowing the initial tap and refusing later media playback.
const backup=player(media)
const before=tones
media.play=()=>{media.paused=false;return Promise.resolve()}
backup.prepareBackup()
const unexpected=e=>assert.fail(String(e))
assert.ok(await backup.start(false,()=>{},unexpected))
media.onended()
media.play=()=>Promise.reject(Object.assign(Error('gesture required'),{name:'NotAllowedError'}))
for(const state of ['next','called']){
 assert.ok(await backup.start(false,()=>{},unexpected,true),state)
 backup.stop()
}
assert.equal(tones-before,18)
backup.close()
console.log('One setup tap and automatic backup playback for both alerts passed')
