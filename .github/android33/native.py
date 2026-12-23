"""Reproduce delta from pinned build 32. Run with smali/baksmali 2.5.2 jars on class path in an empty temp directory."""
from pathlib import Path
import subprocess, sys, zipfile, bsdiff4
base=zipfile.ZipFile(sys.argv[1]).read('classes.dex')
Path('base.dex').write_bytes(base.replace(b'dex\n040',b'dex\n039',1))
subprocess.run(['java','-cp','*','org.jf.baksmali.Main','d','base.dex'],check=True)
def edit(name,a,b,count=1):
    file=Path('out/info/kinojo/alert',name+'.smali')
    s=file.read_text(encoding='utf8')
    assert s.count(a)==count,(name,a)
    file.write_text(s.replace(a,b),encoding='utf8')
for name,n in [('Main$Bridge',2),('UpdateJob',3)]:
    edit(name,', 0x20\n',', 0x21\n',n)
# Keep system/cutout insets, excluding the temporary IME.
edit('Main','move-result-object p1\n\n    .line 27','move-result-object p1\n    move-object p1, v0\n\n    .line 27')
a='invoke-virtual {v1}, Landroid/view/Window;->getInsetsController()Landroid/view/WindowInsetsController;'
edit('Main',a,'const/16 v0, 0x30\n    invoke-virtual {v1, v0}, Landroid/view/Window;->setSoftInputMode(I)V\n    const/4 v0, 0x0\n    '+a)
edit('Portal','const/4 v0, 0x3','const/4 v0, 0x5')
edit('Portal','.registers 7\n\n    .line 20','.registers 9\n\n    .line 20')
edit('Portal','filled-new-array {v3, v1, v2}', '''const-string v4, "https://kinojo.info/arcana/board/"
    const-string v5, "https://kinojo.info/arcana/?view=mobile&account=1"
    filled-new-array {v3, v1, v2, v4, v5}''')
edit('Portal','const/4 v0, 0x2\n\n    if-gt p1','const/4 v0, 0x4\n\n    if-gt p1')
edit('Portal','const-string p2, "/arcana/"','''const/4 v0, 0x3
    if-ne p2, v0, :arc
    const-string p2, "/arcana/board/"
    goto :verify
    :arc
    const-string p2, "/arcana/"
    :verify''')
a='iget v2, v0, Landroid/widget/FrameLayout$LayoutParams;->height:I'
edit('Portal',a,'''iget-object v2, p0, Linfo/kinojo/alert/Portal;->owner:Linfo/kinojo/alert/Main;
    iget-object v2, v2, Linfo/kinojo/alert/Main;->web:Landroid/webkit/WebView;
    invoke-virtual {v2}, Landroid/webkit/WebView;->getScale()F
    move-result v2
    const/high16 v3, 0x42500000    # 52 CSS pixels
    mul-float/2addr v2, v3
    invoke-static {v2}, Ljava/lang/Math;->round(F)I
    move-result v2
    iput v2, v0, Landroid/widget/FrameLayout$LayoutParams;->topMargin:I
    sub-int/2addr v1, v2
    '''+a)
a='const/4 v1, 0x1\n\n    if-ne v0, v1, :cond_25'
edit('Portal$1',a,'''const/4 v1, 0x3
    if-ne v0, v1, :other
    const-string v0, "board.js"
    goto :goto_27
    :other
    '''+a)
edit('Portal','if-ne p1, v4, :cond_43','''const/4 v5, 0x3
    if-lt p1, v5, :existing
    const-string v3, "화면 준비 중…"
    goto :goto_45
    :existing
    if-ne p1, v4, :cond_43''')
# Only fixed UI notifications. No native bridge or credentials in network views.
a='if-nez p2, :cond_17'
cases=''
for i,key in enumerate(['signed','guest','close']):
    cases+=f'''const-string p2, "kinojo-ui://{key}"
    invoke-virtual {{p2, v1}}, Ljava/lang/String;->equals(Ljava/lang/Object;)Z
    move-result p2
    if-eqz p2, :next{i}
    const-string p2, "window.kjStatus?.(\\\"{key}\\\")"
    invoke-static {{p2}}, Linfo/kinojo/alert/Main;->post(Ljava/lang/String;)V
    return v0
    :next{i}
    '''
edit('Portal$1',a,'''if-eqz p2, :subframe
    invoke-virtual {p1}, Landroid/net/Uri;->toString()Ljava/lang/String;
    move-result-object v1
    '''+cases+'''goto :cond_17
    :subframe''')
a='invoke-virtual {p1, p2, v1}, Landroid/webkit/WebView;->evaluateJavascript(Ljava/lang/String;Landroid/webkit/ValueCallback;)V'
edit('Portal$1',a,a+"""
    iget-object p2, p0, Linfo/kinojo/alert/Portal$1;->this$0:Linfo/kinojo/alert/Portal;
    iget-object p2, p2, Linfo/kinojo/alert/Portal;->owner:Linfo/kinojo/alert/Main;
    invoke-virtual {p2}, Linfo/kinojo/alert/Main;->getAssets()Landroid/content/res/AssetManager;
    move-result-object p2
    const-string v0, "feature.js"
    invoke-virtual {p2,v0}, Landroid/content/res/AssetManager;->open(Ljava/lang/String;)Ljava/io/InputStream;
    move-result-object p2
    invoke-static {p2}, Linfo/kinojo/alert/UpdateJob;->read(Ljava/io/InputStream;)Ljava/lang/String;
    move-result-object p2
    const/4 v1, 0x0
    """+a)

subprocess.run(['java','-cp','*','org.jf.smali.Main','a','--api','29','out','-o','new.dex'],check=True)
Path(__file__).with_name('native.patch').write_bytes(bsdiff4.diff(base,Path('new.dex').read_bytes()))
