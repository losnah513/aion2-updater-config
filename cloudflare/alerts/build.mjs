import {readFileSync,writeFileSync} from 'node:fs'
const source=readFileSync('../../supabase/functions/aion2-notice-sync/index.ts','utf8')
const split=source.indexOf('async function rpc(')
if(split<0 || !source.includes('async function collect(')) throw Error('Check notice collector')
let collector=source.slice(0,split)
// Workers supports manual redirect handling. get() rejects every non-2xx response.
collector=collector.replace('redirect:"error"','redirect:"manual"')
if(!collector.includes('redirect:"manual"'))throw Error('Check redirect policy')
// A missing detail must never double as a successful maintenance check.
collector=collector.replace(/if\(error.message==="HTTP 404"\).*continue;\}/,'')
 .replace('const tasks=[];', 'if(before.length && !list.some(r=>byId.has(r.id))) throw Error("gap"); const tasks=[];')
 .replace('for(const row of tasks.slice(0,5)){','const todo=new Set(tasks.map(x=>x.id)); for(const row of tasks.slice(0,5)){')
 .replace('const state=maintenance(', 'todo.delete(row.id); const state=maintenance(')
 .replace('ready:true,seed:remaining','ready:todo.size===0,seed:remaining')
if(!collector.includes('ready:todo')||!collector.includes('todo.delete')||collector.includes('HTTP 404'))throw Error('Collector changed')
writeFileSync('worker.mjs',collector+readFileSync('service.mjs','utf8'))
