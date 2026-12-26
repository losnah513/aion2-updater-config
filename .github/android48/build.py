"""Build unsigned 1.5.6 from the pinned signed 1.5.4 and Apktool 2.11.1."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo
import hashlib

import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
BASE = '55fe2a3d505058d01a74c1907f6d045efc6ae5fe0d4d480ef14d1b17a28ef0f4'
TOOL = '56d59c524fc764263ba8d345754d8daf55b1887818b15cd3b594f555d249e2db'


def edit(path, before, after, count=1):
    source = path.read_text('utf8')
    if source.count(before) != count:
        raise ValueError(f'Unexpected source for {path.name}')
    path.write_bytes(source.replace(before, after).encode())


def native(folder):
    main = folder/'smali/info/kinojo/alert'
    edit(main/'Main$Bridge.smali', ', 0x2e\n', ', 0x30\n', 2)
    edit(main/'UpdateJob.smali', ', 0x2e\n', ', 0x30\n', 3)
    edit(folder/'smali_classes3/info/kinojo/alert/Counts.smali', '1.5.4', '1.5.6')


    # The shared build-29 overlay supplies an incompatible shell. Keep these
    # three views together with feature.js, even on upgrades with cached files.
    bundles = folder/'smali_classes3/info/kinojo/alert/Bundles.smali'
    method = '.method public static open(Landroid/content/res/AssetManager;Ljava/lang/String;)Ljava/io/InputStream;'
    content = bundles.read_text('utf8')
    start = content.index(method)
    marker = content.index('    .line 29', start)
    prefix = content[start:marker]
    guards = ''
    for path in ('site/arcana/index.html', 'site/arcana/board/index.html', 'site/arcana/js/skillSelector.js'):
        guards += f"""
    const-string v0, "{path}"
    invoke-virtual {{v0, p1}}, Ljava/lang/String;->equals(Ljava/lang/Object;)Z
    move-result v0
    if-nez v0, :bundled_view
"""
    edit(bundles, prefix, prefix+guards+'\n')
    check = '    if-nez v0, :cond_0\n\n    invoke-virtual {p0, p1}, Landroid/content/res/AssetManager;->open'
    edit(bundles, check, check.replace('    invoke-virtual', '    :bundled_view\n    invoke-virtual'))


def update(name, data):
    # The native toolbar already exists before mountFeature starts.
    if name in ("assets/site/arcana/index.html", "assets/site/arcana/board/index.html"):
        anchor = b"@layer kj-login,kj-simulator;"
        assert data.count(anchor) == 1
        css = (b"@layer kj-login{html body .kinojo-topbar{display:none!important}"
               b"html body.kinojo-shell-page{padding-top:0!important;--kinojo-topbar-height:0px!important}}")
        return data.replace(anchor, anchor + css)
    if name == 'assets/index.html':
        assert b'1.5.4' in data
        return data.replace(b'1.5.4', b'1.5.6')
    if name == 'assets/feature.js':
        assert b"priority.textContent='@layer kj-orbit;'" in data
        return data.replace(b"priority.textContent='@layer kj-orbit;'", b"priority.textContent='@layer kj-login,kj-orbit;'")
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
                    assert data[3736:3740] == bytes([46,0,0,0])
                    assert data[968:978] == '1.5.4'.encode('utf-16le')
                    data[3736] = 48
                    data[968:978] = '1.5.6'.encode('utf-16le')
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
