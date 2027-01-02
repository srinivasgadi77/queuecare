import assert from 'node:assert/strict'
import {directory} from './app/admin/directory.js'
import {change,doctor} from './app/model.js'
const now=Date.UTC(2026,4,1,19,30)
const hospitals=[{id:1,name:'Demo'},{id:3,name:'North'},{id:4,name:'South'}]
const a=doctor('Dr One','101','A'),b=doctor('Dr Two','203','A')
const p={name:'Test Patient',phone:'9876500000',key:'private',token:'A-01',at:now-86400000,status:'Completed'}
a.past.push(p,{...p,name:'Another',token:'A-02'},{...p,phone:'',token:'A-03'},{...p,phone:'',token:'A-04'})
b.q.push({name:' TEST   Patient ',phone:p.phone,token:'A-01',registeredAt:now})
const view=(filters={})=>directory([
 {id:1,data:JSON.stringify({demo:true,docs:[a]})},{id:2,data:'reserved'},
 {id:3,data:JSON.stringify({docs:[a]})},{id:4,data:JSON.stringify({docs:[b]})}
],hospitals,filters,now)
assert.equal(view().patients,4)
assert.equal(view().visits,5)
assert.equal(view().returning,1)
assert.equal(view({view:'returning'}).rows[0].history.length,2)
assert.equal(view({search:'+91 98765 00000'}).patients,2)
assert.equal(view({search:'dr two'}).patients,1)
assert.equal(view({hospital:'3'}).returning,0)
assert.equal(view({doctor:'3-A'}).visits,4)
assert.equal(view({date:'2026-05-02'}).visits,1)
assert.equal(view({date:'2026-05-01'}).visits,4)
assert.equal(view({view:'doctors'}).total,2)
assert(!JSON.stringify(view()).includes('private'))
for(let i=5;i<=20;i++)a.past.push({...p,phone:'',token:'A-'+i})
assert.equal(view().rows.length,12)
assert.equal(view({page:10}).rows.length,8)
a.floor='1'
const s={docs:[a,doctor('Second','405','B')]}
assert.throws(()=>change(s,{doc:1,action:'settings',name:'Dr One',room:'101',minutes:10,lead:5,floor:'1'},now),/confirm that the doctors/)
a.held.push({token:'A-99'})
for(const action of ['hold','here','update'])assert.throws(()=>change(s,{doc:0,action,token:'A-99'},now),/waiting/)
assert.equal(a.held.length,1)
console.log('Cross-hospital grouping, filters, IST dates, pagination and stale actions passed')
