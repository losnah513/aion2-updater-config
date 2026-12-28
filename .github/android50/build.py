"""Build unsigned 1.5.8 from the pinned signed 1.5.7 and Apktool 2.11.1."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo
import hashlib

import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
BASE = 'a9209670bc1bc689de4d65b6d9970cde76995f4ec23a16fba2160cc0d9f353be'
TOOL = '56d59c524fc764263ba8d345754d8daf55b1887818b15cd3b594f555d249e2db'


def edit(path, before, after, count=1):
    source = path.read_text('utf8')
    if source.count(before) != count:
        raise ValueError(f'Unexpected source for {path.name}')
    path.write_bytes(source.replace(before, after).encode())


def native(folder):
    main = folder/'smali/info/kinojo/alert'
    edit(main/'Main$Bridge.smali', ', 0x31\n', ', 0x32\n', 2)
    job=main/'UpdateJob.smali'
    for reg in ('v0','v7','v1'):
        edit(job,'const/16 '+reg+', 0x31','const/16 '+reg+', 0x32')
    edit(folder/'smali_classes3/info/kinojo/alert/Counts.smali','1.5.7','1.5.8')
    for file,regs in [('Main','p1, v0'),('Portal','v1, v4')]:
        prefix='    invoke-virtual {'+regs+'}, Landroid/webkit/WebSettings;->'
        call=prefix+'setAllowContentAccess(Z)V'
        edit(main/(file+'.smali'),call,call+'\n'+prefix+'setSupportZoom(Z)V\n'+prefix+'setBuiltInZoomControls(Z)V\n'+prefix+'setDisplayZoomControls(Z)V')


def update(name, data):
    if name not in ('assets/index.html','assets/site/arcana/index.html','assets/site/arcana/board/index.html','assets/site/pet/view.html'):
        return data
    import re
    text=data.decode().replace('1.5.7','1.5.8')
    guard=(ROOT/'ui/kinojo-zoom.js').read_text()
    tag='<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,minimum-scale=1,user-scalable=no"><script>\n'+guard+'</script>'
    text,count=re.subn(r'<meta name="viewport" content="[^"]+"\s*/?>',lambda m:tag,text,count=1)
    assert count==1
    return text.encode()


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
            updates = {k:apk.read(k) for k in ('classes.dex','classes3.dex')}
        with ZipFile(base) as source, ZipFile(staged, 'x') as out:
            for item in source.infolist():
                name = item.filename
                if name.startswith('META-INF/'):
                    continue
                data = updates[name] if name in updates else source.read(name)
                if name == 'AndroidManifest.xml':
                    data = bytearray(data)
                    assert data[3736:3740] == bytes([49,0,0,0])
                    assert data[968:978] == '1.5.7'.encode('utf-16le')
                    data[3736] = 50
                    data[968:978] = '1.5.8'.encode('utf-16le')
                else:
                    data = update(name, data)
                info = ZipInfo(name)
                info.create_system = 0
                info.compress_type = item.compress_type
                if not info.compress_type:
                    info.extra = bytes((-(out.fp.tell()+30+len(name.encode())))%4)
                out.writestr(info, data)
        with ZipFile(staged) as apk:
            assert apk.testzip() is None
        staged.rename(output)


if __name__ == '__main__':
    build(*map(Path, sys.argv[1:]))
