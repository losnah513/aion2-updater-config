"""KINOJO Play flavor: pinned native core + audited web overlay + API 37 app bundle."""
import base64, hashlib, json, os, re, shutil, subprocess, sys, zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'.github/android29'))
import content
os.chdir(ROOT)
D=Path(os.environ['PLAY_TOOLS']).resolve()
out=Path(os.environ['PLAY_OUT']).resolve()
out.mkdir(exist_ok=True,parents=True)
source=D/'direct.apk'
def run(*args):
    subprocess.run(list(map(str,args)),check=True)
def verify(p,digest):
    if hashlib.sha256(p.read_bytes()).hexdigest()!=digest:
        raise ValueError(p.name)
verify(D/'38.apk','df1431034a4b1a309cd9248712841ce9e32a9eb118cb220532a551199e8e366d')
verify(source,'a760565bf0c0dcd9311c5f41374b34604a520accb540334f6f750b13d331bb38')
verify(D/'apktool.jar','56d59c524fc764263ba8d345754d8daf55b1887818b15cd3b594f555d249e2db')
verify(D/'bundletool.jar','378b5434cd1378bef6b2bc527b8c7f0ff2584b273830335bce54d6d0813c8584')
signer=D/('android-16/apksigner.bat' if os.name=='nt' else 'android-16/apksigner')
expected_cert='b815cc6c04a5d76b541a9ca94cfeda89ba2342eb39c704c5eef3ced3052655ac'
for apk in (source,D/'38.apk'):
    cert=subprocess.check_output([signer,'verify','--print-certs',apk],text=True)
    if re.findall(r'^Signer #\d+ certificate SHA-256 digest: ([0-9a-f]+)$',cert,re.M)!=[expected_cert]:
        raise ValueError('Unexpected signing certificate: '+apk.name)
assert 'AndroidVersion.ApiLevel=37' in (D/'android-37.0/source.properties').read_text()
src=out/'decoded'
run('java','-jar',D/'apktool.jar','d','-f',source,'-o',src)
# Preserve the signed 1.6.3 game-event gate without applying it twice.
assert (src/'smali_classes5/info/kinojo/alert/Guard.smali').is_file()
ns='http://schemas.android.com/apk/res/android'
ET.register_namespace('android',ns)
key='{'+ns+'}'
manifest=ET.parse(src/'AndroidManifest.xml')
root=manifest.getroot()
assert root.get('package')=='info.kinojo.alert.next'
for a in list(root.attrib):
    if 'compileSdk' in a or 'platformBuild' in a:del root.attrib[a]
root.set(key+'versionCode','62')
root.set(key+'versionName','2.0.6')
root.insert(0,ET.Element('uses-sdk',{key+'minSdkVersion':'31',key+'targetSdkVersion':'37'}))
for parent in (root,root.find('application')):
    for child in list(parent):
        if child.get(key+'name') in ['android.permission.REQUEST_INSTALL_PACKAGES','info.kinojo.alert.Install']:
            parent.remove(child)
# Portal.back() is implemented using the legacy Activity callback.
root.find("application").set(key+"enableOnBackInvokedCallback","false")
app=root.find('application')
assert app.get(key+'allowBackup')=='false' and app.get(key+'usesCleartextTraffic')=='false'
app.set(key+'debuggable','false')
for child in app:
    if child.get(key+'exported')=='true' and child.get(key+'name')!='info.kinojo.alert.Main':
        assert child.get(key+'permission')=='android.permission.BIND_JOB_SERVICE'
import updates
update_dex=updates.assemble(out,D,root,src)
manifest.write(src/'AndroidManifest.xml',encoding='utf-8',xml_declaration=True)
# Keep the original component names and preferences. The Play flavor must never
# use the sideload installer or load a stale downloaded HTML/JS override.
def replace(s,old,new):
    assert s.count(old)==1,old
    return s.replace(old,new)
pkg='info/kinojo/alert'
native=src/'smali'/pkg
for p in native.glob('Install*.smali'):p.unlink()
def method(s,signature,code):
    start=s.index(signature+'\n')+len(signature)
    end=s.index('.end method',start)
    return s[:start]+'\n    '+code+'\n'+s[end:]
