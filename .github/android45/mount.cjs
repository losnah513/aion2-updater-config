const fs=require('node:fs')
const skin=fs.readFileSync('ui/kinojo-orbit.js','utf8')
let input=fs.readFileSync(0,'utf8')
const start=input.indexOf('// KINOJO Orbit. Presentation only.')
const end=input.indexOf('\ninstallOrbit(window);\n',start)+'\ninstallOrbit(window);\n'.length
if(start<0||end<=start)throw Error('Missing installed UI')
input=input.slice(0,start)+skin+input.slice(end)
if(process.argv[2]==='android'){
 const marker=" ['별빛과 데바니온',"
 if(!input.includes(marker))throw Error('Missing release notes')
 input=input.replaceAll('1.5.2','1.5.3').replace(marker," ['보드와 효과 보기','주신마다 개방률을 원으로 표시해요. 가로 화면에서도 효과를 바로 전환하고, 전체 보기에서 스킬과 능력치를 확인할 수 있어요.'],\n"+marker)
}
process.stdout.write(input)
