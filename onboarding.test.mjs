import {DatabaseSync} from 'node:sqlite'
import {readFileSync,readdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
const sql=new DatabaseSync(':memory:')
for(const f of readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())sql.exec(readFileSync('drizzle/'+f,'utf8'))
const DB={prepare(q){
 const st=sql.prepare(q)
 let args=[]
 return {bind(...a){args=a;return this},first(k){const row=st.get(...args);return k?row?.[k]:row},all(){return {results:st.all(...args)}},run(){return {meta:st.run(...args)}}}
}}
const buildRoutes=sites=>build({define:{__QSAATHI_SITES__:String(sites)},stdin:{contents:"export * as lobby from './app/lobby/route.js'; export * as track from './app/track/route.js';export * as admin from './app/admin/api/route.js';export * as desk from './app/api/route.js'",resolveDir:process.cwd()},platform:'node',format:'esm',bundle:true,write:false,plugins:[{name:'test-db',setup(b){
 b.onResolve({filter:/^@block65/},()=>({path:'push',namespace:'fake'}))
 b.onLoad({filter:/.*/,namespace:'fake'},()=>({contents:'export function buildPushPayload({data,options}){return {body:data,urgency:options.urgency}}'}))
 b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'mock',namespace:'test'}));b.onLoad({filter:/.*/,namespace:'test'},()=>({contents:'export const env=globalThis.testEnv'}))}}]})
