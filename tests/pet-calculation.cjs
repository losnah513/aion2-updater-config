const assert=require('node:assert/strict')
const src=require('node:fs').readFileSync('pet/view.js','utf8')
const fn=src.slice(src.indexOf('function calc('),src.indexOf('let sets='))
const calculate=Function('a','b','f','h','w','k','r','t',fn+';return calc(r,t)')
let count=0
for(const [a,b,f,h] of [[34.7,13.1,23.5,1],[35.6,18,6,4],[0,0,0,0],[120,30,10,8],[22,45,0,9],[70,23,4,5]]){
for(const [w,t] of [[.95,0],[.95,1],[.75,0],[.75,1]]){
for(let r=75;r<=100;r+=5){
const weight=t?1-w:w
function independent(j){
 const probability=Math.min(1,Math.max(0,(a+j*2.4+10-40)/100))
 const common=b+(10-j)*3
 const mean=x=>x*(1-probability)+2*x*probability
 return (100-r)+probability*(100-r)+r/100*(weight*mean(100+common+f)+(1-weight)*mean(100+common+h))
}
const max=Math.max(...Array.from({length:11},(_,i)=>independent(i)))
for(let k=0;k<=10;k++){
 const best=calculate(a,b,f,h,w,k,r,t)
 assert(Math.abs(max-best.val)<1e-8&&Math.abs(independent(k)-best.cur)<1e-8)
 assert.equal(calculate(a,b,f,h,w,best.j,r,t).j,best.j)
 count++
}
}}}
console.log(count,'independent checks')
