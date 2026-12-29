"""Build unsigned 1.6.1 from the pinned signed 1.6.0 and Apktool 2.11.1."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo
import hashlib

import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
BASE = '8f65b81b10a6f1869fff53edfc0b81a0416e04303ca6d7b51fca22328ef419e9'
TOOL = '56d59c524fc764263ba8d345754d8daf55b1887818b15cd3b594f555d249e2db'


def edit(path, before, after, count=1):
    source = path.read_text('utf8')
    if source.count(before) != count:
        raise ValueError(f'Unexpected source for {path.name}')
    path.write_bytes(source.replace(before, after).encode())


def native(folder):
    main = folder/'smali/info/kinojo/alert'
    edit(main/'Main$Bridge.smali', ', 0x34\n', ', 0x35\n', 2)
    job=main/'UpdateJob.smali'
    for reg in ('v0','v7','v1'):
        edit(job,'const/16 '+reg+', 0x34','const/16 '+reg+', 0x35')
    edit(folder/'smali_classes3/info/kinojo/alert/Counts.smali','1.6.0','1.6.1')

    # Only onStartCommand arms the deadline. watch() also calls checkMode
    # every second, so scheduling inside checkMode would keep extending it.
    ring = folder/'smali_classes2/info/kinojo/alert/Ring.smali'
    owner = 'Linfo/kinojo/alert/Ring'
    finish = owner + '$$ExternalSyntheticLambda3;'
    handler = 'Landroid/os/Handler;'
    source = ring.read_text('utf8')
    callback = (ring.parent/'Ring$$ExternalSyntheticLambda3.smali').read_text()
    if owner + ';->finishRing()V' not in callback:
        raise ValueError('Unexpected end-of-session callback')
    for method in ('clear()V', 'acknowledge(Z)V'):
        body = source.split('.method '+method)[1].split('.end method')[0]
        for required in ('->removeCallbacksAndMessages(', '->reset()V', '->cancel()V'):
            if required not in body:
                raise ValueError('Missing cleanup in '+method)

    # p1,p2,v0,v1 are dead here. The existing handler is cleared on ACK,
    # replacement and teardown. The separate push notification stays intact.
    anchor = f'    iput v6, p0, {owner};->mode:I'
    edit(ring, anchor, anchor + f"""
    iget-object p1, p0, {owner};->ui:{handler}
    new-instance p2, {finish}
    invoke-direct {{p2, p0}}, {finish}-><init>({owner};)V
    const-wide/16 v0, 0x7530
    invoke-virtual {{p1, p2, v0, v1}}, {handler}->postDelayed(Ljava/lang/Runnable;J)Z
""")


def update(name, data):
    if name == 'assets/index.html':
        return data.replace(b'1.6.0', b'1.6.1')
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
            updates = {k:apk.read(k) for k in ('classes.dex','classes2.dex','classes3.dex')}
        with ZipFile(base) as source, ZipFile(staged, 'x') as out:
            for item in source.infolist():
                name = item.filename
                if name.startswith('META-INF/'):
                    continue
                data = updates[name] if name in updates else source.read(name)
                if name == 'AndroidManifest.xml':
                    data = bytearray(data)
                    assert data[3736:3740] == bytes([52,0,0,0])
                    assert data[968:978] == '1.6.0'.encode('utf-16le')
                    data[3736] = 53
                    data[968:978] = '1.6.1'.encode('utf-16le')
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
