import assert from 'node:assert/strict'
const listeners={}
let shown
globalThis.self={addEventListener:(event,f)=>listeners[event]=f,registration:{showNotification:async(title,options)=>{shown=options}}}
let messages=0,wrong=0,focused=false
self.clients={matchAll:async()=>[
 {url:'https://example.invalid/visit#demo',postMessage:()=>messages++,focus:()=>{focused=true}},
 {url:'https://example.invalid/visit#other',postMessage:()=>wrong++}
]}
await import('./public/alerts.js')
for(const platform of ['Android','iPhone']){
 self.navigator={userAgent:platform}
for(const flag of ['routine','called','reminder','test']){
 let done
 listeners.push({data:{json:()=>({key:'demo',title:'Visit',body:'Message',[flag]:true})},waitUntil:p=>done=p})
 await done
 assert.equal(shown.silent,flag==='routine')
 assert.equal(shown.renotify,flag!=='routine')
 assert.equal(!!shown.vibrate,platform==='Android'&&flag!=='routine')
 assert.equal(shown.tag,flag==='test'?'queuecare-test':'demo')
}
}
console.log('Background worker displays tests, next-in-line and called alerts with sound requested')

assert.equal(messages,6)
assert.equal(wrong,0)
let clicked
listeners.notificationclick({notification:{data:{key:'demo'},close(){}},waitUntil:p=>clicked=p})
await clicked
assert.ok(focused)
assert.equal(messages,7)
for(const visible of [true,false]){
 self.clients.matchAll=async()=>[
  {url:'https://example.invalid/visit#demo',visibilityState:visible?'visible':'hidden',postMessage:()=>messages++},
  {url:'https://example.invalid/visit#other',visibilityState:'visible',postMessage:()=>wrong++}
 ]
 let event
 listeners.push({data:{json:()=>({key:'demo',called:true})},waitUntil:p=>event=p})
 await event
 assert.equal(shown.silent,visible)
 assert.equal(shown.renotify,!visible)
 assert.equal(wrong,0)
}
console.log('Visible patient gets speech without a notification tone, hidden patient keeps phone alerts')
