import {atTime,roomLabel,roomNumber,time,wait} from './model.js'

export function publicBoard(s,h,tv,now){
 const docs=s.docs.filter(d=>!d.archived).map(raw=>{
  const d=atTime(raw,now)
  const common={name:d.name,code:d.code,location:roomLabel(d),waiting:d.q.length,
   pause:d.until?'Break until '+time(d.until):d.pause?'Paused':''}
  if(tv)return {...common,room:roomNumber(d.room),current:d.current?.token||'',next:d.q[0]?.token||'',called:d.current?(d.current.recalledAt||d.startedAt||d.start):0}
  return {...common,full:d.q.length>=100,minutes:d.pause&&!d.until?null:wait(d,d.q.length,now)}
 })
 return {hospital:h.name,docs,now}
}
export function registration(s,b,now){
 const doc=s.docs.findIndex(d=>!d.archived&&d.code===b.code)
 const name=typeof b.name==='string'?b.name.trim():'',phone=String(b.phone||'').trim()
 if(doc<0||!name||name.length>50||!(/^[6-9]\d{9}$/).test(phone))return null
 if(s.docs.flatMap(d=>[...d.q,...d.held,d.current,...d.past]).filter(p=>p?.joined>now-60000&&p.phone===phone).length>=3)return null
 return {doc,name,phone,action:'add',here:true}
}
export function completed(s,key,now){
 for(const d of s.docs){
  const p=d.past.find(p=>p.key===key&&p.expires>now&&p.status==='Completed')
  if(p)return {p,d}
 }
}
export function feedback(data){
 if(!Number.isInteger(data?.rating)||data.rating<1||data.rating>5||typeof data.comment!=='string'||data.comment.length>300)return null
 return {rating:data.rating,comment:data.comment.trim()}
}
