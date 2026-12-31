// A status refresh can arrive both from polling and from the same push.
export function phoneEvent(visit){
 if(visit?.state==='called')return 'called-'+(visit.recalls||0)
 if(visit?.state==='waiting'&&visit.position===1)return 'next'
 return ''
}
export function shouldSpeak(visit,visible,language,seen){
 const id=phoneEvent(visit)
 return !!(visible&&language&&id&&!seen.has(id))
}
