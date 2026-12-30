// Start the media element directly in the tap handler. Reuse it for the alert.
export function player(media){
 let context,output,timer,serial=0
 // Prepare a second audio path during the explicit sound setup gesture.
 function prepareBackup(){
 try{
 const AudioEngine=window.AudioContext||window.webkitAudioContext
 if(!AudioEngine)return
 context??=new AudioEngine()
 context.resume().catch(()=>{})
 }catch{}
 }
 function stop(){
 serial++
 clearTimeout(timer)
 media.pause()
 output?.disconnect()
 output=null
 }
 function close(){
 stop()
 context?.close().catch(()=>{})
 context=null
 }
 async function start(synth,done,fail,allowBackup=false){
 stop()
 const id=serial
 let timeout
 const caught=error=>{
 if(id!==serial)return false
 stop()
 if(allowBackup&&!synth&&context?.state==='running')return start(true,done,fail)
 fail(error)
 return false
 }
 const finish=()=>{if(id===serial){stop();done()}}
 try{
 let ready
 if(!synth){
 media.onended=finish
 media.onerror=()=>{if(id===serial){stop();fail(media.error)}}
 if(media.error)media.load()
 media.currentTime=0
 ready=media.play()
 }else{
 media.onerror=null
 const AudioEngine=window.AudioContext||window.webkitAudioContext
 context??=new AudioEngine()
 ready=context.resume()
 output=context.createGain()
 output.connect(context.destination)
 for(let i=0;i<9;i++){
 const start=context.currentTime+.04+Math.floor(i/3)*1.5+(i%3)*.22
 const osc=context.createOscillator(),gain=context.createGain()
 osc.frequency.value=[660,880,1100][i%3]
 gain.gain.setValueAtTime(0,start)
 gain.gain.linearRampToValueAtTime(.23,start+.015)
 gain.gain.exponentialRampToValueAtTime(.0001,start+.55)
 osc.connect(gain)
 gain.connect(output)
 osc.start(start)
 osc.stop(start+.56)
 }
 }
 await Promise.race([ready,new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Timeout')),5000)})])
 if(serial!==id)return false
 if(synth?context.state!=='running':media.paused)throw Error('Paused')
 timer=setTimeout(finish,4300)
 return true
 }catch(error){return caught(error)}
 finally{clearTimeout(timeout)}
 }
 return {start,stop,close,prepareBackup}
}
