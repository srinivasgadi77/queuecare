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
const bundle=await build({stdin:{contents:"export * as track from './app/track/route.js';export * as admin from './app/admin/api/route.js';export * as desk from './app/api/route.js'",resolveDir:process.cwd()},platform:'node',format:'esm',bundle:true,write:false,plugins:[{name:'test-db',setup(b){
 b.onResolve({filter:/^@block65/},()=>({path:'push',namespace:'fake'}))
 b.onLoad({filter:/.*/,namespace:'fake'},()=>({contents:'export function buildPushPayload({data,options}){return {body:data,urgency:options.urgency}}'}))
 b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'mock',namespace:'test'}));b.onLoad({filter:/.*/,namespace:'test'},()=>({contents:'export const env=globalThis.testEnv'}))}}]})
globalThis.testEnv={DB,STAFF_EMAIL:'owner@example.invalid'}
const {admin,desk,track}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'))
async function call(route,user,body,expected=200){
 const method=body?'POST':'GET'
 const req=new Request('https://example.invalid/'+(route===desk?'api?hospital=3':'admin/api'),{method,headers:{'x-queue':route===track?'ticket':route===desk?'desk':'owner','oai-authenticated-user-id':user,'oai-authenticated-user-email':user+'@example.invalid'},body:body?JSON.stringify(body):undefined})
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
const extra={action:'create',...record,name:'Second',managerEmail:'  MANAGER2@example.invalid ',rev:r.rev}
await call(admin,'owner',{...extra,managerEmail:'owner@example.invalid'},400)
await call(admin,'owner',{...extra,managerEmail:'invalid'},400)
r=await call(admin,'owner',extra)
const second=r.hospitals.at(-1)
assert.equal(second.members.length,1)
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
