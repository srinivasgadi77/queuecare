// A suspended tab may wake with both a stale fetch and an overdue timer.
export function watchVisit(read,apply,fail,paused){
 let timer,sequence=0,closed=false
 const ticket=location.hash.slice(1)
 async function tick(){
 clearTimeout(timer)
 const current=++sequence
 if(closed||ticket!==location.hash.slice(1))return
 try{
 if(!paused()){
 const value=await read()
 if(closed||sequence!==current||paused()||ticket!==location.hash.slice(1))return
 apply(value)
 if(!value){closed=true;return}
 }
 }catch{if(!closed&&sequence===current&&!paused())fail()}
 finally{if(!closed&&sequence===current)timer=setTimeout(tick,document.visibilityState==='visible'?2000:5000)}
 }
 function wake(){
 if(document.visibilityState==='hidden'||closed)return
 trigger()
 }
 function trigger(){
 clearTimeout(timer)
 sequence++
 timer=setTimeout(tick,30)
 }
 function message(e){
 if(e.data?.type==='queue-updated'&&e.data.key===ticket)trigger()
 }
 const events=['focus','pageshow','online','visit-refresh']
 events.forEach(n=>window.addEventListener(n,wake))
 document.addEventListener('visibilitychange',wake)
 navigator.serviceWorker?.addEventListener('message',message)
 tick()
 return ()=>{
 closed=true
 clearTimeout(timer)
 events.forEach(n=>window.removeEventListener(n,wake))
 document.removeEventListener('visibilitychange',wake)
 navigator.serviceWorker?.removeEventListener('message',message)
 }
}
