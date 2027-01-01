"use client"
import {PhoneCall,QrCode} from 'lucide-react'
import {time,visitRef} from './model'

export function callLabel(patient,d,now){
 const labels={
  playing:'Voice playback started on patient screen',
  received:'Patient screen received the call',
  blocked:'Patient screen received the call · Tap Play my call on the phone',
  muted:'Voice muted · Tap Unmute & play my call on the patient phone'
 }
 if(labels[patient.delivery])return labels[patient.delivery]
 if(!patient.callId)return 'Repeat the alert on the patient’s phone.'
 if(now-(patient.recalledAt||d.startedAt||d.start)<8000)return 'Waiting for patient screen…'
 return 'No confirmation · Open this token’s QR on the patient phone'
}
export default function Recall({d,busy,run,now,showQR}){
 const patient=d.current
 if(!patient)return null
 const recent=patient.recalledAt&&now-patient.recalledAt<10000
 return <div className="recall">
 <div className="recallTools">
 <button type="button" disabled={busy||!!d.pause||!!recent} onClick={()=>run('recall',visitRef(patient))}>
 <PhoneCall/>Call {patient.token} again
 </button>
 {showQR&&<button type="button" disabled={busy} onClick={()=>run('ticket',visitRef(patient))}><QrCode/>Visit QR</button>}
 </div>
 <small role="status">{patient.recalledAt?time(patient.recalledAt)+' · ':''}{callLabel(patient,d,now)}</small>
 </div>
}
