import assert from 'node:assert/strict'
import {identity} from './app/identity.js'
import {staff} from './app/access.js'
import {access} from './app/registry.js'
import {sitesLogin,signIn,signOut} from './app/login.js'
assert.equal(sitesLogin,false)
assert.equal(signIn('/?hospital=3&__cf_access_message=logged_out'),signOut)
assert.equal(signIn('/admin'),signOut)
assert.equal(signOut,'/cdn-cgi/access/logout')
const env={ACCESS_TEAM:'clinic',ACCESS_AUD:'test-audience'}
const algorithm={name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'}
const {privateKey,publicKey}=await crypto.subtle.generateKey({...algorithm,modulusLength:2048,publicExponent:new Uint8Array([1,0,1])},true,['sign','verify'])
const jwk=await crypto.subtle.exportKey('jwk',publicKey)
const now=Math.floor(Date.now()/1000)
const owner='owner@example.invalid'
const claims={email:'Staff@example.invalid',sub:'staff-1',type:'app',iss:'https://clinic.cloudflareaccess.com',aud:[env.ACCESS_AUD],exp:now+300,nbf:now-5}
const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url')
async function token(changes={},header={}){
 const input=encode({alg:'RS256',kid:'one',...header})+'.'+encode({...claims,...changes})
 return input+'.'+Buffer.from(await crypto.subtle.sign(algorithm,privateKey,Buffer.from(input))).toString('base64url')
}
const verify=(jwt,config=env)=>identity(new Request('https://example.invalid/api',{headers:{
 'oai-authenticated-user-id':'fake','oai-authenticated-user-email':owner,'Cf-Access-Authenticated-User-Email':owner,
 ...(jwt?{'Cf-Access-Jwt-Assertion':jwt}:{})}}),config)
const original=globalThis.fetch
try{
 globalThis.fetch=async (url,options)=>{
  assert.equal(options.redirect,'manual')
  assert.equal(url,claims.iss+'/cdn-cgi/access/certs')
  return Response.json({keys:[{...jwk,kid:'one'}]})
 }
 const valid=await token()
 const serveKeys=globalThis.fetch
 globalThis.fetch=async (url,options)=>{
  assert.equal(options.redirect,'manual')
  return new Response(JSON.stringify({keys:[{...jwk,kid:'one'}]}),{status:302,headers:{location:'https://other.invalid'}})
 }
 assert.equal(await verify(valid),null)
 globalThis.fetch=serveKeys
 const cookieRequest=(value,extra={})=>new Request('https://example.invalid/api',{headers:{cookie:'a=b; CF_Authorization='+value,...extra}})
 const issue={}
 assert(await identity(cookieRequest(valid),env))
 assert.equal(await identity(cookieRequest(await token({aud:['wrong']})),env,issue),null)
 assert.equal(issue.reason,'audience')
 assert.equal(await identity(cookieRequest(valid,{'Cf-Access-Jwt-Assertion':'invalid'}),env),null)
 assert.equal(await identity(cookieRequest('fake'),env),null)
 const headers=await verify(valid)
 assert.equal(staff(headers,owner),false)
 assert.equal(access(headers,owner,{enabled:true,members:[{email:'staff@example.invalid',role:'Manager'}]}).role,'Manager')
 assert(staff(await verify(await token({email:owner})),owner))
 for(const bad of [null,'incorrect',valid.replace(encode(claims),encode({...claims,email:owner})),await token({},{kid:'other'}),await token({},{alg:'none'})])
  assert.equal(await verify(bad),null)
 for(const change of [{exp:now-1},{exp:null},{nbf:now+300},{aud:['other']},{iss:'https://wrong.invalid'},{sub:''},{email:''},{type:'org'}])
  assert.equal(await verify(await token(change)),null)
 assert.equal(await verify(valid,{}),null)
 assert.equal(staff(null,owner),false)
 console.log('Independent Access identity, owner, membership, signature, claims and missing configuration passed')
}finally{globalThis.fetch=original}
