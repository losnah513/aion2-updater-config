"""Build unsigned 1.6.3 from the pinned signed 1.6.2 and Apktool 2.11.1."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo
import hashlib

import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
BASE = '06d7fa3a23dd0c98629193f043fb08481b181745aaa13e116803d8e89d7c7a02'
TOOL = '56d59c524fc764263ba8d345754d8daf55b1887818b15cd3b594f555d249e2db'


def edit(path, before, after, count=1):
    source = path.read_text('utf8')
    if source.count(before) != count:
        raise ValueError(f'Unexpected source for {path.name}')
    path.write_bytes(source.replace(before, after).encode())


def native(folder):
    main = folder/'smali/info/kinojo/alert'
    edit(main/'Main$Bridge.smali', ', 0x36\n', ', 0x37\n', 2)
    job=main/'UpdateJob.smali'
    for reg in ('v0','v7','v1'):
        edit(job,'const/16 '+reg+', 0x36','const/16 '+reg+', 0x37')
    edit(folder/'smali_classes3/info/kinojo/alert/Counts.smali','1.6.2','1.6.3')

    tick=main/'Tick.smali'
    guard='Linfo/kinojo/alert/Guard;'
    edit(tick,'Linfo/kinojo/alert/Maintenance;->gate',guard+'->gate')
    edit(folder/'smali_classes2/info/kinojo/alert/Ring.smali',
         'Linfo/kinojo/alert/Maintenance;->muted',guard+'->muted')
    hook='    invoke-static {p1}, Linfo/kinojo/alert/Tick;->schedule(Landroid/content/Context;)V'
    edit(tick,hook,"""    invoke-static {p0, p1, p2}, Linfo/kinojo/alert/Guard;->pre(Landroid/content/BroadcastReceiver;Landroid/content/Context;Landroid/content/Intent;)Z
    move-result v0
    if-eqz v0, :regular_tick
    return-void
    :regular_tick
"""+hook)
    at='    const-string v4, "at"'
    edit(tick,at,'    invoke-static {p0, v3}, '+guard+'->schedule(Landroid/content/Context;Lorg/json/JSONObject;)V\n'+at)

def compile_guard(tmp):
    import os
    android=Path(os.environ['ANDROID_HOME'])
    lib=android/'platforms/android-35/android.jar'
    stubs=tmp/'Stubs.java'
    stubs.write_text("""package info.kinojo.alert;
import android.content.*;
class Maintenance {static String URL_BASE,PUBLIC;}
class Tick {static boolean ok(Context c){return false;} static void deliver(Context c,Intent i){}}
class Main {}
""")
    dex=tmp/'dex'
    dex.mkdir()
    subprocess.run(['javac','-g:none','-source','8','-target','8','-cp',lib,'-d',tmp,stubs,HERE/'Guard.java'],check=True)
    subprocess.run([android/'build-tools/35.0.0/d8','--min-api','31','--lib',lib,'--output',dex,tmp/'info/kinojo/alert/Guard.class'],check=True)
    return (dex/'classes.dex').read_bytes()

def update(name,data):
    if name!='assets/index.html': return data
    html=data.decode().replace('1.6.2','1.6.3')
    hook="+settingLink('알림 우선순위','order')"
    action="function act(a){"
    assert html.count(hook)==html.count(action)==1
    row="""+'<div class="listrow">'+txt('정시 알림','오전 9시 ~ 오후 8시')+sw('hourly',!!state.hourly,'정시 알림')+'</div>'"""
    return html.replace(hook,row+hook).replace(action,action+"""
 if(a==='hourly'){state.hourly=!state.hourly;store();prefs();return}
""").encode()

def build(base, tool, output):
    for path, expected in [(base, BASE), (tool, TOOL)]:
        if hashlib.sha256(path.read_bytes()).hexdigest() != expected:
            raise ValueError(f'Unexpected input {path}')
    if output.exists():
        raise FileExistsError(output)
    with tempfile.TemporaryDirectory(dir=output.resolve().parent) as tmp:
        folder = Path(tmp)/'src'
        intermediate = Path(tmp)/'dex.apk'
        staged = Path(tmp)/'aligned.apk'
        cmd = ['java', '-jar', tool]
        subprocess.run(cmd+['d', '-r', '-o', folder, base], check=True)
        native(folder)
        subprocess.run(cmd+['b', folder, '-o', intermediate], check=True)
        with ZipFile(intermediate) as apk:
            updates = {k:apk.read(k) for k in ('classes.dex','classes2.dex','classes3.dex')}
        with ZipFile(base) as source, ZipFile(staged, 'x') as out:
            for item in source.infolist():
                name = item.filename
                if name.startswith('META-INF/'):
                    continue
                data = updates[name] if name in updates else source.read(name)
                if name == 'AndroidManifest.xml':
                    data = bytearray(data)
                    assert data[3736:3740] == bytes([54,0,0,0])
                    assert data[968:978] == '1.6.2'.encode('utf-16le')
                    data[3736] = 55
                    data[968:978] = '1.6.3'.encode('utf-16le')
                else:
                    data = update(name, data)
                info = ZipInfo(name)
                info.create_system = 0
                info.compress_type = item.compress_type
                if not info.compress_type:
                    info.extra = bytes((-(out.fp.tell()+30+len(name.encode())))%4)
                out.writestr(info, data)
            info=ZipInfo('classes5.dex')
            info.create_system=0
            info.compress_type=8
            out.writestr(info,compile_guard(Path(tmp)))
        with ZipFile(staged) as apk:
            assert apk.testzip() is None
        staged.rename(output)


if __name__ == '__main__':
    build(*map(Path, sys.argv[1:]))
