import {createRemoteJWKSet,jwtVerify} from 'jose'
let cached
function getKeys(issuer){
 if(cached?.issuer!==issuer)cached={issuer,keys:createRemoteJWKSet(new URL('/cdn-cgi/access/certs',issuer))}
 return cached.keys
}
// Only the Access application's verified assertion may set internal identity headers.
// No caller-controlled email header or dev login fallback is accepted.
export async function staffRequest(request,env,keySource=getKeys){
 const headers=new Headers(request.headers)
 for(const key of [...headers.keys()])if(key.startsWith('oai-authenticated-'))headers.delete(key)
 const token=headers.get('cf-access-jwt-assertion')
 headers.delete('cf-access-jwt-assertion')
 headers.delete('cf-access-authenticated-user-email')
 const {ACCESS_TEAM_DOMAIN:team,ACCESS_AUD:audience}=env
 if(token&&/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(team)&&audience){
 try{
 const issuer='https://'+team
 const {payload}=await jwtVerify(token,keySource(issuer),{issuer,audience,algorithms:['RS256'],requiredClaims:['sub','email','exp','iat']})
 if(payload.type==='app'&&typeof payload.sub==='string'&&payload.sub&&typeof payload.email==='string'&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)){
 headers.set('oai-authenticated-user-email',payload.email.toLowerCase())
 headers.set('oai-authenticated-user-id',payload.sub)
 }
 }catch{
 headers.delete('oai-authenticated-user-id')
 headers.delete('oai-authenticated-user-email')
 }
 }
 return new Request(request,{headers})
}
