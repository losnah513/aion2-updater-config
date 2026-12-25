const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto'),vm=require('node:vm')
const read=f=>fs.readFileSync(f,'utf8')
const html=read('app/index.html'),sw=read('app/sw.js')
assert.equal(JSON.parse(sw.match(/FILES=(.*?),ROUTES=/)[1])['/app/'],crypto.createHash('sha256').update(html).digest('hex'))
assert.equal(html.match(/const PWA_VERSION='([^']+)'/)[1],sw.match(/const VERSION='([^']+)'/)[1])
for(const [,code] of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new vm.Script(code)
const mobile=read('.github/android42/mobile.cjs')
for(const name of ['touch','feature','shell']){
 const body=mobile.split('function '+name+'(')[1].split('\n}')[0]
 assert(html.includes('function '+name+'('+body+'\n}'),name)
}
console.log('Mobile shell, account, touch and cache checks passed')
