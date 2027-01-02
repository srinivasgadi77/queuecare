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
  const res=await fetch(issuer+'/cdn-cgi/access/certs',{redirect:'manual',signal:AbortSignal.timeout(5000)})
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
export async function identity(req,env,info={}){
 if(sitesLogin)return req.headers
 const {ACCESS_TEAM:team,ACCESS_AUD:aud}=env
 const fail=reason=>{info.reason=reason;return null}
 // Static asset routing can omit the assertion header. Only accept a signed
 // application cookie after the exact same checks, never plain identity headers.
 const jwt=req.headers.get('Cf-Access-Jwt-Assertion')??req.headers.get('Cookie')?.match(/(?:^|;\s*)CF_Authorization=([^;]+)/)?.[1]
 if(typeof team!=='string'||!/^[a-z0-9-]{1,63}$/.test(team)||!aud)return fail('config')
 if(!jwt)return fail('session')
 if(jwt.length>16384)return fail('format')
 let step='format'
 try{
  const issuer='https://'+team+'.cloudflareaccess.com'
  const parts=jwt.split('.')
  if(parts.length!==3)return fail(step)
  const [head,body,sig]=parts
  const {alg,kid,crit}=decode(head)
  if(alg!=='RS256'||!kid||typeof kid!=='string'||crit)return fail('algorithm')
  step='keys'
  const key=await publicKey(issuer,kid)
  step='signature'
  if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,bytes(sig),new TextEncoder().encode(head+'.'+body)))return fail(step)
  step='claims'
  const c=decode(body),now=Date.now()/1000
  if(c.iss!==issuer)return fail('issuer')
  if(c.type!=='app')return fail('type')
  if(!(Array.isArray(c.aud)?c.aud:[c.aud]).includes(aud))return fail('audience')
  if(
     !Number.isFinite(c.exp)||c.exp<=now||(c.nbf!==undefined&&(!Number.isFinite(c.nbf)||c.nbf>now)))return fail('expired')
  if(
     typeof c.sub!=='string'||!c.sub.trim()||typeof c.email!=='string'||!/^\S+@\S+\.\S+$/.test(c.email))return fail('account')
  return new Headers({'oai-authenticated-user-id':c.sub,'oai-authenticated-user-email':c.email.toLowerCase()})
 }catch{return fail(step)}
}
