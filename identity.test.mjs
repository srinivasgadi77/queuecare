import assert from 'node:assert/strict'
import {generateKeyPair,SignJWT} from 'jose'
import {staffRequest} from './worker/cloudflare-identity.js'
import {staff} from './app/access.js'
const {privateKey,publicKey}=await generateKeyPair('RS256')
const env={ACCESS_TEAM_DOMAIN:'demo.cloudflareaccess.com',ACCESS_AUD:'example-audience'}
const owner='owner@example.invalid'
const issuer='https://'+env.ACCESS_TEAM_DOMAIN
const make=(changes={})=>new SignJWT({sub:'individual',email:owner,iss:issuer,aud:[env.ACCESS_AUD],type:'app',exp:Math.floor(Date.now()/1000)+60,...changes}).setIssuedAt().setProtectedHeader({alg:'RS256'}).sign(privateKey)
async function auth(token,config=env){
 const req=new Request('https://example.invalid/admin/api',{headers:{'oai-authenticated-user-id':'spoof','oai-authenticated-user-email':owner,'cf-access-authenticated-user-email':owner,'cf-access-jwt-assertion':token}})
 const clean=await staffRequest(req,config,()=>publicKey)
 return staff(clean.headers,owner)
}
assert.ok(await auth(await make()))
for(const t of ['', 'invalid',await make({iss:'https://wrong.invalid'}),await make({aud:'wrong'}),await make({exp:1}),await make({email:'another@example.invalid'}),await make({type:'service_token'}),await make({sub:''})])assert.equal(await auth(t),false)
assert.equal(await auth(await make(),{}),false)
console.log('Cloudflare identity checks passed, including invalid, expired and spoofed identities')
