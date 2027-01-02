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
import {registry,edit} from './app/registry.js'
import {syncStaff,markPending,syncStatus} from './app/staff-sync.js'
import {team} from './app/api/team.js'
const owner='owner@example.invalid',manager='manager@example.invalid',staff='reception@example.invalid'
const env={DB,STAFF_EMAIL:owner,CF_ACCOUNT_ID:'a'.repeat(32),CF_STAFF_GROUP_ID:crypto.randomUUID(),CF_STAFF_TOKEN:crypto.randomUUID()}
const rule=email=>({email:{email}})
let group={name:'QSaathi Staff',id:env.CF_STAFF_GROUP_ID,is_default:false,include:[rule(owner)],require:[],exclude:[]}
let calls=0
globalThis.fetch=async(url,opts)=>{
 calls++
 assert.equal(url,'https://api.cloudflare.com/client/v4/accounts/'+env.CF_ACCOUNT_ID+'/access/groups/'+group.id)
 assert.equal(opts.redirect,'manual')
 assert.equal(opts.headers.Authorization,'Bearer '+env.CF_STAFF_TOKEN)
 if(opts.method==='PUT')group={...group,...JSON.parse(opts.body)}
 return Response.json({success:true,result:group})
}
let r=await registry(DB)
const save=()=>{
 markPending(r,env)
 assert.equal(sql.prepare('UPDATE registry SET data=?,rev=rev+1 WHERE rev=?').run(JSON.stringify(r),r.rev).changes,1)
 r.rev++
}
for(const name of ['One','Two'])edit(r,{action:'create',name,managerEmail:manager,phone:'9000000000',limit:1},Date.now(),null,owner)
save()
assert.equal(syncStatus(await syncStaff({...env,CF_STAFF_TOKEN:''}),{...env,CF_STAFF_TOKEN:''}),'manual')
assert.equal(calls,0)
r=await syncStaff(env)
assert.equal(syncStatus(r,env),'synced')
assert.deepEqual(group.include,[rule(manager),rule(owner)])
await syncStaff(env)
assert.equal(calls,2)
sql.prepare("INSERT INTO desk VALUES(3,0,'{}')").run()
const grant=async email=>team(DB,r,r.hospitals[1],{rev:0,docs:[]},r.hospitals[1].members[0],{operation:'grant',hospitalId:3,deskRev:0,directoryRev:r.rev,role:'Reception',email},owner,env)
assert.equal((await grant('*@example.invalid')).status,400)
const response=await (await grant(staff)).json()
assert.equal(response.emailSync,'synced')
assert.deepEqual(group.include,[rule(manager),rule(owner),rule(staff)])
assert(!JSON.stringify(response).includes(owner))
r=await registry(DB)
r.hospitals[1].enabled=false
save()
r=await syncStaff(env)
assert.deepEqual(group.include,[rule(manager),rule(owner)])
r.hospitals[2].members=[]
save()
const mock=globalThis.fetch
globalThis.fetch=async()=>{throw Error(env.CF_STAFF_TOKEN)}
r=await syncStaff(env)
assert.equal(r.staffSync.status,'failed')
assert(!JSON.stringify(r).includes(env.CF_STAFF_TOKEN))
globalThis.fetch=mock
r=await syncStaff(env)
assert.deepEqual(group.include,[rule(owner)])
group.is_default=true
r=await syncStaff(env,true)
assert.equal(r.staffSync.status,'failed')
group.is_default=false
globalThis.fetch=async(...args)=>{
 r=await registry(DB)
 r.hospitals[1].enabled=true
 save()
 assert.equal((await syncStaff(env)).staffSync.status,'pending')
 return mock(...args)
}
r=await syncStaff(env)
assert.equal(r.staffSync.status,'pending')
globalThis.fetch=mock
r=await syncStaff(env)
assert.deepEqual(group.include,[rule(manager),rule(owner),rule(staff)])
console.log('Access group backfill, grants, shared addresses, disable, retry and concurrent updates passed')
delete group.is_default
delete group.require
delete group.exclude
assert.equal((await syncStaff(env,true)).staffSync.status,'synced')
globalThis.fetch=async()=>new Response('Private details',{status:403})
assert.equal((await syncStaff(env,true)).staffSync.issue,'Read returned HTTP 403')
globalThis.fetch=mock