const bundle=await buildRoutes(true)
globalThis.testEnv={DB,STAFF_EMAIL:'owner@example.invalid'}
const {admin,desk,track,lobby}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'))
async function call(route,user,body,expected=200){
 const method=body?'POST':'GET'
 const req=new Request('https://example.invalid/'+(route===desk?'api?hospital=3':'admin/api'),{method,headers:{'x-queue':route===lobby?'lobby':route===track?'ticket':route===desk?'desk':'owner','oai-authenticated-user-id':user,'oai-authenticated-user-email':user+'@example.invalid'},body:body?JSON.stringify(body):undefined})
 const r=await route[method](req)
 const out=await r.json()
 assert.equal(r.status,expected,JSON.stringify(out.error||'unexpected response'))
 return out
}
const record={name:'Sample',phone:'+91 90000 00000',limit:1}
let r=await call(admin,'owner',{action:'create',rev:0,...record})
assert.equal(r.hospitals[1].doctors.length,0)
assert.equal(r.hospitals[1].phone,'9000000000')
for(const role of ['Manager','Reception'])r=await call(admin,'owner',{action:'grant',id:3,email:role.toLowerCase()+'@example.invalid',role,rev:r.rev})
await call(admin,'reception',null,403)
await call(admin,'reception',{action:'edit',id:3,rev:r.rev,...record},403)
const doc={hospitalId:3,doc:0,name:'Dr Test',minutes:15,room:'101',floor:'1',lead:10}
await call(desk,'reception',{...doc,action:'doctor',floor:' ',rev:0},400)
await call(desk,'reception',{...doc,action:'doctor',room:' ',rev:0},400)
let s=await call(desk,'reception',{...doc,action:'doctor',rev:0})
assert.equal(s.docs.length,1)
assert.equal(s.docs[0].minutes,15)
for(const action of ['settings','archive','clear','reset'])await call(desk,'reception',{...doc,rev:s.rev,action},403)
await call(desk,'reception',{...doc,action:'doctor',rev:s.rev,name:'Extra',allowedDoctors:99},400)
s=await call(desk,'manager',{...doc,action:'settings',rev:s.rev,minutes:20,floor:'Ground'})
assert.equal(s.docs[0].minutes,20)
assert.equal(s.docs[0].floor,'Ground')
s=await call(desk,'manager',{...doc,action:'archive',rev:s.rev})
assert.equal(s.docs.length,0)
s=await call(desk,'reception',{...doc,action:'doctor',rev:s.rev,name:'Replacement'})
assert.equal(s.docs[0].code,'B')
s=await call(desk,'reception',{hospitalId:3,doc:0,action:'add',name:'Example patient',rev:s.rev})
assert.equal(s.docs[0].q.length,1)
await call(desk,'manager',{...doc,action:'archive',rev:s.rev},400)
console.log('Onboarding, permission, capacity, archive and queue integration checks passed')
const key=s.docs[0].q[0].key
const visit=()=>call(track,'',{key,action:'status'})
const v=await visit()
assert.equal(v.patientName,'Example patient')
assert.equal(v.hospital,'Sample')
assert.equal(v.room,'Room # 101 · Floor 1')
assert.equal(s.hospital,v.hospital)
assert.ok(!('phone' in v || 'members' in v || 'name' in v))
await call(track,'',{key:crypto.randomUUID(),action:'status'},410)
const {isNext}=await import('./app/reminder.js')
for(const state of ['called','held','paused','break'])assert.equal(isNext({state,position:1,minutes:4}),false)
for(const position of [null,undefined,0,2,3])assert.equal(isNext({state:'waiting',position,minutes:5}),false)
for(const minutes of [20,10,5,3,0])assert.ok(isNext({state:'waiting',position:1,minutes}))
const sub={endpoint:process.env.TEST_ANDROID==='1'?'https://fcm.googleapis.com/fcm/send/fake':'https://web.push.apple.com/fake',keys:{p256dh:'a'.repeat(87),auth:'b'.repeat(22)}}
const pushes=[]
globalThis.fetch=async (url,options)=>{assert.equal(url,sub.endpoint);assert.equal(options.urgency,'high');pushes.push(JSON.parse(options.body));return new Response('ok')}
await call(track,'',{action:'enable',key,sub})
assert.equal((await call(track,'',{action:'test',key,sub:{...sub,endpoint:sub.endpoint+'wrong'}})).reason,'expired')
const startTest=Date.now()
assert.ok((await call(track,'',{action:'test',key,sub,duration:8})).ok)
assert.ok(Date.now()-startTest>=7900)
assert.equal((await call(track,'',{action:'test',key,sub})).reason,'wait')
assert.equal(pushes.length,1)
assert.ok(pushes.pop().test)
const tick=()=>call(desk,'reception',{hospitalId:3,action:'reminders'})
await call(desk,'reception',{hospitalId:1,action:'reminders'},403)
const row=JSON.parse(sql.prepare('SELECT data FROM desk WHERE id=3').get().data)
const d=row.docs[1],now=Date.now()
d.current={token:'B-00'}
d.minutes=3
d.start=now-60000
d.q.unshift({token:"B-01-other",name:"Earlier patient"})
const save=()=>sql.prepare('UPDATE desk SET data=?,rev=rev+1 WHERE id=3').run(JSON.stringify(row))
save()
assert.equal((await visit()).minutes,5)
assert.equal((await visit()).position,2)
await tick()
assert.equal(pushes.length,0)
d.q.shift()
d.minutes=16
d.pause=now
d.until=now+60000
save()
await tick()
assert.equal(pushes.length,0)
d.pause=d.until=0
save()
assert.equal((await visit()).minutes,15)
assert.equal((await visit()).position,1)
await Promise.all([tick(),tick()])
await tick()
assert.equal(pushes.length,1)
assert.ok(pushes[0].reminder)
assert.match(pushes[0].body,/next in line/)
console.log('Hospital identity and next-in-line reminder integration checks passed')
s=await call(desk,'manager')
await call(desk,'manager',{hospitalId:3,doc:0,action:'next',rev:s.rev})
assert.equal(pushes.length,2)
assert.equal(pushes[1].called,true)
assert.ok(!JSON.stringify(pushes).includes(v.patientName))
assert.match(pushes[1].body,/Room # 101 · Floor 1/)
assert.equal((await visit()).state,'called')
console.log('Call notification after reminder passed')
const extra={action:'create',...record,name:'Second',supervisor:'Test Manager',managerEmail:'  MANAGER2@example.invalid ',rev:r.rev}
await call(admin,'owner',{...extra,managerEmail:'owner@example.invalid'},400)
await call(admin,'owner',{...extra,managerEmail:'invalid'},400)
r=await call(admin,'owner',extra)
const second=r.hospitals.at(-1)
assert.equal(second.members.length,1)
assert.equal(second.members[0].displayName,'Test Manager')
assert.equal(second.members[0].email,'manager2@example.invalid')
async function roleAt(user,hospital){
 const headers={'oai-authenticated-user-id':user,'oai-authenticated-user-email':user+'@example.invalid'}
 const result=await desk.GET(new Request('https://example.invalid/api?hospital='+hospital,{headers}))
 return result.ok?(await result.json()).role:result.status
}
assert.equal(await roleAt('manager2',second.id),'Manager')
assert.equal(await roleAt('manager2',3),403)
assert.equal(await roleAt('reception',second.id),403)
r=await call(admin,'owner',{action:'revoke',id:second.id,email:second.members[0].email,rev:r.rev})
assert.equal(await roleAt('manager2',second.id),403)
console.log('Manager provisioning, wrong hospital and immediate revocation passed')
const manage=async action=>call(desk,'manager',{hospitalId:3,doc:0,action,rev:(await call(desk,'manager')).rev})
await call(desk,'reception',{hospitalId:3,doc:0,action:'links',rev:s.rev},403)
const {joinKey,tvKey}=await manage('links')
const board=()=>call(lobby,'',{key:tvKey,action:'tv'})
const patient={key:joinKey,action:'register',code:'B',phone:'9000000001',name:'Fictional visitor'}
await call(lobby,'',{...patient,key:tvKey},404)
await call(lobby,'',{...patient,code:'A'},400)
const previous=await board()
assert.equal((await call(lobby,'',{key:joinKey,action:'join'})).hospital,'Sample')
const token=await call(lobby,'',patient)
await call(lobby,'',patient,409)
const after=await board()
assert.equal(after.docs[0].next,'B-02')
assert.equal(after.docs.length,1)
for(const record of [after,await call(lobby,'',{key:joinKey,action:'join'})]){
 for(const secret of [token.key,key,patient.name,patient.phone,v.patientName,tvKey,joinKey])assert(!JSON.stringify(record).includes(secret))
}
const {calls,speech}=await import('./app/announcer.js')
assert.equal(calls(previous.docs,after.docs).length,0)
const rate=(rating,n=200)=>call(track,'',{action:'feedback',key,sub:{rating,comment:'Great reception'}},n)
await rate(5,409)
let failed=false
globalThis.fetch=async(url,opts)=>{
 const payload=JSON.parse(opts.body)
 if(payload.called&&!failed){failed=true;return new Response('error',{status:503})}
 pushes.push(payload);return new Response('ok')
}
await call(track,'',{action:'enable',key:token.key,sub})
await manage('next')
assert(failed)
assert.match(pushes.at(-1).body,/rate/)
await tick();await tick()
assert.equal(pushes.filter(p=>p.key===token.key&&p.called).length,1)
const readActive=()=>call(track,'',{key:token.key,action:'status'})
const sendReceipt=(id,phase,code=200)=>call(track,'',{key:token.key,action:'receipt',sub:{id,phase}},code)
const first=(await readActive()).callId
assert(first)
const delivery=async user=>(await call(desk,user)).docs[0].current.delivery
assert.equal(await delivery('reception'),'pending')
await sendReceipt(first,'received')
assert.equal(await delivery('reception'),'received')
await sendReceipt(first,'blocked')
assert.equal(await delivery('reception'),'blocked')
await sendReceipt(first,'playing')
await sendReceipt(first,'received')
assert.equal(await delivery('reception'),'playing')
const current=await board()
assert.equal(calls(after.docs,current.docs).length,1)
assert.equal(calls(current.docs,current.docs).length,0)
assert.match(speech(current.docs[0],'te'),/టోకెన్/)
assert.match(speech(current.docs[0],'en'),/room 1 0 1/)
assert((await visit()).completed)
assert.equal((await visit()).hospital,"Sample")
await rate(6,400)
assert((await rate(5)).submitted)
await rate(1)
assert.equal((await call(desk,'manager')).docs[0].past[0].feedback.rating,5)
assert(!JSON.stringify(await call(desk,'reception')).includes('Great reception'))
const staffCall=async(user,token,expected=200)=>call(desk,user,{hospitalId:3,doc:0,action:'recall',token,rev:(await call(desk,user)).rev},expected)
const activeBefore=(await call(desk,'manager')).docs[0]
await staffCall('reception','B-01',400)
await manage('pause')
await staffCall('reception','B-02',400)
await manage('resume')
const readyBefore=(await call(desk,'manager')).docs[0]
const repeated=(await staffCall('reception','B-02')).docs[0]
const secondCall=(await readActive()).callId
assert.notEqual(secondCall,first)
assert.equal(repeated.current.delivery,'pending')
await sendReceipt(first,'playing',409)
await sendReceipt(secondCall,'muted')
assert.equal(await delivery('reception'),'muted')
assert.equal(repeated.start,readyBefore.start)
assert.equal(repeated.current.token,activeBefore.current.token)
assert.deepEqual(repeated.q,activeBefore.q)
assert.deepEqual((await call(desk,'manager')).docs[0].past,activeBefore.past)
assert.equal(calls(current.docs,(await board()).docs).length,1)
assert.equal((await call(track,'',{key:token.key,action:'status'})).recalls,1)
await staffCall('reception','B-02',400)
await tick()
assert.equal(pushes.filter(p=>p.key===token.key&&p.called).length,2)
r=await call(admin,'owner',{action:'grant',id:3,email:'doctor@example.invalid',role:'Doctor',doc:1,rev:r.rev})
sql.exec("UPDATE desk SET data=json_set(data,'$.docs[1].current.recalledAt',1) WHERE id=3")
const doctorResult=await staffCall('doctor','B-02')
assert(doctorResult.docs[0].current.recalledAt>1)
assert.equal(doctorResult.docs[0].current.delivery,'pending')
await sendReceipt((await readActive()).callId,'playing')
assert.equal(await delivery('doctor'),'playing')
console.log('Call delivery, playback confirmation, muted state and stale receipt tests passed')
assert(!doctorResult.docs[0].current.key)
assert.equal(pushes.filter(p=>p.key===token.key&&p.called).length,3)
console.log('Reception and doctor voice recalls, stale tokens, cooldown, TV and phone alerts passed')
await manage('links')
await call(lobby,'',patient,404)
await call(lobby,'',{key:tvKey,action:'tv'},404)
await manage('finish')
assert((await call(track,'',{action:'status',key:token.key})).completed)
console.log('Registration, TV privacy, bilingual calls, retries, feedback and revocation passed')

// Exercise the real owner route with the same in-memory D1 database as the desk.
const contacts=(filter={})=>call(admin,'owner',{action:'contacts',...filter})
for(const role of ['manager','reception','doctor','anonymous']){
 await call(admin,role,{action:'contacts'},403)
 await call(admin,role,{action:'reveal'},403)
}
const editProfile=async(mobile,status=200)=>{
 const latest=await call(desk,'manager')
 return call(desk,'manager',{...doc,action:'settings',name:'Replacement',rev:latest.rev,mobile},status)
}
await editProfile('123',400)
const updated=await editProfile('+91 98765 43210')
assert.equal(updated.docs[0].mobile,'9876543210')
for(const role of ['reception','doctor'])assert(!JSON.stringify(await call(desk,role)).includes('9876543210'))
const roster=await contacts({view:'doctors',search:'98765 43210'})
assert.equal(roster.rows.length,1)
assert.equal(roster.rows[0].masked,'•••••• 3210')
assert(!JSON.stringify(roster).includes('9876543210'))
const revealPhone=(ref,n=200)=>call(admin,'owner',{action:'reveal',ref},n)
assert.equal((await revealPhone(roster.rows[0].ref)).phone,'9876543210')
await revealPhone({...roster.rows[0].ref,rev:-1},409)
await revealPhone({...roster.rows[0].ref,hospital:2},404)
const listed=await contacts({hospital:'3'})
assert(listed.visits>=2)
assert(!JSON.stringify(listed).includes('Great reception'))
assert(!JSON.stringify(listed).includes(key))
const person=listed.rows.find(x=>x.masked)
assert(person)
const direct=await revealPhone(person.ref)
assert.equal(direct.phone.slice(-4),person.masked.slice(-4))
assert(!JSON.stringify(listed).includes(direct.phone))
const audit=(await call(admin,'owner')).events[0]
assert.match(audit.action,/Viewed patient mobile/)
assert(!JSON.stringify(audit).includes(direct.phone))
assert.equal((await contacts({hospital:'3',doctor:'4-A'})).total,0)
console.log('Owner-only contacts, masked results, audited reveals and doctor mobile privacy passed')

// Exercise two real registration paths across midnight using only the in-memory DB.
// Keep the first QR valid for feedback when its printed number is issued again.
const realClock=Date.now,previousFetch=globalThis.fetch
try{
 const boundary=(Math.floor((realClock()+19800000)/86400000)+2)*86400000-19800000
 let clock=boundary-30000
 Date.now=()=>clock
 const outbox=[]
 Object.assign(globalThis.testEnv,{WA_TOKEN:'test',WA_ENABLED:'yes',WA_PHONE_ID:'test',WA_VERSION:'test',WA_TEMPLATE:'test',WA_LANGUAGE:'test'})
 globalThis.fetch=async (url,options)=>{
  outbox.push(JSON.parse(options.body).to)
  return Response.json({messages:[{id:'test'}]})
 }
 const shared=await manage('links')
 const register=async(name,phone,rev,expected=200)=>call(desk,'reception',{action:'add',doc:0,hospitalId:3,name,phone,opt:true,rev},expected)
 const beforeDay=await register('Night visit','9000000011',shared.rev)
 const night=beforeDay.docs[0].q[0]
 assert.equal(night.token,'B-01')
 await manage('next')
 const closed=await manage('finish')
 clock=boundary
 const newDay=await register('Day visit','9000000022',closed.rev)
 const morning=newDay.docs[0].q[0]
 assert.equal(morning.token,night.token)
 assert.notEqual(morning.visitId,night.visitId)
 assert.equal(outbox.at(-1),'919000000022')
 assert.equal(newDay.docs[0].log[0].visitId,morning.visitId)
 await register('Stale desk','9000000033',closed.rev,409)
 const self=await call(lobby,'',{...patient,key:shared.joinKey,name:'Walk in',phone:'9000000044'})
 assert.equal((await call(track,'',{action:'status',key:self.key})).token,'B-02')
 const previous=await call(track,'',{action:'feedback',key:night.key,sub:{rating:5,comment:'Night only'}})
 assert(previous.submitted)
 assert.equal((await call(track,'',{action:'status',key:morning.key})).patientName,'Day visit')
 const results=await contacts({hospital:'3'})
 for(const visit of [night,morning]){
  const match=results.rows.find(x=>x.ref.visitId===visit.visitId)
  assert.equal((await revealPhone(match.ref)).phone,visit.phone)
 }
 const fresh=await call(desk,'manager')
 assert.equal(fresh.docs[0].past.find(x=>x.visitId===night.visitId).feedback.comment,'Night only')
 assert(!fresh.docs[0].q[0].feedback)
 const lookup=(visitId,expected)=>call(desk,'reception',{action:'ticket',doc:0,hospitalId:3,rev:fresh.rev,token:morning.token,visitId},expected)
 await lookup(night.visitId,400)
 assert.equal((await lookup(morning.visitId,200)).docs[0].q[0].key,morning.key)
 const consult=await manage('next')
 assert.equal(consult.docs[0].current.visitId,morning.visitId)
 const repeat=await call(desk,'doctor',{action:'recall',doc:0,hospitalId:3,rev:consult.rev,token:morning.token,visitId:morning.visitId})
 assert.equal(repeat.docs[0].current.visitId,morning.visitId)
 assert(!repeat.docs[0].current.key)
 assert.equal(outbox.at(-1),'919000000022')
 console.log('Midnight desk, self-registration, stale writes, private tickets, feedback, contacts, message targeting and doctor recall passed')
}finally{Date.now=realClock;globalThis.fetch=previousFetch}

// Delegated access must remain scoped even when the client submits other IDs or roles.
const staffList={hospitalId:3,action:'team',operation:'list'}
for(const user of ['doctor','reception','manager2'])await call(desk,user,staffList,403)
await call(desk,'manager',{...staffList,hospitalId:second.id},403)
const list=await call(desk,'manager',staffList)
assert(list.members.every(m=>['Doctor','Reception'].includes(m.role)))
assert.deepEqual(list.doctors.map(d=>d.id),[1])
assert(!JSON.stringify(list).includes('manager@example.invalid'))
const manageStaff=(snapshot,fields,expected=200)=>call(desk,'manager',{...staffList,
 directoryRev:snapshot.directoryRev,deskRev:snapshot.deskRev,...fields},expected)
const grant={operation:'grant',role:'Doctor',doc:1,email:'newdoc@example.invalid'}
for(const role of ['Manager','Owner'])await manageStaff(list,{...grant,role},403)
await manageStaff(list,{operation:'revoke',email:'manager@example.invalid'},403)
await manageStaff(list,{...grant,email:'owner@example.invalid'},400)
await manageStaff(list,{...grant,doc:0},400)
await manageStaff(list,{...grant,deskRev:-1},409)
const added=await manageStaff(list,{...grant,id:second.id})
assert.equal(await roleAt('newdoc',3),'Doctor')
assert.equal(await roleAt('newdoc',second.id),403)
await manageStaff(list,grant,409)
await manageStaff(added,grant,400)
await manageStaff(added,{operation:'grant',email:'front@example.invalid',role:'Reception',displayName:'  '},400)
const front=await manageStaff(added,{operation:'grant',email:'front@example.invalid',role:'Reception',displayName:'  రమ్య   దేవి '})
assert.deepEqual((await call(desk,'front')).profile,{name:'రమ్య దేవి',email:'front@example.invalid'})
assert.equal(front.members.find(m=>m.email==='front@example.invalid').displayName,'రమ్య దేవి')
assert.equal((await call(desk,'manager')).profile.email,'manager@example.invalid')
assert(!JSON.stringify(await call(desk,'reception')).includes('రమ్య'))
await manageStaff(front,{operation:'renameStaff',email:'manager@example.invalid',displayName:'Fake'},403)
assert.equal(await roleAt('front',3),'Reception')
const removed=await manageStaff(front,{operation:'revoke',email:grant.email})
await manageStaff(removed,{operation:'revoke',email:'front@example.invalid'})
assert.equal(await roleAt('newdoc',3),403)
assert.equal(await roleAt('front',3),403)
assert.match((await call(admin,'owner')).events[0].action,/by Manager manager@example.invalid/)
console.log('Manager grants, scoped roles, archived doctor IDs, stale writes, audit and revocation passed')

const rename={action:'renameStaff',id:3,email:'manager@example.invalid',displayName:'Test Manager',rev:(await call(admin,'owner')).rev}
await call(admin,'manager',rename,403)
await call(admin,'owner',{...rename,displayName:'a'.repeat(65)},400)
await call(admin,'owner',rename)
assert.deepEqual((await call(desk,'manager')).profile,{name:'Test Manager',email:rename.email})
assert.equal((await call(desk,'reception')).profile.name,'')
assert.equal((await call(desk,'doctor')).profile,undefined)
await call(admin,'owner',rename,409)
const cfBundle=await buildRoutes(false)
const cf=await import('data:text/javascript;base64,'+Buffer.from(cfBundle.outputFiles[0].text).toString('base64'))
Object.assign(globalThis.testEnv,{ACCESS_TEAM:'staging',ACCESS_AUD:'test'})
const alg={name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'}
const keys=await crypto.subtle.generateKey({...alg,modulusLength:2048,publicExponent:new Uint8Array([1,0,1])},true,['verify','sign'])
const keyInfo=await crypto.subtle.exportKey('jwk',keys.publicKey)
const beforeAuth=globalThis.fetch
try{
 globalThis.fetch=async url=>{
  assert.equal(url,'https://staging.cloudflareaccess.com/cdn-cgi/access/certs')
  return Response.json({keys:[{...keyInfo,kid:'test'}]})
 }
 async function independent(route,user,status,body){
  const headers={'oai-authenticated-user-id':'fake','oai-authenticated-user-email':testEnv.STAFF_EMAIL,'x-queue':route===cf.admin?'owner':'desk'}
  if(user){
   const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url')
   const token=encode({kid:'test',alg:'RS256'})+'.'+encode({iss:'https://staging.cloudflareaccess.com',aud:['test'],exp:Math.floor(Date.now()/1000)+60,type:'app',sub:user,email:user+'@example.invalid'})
   headers['Cf-Access-Jwt-Assertion']=token+'.'+Buffer.from(await crypto.subtle.sign(alg,keys.privateKey,Buffer.from(token))).toString('base64url')
  }
  const method=body?'POST':'GET'
  const res=await route[method](new Request('https://example.invalid/?hospital=3',{headers,method,body:JSON.stringify(body)}))
  assert.equal(res.status,status)
  return res.json()
 }
 for(const route of [cf.admin,cf.desk]){
  await independent(route,null,403)
  await independent(route,null,403,staffList)
  await independent(route,'unlisted',403)
 }
 await independent(cf.admin,'owner',200)
 await independent(cf.admin,'manager',403)
 assert.equal((await independent(cf.desk,'manager',200)).role,'Manager')
 await independent(cf.desk,'manager',200,staffList)
 await independent(cf.desk,'reception',403,staffList)
 console.log('Independent admin and staff APIs verified with signed test identities and spoofed headers')
}finally{globalThis.fetch=beforeAuth}

// Same-name profiles may share a room after explicit confirmation. Hospital 3
// already has an archived profile, so visible and stored indices differ.
const directory=await call(admin,'owner')
await call(admin,'owner',{...record,action:'edit',id:3,rev:directory.rev,limit:3})
const baseline=await call(desk,'manager')
const firstDoc=baseline.docs[0]
const sameRoom={...doc,action:'doctor',rev:baseline.rev,name:firstDoc.name,room:firstDoc.room,floor:firstDoc.floor}
await call(desk,'reception',sameRoom,400)
assert.equal((await call(desk,'manager')).rev,baseline.rev)
const pair=await call(desk,'reception',{...sameRoom,confirmRoomSharing:true})
assert.equal(pair.docs.length,2)
assert.notEqual(pair.docs[0].code,pair.docs[1].code)
const moved=await call(desk,'manager',{...sameRoom,action:'settings',doc:1,rev:pair.rev,room:'809'})
const backToShared={...sameRoom,action:'settings',doc:1,rev:moved.rev}
await call(desk,'manager',backToShared,400)
await call(desk,'reception',{...backToShared,confirmRoomSharing:true},403)
const restored=await call(desk,'manager',{...backToShared,confirmRoomSharing:true})
assert.equal(restored.docs[0].room,restored.docs[1].room)
assert.equal(restored.docs[0].floor,restored.docs[1].floor)
assert.equal(restored.docs[0].mobile,firstDoc.mobile)
await call(desk,'manager',{...backToShared,confirmRoomSharing:true},409)
await call(desk,'manager',{...backToShared,minutes:17,rev:restored.rev})
console.log('Confirmed same-name room sharing persisted through reception and manager APIs')
