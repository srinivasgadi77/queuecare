export const minute=60000
export const time=t=>new Date(t).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone:'Asia/Kolkata'})
export const lateOptions=[5,10,15,20,30,60]
export const breaks=[5,10,15,30,60]
function resume(d,end){
 if(d.current){d.startedAt??=d.start;d.start+=end-d.pause}
 d.pause=0;d.until=0
}
// Derive expired breaks from the clock, even when nobody has the desk open.
export function atTime(doc,now){
 if(!doc.until||now<doc.until)return doc
 const d={...doc}
 resume(d,d.until)
 return d
}
export function schedule(doc,now){
 const d=atTime(doc,now),clock=d.pause||now
 const raw=d.current?d.start+(d.minutes+d.extra)*minute-clock:0
 const late=d.current&&raw<=0?5*(1+Math.floor(-raw/(5*minute))):0
 const remaining=Math.ceil((raw+late*minute+Math.max(0,(d.until||0)-now))/minute)
 return {late,remaining}
}
export function wait(d,i,now){
 return schedule(d,now).remaining+i*d.minutes
}
export function token(d,n){return d.code+'-'+String(n).padStart(2,'0')}
// Calendar day in India, independent of the browser and Worker time zones.
export const istDay=ms=>new Date(ms+330*minute).toISOString().slice(0,10)
export const visitDate=ms=>new Date(ms).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kolkata'})

// Old tokens were unique for the lifetime of a doctor. Keep that namespace
// separate from new visit UUIDs, including on old message log entries.
export const visitId=p=>p.visitId||'legacy:'+p.token
export const visitRef=p=>p.visitId?{token:p.token,visitId:p.visitId}:{token:p.token}

function issuedToday(d,day){
 if(d.tokenDay)return d.tokenDay===day?d.n:0
 // First write after upgrade: continue today's existing sequence, including
 // closed visits. Older tickets may predate explicit registration timestamps.
 let last=0
 for(const p of [...active(d),...d.past]){
  const issued=p.registeredAt??p.joined??(p.expires?p.expires-1440*minute:p.at)
  if(issued!=null&&istDay(issued)===day){
   const n=Number(p.token.split('-')[1])
   if(Number.isSafeInteger(n))last=Math.max(last,n)
  }
 }
 return last
}

