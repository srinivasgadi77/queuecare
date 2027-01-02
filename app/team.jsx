"use client"
import {useRef,useState} from 'react'
import {Users,X,Copy} from 'lucide-react'
import {instructions,method} from './login'

export default function Team({hospital,hospitalId}){
 const dialog=useRef(null)
 const [data,setData]=useState(null),[busy,setBusy]=useState(false)
 const [role,setRole]=useState('Reception'),[remove,setRemove]=useState('')
 const [notice,setNotice]=useState(''),[error,setError]=useState('')
 async function request(operation,fields={}){
  if(busy)return
  setBusy(true);setError('');setNotice('');setRemove('')
  try{
   const res=await fetch('/api?hospital='+hospitalId,{method:'POST',cache:'no-store',signal:AbortSignal.timeout(15000),
    headers:{'content-type':'application/json','x-queue':'desk'},
    body:JSON.stringify({hospitalId,action:'team',operation,directoryRev:data?.directoryRev,deskRev:data?.deskRev,...fields})})
   const out=await res.json()
   if(!res.ok){
    if(res.status!==400)setData(null)
    setError(out.error||'Could not verify manager access.')
    return
   }
   setData(out);setRole('Reception')
   if(operation==='grant')setNotice('Access granted. Copy the invitation and share it privately.')
   if(operation==='revoke')setNotice('Access revoked for '+fields.email)
  }catch{setData(null);setError('Could not confirm the result. Reload the staff list before retrying.')}
  finally{setBusy(false)}
 }
 function grant(e){
  e.preventDefault()
  const values=new FormData(e.currentTarget)
  request('grant',{...(role==='Reception'?{displayName:values.get('displayName')}:{}),email:values.get('email'),role,doc:role==='Doctor'?Number(values.get('doc')):null})
 }
 async function copy(m){
  const link=location.origin+'/?hospital='+hospitalId
  const text=['QSaathi · '+hospital,'Role · '+m.role,instructions,m.email,link].join('\n')
  setError('')
  try{await navigator.clipboard.writeText(text);setNotice('Invitation copied for '+m.email)}
  catch{setNotice(text)}
 }
 return <>
  <button className="outline" onClick={()=>{setData(null);dialog.current.showModal();request('list')}}><Users size={16}/>Staff access</button>
  <dialog className="teamDialog" ref={dialog} aria-label="Staff access" onCancel={e=>{if(busy)e.preventDefault()}}>
   <div className="line"><h2>Staff access</h2><span className="spacer"/><button disabled={busy} aria-label="Close" onClick={()=>dialog.current.close()}><X/></button></div>
   <p>{hospital} · Sign in with {method}</p>
   {data&&<form key={data.directoryRev} onSubmit={grant}>
    {role==='Reception'&&<label>Receptionist name<input name="displayName" maxLength={64} required/></label>}
    <label>Staff email<input name="email" type="email" maxLength={200} placeholder="name@hospital.in" required/></label>
    <label>Role<select value={role} onChange={e=>setRole(e.target.value)}><option>Reception</option><option disabled={!data.doctors.length}>Doctor</option></select></label>
    {role==='Doctor'?<label>Assigned doctor<select name="doc" required defaultValue=""><option value="" disabled>Select doctor</option>{data.doctors.map(d=><option key={d.id} value={d.id}>{d.name} · {d.code}</option>)}</select></label>:!data.doctors.length&&<small>Add a doctor before assigning a Doctor login.</small>}
    <button className="primary full" disabled={busy}>Grant access</button>
   </form>}
   {busy&&<p role="status">Updating staff list…</p>}
   {error&&<p className="warn" role="alert">{error}</p>}
   {data?.emailSync&&data.emailSync!=='synced'&&<p role="status" className="warn">{data.emailSync==='manual'?'Ask Super Admin to check the Cloudflare email list.':'Email list update pending. New staff may have to wait for a code. Contact Super Admin if this continues.'}</p>}
   {notice&&<p className="green" role="status">{notice}</p>}
   {!data&&!busy&&<button className="outline full" onClick={()=>request('list')}>Reload staff list</button>}
   {data&&<><h3>Reception and doctors ({data.members.length})</h3>
    {data.members.map(m=><div className="teamMember" key={m.email}>
     <b>{m.displayName||m.email}</b>{m.displayName&&<small>{m.email}</small>}<small>{m.role}{m.role==='Doctor'?' · '+data.doctors.find(d=>d.id===m.doc)?.name:''}</small>
     {remove===m.email?<><p>Revoke access to this hospital?</p><div className="line"><button onClick={()=>setRemove('')}>Keep access</button><button className="danger" disabled={busy} onClick={()=>request('revoke',{email:m.email})}>Confirm revoke</button></div></>:
      <div className="line"><button disabled={busy} onClick={()=>copy(m)}><Copy size={15}/>Copy invitation</button><button className="warn" disabled={busy} onClick={()=>setRemove(m.email)}>Revoke</button></div>}
    </div>)}</>}
  </dialog>
 </>
}
