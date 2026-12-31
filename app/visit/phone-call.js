// A status refresh can arrive both from polling and from the same push.
export function phoneEvent(visit){
 if(visit?.state==='called')return 'called-'+(visit.recalls||0)
 if(visit?.state==='waiting'&&visit.position===1)return 'next'
 return ''
}
export function shouldSpeak(visit,visible,language,seen){
 const id=phoneEvent(visit)
 return !!(visible&&language&&id&&!seen.has(id))
}

// Keep a second speech path ready for phones that reject a later media.play().
export function callAudio(host){
 let context,source,serial=0
 function unlock(){
  try{
   const Engine=host.AudioContext||host.webkitAudioContext
   if(!Engine)return
   context??=new Engine()
   if(context.state!=='running')context.resume().catch(()=>{})
  }catch{}
 }
 function stop(){
  serial++
  if(source){source.onended=null;try{source.stop()}catch{};source.disconnect();source=null}
 }
 async function fallback(blob,done,failed){
  const version=++serial
  try{
   if(context?.state!=='running')throw Error()
   const buffer=await context.decodeAudioData(await blob.arrayBuffer())
   if(version!==serial)return
   source=context.createBufferSource()
   source.buffer=buffer
   source.connect(context.destination)
   source.onended=()=>{if(version===serial){stop();done()}}
   source.start()
  }catch{if(version===serial)failed()}
 }
 return {unlock,stop,fallback,close(){stop();context?.close().catch(()=>{});context=null}}
}
