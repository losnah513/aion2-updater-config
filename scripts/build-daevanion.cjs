// Build class-specific lookup tables from the verified optimizer distribution.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dir=path.resolve(process.argv[2]),out=path.resolve(__dirname,'../daevanion/data');
const read=p=>JSON.parse(fs.readFileSync(path.join(dir,p),'utf8'));
const boards=read('boards.json').slice(0,5), skills=read('node-priority/data.json').classes;
const variants=['focus-next','plans-next'].map(n=>read('optimizer/'+n+'.json'));
const common=read('optimizer/common.json').groups;
const codes=['gladiator','templar','ranger','assassin','elementalist','sorcerer','cleric','chanter','fighter'];
const write=(name,data)=>fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify(data)+'\n');
write('boards',boards.map(b=>({name:b.name,links:b.links,nodes:b.nodes.map(({p,cost,grade,effects,type})=>({p,cost,grade,label:type==='Start'?'시작':effects?.join(' · ')}))})));
for(const [c,s] of Object.entries(skills)){
 const code=codes[Math.floor(boards[0].classes[c].boardId/10)-1];
 const core=[...s.active,...s.passive].filter(t=>t.tier===1).map(t=>t.name);
 const labels=boards.map(b=>Object.fromEntries(Object.entries(b.classes[c].skills).map(([p,t])=>[p,t.effects[0].split(' +')[0]])));
 const stats=common[c].stats.map(t=>t.name);
 const modes=variants.map(v=>{
   const {curves,plans}=v[c];
   const lookup=plans.filter(t=>t.cost<=837);
   assert(lookup.length===838&&lookup.every((t,i)=>t.cost===i));
   return {paths:curves.map(a=>a.map(t=>Buffer.from(t.nodes).toString('base64'))),picks:lookup.map(t=>t.picks)};
 });
 write(code,{className:c,core,labels,stats,modes});
}
