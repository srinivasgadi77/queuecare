import clips from './english.json' with {type:'json'}

import telugu from './telugu.json' with {type:'json'}

function number(n,te=false){
 if(n<20)return [n]
 for(const [size,unit] of [[1000,'thousand'],[100,'hundred'],[10,null]]){
  if(n<size)continue
  const count=Math.floor(n/size)
  const head=unit?(te&&count===1?['single'+size]:[...number(count,te),unit]):[n-n%10]
  return n%size?[...head,...number(n%size,te)]:head
 }
 return []
}
export function parts(x,te=false){
 const token=x.token.toUpperCase()
 const match=/^([A-Z]+)-([1-9][0-9])$/.exec(token)
 const ids=match?['token',...match[1],...number(Number(match[2]),te)]:['token',...token.replace(/[^A-Z0-9]/g,'')]
 if(x.state==='called'){
  ids.push('called')
  const m=/^Room # ([a-z0-9 -]+)(?: · (?:Floor ([a-z0-9 -]+)|(Ground floor)|(Basement)))?$/i.exec(x.room)
  if(!m)return [...ids,'directions']
  const spell=s=>s.toUpperCase().replace(/[ -]/g,'').split('')
  const floor=m[3]?['ground']:m[4]?['basement']:!m[2]?[]:
   te&&/^(?:[1-9]|10)$/.test(m[2])?['floor'+m[2]]:['floor',...spell(m[2])]
  if(te)ids.push(...floor)
  ids.push('room',...spell(m[1]))
  if(!te)ids.push(...floor)
  if(te)ids.push('go')
  return ids
 }
 if(x.state==='break')return [...ids,'rest']
 if(['paused','held'].includes(x.state))return [...ids,x.state]
 if(x.position===1)return [...ids,'next']
 return [...ids,'position',...number(x.position,te),'wait',...(te&&x.minutes===1?['one']:number(x.minutes,te)),x.minutes===1?'minute':'minutes']
}
export function recording(x,language='en'){
 const data=[]
 for(const lang of language==='both'?['te','en']:[language]){
  const bank=lang==='te'?telugu:clips
  for(const id of parts(x,lang==='te'))data.push(Uint8Array.from(atob(bank[id]),c=>c.charCodeAt(0)))
 }
 return new Blob(data,{type:'audio/mpeg'})
}

// Play a single local stream in the original tap gesture, even in QR web views.
export function playRecording(media,x,fail,finish,language='en',started=()=>{}){
 let url,closed=false,timer,began=false
 function stop(){
  if(closed)return
  closed=true
  clearTimeout(timer)
  media.onended=media.onerror=media.ontimeupdate=null
  media.pause()
  media.removeAttribute('src')
  if(url)URL.revokeObjectURL(url)
 }
 function failed(){
  if(closed)return
  stop()
  fail('Audio was blocked. Open the visit in Safari or Chrome and tap your language again.')
 }
 try{
  url=URL.createObjectURL(recording(x,language))
  media.ontimeupdate=()=>{
   if(closed||began||!(media.currentTime>0))return
   began=true
   clearTimeout(timer)
   timer=setTimeout(failed,60000)
   started()
  }
  media.onended=()=>{if(!closed){stop();finish()}}
  media.onerror=failed
  timer=setTimeout(failed,2500)
  media.muted=false
  media.src=url
  media.play()?.catch(failed)
 }catch{failed()}
 return stop
}
