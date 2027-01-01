// Generate only deployment metadata. No network calls, account changes or deployment.
import {readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
const {ACCESS_TEAM,ACCESS_AUD,D1_ID,STAFF_HOST}=process.env
if(!/^[a-z0-9-]{1,63}$/.test(ACCESS_TEAM||'')||!/^[0-9a-f]{64}$/i.test(ACCESS_AUD||''))
 throw Error('Set ACCESS_TEAM to the team slug and ACCESS_AUD to the application audience tag.')
if(!/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(D1_ID||'')||D1_ID.startsWith('00000000-'))
 throw Error('Set D1_ID to the staging database UUID.')
if(!/^(?:[a-z0-9-]+\.)+[a-z]{2,}$/.test(STAFF_HOST||'')||STAFF_HOST.endsWith('.workers.dev'))
 throw Error('Set STAFF_HOST to the dedicated custom staging hostname.')
const base='dist/server'
const files=readdirSync(base,{recursive:true}).filter(f=>f.endsWith('.js'))
if(!files.some(f=>readFileSync(join(base,f),'utf8').includes('/cdn-cgi/access/certs')))
 throw Error('Build the independent Worker with QSAATHI_ACCESS=1 before preparing deployment.')
const source=JSON.parse(readFileSync(join(base,'wrangler.json'),'utf8'))
const config={...source,name:'qsaathi-staging',workers_dev:false,preview_urls:false,
 routes:[{pattern:STAFF_HOST,custom_domain:true}],
 vars:{ACCESS_TEAM,ACCESS_AUD},
 d1_databases:[{binding:'DB',database_name:'qsaathi-staging',database_id:D1_ID}]}
writeFileSync(join(base,'access.json'),JSON.stringify(config,null,2))
console.log('Staging configuration ready at dist/server/access.json')