p=native/'Main.smali'
s=replace(p.read_text(),'# direct methods','.field private playUpdates:Linfo/kinojo/alert/PlayUpdates;\n\n# direct methods')
resume='invoke-super {p0}, Landroid/app/Activity;->onResume()V'
s=replace(s,resume,resume+"""
    iget-object v0, p0, Linfo/kinojo/alert/Main;->web:Landroid/webkit/WebView;
    invoke-static {v0}, Linfo/kinojo/alert/Bulletins;->resume(Landroid/webkit/WebView;)V
    iget-object v0, p0, Linfo/kinojo/alert/Main;->playUpdates:Linfo/kinojo/alert/PlayUpdates;
    if-nez v0, :play_resume
    invoke-static {p0}, Linfo/kinojo/alert/PlayUpdates;->create(Landroid/app/Activity;)Linfo/kinojo/alert/PlayUpdates;
    move-result-object v0
    iput-object v0, p0, Linfo/kinojo/alert/Main;->playUpdates:Linfo/kinojo/alert/PlayUpdates;
    if-eqz v0, :play_skip
    :play_resume
    invoke-virtual {v0}, Linfo/kinojo/alert/PlayUpdates;->resume()V
    :play_skip
""")
pause='.method public onPause()V\n    .locals '
s=replace(s,pause+'0',pause+"""1
    iget-object v0, p0, Linfo/kinojo/alert/Main;->web:Landroid/webkit/WebView;
    invoke-static {v0}, Linfo/kinojo/alert/Bulletins;->pause(Landroid/webkit/WebView;)V
    iget-object v0, p0, Linfo/kinojo/alert/Main;->playUpdates:Linfo/kinojo/alert/PlayUpdates;
    if-eqz v0, :play_skip
    invoke-virtual {v0}, Linfo/kinojo/alert/PlayUpdates;->pause()V
    :play_skip
""")
p.write_text(s)
p=native/'Main$Bridge.smali'
s=p.read_text()
assert s.count('0x37')==2
s=s.replace('0x37','0x3e')
s=method(s,'public transfer()Ljava/lang/String;','.locals 1\n    const-string v0, "idle|0|0|false"\n    return-object v0')
s=replace(s,'invoke-static {v0}, Linfo/kinojo/alert/Install;->begin(Linfo/kinojo/alert/Main;)V','''new-instance v1, Landroid/content/Intent;
    const-string p0, "android.intent.action.VIEW"
    const-string v2, "https://play.google.com/store/apps/details?id=info.kinojo.alert.next"
    invoke-static {v2}, Landroid/net/Uri;->parse(Ljava/lang/String;)Landroid/net/Uri;
    move-result-object v2
    invoke-direct {v1, p0, v2}, Landroid/content/Intent;-><init>(Ljava/lang/String;Landroid/net/Uri;)V
    :try_start_play
    invoke-virtual {v0, v1}, Landroid/app/Activity;->startActivity(Landroid/content/Intent;)V
    :try_end_play
    .catch Landroid/content/ActivityNotFoundException; {:try_start_play .. :try_end_play} :no_market
    return-void
    :no_market
    move-exception v1''')
s=replace(s,'lambda$3$info-kinojo-alert-Main$Bridge()V\n    .locals 1','lambda$3$info-kinojo-alert-Main$Bridge()V\n    .locals 3')
# Keep JavascriptInterface annotations and all existing callers.
state='Linfo/kinojo/alert/AlertState;'
read=state+'->read(Landroid/content/SharedPreferences;)Ljava/lang/String;'
def section(source,signature,start,end,body):
    i=source.index(start,source.index(signature))
    j=source.index(end,i)
    assert '.end method' not in source[i:j]
    return source[:i]+body+source[j:]
