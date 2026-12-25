const fs=require('node:fs')
const skin=fs.readFileSync('ui/kinojo-orbit.js','utf8')
let input=fs.readFileSync(0,'utf8')
const type=process.argv[2]
if(type==='feature')input+='\n;'+skin
else{
 const marker=" ['패스키 입력',"
 if(!input.includes(marker))throw Error('Missing release notes')
 input=input.replace(marker," ['별빛과 데바니온','버튼과 스위치에 별빛을 더했어요. 보드에서 활성·비활성 효과를 확인하고, 아르카나의 현재와 추천 옵션을 나란히 보세요.'],\n"+marker)
 if(type==='ios'){
  input=input.replaceAll('1.0.53','1.0.54').replace('mountFeature(f.contentWindow,n===3,v=>window.kjStatus(v));','$&\n    installOrbit(f.contentWindow);')
 }else input=input.replaceAll('1.5.1','1.5.2')
 input=input.replace('</body>',()=>'<script>\n'+skin+'\n</script></body>')
}
process.stdout.write(input)
