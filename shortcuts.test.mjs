import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {readFileSync,writeFileSync,unlinkSync} from 'node:fs'
const file='./.check-shortcuts.mjs'
const out=await build({stdin:{contents:"export {default as PatientHeader} from './app/patient-header.jsx';export {default as Voice} from './app/visit/voice.jsx';export {Doctor} from './app/doctor.jsx';export {default as Alerts} from './app/visit/alerts.jsx'",resolveDir:process.cwd()},bundle:true,packages:'external',format:'esm',jsx:'automatic',write:false})
writeFileSync(file,out.outputFiles[0].text)
try{
 const {Doctor,Alerts,Voice,PatientHeader}=await import(file)
 const manifest=JSON.parse(readFileSync('./public/visit.webmanifest','utf8'))
 assert.equal(manifest.short_name,'QSaathi')
 assert.equal(manifest.name,'QSaathi Visit')
 const header=renderToStaticMarkup(createElement(PatientHeader,{hospital:'Sample Hospital'}))
 assert.match(header,/>QSaathi</)
 assert.match(header,/>Sample Hospital</)
 assert.doesNotMatch(header,/<time/)
 const datedHeader=now=>renderToStaticMarkup(createElement(PatientHeader,{hospital:'Sample Hospital',now}))
 const midnight=Date.parse('2026-12-31T18:30:00Z')
 assert.match(datedHeader(midnight-1),/2026-12-31">31 Dec 2026/)
 assert.match(datedHeader(midnight),/2027-01-01">1 Jan 2027/)
 const voice=(language,state)=>renderToStaticMarkup(createElement(Voice,{language,visit:{token:'A-01',state}}))
 assert.match(voice('','called'),/Unmute &amp; play my call/)
 assert.match(voice('','waiting'),/aria-checked="false"/)
 const enabled=voice('both','waiting')
 assert.match(enabled,/role="switch".*aria-checked="true"/)
 assert.match(enabled,/Enable calls &amp; hear my token/)
 assert.doesNotMatch(voice('','waiting'),/Enable calls/)
 assert.doesNotMatch(voice('both','called'),/Enable calls/)
 assert.doesNotMatch(enabled,/Enable &amp; test voice|Mute future calls/)
 assert.match(voice('en','called'),/Play my call/)
 assert.match(voice('te','waiting'),/Telugu and English/)
 const patient={token:'A-01',name:'Test',here:true}
 const doc={q:[patient],held:[],past:[],minutes:10}
 function check(current,here,expected){
 const steps=[]
 const d={...doc,current,q:[{...patient,here}],start:Date.now(),extra:0}
 const screen=Doctor({d,now:Date.now(),open:m=>steps.push(m),run:a=>steps.push(a)})
 const buttons=screen.props.children[0].props.children
 buttons.find(b=>b?.type==='button').props.onClick()
 assert.deepEqual(steps,[expected])
 }
 check(null,true,'next')
 check(null,false,'Call next patient')
 check({...patient,token:'A-00'},true,'Call next patient')
 const page=renderToStaticMarkup(createElement(Alerts,{visit:{state:'waiting',minutes:10}}))
 assert.match(page,/Lock-screen alerts/)
 assert.doesNotMatch(page,/visit-chime|Enable sound|<audio/)
 assert.match(page,/Enable phone alerts/)
 console.log('Call shortcuts, confirmation paths and alert rendering passed')
}finally{unlinkSync(file)}
const recallOutput=await build({stdin:{contents:"export {default as Recall} from './app/recall.jsx'",resolveDir:process.cwd()},bundle:true,packages:'external',format:'esm',jsx:'automatic',write:false})
writeFileSync('./.check-recall.mjs',recallOutput.outputFiles[0].text)
try{
 const {Recall}=await import('./.check-recall.mjs')
 const calls=[]
 const props={d:{current:{token:'A-19'}},run:(...a)=>calls.push(a),now:Date.now()}
 const html=renderToStaticMarkup(createElement(Recall,props))
 assert.match(html,/patient’s phone/)
 assert.doesNotMatch(html,/<audio|Mute here|Stop speaker/)
 Recall(props).props.children[0].props.children[0].props.onClick()
 assert.deepEqual(calls,[['recall',{token:'A-19'}]])
 console.log('Staff sends only a patient call, with no local audio player')
}finally{unlinkSync('./.check-recall.mjs')}