s=section(s,'public state()Ljava/lang/String;', '    const-string v1, "state"', '    move-result-object v0\n\n    return-object',f'    invoke-static {{v0}}, {read}\n\n')
s=section(s,'public save(Ljava/lang/String;)V','    invoke-interface {v0}', '    iget-object p1,',f"""    invoke-static {{v0, p1}}, {state}->save(Landroid/content/SharedPreferences;Ljava/lang/String;)Z
    move-result v0
    if-nez v0, :reschedule
    return-void
    :reschedule
""")
s+="""
.method public bulletin()Ljava/lang/String;
    .locals 1
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation
    iget-object v0, p0, Linfo/kinojo/alert/Main$Bridge;->this$0:Linfo/kinojo/alert/Main;
    invoke-static {v0}, Linfo/kinojo/alert/Bulletins;->snapshot(Landroid/content/Context;)Ljava/lang/String;
    move-result-object v0
    return-object v0
.end method

.method public refreshBulletin()V
    .locals 2
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation
    iget-object v0, p0, Linfo/kinojo/alert/Main$Bridge;->this$0:Linfo/kinojo/alert/Main;
    invoke-static {v0}, Linfo/kinojo/alert/Bulletins;->refresh(Landroid/content/Context;)V
    return-void
.end method
"""
p.write_text(s)
p=native/'Tick.smali'
p.write_text(section(p.read_text(),'static declared-synchronized schedule(', '    const-string v5, "state"', '    move-result-object v4\n\n    invoke-direct',f'    invoke-static {{v4}}, {read}\n\n'))
p=native/'UpdateJob.smali'
s=method(p.read_text(),'static ready(Landroid/content/Context;)Z','.locals 1\n    const/4 v0, 0x0\n    return v0')
s=replace(s,'invoke-static/range {p0 .. p0}, Linfo/kinojo/alert/Install;->download(Landroid/content/Context;)Ljava/io/File;','nop')
s=replace(s,'if-le v6, v0, :cond_8\n\n    const/4 v5, 0x1','const/4 v5, 0x0')
p.write_text(s.replace('0x37','0x3e'))
p=src/'smali_classes3'/pkg/'Counts.smali'
p.write_text(replace(p.read_text(),'"1.6.3"','"2.0.6"'))
# No downloadable code on Play. Retain the ABI used by the pinned core.
p=p.parent
for path in p.glob('Bundles*.smali'):path.unlink()
stub='.class public final Linfo/kinojo/alert/Bundles;\n.super Ljava/lang/Object;\n'
stub+='''.method public static start(Landroid/webkit/WebView;)V
    .locals 1
    const-string v0, "file:///android_asset/index.html"
    invoke-virtual {p0,v0}, Landroid/webkit/WebView;->loadUrl(Ljava/lang/String;)V
    return-void
.end method
'''
for sig in ['ready(Landroid/content/Context;)','schedule(Landroid/content/Context;)','pause(Linfo/kinojo/alert/Main;)','resume(Linfo/kinojo/alert/Main;)']:
    stub+='.method public static '+sig+'V\n    .locals 0\n    return-void\n.end method\n'
(p/'Bundles.smali').write_text(stub+'''.method public static open(Landroid/content/res/AssetManager;Ljava/lang/String;)Ljava/io/InputStream;
    .locals 1
    invoke-virtual {p0,p1}, Landroid/content/res/AssetManager;->open(Ljava/lang/String;)Ljava/io/InputStream;
    move-result-object v0
    return-object v0
.end method
.method public static status(Landroid/content/Context;)Ljava/lang/String;
    .locals 1
    const-string v0, "Google Play"
    return-object v0
.end method
''')
assets=src/'assets'
# The APK has its own player. Ignore cache-only URL updates for the
# web BGM meter before applying the legacy first-paint reverse patch.
original_paint=content.without_web_first_paint
def play_paint(path, raw):
    if path.endswith('.html') and path in content.web_first_paint_paths():
        reference=content.git('show',content.WEB_FIRST_PAINT+':'+path)
        tag=rb'kinojo-bgm-meter\.(?:css|js)\?v=\d+'
        known={v.split(b'?')[0]:v for v in re.findall(tag,reference)}
        raw=re.sub(tag,lambda m:known.get(m[0].split(b'?')[0],m[0]),raw)
    return original_paint(path,raw)
