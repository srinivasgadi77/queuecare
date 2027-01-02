"use client"
import {useRef,useState} from 'react'
import {TriangleAlert} from 'lucide-react'
import {roomLabel,roomOccupants} from './model'

export function RoomConfirmation({details,occupants,adding,busy,cancel,confirm}){
 return <div className="stack roomConfirmation">
  <div role="alert" className="roomWarning">
   <strong><TriangleAlert size={18} aria-hidden="true"/>Room already assigned</strong>
   <p>{roomLabel(details)} is already assigned to {new Intl.ListFormat('en-IN').format(occupants)}.</p>
   <p>Would you like to share this room with {adding?'the new doctor':'the doctor you are updating'} ({details.name.trim()})?</p>
  </div>
  <button type="button" className="primary" disabled={busy} onClick={confirm}>{adding?'Confirm and add':'Confirm and update'}</button>
  <button type="button" className="outline" disabled={busy} autoFocus onClick={cancel}>Cancel</button>
 </div>
}

export default function DoctorForm({docs,index,run,busy,children}){
 const [pending,setPending]=useState(null)
 const form=useRef(null)
 const adding=index===null
 const action=adding?'doctor':'settings'
 function submit(e){
  e.preventDefault()
  if(busy||pending)return
  const details=Object.fromEntries(new FormData(e.currentTarget))
  const occupants=roomOccupants(docs,details,index)
  if(occupants.length)setPending({details,occupants})
  else run(action,details)
 }
 function cancel(){
  setPending(null)
  requestAnimationFrame(()=>form.current?.elements.namedItem('room')?.focus())
 }
 async function confirm(){
  if(!busy&&!await run(action,{...pending.details,confirmRoomSharing:true}))cancel()
 }
 return <>
  <form ref={form} hidden={!!pending} className="doctorForm" onSubmit={submit}>{children}</form>
  {pending&&<RoomConfirmation {...pending} {...{adding,busy,confirm,cancel}}/>}
 </>
}
