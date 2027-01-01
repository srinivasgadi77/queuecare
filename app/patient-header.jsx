import {Hospital} from 'lucide-react'

import {istDay,visitDate} from './model'

export default function PatientHeader({hospital,now}){
 return <header className="patientHeader">
  <i aria-hidden="true"><Hospital/></i>
  <div>
   <span>QSaathi{Number.isFinite(now)&&<> · <time dateTime={istDay(now)}>{visitDate(now)}</time></>}</span>
   {hospital&&<strong>{hospital}</strong>}
  </div>
 </header>
}