content.without_web_first_paint=play_paint
_,files=content.prepare(D/'38.apk')
content.without_web_first_paint=original_paint
# Direct channel #801 omits crystal costs to support older asset maps.
# Replay only the reviewed cost changes into this Play-specific selector.
selector='arcana/js/skillSelector.js'
name='site/'+selector
data=files.get(name,(assets/name).read_bytes())
for rev in (content.WEB_COST,content.WEB_COST_UPDATE):
    data=content.merge('play-cost/'+selector,data,content.git('show',rev+'^:'+selector),content.git('show',rev+':'+selector))
expr=b"'/arcana/assets/images/'+(shining?'shining-noble':'noble')+'.png'"
assert data.count(expr)==1
def embed(icon):
    path='arcana/assets/images/'+icon+'.png'
    raw=Path(path).read_bytes()
    assert path in content.COST_ICONS and raw==content.git('show',content.WEB_COST+':'+path)
    return b"'data:image/png;base64,"+base64.b64encode(raw)+b"'"
files[name]=data.replace(expr,b"(shining?"+embed('shining-noble')+b":"+embed('noble')+b")")
for path,raw in files.items():
    f=assets/path
    # Native Portal provides the header. These entry points also contain
    # keyboard, zoom and login guards that the browser wrapper lacks.
    if path in ('site/arcana/index.html','site/arcana/board/index.html'):
        assert b'@layer kj-login' in f.read_bytes()
        continue
    if f.is_file():f.write_bytes(raw)
p=assets/'feed.json'
feed=json.loads(p.read_bytes())
for field in ('url','sha','bytes'):feed.pop(field,None)
cal=json.loads((ROOT/'cloudflare/alerts/calendar.json').read_text())
assert len(feed['rows'])==len(cal['rows'])==9 and len(cal['groups'])==len(cal['match'])==3
if feed['rev']<=cal['rev']+47:
    for row,delta in zip(feed['rows'],cal['rows']):
        for k in ('days','times','desc'):row[k]=delta[k]
    for k in ('groups','match','label'):feed[k]=cal[k]
    feed['rev']=cal['rev']+47
