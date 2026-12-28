"""Build unsigned 1.5.7 from the pinned signed 1.5.6 and Apktool 2.11.1."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo
import hashlib

import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
BASE = '425ae969fe3a4847a3ce62a09bc2ad26d988d5e499440ae0e40d60a906f88db1'
TOOL = '56d59c524fc764263ba8d345754d8daf55b1887818b15cd3b594f555d249e2db'


def edit(path, before, after, count=1):
    source = path.read_text('utf8')
    if source.count(before) != count:
        raise ValueError(f'Unexpected source for {path.name}')
    path.write_bytes(source.replace(before, after).encode())


def native(folder):
    main = folder/'smali/info/kinojo/alert'

    edit(main/'Main$Bridge.smali', ', 0x30\n', ', 0x31\n', 2)
    job=main/'UpdateJob.smali'
    for reg in ('v0','v7'):
        edit(job,'const/16 '+reg+', 0x30\n','const/16 '+reg+', 0x31\n')
    edit(job,'v1, 0x30\n\n    if-le p0','v1, 0x31\n\n    if-le p0')
    edit(folder/'smali_classes3/info/kinojo/alert/Counts.smali', '1.5.6','1.5.7')
    portal=main/'Portal.smali'
    edit(portal,'const/4 v0, 0x4\n\n    new-array v1','const/4 v0, 0x5\n\n    new-array v1')
    edit(portal,'filled-new-array {v3, v2, v4, v5}', 'const-string v1, "https://kinojo.info/pet/view.html"\n\n    filled-new-array {v3, v2, v4, v5, v1}')
    edit(portal,'const/4 v0, 0x3\n\n    if-gt p1','const/4 v0, 0x4\n\n    if-gt p1')
    edit(portal,'    const-string p2, "/arcana/"','''    const/4 v0, 0x4
    if-ne p2, v0, :standard
    const-string p2, "/pet/view.html"
    goto :goto_0
    :standard
    const-string p2, "/arcana/"''')
    edit(main/'Portal$1.smali','    const-string v0, "arcana.js"','''    const/4 v1, 0x4
    if-ne v0, v1, :standard
    const-string v0, "pet-ready.js"
    goto :goto_0
    :standard
    const-string v0, "arcana.js"''')

from shell import patch
views={'assets/site/pet/'+name:(ROOT/'pet'/name).read_bytes() for name in ('view.html','view.css','view.js','rotation.js','stars.js')}
def update(name,data):
    if name=='assets/routes.txt':
        return data.rstrip()+b'\n'+b''.join((key[len('assets/site'):]+'\n').encode() for key in views)
    if name=='assets/index.html':
        return patch(data.decode().replace('1.5.6','1.5.7')).encode()
    if name=='assets/feature.js':
        return b"if(location.pathname!='/pet/view.html'){\n"+data+b'\n}'
    return data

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
                    assert data[3736:3740] == bytes([48,0,0,0])
                    assert data[968:978] == '1.5.6'.encode('utf-16le')
                    data[3736] = 49
                    data[968:978] = '1.5.7'.encode('utf-16le')
                else:
                    data = update(name, data)
                info = ZipInfo(name)
                info.create_system = 0
                info.compress_type = item.compress_type
                if not info.compress_type:
                    info.extra = bytes((-(out.fp.tell()+30+len(name.encode())))%4)
                out.writestr(info, data)
            for name,data in {**views,'assets/pet-ready.js':b"location.pathname==='/pet/view.html' && typeof window.kjBack==='function'"}.items():
                info=ZipInfo(name)
                info.create_system=0
                out.writestr(info,data,compress_type=8)
        with ZipFile(staged) as apk:
            assert apk.testzip() is None
        staged.rename(output)


if __name__ == '__main__':
    build(*map(Path, sys.argv[1:]))
