export function isNext(x){
 return x?.state==='waiting' && x.position===1
}

export function alertFor(visit,played){
 if(visit?.state==='called')return played.has('called')?'':'called'
 return isNext(visit)&&!played.has('reminder')?'reminder':''
}
