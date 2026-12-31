import {env} from 'cloudflare:workers'
import {registry,desk,ticketHospital} from '../registry'
import {commit} from '../commit'
import {publicBoard,registration} from '../lobby-model'
export const dynamic='force-dynamic'
const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}})
export async function POST(req){
 if(req.headers.get('x-queue')!=='lobby')return reply({},403)
 const b=await req.json()
 const id=ticketHospital(b?.key)
 const tv=b?.action==='tv'
 if(!id||!['join','register','tv'].includes(b.action))return reply({},404)
 for(let i=0;i<3;i++){
  const r=await registry(env.DB),h=r.hospitals.find(x=>x.enabled&&x.id===id)
  if(!h)return reply({},404)
  const s=await desk(env.DB,h),now=Date.now()
  if(s[tv?'tvKey':'joinKey']!==b.key)return reply({},404)
  if(b.action!=='register')return reply(publicBoard(s,h,tv,now))
  const add=registration(s,b,now)
  if(!add)return reply({error:'Check your details or ask reception for help.'},400)
  if(s.lock>now)return reply({error:'Queue is updating. Try again shortly.'},409)
  const out=await commit(s,{...add,self:true},now,new URL(req.url).origin,r.rev)
  if(out.conflict)continue
  if(out.error)return reply({error:'Could not register. Check for an existing token or ask reception.'},409)
  return reply({key:s.docs[add.doc].q.at(-1).key})
 }
 return reply({error:'Queue changed. Please try again.'},409)
}
