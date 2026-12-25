'use strict'
function loginPreview(w){
 const d=w.document,css=d.createElement('style')
 css.textContent=`@layer phone {
 #kinojoLoginModal .kinojo-login-card #kinojoLoginCodeInput{
   text-align:center!important;text-indent:0!important;padding-inline:10px!important;
   box-sizing:border-box!important;direction:ltr!important
 }
 #kinojoLoginModal .kinojo-login-card #kinojoLoginOtp .kinojo-code-otp-cell{
   text-align:center!important;text-indent:0!important;letter-spacing:normal!important;
   display:grid!important;place-items:center!important;line-height:1!important
 }
 #kinojoLoginModal .kinojo-login-card #kinojoLoginOtp .kinojo-code-otp-cell.filled{
   background:#dbeaff!important;color:#154da9!important;border-color:#548bfa!important
 }
 }`
 d.head.append(css)
 // Only paint the preview. Changing value or selection here would break the IME.
 function paint(input){
   if(!input.isConnected)return
   const otp=d.getElementById('kinojoLoginOtp')
   if(!otp)return
   const cells=otp.querySelectorAll('.kinojo-code-otp-cell')
   const chars=Array.from(input.value.normalize('NFC').replace(/\s+/g,'').replace(/[a-z]/g,c=>c.toUpperCase()))
   cells.forEach((cell,i)=>{
     const ch=chars[i]||''
     if(cell.textContent!==ch)cell.textContent=ch
     cell.classList.toggle('filled',!!ch)
   })
   otp.classList.toggle('is-filled',chars.length>=cells.length)
 }
 function update(e){
   const input=e.target
   if(input.id!=='kinojoLoginCodeInput')return
   if(e.type!=='compositionupdate')paint(input)
   // Some Android keyboards update the DOM after compositionupdate.
   if(e.type.startsWith('composition'))w.requestAnimationFrame(()=>paint(input))
 }
 for(const type of ['input','compositionupdate','compositionend','change','focusin'])d.addEventListener(type,update)
}
function patch(text,mode){
 const replace=(a,b)=>{if(text.split(a).length!==2)throw Error('Unexpected input '+a);text=text.replace(a,()=>b)}
 if(mode!=='android')replace('w.kjMounted=true;', 'w.kjMounted=true;('+loginPreview+')(w);')
 if(mode!=='feature'){
   text=mode==='ios'?text.replaceAll('1.0.52','1.0.53'):text.replaceAll('1.5.0','1.5.1')
   replace(" ['터치와 로그인',"," ['패스키 입력','입력한 글자를 가운데에 맞췄어요. 한글을 조합하거나 지울 때도 여섯 칸에 바로 표시돼요.'],\n ['터치와 로그인',")
 }
 return text
}
module.exports={loginPreview,patch}
if(require.main===module)process.stdout.write(patch(require('node:fs').readFileSync(0,'utf8'),process.argv[2]))
