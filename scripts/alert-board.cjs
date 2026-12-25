// Run from the repository root. Android and the home-screen app use the same panel.
const fs=require('node:fs'),crypto=require('node:crypto');
const preview=require('./alert-preview.cjs');
const read=p=>fs.readFileSync(p,'utf8').replace(/\r\n/g,'\n');
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
function replace(s,from,to){
  if(s.split(from).length!==2)throw Error('Expected one '+from);
  return s.replace(from,()=>to);
}
// The board uses the app's existing offline API snapshot, not the website's
// full set of admin endpoints. Keep both panels on the same client contract.
function clientModule(name){
  const path='/core/kinojo-'+name+'.js';
  for(const n of [3,4]){
    const entry=JSON.parse(read('app/pack'+n+'.json'))[path];
    if(entry)return Buffer.from(entry[1],'base64').toString().replace(/\r\n/g,'\n');
  }
  throw Error('Missing '+path);
}
function panel(){
  const icons={};
  for(const file of fs.readdirSync('app/board/icons').sort()){
    if(file.endsWith('.png'))icons[file.slice(11,-4)]='data:image/png;base64,'+fs.readFileSync('app/board/icons/'+file).toString('base64');
  }
  if(Object.keys(icons).length!==17)throw Error('Missing board icons');
  const body=read('app/board/layout.html')
    .replace(/https:\/\/assets\.playnccdn\.com\/[^"]+?board_icon_(\w+)\.png/g,(_,k)=>icons[k]);
  const css=read('app/board/layout.css');
  const data={};
  for(const f of fs.readdirSync('daevanion/data').sort()){
    if(f.endsWith('.json'))data[f.slice(0,-5)]=read('daevanion/data/'+f);
  }
  const skillFiles={};
  data.skills=read('daevanion/skills/index.json');
  for(const skills of Object.values(JSON.parse(data.skills))){
    for(const {icon} of Object.values(skills)){
      skillFiles[icon]??=fs.readFileSync('daevanion/skills/'+icon+'.webp').toString('base64');
    }
  }
  const {url,publishableKey}=JSON.parse(read('config.json')).supabase;
  const json=o=>JSON.stringify(o).replace(/</g,'\\u003c');
  // Keep the class plans as strings until a character selects one.
  // The app owns its search header and has no website login picker.
  const app=read('daevanion/app.js');
  const desktop=app.match(/function openPanel\(id,[\s\S]*?(?=function reset\(\))/)[0];
  const mobile=replace(preview.board(app),desktop,read('app/board/drawer.js')+'\n')
    .replaceAll("openPanel('settingsBody')","openPanel(null)")
    .replace("if(current && !$('steps').hidden)openPanel(null);","if(current)$('steps').closest('details').open=false;");
  const js=[
    'window.KinojoSkillFiles='+json(skillFiles)+';',
    'window.KinojoBoardIcons='+json(icons)+';',
    // Reuse one short object URL per icon across the SVG nodes.
    'for(const [k,url] of Object.entries(KinojoBoardIcons)){const bytes=Uint8Array.from(atob(url.split(",")[1]),c=>c.charCodeAt(0));KinojoBoardIcons[k]=URL.createObjectURL(new Blob([bytes],{type:"image/png"}))}',
    'window.KINOJO_SUPABASE_CONFIG='+json({enabled:true,url,publishableKey})+';',
    'window.KinojoBoardData='+json(data)+';',
    replace(read('core/kinojo-supabase-client.js'),'let remoteConfigLoaded = false;', 'let remoteConfigLoaded = true;'),read('arcana/js/classService.js'),
    ...['supabase-rpc','supabase-features','auth-session','auth-service'].map(k=>clientModule(k).replace(/^\s*\/\*[\s\S]*?\*\//,'')),
    read('app/board/auth-ui.js'),read('arcana/js/characterCarousel.js'),
    ...fs.readdirSync('assets/images/classes').filter(n=>/^class_icon_.*[.]png$/.test(n)).map(n=>"for(const job of ArcanaApp.classService.list)if(job.icon.endsWith("+json(n)+"))job.icon="+json('data:image/png;base64,'+fs.readFileSync('assets/images/classes/'+n).toString('base64'))+';'),
    mobile,read('app/board/phone.js')
  ].join('\n;\n');
  return '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>데바니온</title><style>'+
    [css,read('arcana/css/characterCarousel.css'),read('app/board/login.css'),...['phone','drawer','accent','flat'].map(k=>read('app/board/'+k+'.css'))].join('\n')+'</style><body>'+body+'<script>'+js+'</script></body></html>\n';
}
function tabs(s){
  s=replace(s,"navs=['알림','성역','아르카나']","navs=['알림','성역','아르카나','데바니온']");
  s=replace(s,"['bell','team','gem']","['bell','team','gem','board']");
  return replace(s,"gem:'M12","board:'M12 3l9 9-9 9-9-9zM12 8l4 4-4 4-4-4zM3 3h2v2H3zM19 3h2v2h-2zM3 19h2v2H3zM19 19h2v2h-2z',\ngem:'M12");
}
function android(src){
  let s=tabs(src);
  const split=s.indexOf('let promptedBuild=0;');
  if(split<0)throw Error('Unknown version block');
  s=s.slice(0,split)+s.slice(split).replaceAll('1.3.3','1.3.4');
  s=replace(s,'function panelLayout(){',read('app/board/android.js')+'\nfunction panelLayout(){');
  s=replace(s,'Kino.panel(shade.hidden?page:0,','boardLayout(page===3 && shade.hidden);\n Kino.panel(shade.hidden && page!==3?page:0,');
  return replace(s,'__BOARD_BASE64__',Buffer.from(panel()).toString('base64'));
}
if(process.argv[2]==='android'){
  fs.writeFileSync(process.argv[3],android(fs.readFileSync(process.argv[3],'utf8')));
}else{
  let index=require('./alert-settings.cjs')(require('./alert-shell.cjs')(read('app/index.html'),true));fs.writeFileSync('app/index.html',index);
  const overlay='app/character-panel.json';
  const pack=JSON.parse(read(overlay));
  const selector=pack['/arcana/js/skillSelector.js'];
  selector[1]=Buffer.from(preview.arcana(Buffer.from(selector[1],'base64').toString())).toString('base64');
  const panelData=JSON.stringify(pack);
  fs.writeFileSync(overlay,panelData);
  const html=panel();
  fs.writeFileSync('app/board/index.html',html);
  let sw=read('app/sw.js').replace(/'[a-f0-9]{64}'(?=\)throw Error\('stale character panel'\))/,()=>"'"+hash(panelData)+"'");
  if(!sw.includes(hash(panelData)))throw Error('Missing panel hash');
  const files=JSON.parse(sw.match(/FILES=(.*?),ROUTES/)[1]);
  for(const path of Object.keys(files)){
    if(path.endsWith('.json'))files[path]=hash(fs.readFileSync(path.slice(1)));
  }
  files['/app/']=hash(index);
  files['/app/board/']=hash(html);
  const rev=hash(JSON.stringify(files)).slice(0,15);
  sw=sw.replace(/^const VERSION=.*?,ROUTES=/,()=>"const VERSION='1.0.51',REV='"+rev+"',FILES="+JSON.stringify(files)+',ROUTES=');
  if(!sw.includes('"/app/board/"',sw.indexOf('ROUTES=')))sw=sw.replace('ROUTES=[','ROUTES=["/app/board/", ');
  fs.writeFileSync('app/sw.js',sw);
}
