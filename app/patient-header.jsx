import {Hospital} from 'lucide-react'

export default function PatientHeader({hospital}){
 return <header className="patientHeader">
  <i aria-hidden="true"><Hospital/></i>
  <div>
   <span>MyTurn</span>
   {hospital&&<strong>{hospital}</strong>}
  </div>
 </header>
}
