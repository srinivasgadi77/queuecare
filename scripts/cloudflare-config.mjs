import {readFileSync,writeFileSync} from 'node:fs'
const file=new URL('../dist/server/wrangler.json',import.meta.url)
const config=JSON.parse(readFileSync(file,'utf8'))
function setting(name,pattern){
 const value=process.env[name]?.trim()
 if(!value||!pattern.test(value))throw Error('Missing or invalid '+name)
 return value
}
config.name='queuecare'
config.topLevelName=config.name
config.workers_dev=true
config.preview_urls=false
config.vars={
 STAFF_EMAIL:setting('STAFF_EMAIL',/^[^\s@]+@[^\s@]+\.[^\s@]+$/),
 ACCESS_TEAM_DOMAIN:setting('ACCESS_TEAM_DOMAIN',/^[a-z0-9-]+\.cloudflareaccess\.com$/),
 ACCESS_AUD:setting('ACCESS_AUD',/^[a-fA-F0-9]{64}$/)
}
config.d1_databases=[{binding:'DB',database_name:'queuecare',database_id:setting('D1_ID',/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i),migrations_dir:'../../drizzle'}]
writeFileSync(file,JSON.stringify(config,null,2)+'\n')
console.log('Configured the local build for QueueCare. No remote changes made.')
