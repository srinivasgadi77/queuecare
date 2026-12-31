export async function station(action,data={}){
 const res=await fetch('/lobby',{method:'POST',headers:{'x-queue':'lobby','content-type':'application/json'},body:JSON.stringify({...data,key:location.hash.slice(1),action}),signal:AbortSignal.timeout(action==='register'?25000:8000)})
 const r=await res.json()
 if(!res.ok)throw Error(r.error||(res.status===404?'This link is closed. Ask reception for the current QR code.':'Unable to connect. Please retry.'))
 return r
}
