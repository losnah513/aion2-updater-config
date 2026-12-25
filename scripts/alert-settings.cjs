const fs=require('node:fs');
function settings(html,android=false){
 const code=fs.readFileSync(__dirname+'/alert-settings.js','utf8').replace(/\r/g,'')
  .replace(/^ *\/\/ android\n([\s\S]*?)^ *\/\/ end\n/gm,(_,body)=>body.split(/^ *\/\/ ios\n/m)[android?0:1]||'');
 const style='<style id="settingsStyle">'+
 '.settingsIntro{padding:16px;border-radius:16px;background:linear-gradient(120deg,#172f59,#2359b2);color:white;margin:8px 0 16px}.settingsIntro small{font-weight:700;color:#cee1ff}.settingsIntro h2{color:white;font-size:19px;margin:8px 0}.settingsIntro p{font-size:14px;margin:0;color:#edf4ff}'+
 '.settingsGroup{border-radius:16px;background:#f3f6fc;padding:0 14px;margin:10px 0}.settingLink{display:flex;align-items:center;gap:8px;text-align:left;width:100%;padding:12px 0;min-height:52px;font-size:15px;color:#192d4d}.settingLink span{margin-left:auto;color:#435f89;font-size:13px}.settingLink:after{content:"›";font-size:20px;color:#6880a3}.settingsGroup>*+*{border-top:1px solid #dde6f2}.settingsGroup .listrow{border-bottom:0}'+
 '</style>';
 if(html.includes('// settings:start'))return html.replace(/\/\/ settings:start[\s\S]*?\/\/ settings:end\n/,()=>code)
   .replace(/<style id="settingsStyle">.*?<\/style>/,style);
 function patch(pattern,value){
  const next=html.replace(pattern,()=>value);
  if(next===html)throw Error(String(pattern));
  html=next;
 }
 patch('</style>','</style>'+style);
 patch('try{Object.assign(state,JSON.parse(Kino.state()))}catch{}',
  "let needsServer=true;\ntry{const saved=JSON.parse(Kino.state());Object.assign(state,saved);needsServer=!groups.some(g=>g.includes(saved.server))}catch{}");
 patch(/^function choose\(\).*$/m,'');
 patch(android?/^function prefs\(\).*\n/m:/^async function testPush\(\)[\s\S]*?(?=^function guide\()/m,code);
 patch(android?/^ if\(k==='bannerTest'\)[\s\S]*?^ }\n/m:/^ if\(k==='testPush'\).*\n/m,
  " if(k==='about')return aboutApp();\n if(k==='permissions')return notificationPrefs();\n"+
  (android?" if(k==='audioPrefs')return audioPrefs();\n if(k==='nightPrefs')return nightPrefs();\n":""));
 patch(/^ if\(k==='choose'\).*$/m," if(k==='choose'&&groups.some(g=>g.includes(x))){\n  const first=needsServer;state.server=x;store();needsServer=false;close(true);show(true);\n  if(first)return continueStartup();\n  return toast(x+' · 점령전 '+fmt(matchTime()))\n }");
 patch('function close('+(android?'dragged=false':'')+'){','function close('+(android?'dragged=false':'')+'){if(needsServer)return;');
 patch("icon('settings','prefs','알림 환경')","icon('settings','prefs','전체 설정')");
 if(android){
  patch('if(!shade.hidden)prefs();','if(!shade.hidden)(k==="night"?nightPrefs:k==="quiet"?audioPrefs:prefs)();');
  patch('if(Kino.consumeWelcome?.())startWelcome(afterWelcome);else afterWelcome();',
   'function continueStartup(){if(Kino.consumeWelcome?.())startWelcome(afterWelcome);else afterWelcome()}\nif(needsServer)choose();else continueStartup();');
  patch('if(shade.hidden)Kino.background()', 'if(needsServer||shade.hidden)Kino.background()');
  patch("if(!e.target.closest('.bar')","if(needsServer||!e.target.closest('.bar')");
 }else{
  patch("function deepLink(i){","let pendingEvent;\nfunction deepLink(i){if(needsServer){pendingEvent=i;return}");
  patch('returnView();','function continueStartup(){returnView();if(pendingEvent!=null)deepLink(pendingEvent)}\nif(needsServer)choose();else continueStartup();');
 }
 return html;
}
module.exports=settings;
if(require.main===module)process.stdout.write(settings(fs.readFileSync(0,'utf8'),true));
