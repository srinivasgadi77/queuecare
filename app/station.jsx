"use client"
import {useState} from 'react'
import {QRCodeSVG} from 'qrcode.react'
import {Monitor,Copy} from 'lucide-react'
export default function Station({s,manager,run,busy}){
 const [msg,set]=useState('')
 if(!s.joinKey)return <><p>Let patients scan a shared QR code to join a doctor’s queue. The waiting room display shows tokens and rooms without patient names.</p>
 {manager?<button className="primary full" disabled={busy} onClick={()=>run('links')}>Enable registration & TV</button>:<p>Ask your manager to enable these links.</p>}</>
 const join=location.origin+'/join#'+s.joinKey,tv=location.origin+'/tv#'+s.tvKey
 const copy=async(url,label)=>{try{await navigator.clipboard.writeText(url);set(label+' link copied')}catch{set(url)}}
 return <div className="ticket">
 <h2>Scan to join the queue</h2>
 <QRCodeSVG value={join} level="M" size={224} marginSize={3}/>
 <p>Choose your doctor and get a token.</p>
 <div className="line"><a href={join} target="_blank" rel="noreferrer">Open registration</a><button onClick={()=>copy(join,'Registration')}><Copy/>Copy link</button></div>
 <button className="outline full" onClick={()=>window.print()}>Print QR poster</button>
 <a className="primary full" href={tv} target="_blank" rel="noreferrer"><Monitor/>Open TV display</a>
 <button className="full" onClick={()=>copy(tv,'TV')}><Copy/>Copy TV link</button>
 <small role="status" style={{overflowWrap:'anywhere',display:'block'}}>{msg}</small>
 {manager&&<button className="warn full" disabled={busy} onClick={()=>{if(confirm('Disable both links? Existing posters and TV links will stop working. Active visits are unaffected.'))run('links')}}>Disable both links</button>}
 </div>
}
