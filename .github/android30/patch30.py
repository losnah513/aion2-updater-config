from pathlib import Path as P
def edit(f,x,y):
 p=P(f);s=p.read_text();assert x in s,x;p.write_text(s.replace(x,y))
d='apk/smali/info/kinojo/alert/'
for a in ['Main$Bridge','UpdateJob']:edit(d+a+'.smali','0x1d\n','0x1e\n')
edit('apk/apktool.yml','versionCode: 29','versionCode: 30')
edit('apk/apktool.yml','1.3.1','1.3.2')
m=d+'Main.smali'
x='invoke-super {p0}, Landroid/app/Activity;->onResume()V'
edit(m,x,x+'\n    invoke-static {p0}, Linfo/kinojo/alert/Bundles;->resume(Linfo/kinojo/alert/Main;)V')
with open(m,'a') as out:out.write("""
.method public onPause()V
    .locals 0
    invoke-static {p0}, Linfo/kinojo/alert/Bundles;->pause(Linfo/kinojo/alert/Main;)V
    invoke-super {p0}, Landroid/app/Activity;->onPause()V
    return-void
.end method
""")
x='    .line 93\n'
edit(d+'Portal$1.smali',x,x+"""    const-string v0, "if(!window.kjWatch){window.kjWatch=true;for(const k of ['input','change','submit'])document.addEventListener(k,()=>window.kjEditing=true,true);document.addEventListener('click',e=>{if(e.target.closest('form,[role=dialog],.skill-row,[aria-pressed]'))window.kjEditing=true},true)}"
    const/4 v1, 0x0
    invoke-virtual {p1, v0, v1}, Landroid/webkit/WebView;->evaluateJavascript(Ljava/lang/String;Landroid/webkit/ValueCallback;)V
""")
f='apk/assets/index.html'
edit(f,'</style>',P('common.css').read_text()+'</style>')
edit(f,'function applyContent(',P('common.js').read_text().replace('ICON','alarm-logo.png')+'function applyContent(')
edit(f,'if(next.rev<=data.rev||!shade.hidden||page)return;','if(next.rev<=data.rev||!shade.hidden)return;\n if(!page)announceCalendar();')
edit(f,'else if(!page&&shade.hidden&&remote.rev>data.rev)','else if(shade.hidden&&remote.rev>data.rev)')
edit(f,"['이용 통계 변경',","['자동 업데이트','앱으로 돌아오면 새 시간표와 화면을 반영해요.'],\n ['이용 통계 변경',")
p=P(f);a,b=p.read_text().split('let promptedBuild=0;');p.write_text(a+'let promptedBuild=0;'+b.replace('1.3.1','1.3.2'))
edit('src/Counts.java','1.3.1','1.3.2')