feed.update(version='2.0.6',build=62)
p.write_text(json.dumps(feed,ensure_ascii=False))
p=assets/'index.html'
s=p.read_text().replace('1.6.3','2.0.5')
s=s[:s.index('let transferTimer;')]+"""function updateInfo(){
 modal('앱 업데이트','<h3>키노조 알리미 2.0.5</h3><p class="hint">앱을 실행하면 Google Play에서 새 버전을 확인해요. 이벤트 시간표는 자동으로 갱신돼요.</p>'+B('Google Play에서 확인','market','primary wide')+B('업데이트 내역','history','btn wide')+B('알림 권한 확인','permit','link wide'))
}
"""+s[s.index('function refreshed(change)'):]
s=s[:s.index("if(k==='install')")]+"""if(k==='market')return Kino.install();"""+s[s.index("if(k==='update')"):]
s=replace(s," ['캐릭터 조회창',"," ['Google Play 2.0.5','앱을 열거나 돌아올 때, 그리고 사용 중에도 공지와 사용 팁을 자동으로 갱신해요.'],\n ['캐릭터 조회창',")
s=replace(s,"function prefs(){",Path(__file__).with_name('bulletins.js').read_text()+"\nfunction prefs(){")
s=replace(s,"settingLink('앱 업데이트','update',","settingLink('공지와 사용 팁','bulletins','콘텐츠 '+bulletin().revision)+settingLink('앱 업데이트','update',")
s=replace(s,"if(k==='market')","if(k==='bulletins')return showBulletin();if(k==='bulletinCheck')return showBulletin(true);if(k==='market')")
# Reuse the pet panel's existing phone rotation dialog in the other three
# Android WebViews. Do not attach it to the alarm activity or to desktop.
guide=(assets/'site/pet/rotation.js').read_text().split('// Each summary')[0]
css=(assets/'site/pet/view.css').read_text()
css=css[css.index('#kj-rotate{display:none'):css.index('@media(max-height:200px)')]
assert guide.strip().endswith('})();') and 'kj-turn-phone' in css
injection=""";if(!document.getElementById('kj-rotate') && location.pathname!='/pet/view.html'){
 const style=document.createElement('style');
 style.textContent="""+json.dumps(css)+""";document.head.append(style);
"""+guide+"}\n"
def phone(doc):
    # Keep the five existing seeded layers and animation clock. Release the
    # temporary canvas backing store as soon as each layer has been serialized.
    doc=replace(doc,"return 'url('+c.toDataURL()+')'", """const url='url('+c.toDataURL()+')'
  c.width=c.height=0
  return url""")
    doc=replace(doc,"w.addEventListener('deviceorientation',sensor)", """let pendingFrame=0, wakeTimer=0
 function wakeOrbit(){
   if(d.hidden||pendingFrame)return
   w.clearTimeout(wakeTimer)
   pendingFrame=w.requestAnimationFrame(step)
 }
 function resumeOrbit(){
   w.removeEventListener('deviceorientation',sensor)
   w.clearTimeout(wakeTimer)
   if(pendingFrame)w.cancelAnimationFrame(pendingFrame)
   pendingFrame=0
   if(d.hidden)return
   if(!reduce.matches)w.addEventListener('deviceorientation',sensor)
   position=true;wakeOrbit()
 }
 d.addEventListener('visibilitychange',resumeOrbit)
 reduce.addEventListener('change',resumeOrbit)
 w.addEventListener('pageshow',resumeOrbit)""")
    doc=replace(doc,"position=true;base=null;x=y=0","position=true;base=null;x=y=0;wakeOrbit()")
    doc=replace(doc,"'scroll',()=>position=true,true","'scroll',()=>{position=true;wakeOrbit()},true")
    doc=replace(doc,"new w.MutationObserver(()=>dirty=true)","new w.MutationObserver(()=>{dirty=true;wakeOrbit()})")
    doc=replace(doc,"function step(t){\n  w.requestAnimationFrame(step)","function step(t){\n  pendingFrame=0")
    doc=replace(doc,"if(!position&&(t-last<40||reduce.matches))return","""if(!position&&reduce.matches)return
  if(!position&&t-last<40){wakeOrbit();return}
  if(!reduce.matches)wakeTimer=w.setTimeout(wakeOrbit,30)""")
    doc=replace(doc,"\n w.requestAnimationFrame(step)","\n resumeOrbit()")

    return replace(doc,"const selectors='#kinojoCodeRequestLookupBtn","const selectors='#kj-rotate i,#kinojoCodeRequestLookupBtn")
p.write_text(phone(replace(s,'installOrbit(window);',injection+'installOrbit(window);')))
import layout
layout.apply(p,src)
p=assets/'feature.js'
p.write_text(phone(layout.native_rotation(injection)+p.read_text()))
p=assets/'site/pet/rotation.js'
p.write_text(layout.native_rotation(p.read_text()))
for p in src.glob('smali*/**/*.smali'):
    assert 'Linfo/kinojo/alert/Install;' not in p.read_text(),p
run('java','-jar',D/'apktool.jar','b',src,'--no-crunch','-o',out/'intermediate.apk')
aapt=D/('android-16/aapt2.exe' if os.name=='nt' else 'android-16/aapt2')
run(aapt,'compile','--dir',src/'res','-o',out/'res.zip')
run(aapt,'link','--proto-format','-I',D/'android-37.0/android.jar','--manifest',src/'AndroidManifest.xml','-o',out/'proto.zip',out/'res.zip')
classes=out/'settings'
shutil.rmtree(classes,ignore_errors=True)
classes.mkdir()
android=D/'android-37.0/android.jar'
compiler=['javac'] if shutil.which('javac') else ['java','-jar',D/'ecj.jar']
run(*compiler,'-source','8','-target','8','-g:none','-cp',android,'-d',classes,Path(__file__).with_name('AlertState.java'))
run('java','-cp',D/'android-16/lib/d8.jar','com.android.tools.r8.D8','--release','--min-api','31','--lib',android,'--output',classes,classes/pkg/'AlertState.class')
import guard
gate=out/'guard'
shutil.rmtree(gate,ignore_errors=True)
gate.mkdir()
offline=sys.argv[1:]==['--offline-qa']
if offline:
    if os.environ.get('GITHUB_EVENT_NAME')!='pull_request' or os.environ.get('KINOJO_ALERT_GATE'):
        raise ValueError("Only use offline QA in pull request tests without a configured endpoint")
    guard.prepare(gate, 'https://offline-qa.invalid/v1/gate', offline=True)
