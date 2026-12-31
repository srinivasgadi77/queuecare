export function calls(previous,docs){
 const prior=new Map(previous?.map(d=>[d.code,d.called]))
 return docs.filter(d=>d.current&&!d.pause&&previous&&prior.get(d.code)!==d.called)
}
export function speech(doc,language){
 if(!doc)return language==='te'?'తెలుగు ప్రకటనలు ప్రారంభమయ్యాయి.':'English announcements are on.'
 const token=doc.current.replace('-',' ').split('').join(' ')
 const room=doc.room.split('').join(' ')
 return language==='te'? 'టోకెన్ నంబర్ '+token+', దయచేసి రూమ్ నంబర్ '+room+' కి వెళ్ళండి.':
 'Token '+token+'. Please proceed to room '+room+'.'
}
export function announce(doc,lang,report){
 if(!window.speechSynthesis){report('Speech unavailable. Use a browser with speech support.');return}
 const engine=window.speechSynthesis
 const voices=engine.getVoices()
 for(const l of lang==='both'?['en','te']:[lang]){
  const voice=voices.find(v=>v.lang.toLowerCase()===l+'-in')||voices.find(v=>v.lang.toLowerCase().startsWith(l))
  if(!voice&&voices.length){report('Install a '+(l==='te'?'Telugu':'English')+' voice on this device and test again.');continue}
  const u=new SpeechSynthesisUtterance(speech(doc,l))
  u.lang=l==='te'?'te-IN':'en-IN'
  if(voice)u.voice=voice
  u.rate=.91
  u.onerror=e=>{if(!['interrupted','canceled'].includes(e.error))report('Unable to play '+u.lang+'. Check the device voice and volume.')}
  engine.speak(u)
 }
}
