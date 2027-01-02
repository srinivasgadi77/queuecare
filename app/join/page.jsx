"use client"
import {useState,useEffect,useRef} from 'react'
import PatientHeader from '../patient-header'
import {CheckCircle2} from 'lucide-react'
import {station} from '../station-api'
export default function Join(){
 const [board,set]=useState(),[code,pick]=useState(''),[error,show]=useState(''),[busy,lock]=useState(false)
 const sending=useRef(false)
 useEffect(()=>{
  station('join').then(r=>{set(r);if(r.docs.length===1)pick(r.docs[0].code)}).catch(e=>show(e.message))
  const reset=()=>location.reload()
  window.addEventListener('hashchange',reset)
  return()=>window.removeEventListener('hashchange',reset)
 },[])
 async function register(e){
  e.preventDefault()
  if(sending.current)return
  sending.current=true;lock(true);show('')
  const data=Object.fromEntries(new FormData(e.currentTarget))
  try{
   const r=await station('register',{...data,code})
   location.replace('/visit#'+r.key)
  }catch(e){show(e.name==='Error'?e.message:'Could not confirm your token. Check with reception before retrying.');sending.current=false;lock(false)}
 }
 return <main className="visit">
 <PatientHeader hospital={board?.hospital}/>
 <form className="panel pad register" onSubmit={register}>
 <h1>Join the queue</h1>
 {!board&&!error&&<p>Finding doctors…</p>}
 {board?.docs.length===0&&<p>No doctors available. Please contact reception.</p>}
 {!!board?.docs.length&&<>
 <p>Select your doctor</p>
 {board.docs.map(d=><button type="button" key={d.code} disabled={d.full||busy} aria-pressed={code===d.code} className="docPick" onClick={()=>pick(d.code)}>
 <span>{d.name}<small>Queue {d.code} · {d.location}</small><small>{d.full?'Queue full':[d.pause,d.waiting+' waiting',d.minutes===null?'':d.minutes?'About '+d.minutes+' min':'No wait'].filter(Boolean).join(' · ')}</small></span>
 {code===d.code&&<CheckCircle2/>}</button>)}
 <label>Patient name<input required name="name" autoComplete="name" maxLength={50} placeholder="Full name"/></label>
 <label>Mobile number (+91)<input required name="phone" autoComplete="tel-national" type="tel" inputMode="numeric" pattern="[6-9][0-9]{9}" maxLength={10} placeholder="10-digit mobile number"/></label>
 <small>Reception will see these details. Joining marks you as present at the hospital.</small>
 <button className="primary full" disabled={busy||!board.docs.some(d=>d.code===code&&!d.full)}>{busy?'Getting token…':'Get my token'}</button>
 </>}
 {error&&<p className="warn" role="alert">{error}</p>}
 {!board&&error&&<button type="button" className="outline full" onClick={()=>location.reload()}>Retry</button>}
 </form></main>
}