else:
    guard.prepare(gate,os.environ['KINOJO_ALERT_GATE'])
run(*compiler,'-source','8','-target','8','-g:none','-cp',android,'-d',gate,Path(__file__).with_name('Guard.java'),gate/'Stubs.java')
run('java','-cp',D/'android-16/lib/d8.jar','com.android.tools.r8.D8','--release','--min-api','31','--lib',android,'--output',gate,gate/pkg/'Guard.class')
assert all(x.name.startswith('Guard') for x in (src/'smali_classes5').rglob('*.smali'))
with zipfile.ZipFile(out/'base.zip','w',zipfile.ZIP_DEFLATED) as base:
    def add(name,data):
        item=zipfile.ZipInfo(name)
        base.writestr(item,data,zipfile.ZIP_DEFLATED)
    with zipfile.ZipFile(out/'proto.zip') as z:
        for n in sorted(z.namelist()):add('manifest/'+n if n=='AndroidManifest.xml' else n,z.read(n))
    with zipfile.ZipFile(out/'intermediate.apk') as z:
        for n in sorted(z.namelist()):
            if n.endswith('.dex'):add('dex/'+n,(gate/'classes.dex').read_bytes() if n=='classes5.dex' else z.read(n))
    assert 'dex/classes5.dex' in base.namelist() and 'dex/classes6.dex' not in base.namelist()
    add('dex/classes7.dex',update_dex)
    add('dex/classes6.dex',(classes/'classes.dex').read_bytes())
    for f in sorted(assets.rglob('*')):
        if f.is_file():add(f.relative_to(src).as_posix(),f.read_bytes())
bundle=out/('offline-qa.aab' if offline else 'KINOJO-2.0.6.aab')
bundle.unlink(missing_ok=True)
tool=['java','-jar',D/'bundletool.jar']
run(*tool,'build-bundle','--modules='+str(out/'base.zip'),'--output='+str(bundle))
run(*tool,'validate','--bundle='+str(bundle))

# Fail closed without printing file contents or any matched credentials.
with zipfile.ZipFile(bundle) as archive:
    packed=json.loads(archive.read('base/assets/feed.json'))
    if (packed['rev'] != cal['rev']+47 or
        any(packed[k]!=cal[k] for k in ('label','groups','match')) or
        len(packed['rows'])!=len(cal['rows']) or
        any(row[k]!=delta[k] for row,delta in zip(packed['rows'],cal['rows'])
            for k in ('days','times','desc'))):
        raise ValueError('Check embedded calendar against the approved schedule')
    for item in archive.infolist():
        if item.filename.lower().endswith(('.p12','.jks','.keystore','.pem','.key','.env','.map')):
            raise ValueError('Disallowed file type in release')
        raw=archive.read(item)
        if re.search(rb'-----BEGIN [A-Z ]*PRIVATE KEY-----|sb_secret_[A-Za-z0-9_-]{18,}',raw):
            raise ValueError('Private material detected in release')
        for value in re.findall(rb'eyJ[\w-]+\.([\w-]+)\.[\w-]+',raw):
            try:
                role=json.loads(base64.urlsafe_b64decode(value+b'===')).get('role')
            except (ValueError,AttributeError):
                continue
            if role in ('service_role','authenticated','supabase_admin'):
                raise ValueError('Privileged session in release')
