"use client"
import {useEffect,useState} from 'react'
import Chime from './chime'
import {Bell,Share} from 'lucide-react'
const timeout=(promise,ms=12000)=>Promise.race([promise,new Promise((_,reject)=>setTimeout(()=>reject(Error('timeout')),ms))])
function appleTab(){
 return (/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1))&&!navigator.standalone&&!matchMedia('(display-mode: standalone)').matches
}
function bytes(s){
 const raw=atob(s.replaceAll('-','+').replaceAll('_','/')+'='.repeat((4-s.length%4)%4))
 return Uint8Array.from(raw,c=>c.charCodeAt(0))
}
export default function Alerts({voice,request,visit,soundSlot}){
 const [android,setAndroid]=useState(false),[access,setAccess]=useState('')
 const [apple,setApple]=useState(false),[enabled,A]=useState(false),[busy,B]=useState(false),[hint,H]=useState(''),[supported,S]=useState(false)

 useEffect(()=>{
 let alive=true
 setAndroid(/Android/i.test(navigator.userAgent))
 setApple(appleTab())
 const available=!appleTab()&&'PushManager' in window&&'Notification' in window&&!!navigator.serviceWorker
 function sync(){
 const permission=available?Notification.permission:'unavailable'
 setAccess(permission)
 S(available&&permission!=='denied')
 if(permission!=='granted')A(false)
 if(permission==='granted')H(previous=>previous.startsWith('Phone alerts are blocked')?'':previous)
 }
 sync()
 document.addEventListener('visibilitychange',sync)
 if(available&&Notification.permission==='granted'){
 B(true)
 timeout(navigator.serviceWorker.getRegistration('/visit')).then(async reg=>{
 if(!reg)return
 const sub=await timeout(reg.pushManager.getSubscription())
 if(!sub)return
 const checked=await request('check',sub)
 if(alive&&checked?.ok){
 A(true)
 reg.update().catch(()=>{})
 }
 }).catch(()=>{if(alive)H('Could not check this phone. Tap Enable phone alerts to reconnect.')})
 .finally(()=>{if(alive)B(false)})
 }
 return()=>{alive=false;document.removeEventListener('visibilitychange',sync)}
 },[])
 async function toggle(){
 if(appleTab()||busy)return
 B(true);H('')
 try{
 if(enabled){await request('disable');H('Phone alerts are off. Live tracking still works.')}
 else{
 if(!('PushManager' in window)||!('Notification' in window)||!navigator.serviceWorker){H('Push is unavailable here. Open in a supported browser or keep this page open for live updates.');return}
 const permission=Notification.permission==='default'?await timeout(Notification.requestPermission(),30000):Notification.permission
 setAccess(permission)
 S(permission!=='denied')
 if(permission!=='granted'){H(permission==='denied'?'Phone alerts are blocked. Allow notifications in your browser or device settings.':'Tap Enable phone alerts and choose Allow to finish setup.');return}
 H('Connecting this device…')
 await timeout(navigator.serviceWorker.register('/alerts.js',{updateViaCache:'none'}))
 const reg=await timeout(navigator.serviceWorker.ready)
 const k=await request('key')
 if(!k)throw Error()
 const sub=await timeout(reg.pushManager.getSubscription())||await timeout(reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes(k.publicKey)}))
 if(!await request('enable',sub))throw Error()
 H('Connected. Send a test to check delivery on this phone.')
 }
 A(!enabled)

 }catch(e){H((e.name==='NotAllowedError'?'Notifications are blocked. Check your notification settings.':e.message==='timeout'?'Setup timed out. Please try again.':'Could not save alerts. Check your connection and try again.')+' Keep this page open for live updates.')}
 finally{B(false)}
 }
 async function test(){
 if(busy)return
 B(true);H('Switch apps or lock your phone now. MyTurn will send a test in 8 seconds.')
 try{
 const reg=await timeout(navigator.serviceWorker.ready)
 const sub=await timeout(reg.pushManager.getSubscription())
 const res=sub?await request('test',sub,8):null
 if(res?.ok)H(android?'Test accepted. If it doesn’t appear, check Android notification settings for your browser, lock-screen visibility and Do Not Disturb.':'The push service accepted the test. If it doesn’t appear, check Lock Screen, Sounds and Focus in notification settings.')
 else if(!res||res.reason==='expired'){
 A(false)
 if(sub)await sub.unsubscribe()
 H('The connection expired. Enable phone alerts again.')
 }else if(res.reason==='wait')H('Wait 30 seconds between tests.')
 else if(res.status)H('The push service rejected the test (HTTP '+res.status+'). Please tell reception.')
 else H('MyTurn couldn’t reach the push service. Keep the visit open and try again.')
 }catch{H('Test failed. Check your network and notification permission.')}
 finally{B(false)}
 }
 const combine=supported&&!enabled&&!busy&&visit?toggle:null
 return <Chime voice={voice} phoneEnabled={enabled} soundSlot={soundSlot} visit={visit} combine={combine}>
 <div className="alertBox">
 <div className="line"><Bell size={17}/><b>Lock-screen alerts</b><span className="spacer"/><small>{busy?'Checking…':enabled?'Connected':access==='denied'?'Blocked':'Off'}</small></div>
 {apple?<div className="steps"><p>For alerts in other apps or while locked, open this visit in Safari.</p>
 <ol><li>Tap <Share size={15}/> <b>Share → Add to Home Screen</b>. Turn on <b>Open as Web App</b> if shown and tap <b>Add</b>.</li><li>Open the new <b>MyTurn</b> icon, enable phone alerts and tap <b>Allow</b>.</li></ol>
 <small>Requires iOS 16.4 or later. Each visit has its own private link.</small></div>:<>
 {android&&<p className="steps">{access==='unavailable'?'Open this visit in a regular Chrome tab on Android to enable notifications.':access==='denied'?'In Chrome, open Settings → Site settings → Notifications and allow MyTurn. In Android Settings, allow notifications for Chrome, then return here.':enabled?'Android alerts are on for “You’re next” and “Your turn”.':'On Android, tap Enable phone alerts and choose Allow. No installation needed.'}</p>}
 <p role="status">{hint||(enabled?(android?'Check that notifications can play sound and appear on your lock screen.':'Phone alerts are connected. Start the test, then switch apps or lock your screen.'):'Allow notifications for alerts while your phone is locked or you’re using another app. Your token and room may appear on screen. You’ll also get a feedback invitation after your visit.')}</p>
 {enabled&&<button className="primary full" disabled={busy} onClick={test}>Test in 8 seconds</button>}
 {!(android&&['denied','unavailable'].includes(access))&&<button className="outline full" disabled={busy||!visit} onClick={toggle}>{enabled?'Turn off phone alerts':'Enable phone alerts'}</button>}
 </>}
 </div></Chime>
}
