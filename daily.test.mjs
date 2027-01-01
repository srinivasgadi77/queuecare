import assert from 'node:assert/strict'
import {change,doctor,istDay,nextNumber,visitDate,visitId,visitRef,visitAction,active,sample} from './app/model.js'
import {directory} from './app/admin/directory.js'

const midnight=Date.parse('2026-12-31T18:30:00Z'),before=midnight-1,day=86400000
assert.equal(istDay(before),'2026-12-31')
assert.equal(istDay(midnight),'2027-01-01')
assert.match(visitDate(midnight),/2027/)
const clinic=id=>({hospitalId:id,docs:[doctor('Dr One','101','A'),doctor('Dr Two','102','B')]})
const state=clinic(3),other=clinic(4)
let serial=0
function add(s,now,doc=0){
 const d=s.docs[doc],n=nextNumber(d,now)
 change(s,{doc,action:'add',name:'Person '+(++serial)},now)
 assert.equal(n,d.n)
 return d.q.at(-1)
}
function act(s,now,action,p,doc=0){
 change(s,{doc,action,...(p?visitRef(p):{})},now)
}
const d=state.docs[0]
const first=add(state,before)
act(state,before,'next')
const held=add(state,before)
act(state,before,'hold',held)
const waiting=add(state,before)
const prior=[first,held,waiting].map(p=>[p.key,p.expires,p.token])
assert.equal(add(state,before,1).token,'B-01')
assert.equal(add(state,midnight,1).token,'B-02')
assert.equal(add(other,midnight).token,'A-01')
assert.equal(nextNumber(d,midnight),4)
const fourth=add(state,midnight)
assert.equal(fourth.token,'A-04')
assert.deepEqual([d.current,d.held[0],d.q[0]].map(p=>[p.key,p.expires,p.token]),prior)
act(state,midnight,'cancel',fourth)
act(state,midnight,'finish')
assert.equal(add(state,midnight).token,'A-05')
assert.equal(nextNumber(d,midnight+day),1)
assert.equal(d.n,5)
assert.throws(()=>add(state,before),/date changed/)
assert.equal(new Set(active(d).map(p=>p.token)).size,active(d).length)

// The new day may reuse a closed token without merging visits or their messages.
const s=clinic(5),doc=s.docs[0]
const yesterday=add(s,before)
act(s,before,'cancel',yesterday)
const today=add(s,midnight)
assert.equal(yesterday.token,today.token)
assert.notEqual(visitId(yesterday),visitId(today))
assert.notEqual(today.key,today.visitId)
assert.throws(()=>act(s,midnight,'cancel',yesterday),/no longer waiting/)
assert.throws(()=>change(s,{doc:0,action:'hold',token:today.token},midnight),/reused/)
assert.equal(visitAction(s,yesterday.key,'cancel',null,midnight),null)
assert.equal(visitAction(s,today.key,'cancel',null,midnight).visitId,today.visitId)
const people=directory([{id:5,data:JSON.stringify(s),rev:2}],[{id:5,name:'Test'}],{},midnight)
assert.equal(people.patients,2)
assert.equal(new Set(people.rows.map(p=>p.ref.visitId)).size,2)
act(s,midnight,'cancel',today)
act(s,midnight,'reset')
assert.equal(add(s,midnight).token,'A-02')
assert.equal(add(s,midnight+day*4).token,'A-01')

// Upgrade old desks without rewriting history, QR keys or existing logs.
const old=clinic(6),legacy=old.docs[0]
legacy.n=87
legacy.past.push({token:'A-87',registeredAt:before,at:before,status:'Cancelled'})
assert.equal(nextNumber(legacy,before),88)
assert.equal(nextNumber(legacy,midnight),1)
assert.equal(visitId({token:'A-87'}),visitId(legacy.past[0]))
act(old,before,'reset')
assert.equal(add(old,before).token,'A-88')
assert.equal(add(old,midnight).token,'A-01')
const demo=sample(before)
assert.equal(nextNumber(demo.docs[0],before),12)
console.log('IST midnight, independent desks, active collisions, cancelled numbers, history and legacy upgrade passed')
