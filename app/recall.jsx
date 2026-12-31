"use client"
import {PhoneCall} from 'lucide-react'
import {time} from './model'

export default function Recall({d,busy,run,now}){
 const patient=d.current
 if(!patient)return null
 const recent=patient.recalledAt&&now-patient.recalledAt<10000
 return <div className="recall">
 <div className="recallTools">
 <button type="button" disabled={busy||!!d.pause||!!recent} onClick={()=>run('recall',{token:patient.token})}>
 <PhoneCall/>Call {patient.token} again
 </button>
 </div>
 <small role="status">{patient.recalledAt?'Call sent at '+time(patient.recalledAt)+' · Patient screen':'Repeat the alert on the patient’s phone.'}</small>
 </div>
}
