import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {createRequire} from 'node:module'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {roomOccupants} from './app/model.js'

const docs=[
 {name:'Dr Rao',room:'101',floor:'1'},
 {name:'Dr Khan',room:'101',floor:'2'},
 {name:'Dr V',room:'101',floor:'1',archived:true},
 {name:'Dr Jain',room:'B-2',floor:'Ground'}
]
const entry={name:'Dr Shah',room:' Room # 101 ',floor:'Floor 1'}
assert.deepEqual(roomOccupants(docs,entry),['Dr Rao'])
assert.deepEqual(roomOccupants(docs,entry,1),['Dr Rao'])
assert.deepEqual(roomOccupants(docs,{...entry,room:'102'}),[])
assert.deepEqual(roomOccupants(docs,{...entry,floor:'3'}),[])
assert.deepEqual(roomOccupants(docs,{...entry,name:'dr rao'}),['Dr Rao'])
assert.deepEqual(roomOccupants(docs,{...entry,room:'b-2',floor:'GF'}),['Dr Jain'])
assert.deepEqual(roomOccupants([],entry),[])
const shared=[...docs,{...entry,name:'Dr Sen'}]
assert.deepEqual(roomOccupants(shared,entry),['Dr Rao','Dr Sen'])
assert.deepEqual(roomOccupants(shared,docs[0],0),[])

// Drive the actual submit, cancel and confirmation handlers without a live desk.
const bundle=await build({entryPoints:['app/doctor-form.jsx'],bundle:true,platform:'node',format:'cjs',packages:'external',jsx:'automatic',write:false})
const require=createRequire(import.meta.url)
let pending=null
const react={...require('react'),useState:()=>[pending,value=>{pending=value}],useRef:()=>({current:null})}
const mod={exports:{}}
new Function('module','exports','require','FormData','requestAnimationFrame',bundle.outputFiles[0].text)(
 mod,mod.exports,id=>id==='react'?react:require(id),class{constructor(fields){return Object.entries(fields)}},fn=>fn())
for(const index of [null,1])for(const candidate of [entry,{...entry,name:'Dr Rao'}]){
 const writes=[]
 const render=()=>mod.exports.default({docs,index,busy:false,run:async(...args)=>{writes.push(args);return true}}).props.children
 const submit=()=>render()[0].props.onSubmit({preventDefault(){},currentTarget:candidate})
 submit()
 const [form,warning]=render()
 assert(form.props.hidden)
 const html=renderToStaticMarkup(createElement(mod.exports.RoomConfirmation,warning.props))
 for(const value of ['Room # 101 · Floor 1','Dr Rao',candidate.name,'Cancel',index===null?'Confirm and add':'Confirm and update'])assert(html.includes(value))
 warning.props.cancel()
 assert(!render()[0].props.hidden)
 assert.equal(writes.length,0)
 submit()
 await render()[1].props.confirm()
 assert.deepEqual(writes,[[index===null?'doctor':'settings',{...candidate,confirmRoomSharing:true}]])
 pending=null
}
console.log('Room matching, shared locations, confirmation, cancellation and update passed')
