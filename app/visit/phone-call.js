// A status refresh can arrive both from polling and from the same push.
export function phoneEvent(visit){
 if(visit?.state==='called')return 'called-'+(visit.callId||visit.recalls||0)
 if(visit?.state==='waiting'&&visit.position===1)return 'next'
 return ''
}
export function shouldSpeak(visit,visible,language,seen){
 const id=phoneEvent(visit)
 return !!(visible&&language&&id&&!seen.has(id))
}

// Keep a second speech path ready for phones that reject a later media.play().
export function callAudio(host,onReady=()=>{}){
 let context,source,serial=0,timer
 function unlock(){
  try{
   const Engine=host.AudioContext||host.webkitAudioContext
   if(!Engine)return
   if(!context){
    context=new Engine()
    context.onstatechange=()=>onReady(context?.state==='running')
   }
   if(context.state==='running')onReady(true)
   else context.resume().then(()=>{if(context)onReady(context.state==='running')}).catch(()=>{})
  }catch{}
 }
 function stop(){
  clearTimeout(timer)
  serial++
  if(source){source.onended=null;try{source.stop()}catch{};source.disconnect();source=null}
 }
 async function fallback(blob,done,failed,started=()=>{}){
  const version=++serial
  try{
   if(!context)throw Error()
   timer=setTimeout(()=>{if(version===serial){stop();failed()}},2500)
   if(context.state!=='running')await context.resume()
   if(version!==serial)return
   if(context.state!=='running')throw Error()
   const buffer=await context.decodeAudioData(await blob.arrayBuffer())
   if(version!==serial)return
   source=context.createBufferSource()
   source.buffer=buffer
   source.connect(context.destination)
   source.onended=()=>{if(version===serial){stop();done()}}
   const clock=context.currentTime
   source.start()
   if(version!==serial)return
   clearTimeout(timer)
   timer=setTimeout(()=>{
    if(version!==serial)return
    if(context.state!=='running'||context.currentTime<=clock){stop();failed();return}
    started()
   },350)
  }catch{if(version===serial){stop();failed()}}
 }
 return {unlock,stop,fallback,ready:()=>context?.state==='running',close(){stop();if(context){context.onstatechange=null;context.close().catch(()=>{});context=null}}}
}

// On Android, use the already unlocked context for remote calls. Manual
// playback must reach play() inside the tap, before any asynchronous work.
export function playAlert({android,gesture,player,element,buffer,fail}){
 if(android&&!gesture&&player.ready()){
  buffer(()=>element(fail))
 }else{
  // A context suspended by the OS may resume even when media.play() fails.
  element(()=>buffer(fail))
 }
}
