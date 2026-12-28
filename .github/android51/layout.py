"""Bundle the web tool header into both offline clients without a network dependency."""
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]

def tools():
    web=(ROOT/'ui/kinojo-unified.js').read_text()
    block=web[web.index('const toolRows='):web.index('// Fit complete rows')]
    block=block.replace('&&doc!==document','').replace('new Event(\'resize\')',"new win.Event('resize')")
    return block + """
function mountTool(doc){
 if(!doc||doc.defaultView.location.search.includes('account'))return;
 const mount=()=>{
  const row=doc.querySelector('.kjTopLayout');
  if(!row?.querySelector('#kjSwitch')||!row.querySelector('.kj-welcome,#dvHero,.arcana-character-entry'))return false;
  for(const title of row.querySelectorAll(':scope>h1,.kjHeading strong'))title.style.setProperty('display','none','important');
  toolHeader(doc);
  const css=doc.createElement('style');
  css.textContent=`
    [data-tool-header]{row-gap:0!important}
    html body .arcana-page:has([data-tool-header]){padding:0!important;margin-block:0!important;min-height:0!important;height:100dvh!important}
    html body:has(.arcana-page [data-tool-header]){padding:0!important;margin:0!important;min-height:0!important}
    html body .kjSimulation:has(>.layout){padding-top:0!important;margin-block:0!important}
    html body .dv #workspace.orbApp:has([data-tool-header]){padding:0 0 5px!important;width:min(1280px,100vw - 2 * max(env(safe-area-inset-left),env(safe-area-inset-right),clamp(10px,calc(6vw - 26px),32px)))!important;margin-inline:auto!important;box-sizing:border-box!important;row-gap:0!important}
    #workspace.orbApp #kjTop .kjHeading{justify-content:end}
  `;
  doc.head.append(css);
  row.style.setProperty('row-gap','0','important');
  const identity=doc.querySelector('#identity');
  if(identity){
   const refresh=()=>{if(identity.textContent==='이해도 시뮬레이터')identity.textContent='캐릭터 미선택'};
   refresh();new MutationObserver(refresh).observe(identity,{childList:true});
  }
  doc.defaultView.dispatchEvent(new doc.defaultView.Event('resize'));
  return true;
 };
 if(!mount()){
  const ready=new MutationObserver(()=>{if(mount())ready.disconnect()});
  ready.observe(doc.body,{childList:true,subtree:true});
 }
}
"""

def shell(s):
    old="if(page)info.textContent=page===3?'이해도 시뮬레이터':navs[page];"
    assert s.count(old)==1
    s=s.replace(old,"""head.classList.toggle('toolMode',!!page);
 if(page)info.textContent=['','아르카나 스킬 시뮬레이터','데바니온','이해도 시뮬레이터'][page];""")
    return s.replace('</style><body>',"""#app>header.toolMode .right{flex:1;min-width:0;justify-content:space-between;gap:5px}
#app>header.toolMode #kjTools{margin-left:6px;padding-left:10px;border-left:1px solid #cbd6e1;color:#125aab;font-size:15px;font-weight:800;letter-spacing:-.04em}
@container device (width < 520px){
 #app>header.toolMode{position:relative;align-items:flex-start;padding-top:4px}
 #app>header.toolMode .right{justify-content:flex-end;align-self:center;margin-top:-4px}
 #app>header.toolMode #kjTools{position:absolute;left:clamp(6px,3vw,20px);bottom:3px;border:0;padding:0;margin:0;font-size:12px}
 #app>header.toolMode .logo{font-size:16px}
 #app>header.toolMode .logo img{width:23px;height:23px}
 #app>header.toolMode .badge{height:21px;font-size:11px;padding-block:0}
}
</style><body>""",1)
