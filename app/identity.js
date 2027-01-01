import {sitesLogin} from './login.js'

let cached
function bytes(encoded){
 if(!/^[A-Za-z0-9_-]+$/.test(encoded))throw Error('Malformed assertion')
 return Uint8Array.from(atob(encoded.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))
}
const decode=part=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes(part)))
async function publicKey(issuer,kid){
 const now=Date.now()
 if(!cached||cached.issuer!==issuer||now>=cached.expires||
    (!cached.keys.some(k=>k.kid===kid)&&now>=cached.retry)){
  const res=await fetch(issuer+'/cdn-cgi/access/certs',{redirect:'error',signal:AbortSignal.timeout(5000)})
  if(!res.ok)throw Error('Key service unavailable')
  const {keys}=await res.json()
  if(!Array.isArray(keys))throw Error('No keys')
  cached={issuer,keys,expires:now+300000,retry:now+30000}
 }
 const jwk=cached.keys.find(k=>k.kid===kid&&k.kty==='RSA'&&(!k.alg||k.alg==='RS256')&&(!k.use||k.use==='sig'))
 if(!jwk)throw Error('Unknown signing key')
 return crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify'])
}

// Construct a new internal identity. Never forward caller-provided email headers.
export async function identity(req,env){
 if(sitesLogin)return req.headers
 const {ACCESS_TEAM:team,ACCESS_AUD:aud}=env
 const jwt=req.headers.get('Cf-Access-Jwt-Assertion')
 if(typeof team!=='string'||!/^[a-z0-9-]{1,63}$/.test(team)||!aud||!jwt||jwt.length>16384)return null
 try{
  const issuer='https://'+team+'.cloudflareaccess.com'
  const parts=jwt.split('.')
  if(parts.length!==3)return null
  const [head,body,sig]=parts
  const {alg,kid,crit}=decode(head)
  if(alg!=='RS256'||!kid||typeof kid!=='string'||crit)return null
  const key=await publicKey(issuer,kid)
  if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,bytes(sig),new TextEncoder().encode(head+'.'+body)))return null
  const c=decode(body),now=Date.now()/1000
  if(c.iss!==issuer||c.type!=='app'||!(Array.isArray(c.aud)?c.aud:[c.aud]).includes(aud)||
     !Number.isFinite(c.exp)||c.exp<=now||(c.nbf!==undefined&&(!Number.isFinite(c.nbf)||c.nbf>now))||
     typeof c.sub!=='string'||!c.sub.trim()||typeof c.email!=='string'||!/^\S+@\S+\.\S+$/.test(c.email))return null
  return new Headers({'oai-authenticated-user-id':c.sub,'oai-authenticated-user-email':c.email.toLowerCase()})
 }catch{return null}
}
