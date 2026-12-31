export function spokenVisit(x,lang){
 const te=lang==='te'
 const token=x.token.replace('-', ' ').split('').join(' ')
 const start=(te?'టోకెన్ నంబర్ ':'Token number ')+token+'. '
 const room=x.room.replace(/Room # /,te?'రూమ్ నంబర్ ':'Room ').replace(' · ', ', ')
  .replace('Floor ',te?'అంతస్తు నంబర్ ':'Floor ').replace('Ground floor',te?'గ్రౌండ్ ఫ్లోర్':'Ground floor')
  .replace('Basement',te?'బేస్‌మెంట్':'Basement')
 if(x.state==='called')return start+(te?'ఇప్పుడు మీ వంతు. దయచేసి '+room+' కి వెళ్ళండి.':'It is your turn. Please go to '+room+'.')
 if(x.state==='break')return start+(te?'డాక్టర్ విరామంలో ఉన్నారు. దయచేసి వేచి ఉండండి.':'The doctor is on a break. Please wait.')
 if(x.state==='paused')return start+(te?'క్యూ తాత్కాలికంగా ఆగింది. దయచేసి వేచి ఉండండి.':'The queue is paused. Please wait.')
 if(x.state==='held')return start+(te?'మీ టోకెన్ హోల్డ్‌లో ఉంది. రిసెప్షన్‌ను సంప్రదించండి.':'Your token is on hold. Please contact reception.')
 if(x.position===1)return start+(te?'తర్వాత మీ వంతు. దయచేసి సిద్ధంగా ఉండండి.':'You are next. Please be ready.')
 return start+(te?'క్యూలో మీ స్థానం '+x.position+'. సుమారు '+x.minutes+' నిమిషాలు వేచి ఉండాలి.':'Your queue position is '+x.position+'. Estimated wait, '+x.minutes+' minutes.')
}

export function speakVisit(x,language,fail,finish){
 const engine=window.speechSynthesis
 if(!engine||!window.SpeechSynthesisUtterance){fail('Voice playback is unavailable in this browser.');return}
 let closed=false,timer
 const stop=()=>{closed=true;clearTimeout(timer);engine.cancel()}
 const error=message=>{if(closed)return;stop();fail(message)}
 try{
  const list=engine.getVoices()
  const utterances=[]
  for(const lang of language==='both'?['en','te']:[language]){
   const voice=list.find(v=>v.lang.toLowerCase()===lang+'-in')||list.find(v=>v.lang.toLowerCase().split(/[-_]/)[0]===lang)
   if(!voice&&list.length){fail('No '+(lang==='te'?'Telugu':'English')+' voice found. Install it on this device or choose another language.');return}
   const u=new window.SpeechSynthesisUtterance(spokenVisit(x,lang))
   u.lang=lang==='te'?'te-IN':'en-IN'
   if(voice)u.voice=voice
   u.rate=.94
   u.onerror=()=>error('Voice could not play. Check your device voices and tap a language to retry.')
   utterances.push(u)
  }
  utterances.at(-1).onend=()=>{if(!closed){closed=true;clearTimeout(timer);finish()}}
  timer=setTimeout(()=>error('Voice timed out. Tap a language to retry.'),45000)
  for(const u of utterances)engine.speak(u)
  return stop
 }catch{error('Voice unavailable. Try a different language.')}
}
