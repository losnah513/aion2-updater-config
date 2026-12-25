"""Build unsigned 1.4.2 from the pinned signed 1.4.1 and Apktool 2.11.1."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo
import hashlib
import json
import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
BASE = 'b85c82ca347b47570db46842f1dac2211a52c18ae6125b8537ef724201917bda'
TOOL = '56d59c524fc764263ba8d345754d8daf55b1887818b15cd3b594f555d249e2db'


def edit(path, before, after, count=1):
    source = path.read_text('utf8')
    if source.count(before) != count:
        raise ValueError(f'Unexpected source for {path.name}')
    path.write_bytes(source.replace(before, after).encode())


def native(folder):
    main = folder/'smali/info/kinojo/alert'
    edit(main/'Main$Bridge.smali', ', 0x27\n', ', 0x28\n', 2)
    edit(main/'UpdateJob.smali', ', 0x27\n', ', 0x28\n', 3)
    edit(folder/'smali_classes3/info/kinojo/alert/Counts.smali', '1.4.1', '1.4.2')
    portal = main/'Portal.smali'
    call = 'Linfo/kinojo/alert/Portal;->syncAlertServer(Landroid/webkit/WebView;)V'
    resume = '    const-string p1, "window.kinoRefreshSession?.()"'
    edit(portal, resume, '    invoke-static {p2}, '+call+'\n'+resume)
    with portal.open('ab') as stream:
        stream.write(b'\n'+(HERE/'server.smali').read_text('utf8').encode())
    # onPageFinished has already checked the origin and path for this tab.
    hook = '    const-string v0, "feature.js"'
    edit(main/'Portal$1.smali', hook, '    invoke-static {p1}, '+call+'\n'+hook)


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
        # The 1.4.1 offline shell predates the character picker. Include
        # the matching Arcana files from signed content revision 47.
        for path, digest in json.loads((HERE/'arcana.json').read_bytes()).items():
            data = (ROOT/'alert/content/29/objects'/digest).read_bytes()
            if hashlib.sha256(data).hexdigest() != digest:
                data = data.replace(b'\r\n',b'\n')
            assert hashlib.sha256(data).hexdigest() == digest and path.startswith('site/arcana/')
            updates['assets/'+path] = data
        updates['assets/site/arcana/board/index.html'] = (ROOT/'app/board/index.html').read_text('utf8').encode()
        with ZipFile(base) as source, ZipFile(staged, 'x') as out:
            for item in source.infolist():
                name = item.filename
                if name.startswith('META-INF/'):
                    continue
                data = updates[name] if name in updates else source.read(name)
                if name == 'AndroidManifest.xml':
                    data = bytearray(data)
                    assert data[3736:3740] == bytes([39,0,0,0])
                    assert data[968:978] == '1.4.1'.encode('utf-16le')
                    data[3736] = 40
                    data[968:978] = '1.4.2'.encode('utf-16le')
                elif name == 'assets/index.html':
                    data = data.replace(b'1.4.1', b'1.4.2')
                    data = subprocess.check_output(['node','scripts/alert-settings.cjs'], input=data, cwd=ROOT)
                elif name == 'assets/site/arcana/js/skillSelector.js':
                    data = subprocess.check_output(['node','scripts/alert-preview.cjs'], input=data, cwd=ROOT)
                if name in ('assets/site/arcana/js/skillSelector.js','assets/site/arcana/board/index.html'):
                    assert b'bindAlertServer' in data and b'bindPreviewLookup' in data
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
