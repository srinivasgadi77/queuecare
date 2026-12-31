self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()))
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
async function matching(key){
 const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true})
 return windows.filter(client=>{
 const url=new URL(client.url)
 return url.pathname.replace(/\/$/,'')==='/visit'&&url.hash.slice(1)===key
 })
}
self.addEventListener('push',event=>{
 const {title,body,key,at,reminder,called,test}=event.data.json()
 event.waitUntil((async()=>{
 const windows=test?[]:await matching(key).catch(()=>[])
 const visible=windows.some(client=>client.visibilityState==='visible')
 const audible=!!(test||(!visible&&(reminder||called)))
 for(const client of windows){
  try{client.postMessage({type:'queue-updated',key})}catch{}
 }
 const vibration=audible&&/Android/i.test(self.navigator?.userAgent||'')?{vibrate:called?[250,120,250]:[180]}:{}
 await self.registration.showNotification(title,{body,tag:test?'queuecare-test':key,silent:!audible,renotify:audible,...vibration,data:{key},timestamp:at})
 })())
})
self.addEventListener('notificationclick',event=>{
 const key=event.notification.data.key
 event.notification.close()
 event.waitUntil((async()=>{
 const [client]=await matching(key)
 if(client){
 client.postMessage({type:'queue-updated',key})
 try{return await client.focus()}catch{}
 }
 return self.clients.openWindow('/visit#'+key)
 })())
})