export function nextNumber(d,now){
 let n=issuedToday(d,istDay(now))+1
 const occupied=new Set(active(d).map(p=>p.token))
 while(occupied.has(token(d,n)))n++
 return n
}
export function roomNumber(value){
 return String(value??'').trim().replace(/^(?:room\b\s*(?:no\.?\s*)?)?[:#\s]*/i,'').trim()
}
function floorNumber(value){
 return String(value??'').trim().replace(/^floor\b\s*[:#]?\s*/i,'').replace(/\s+floor$/i,'').trim()
}
export function roomLabel(d){
 const room=roomNumber(d.room),floor=floorNumber(d.floor)
 const level=/^(?:g|gf|ground)$/i.test(floor)?'Ground floor':/^basement$/i.test(floor)?'Basement':'Floor '+floor
 return 'Room # '+room+(floor?' · '+level:'')
}
// The desk supplies only doctors at the selected hospital, in visible order.
export function roomOccupants(docs,details,index=null){
 const key=d=>roomLabel(d).toLowerCase().replace(/\s+/g,' ')
 const location=key(details)
 const name=details.name.trim().toLowerCase()
 if(!name||!roomNumber(details.room)||!floorNumber(details.floor))return []
 if(index!==null&&docs[index]&&key(docs[index])===location)return []
 const matches=docs.filter((d,i)=>i!==index&&!d.archived&&key(d)===location)
 // Leave duplicate registrations to the existing validation error.
 if(matches.some(d=>d.name.trim().toLowerCase()===name&&roomLabel(d).toLowerCase()===roomLabel(details).toLowerCase()))return []
 return matches.map(d=>d.name)
}

export function doctor(name,room,code,minutes=10,lead=10,floor=''){
 return {name,room,floor,code,minutes,lead,q:[],held:[],past:[],current:null,extra:0,n:0,log:[]}
}
function notice(d,p,now,old,status){
 if(!p.opt)return
 const i=d.q.indexOf(p), w=wait(d,i,now)
 const info=status||('Position '+(i+1)+(old&&old!==i+1?' (was '+old+')':'')+'. '+(d.until?'Doctor on break until '+time(d.until)+' IST. Approx. '+w+' min wait.':d.pause?'Queue paused. Wait for an update.':'Approx. '+w+' min. Turn around '+time(now+w*minute)+'. '+(w>d.lead?'Arrive by '+time(now+(w-d.lead)*minute):'Please check in now.')))
 d.log.unshift({id:crypto.randomUUID(),at:now,visitId:visitId(p),token:p.token,info,state:'Preview'})
 d.log.length=Math.min(300,d.log.length)
}
export function sample(now){
 const docs=[doctor('Dr. Ananya Rao','Room 101','A'),doctor('Dr. Vikram Shah','Room 102','B',15)]
 for(const d of docs){
 const names=d.code==='A'?['Arjun Reddy','Priya Sharma','Mohammed Ali','Sneha Patel','Ravi Kumar','Kavya Rao','Vijay Singh','Divya Nair','Rahul Das','Anjali Roy','Naveen Babu']:['Meera Das','Ajay Rao','Kiran Shah']
 d.tokenDay=istDay(now)
 d.q=names.map((name,i)=>({name,phone:'',opt:i!==3,token:token(d,++d.n),here:i<3}))
 d.current=d.q.shift();d.start=now-3*minute
 d.q.slice().reverse().forEach(p=>notice(d,p,d.start,d.q.indexOf(p)+2))
 }
 return {docs,demo:true}
}
function doctorCode(i){
 let code=''
 for(let n=i+1;n>0;n=Math.floor((n-1)/26))code=String.fromCharCode(65+(n-1)%26)+code
 return code
}
export function change(s,b,now){
 const a=b.action
 const d=a==='doctor'?null:(s.docs[b.doc]=atTime(s.docs[b.doc],now))
 const check=(v,m)=>{if(!v)throw Error(m)}
 if(a==='links'){
 if(s.joinKey){delete s.joinKey;delete s.tvKey}
 else{s.joinKey=ticket(now,s.hospitalId).key;s.tvKey=ticket(now,s.hospitalId).key}
 return
 }
 if(a==='clear'){delete s.joinKey;delete s.tvKey;check(s.demo,'Already cleared');s.demo=false;s.docs=[];return}
 const clean=x=>String(x||'').trim().slice(0,50)
 if(a==='doctor'||a==='settings'){
 const m=+b.minutes,l=+b.lead,name=clean(b.name),room=roomNumber(clean(b.room)),floor=floorNumber(b.floor)
 check(typeof b.floor==='string'&&floor&&floor.length<=24,'Enter the floor, for example 1 or Ground.')
 check(room,'Enter the room number.')
 check(name&&room&&Number.isInteger(m)&&m>=1&&m<=180&&Number.isInteger(l)&&l>=0&&l<=120,'Check doctor details')
 const mobile=String(b.mobile??d?.mobile??'').trim().replace(/[ +()-]/g,'').replace(/^91(?=\d{10}$)/,'')
 check(!mobile||/^[6-9]\d{9}$/.test(mobile),'Enter a valid 10-digit doctor mobile number')
 check(!s.docs.some(x=>x!==d&&!x.archived&&x.name.toLowerCase()===name.toLowerCase()&&roomLabel(x).toLowerCase()===roomLabel({room,floor}).toLowerCase()),'This doctor is already registered in this room.')
 if(a==='doctor'){
 check(s.docs.filter(x=>!x.archived).length<(b.allowedDoctors??26),'Doctor limit reached. Contact the platform owner.')
 s.docs.push({...doctor(name,room,doctorCode(s.docs.length),m,l,floor),mobile});return
 }
 Object.assign(d,{name,room,floor,minutes:m,lead:l,mobile})
 }
 if(a==='archive'){
 check(active(d).length===0,'Finish all active, waiting and held visits before removing this doctor.')
 d.archived=now
 return
 }
 const old=d.q.slice()
 const p=active(d).find(x=>x.token===b.token&&(b.visitId===undefined||visitId(x)===b.visitId))
 if(p&&b.visitId===undefined&&d.past.some(x=>x.token===p.token)){
  throw Error('This token has been reused. Reload the page and select the visit again.')
 }
 const remove=()=>{check(p&&p!==d.current,'Patient is no longer waiting');d.q=d.q.filter(x=>x!==p);d.held=d.held.filter(x=>x!==p)}
 if(a==='recall'){
 check(!d.pause&&d.current&&d.current===p,'Check the current patient and resume the queue first.')
 check(!d.current.recalledAt||now-d.current.recalledAt>=10000,'Please wait 10 seconds between calls.')
 d.current.callId=crypto.randomUUID()
 d.current.recalledAt=now
 d.current.recalls=(d.current.recalls||0)+1
 return
 }
 if(a==='add'){
 const name=clean(b.name),phone=clean(b.phone).replace(/[ +()-]/g,'').replace(/^91(?=\d{10}$)/,'')
 check(name&&(!phone||/^[6-9]\d{9}$/.test(phone))&&(!b.opt||phone),'Enter a name and a valid Indian mobile for WhatsApp')
 check(![...d.q,...d.held,d.current].some(x=>x&&x.phone===phone&&x.name.toLowerCase()===name.toLowerCase()),'Patient already registered')
 check(d.q.length<100,'Queue full')
 const day=istDay(now)
 check(!d.tokenDay||day>=d.tokenDay,'Registration date changed. Refresh the queue.')
 d.n=nextNumber(d,now)
 d.tokenDay=day
 d.q.push({...ticket(now,s.hospitalId),visitId:crypto.randomUUID(),registeredAt:now,...(b.self?{joined:now}:{}),name,phone,opt:!!b.opt,consentAt:b.opt?now:null,here:!!b.here,token:token(d,d.n)})
 }else if(a==='next'||a==='finish'){
 check(!d.pause,'Resume first')
 if(a==='next'){check(d.q.length,'Nobody waiting');d.q[0].here=true}
 if(d.current)d.past.unshift({...d.current,status:'Completed',at:now})
 d.current=a==='next'?d.q.shift():null;d.start=now;d.startedAt=now;d.extra=0
 if(d.current)d.current.callId=crypto.randomUUID()
 if(d.current)notice(d,d.current,now,0,'Your turn now. Please go to reception.')
 }else if(a==='pause'){check(!d.pause,'Already paused');d.pause=now}
 else if(a==='resume'){check(d.pause,'The queue has already resumed');resume(d,now)}
 else if(a==='break'){
 check(!d.pause&&breaks.includes(b.duration),'Choose an available break duration')
 d.pause=now;d.until=now+b.duration*minute
 }
 else if(a==='delay'){check(d.current&&!d.pause,'No active visit');d.extra+=schedule(d,now).late+5}
 else if(a==='late'){
 check(old.includes(p)&&lateOptions.includes(b.duration),'This visit cannot be delayed')
 remove();p.here=false;p.expected=now+b.duration*minute;d.held.push(p)
 notice(d,p,now,0,'On hold. Expected at '+time(p.expected)+' IST. Check in to rejoin at the back.')
 }
 else if(a==='hold'){check(old.includes(p),'Patient is no longer waiting');remove();d.held.push(p);notice(d,p,now,0,'On hold. Contact reception to rejoin.')}
 else if(a==='return'){check(d.held.includes(p),'Already in queue');remove();if(p.expected)p.here=true;delete p.expected;d.q.push(p)}
 else if(a==='cancel'){remove();d.past.unshift({...p,status:'Cancelled',at:now});notice(d,p,now,0,'Queue entry cancelled. Contact reception with questions.')}
 else if(a==='ticket'){check(p,'Missing patient');if(!p.key||p.expires<=now)Object.assign(p,ticket(now,s.hospitalId));return}
 else if(a==='here'){check(old.includes(p),'Patient is no longer waiting');p.here=!p.here;return}
 else if(a==='stop'){check(p,'Missing patient');p.opt=false;return}
 else if(a==='update'){check(old.includes(p),'Patient is no longer waiting');notice(d,p,now);return}
 else if(a==='reset'){
  check(!d.current&&!d.q.length&&!d.held.length,'Finish active entries first')
  if(!d.tokenDay){d.n=issuedToday(d,istDay(now));d.tokenDay=istDay(now)}
  d.log=[];d.past=[];return
 }
 else check(a==='settings','Invalid action')
 d.q.forEach((x,i)=>{const prev=old.indexOf(x);if(i!==prev||['finish','pause','resume','break','delay','settings'].includes(a))notice(d,x,now,prev+1)})
}
function ticket(now,hospitalId){return {key:(hospitalId>2?hospitalId+'.':'')+crypto.randomUUID(),expires:now+24*60*minute}}
export function active(d){return [...d.q,...d.held,...(d.current?[d.current]:[])]}
export function status(d,p,now){
 d=atTime(d,now)
 const i=d.q.indexOf(p),current=d.current===p
 const state=!current&&i<0?'held':d.until?'break':d.pause?'paused':current?'called':'waiting'
 const minutes=state==='waiting'||(state==='break'&&!current)?wait(d,i,now):null
 return {state,current,callId:current?p.callId:null,calledAt:current?(p.recalledAt||d.startedAt||d.start):null,recalls:p.recalls||0,expected:p.expected||null,until:state==='break'?d.until:null,late:state==='waiting'&&!!schedule(d,now).late,token:p.token,doctor:d.name,room:roomLabel(d),position:i<0?null:i+1,minutes,here:p.here,
 turn:minutes===null?null:now+minutes*minute,arrival:minutes===null?null:now+Math.max(0,minutes-d.lead)*minute,now}
}
export function summary(x){
 if(x.state==='called')return 'Your turn. Please go to '+x.room+'.'
 if(x.expected)return 'Expected at '+time(x.expected)+' IST. Others can go ahead. Tap “I’ve arrived” to rejoin at the back.'
 if(x.state==='held')return 'On hold. Please contact reception to rejoin.'
 if(x.state==='paused')return 'Queue paused. Wait for a new estimate.'
 if(x.state==='break'&&!x.position)return 'Doctor on break until '+time(x.until)+' IST. Your visit is still active.'
 return (x.until?'Doctor on break until '+time(x.until)+' IST. ':x.late?'Consultation running longer. ':'')+'Position '+x.position+' · About '+x.minutes+' min. '+(x.here?'Stay near reception.':x.arrival===x.now?'Please check in now.':'Arrive by '+time(x.arrival)+' IST.')
}

export function visitAction(s,key,action,duration,now){
 for(const [doc,d] of s.docs.entries()){
 const p=[...d.q,...d.held].find(p=>p.key===key&&p.expires>now)
 if(!p)continue
 if(action==='arrive'&&p.expected&&d.held.includes(p))return {doc,...visitRef(p),action:'return'}
 if(action==='late'&&d.q.includes(p)&&lateOptions.includes(duration))return {doc,...visitRef(p),action,duration}
 if(action==='cancel')return {doc,...visitRef(p),action}
 }
 return null
}
