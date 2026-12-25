const assert=require('node:assert/strict')
const {loginPreview}=require('../.github/android43/login.cjs')
const html=require('node:fs').readFileSync('app/index.html','utf8')
assert.ok(html.includes(loginPreview.toString()))
const events={},cell=()=>({textContent:'',classList:{toggle(k,v){this[k]=v}}})
const cells=Array.from({length:6},cell),otp={...cell(),querySelectorAll:()=>cells}
let pending,raw=''
const input={id:'kinojoLoginCodeInput',isConnected:true,get value(){return raw},set value(v){throw Error('Do not mutate active composition')}}
loginPreview({document:{head:{append(){}},createElement:()=>({}),getElementById:()=>otp,addEventListener:(k,f)=>events[k]=f},requestAnimationFrame:f=>pending=f})
for(const [value,display] of [['ㄱ','ㄱ'],['가','가'],['간','간'],['가나','가나'],['가나다라마바','가나다라마바'],['가나다','가나다'],['',''],['aB1 234','AB1234']]){
 raw=value
 events.input({type:'input',target:input,isComposing:true})
 assert.equal(cells.map(x=>x.textContent).join(''),display)
 assert.equal(cells.filter(x=>x.classList.filled).length,display.length)
 assert.equal(otp.classList['is-filled'],display.length===6)
}
events.compositionupdate({type:'compositionupdate',target:input})
raw='한글'
pending()
assert.equal(cells.map(x=>x.textContent).join(''),raw)
console.log('Passkey IME preview passed')
