"""Build unsigned 1.5.0 from the pinned signed 1.4.3 and Apktool 2.11.1."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo
import hashlib
import json
import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
BASE = 'ea97c6c0529870697b66983124c4230d42e29f815ffd5b5f6ff49185be5e62fa'
TOOL = '56d59c524fc764263ba8d345754d8daf55b1887818b15cd3b594f555d249e2db'


def edit(path, before, after, count=1):
    source = path.read_text('utf8')
    if source.count(before) != count:
        raise ValueError(f'Unexpected source for {path.name}')
    path.write_bytes(source.replace(before, after).encode())


def native(folder):
    main = folder/'smali/info/kinojo/alert'
    edit(main/'Main$Bridge.smali', ', 0x29\n', ', 0x2a\n', 2)
    edit(main/'UpdateJob.smali', ', 0x29\n', ', 0x2a\n', 3)
    edit(folder/'smali_classes3/info/kinojo/alert/Counts.smali', '1.4.3', '1.5.0')

    (main/'Tap.smali').write_bytes((HERE/'Tap.smali').read_bytes())
    with (main/'Main$Bridge.smali').open('ab') as bridge:
        bridge.write((HERE/'tap-method.txt').read_bytes())
    portal = main/'Portal.smali'
    edit(portal, '(()=>{const dlg=', '(()=>{if(window.kjBack)return window.kjBack();const dlg=')
    edit(portal, r"act(\'page:0\')", "window.exitSheet()")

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
                    assert data[3736:3740] == bytes([41,0,0,0])
                    assert data[968:978] == '1.4.3'.encode('utf-16le')
                    data[3736] = 42
                    data[968:978] = '1.5.0'.encode('utf-16le')
                elif name in ('assets/index.html','assets/feature.js'):
                    mode = 'android' if name.endswith('.html') else 'feature'
                    data = subprocess.check_output(['node', HERE/'mobile.cjs', mode], input=data, cwd=ROOT)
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
