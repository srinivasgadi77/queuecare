"use client"
import {useState} from 'react'
import {CheckCircle2,Star} from 'lucide-react'
export default function Feedback({visit,request}){
 const [rating,rate]=useState(0),[comment,write]=useState(''),[sent,finish]=useState(false),[busy,set]=useState(false),[error,show]=useState('')
 async function submit(e){
  e.preventDefault()
  if(!rating||busy)return
  set(true);show('')
  try{
   const r=await request('feedback',{rating,comment})
   if(r?.submitted)finish(true)
   else show('The feedback window has closed.')
  }catch{show('Could not confirm your feedback. Please try again.')}
  finally{set(false)}
 }
 return <div className="panel pad review">
 <div className="line green"><CheckCircle2/>Consultation complete</div>
 <p>{visit.doctor} · {visit.token}</p>
 {sent||visit.submitted?<h2 role="status">Thank you for your feedback.</h2>:<form onSubmit={submit}>
 <h2>How was your visit?</h2>
 <div className="ratings" role="group" aria-label="Rate your visit">{[1,2,3,4,5].map(i=><button type="button" key={i} aria-pressed={rating===i} aria-label={i+' out of 5'} onClick={()=>rate(i)}><Star fill={i<=rating?'#f6b93e':'none'} color={i<=rating?'#a66800':'#687c87'}/></button>)}</div>
 <strong aria-live="polite">{['Choose 1 to 5 stars','Very poor','Poor','Fair','Good','Excellent'][rating]}</strong>
 <label>Comment (optional)<textarea value={comment} onChange={e=>write(e.target.value)} rows={3} maxLength={300} placeholder="What could we improve?"/></label>
 <small>Your feedback is linked to this visit and visible to management. Please leave out medical details.</small>
 <button className="primary full" disabled={!rating||busy}>{busy?'Sending…':'Send feedback'}</button>
 {error&&<p role="alert">{error}</p>}
 </form>}
 </div>
}
