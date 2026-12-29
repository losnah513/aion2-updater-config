"""Build unsigned 1.6.2 from the pinned signed 1.6.1 and Apktool 2.11.1."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo
import hashlib

import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
BASE = '06f91136042be5aad19fbc67c547ac8ccfb35521a56696b60a654a1c2c924765'
TOOL = '56d59c524fc764263ba8d345754d8daf55b1887818b15cd3b594f555d249e2db'


def edit(path, before, after, count=1):
    source = path.read_text('utf8')
    if source.count(before) != count:
        raise ValueError(f'Unexpected source for {path.name}')
    path.write_bytes(source.replace(before, after).encode())


def native(folder):
    main = folder/'smali/info/kinojo/alert'
    edit(main/'Main$Bridge.smali', ', 0x35\n', ', 0x36\n', 2)
    job=main/'UpdateJob.smali'
    for reg in ('v0','v7','v1'):
        edit(job,'const/16 '+reg+', 0x35','const/16 '+reg+', 0x36')
    edit(folder/'smali_classes3/info/kinojo/alert/Counts.smali','1.6.1','1.6.2')

    ring = folder/'smali_classes2/info/kinojo/alert/Ring.smali'
    owner = 'Linfo/kinojo/alert/Ring;'
    source = ring.read_text()
    for method in ('clear()V', 'acknowledge(Z)V'):
        body = source.split('.method '+method)[1].split('.end method')[0]
        for required in ('->removeCallbacksAndMessages(', '->reset()V', '->cancel()V'):
            if required not in body:
                raise ValueError('Missing cleanup in '+method)

    # Reuse the exact "keep previous list" decision for the deadline.
    # Handler.postAtTime uses uptimeMillis. The service holds a wake lock.
    flag = '.field active:Z'
    edit(ring, flag, flag + '\n.field deadline:J')
    keep = '    if-nez p1, :cond_7'
    edit(ring, keep, keep + """
    const-wide/16 v8, 0x0
    iput-wide v8, p0, Linfo/kinojo/alert/Ring;->deadline:J
""")
    original = ring.read_text()
    start = original.index('    iput v6, p0, '+owner+'->mode:I')
    start = original.index('\n',start)
    end = original.index('    invoke-virtual {p0}, '+owner+'->checkMode()V',start)
    old = original[start:end]
    if '0x7530' not in old or '->postDelayed(' not in old or len(old)>1100:
        raise ValueError('Unexpected 1.6.1 timer')
    edit(ring,old,'\n    invoke-direct {p0}, '+owner+'->armDeadline()V\n\n')
    # Timeout has a different callback from manual ACK. No change to preview,
    # direct dismissal, quiet hours or the ordinary push notification.
    callback = (ring.parent/'Ring$$ExternalSyntheticLambda3.smali').read_text()
    if callback.count('->finishRing()V') != 1:
        raise ValueError('Unexpected callback')
    callback = callback.replace('Ring$$ExternalSyntheticLambda3','Ring$Deadline')
    (ring.parent/'Ring$Deadline.smali').write_text(callback.replace('->finishRing()V','->expireGroup()V'))
    with ring.open('a') as f:
        f.write("""
.method private armDeadline()V
    .locals 4
    iget-wide v0, p0, Linfo/kinojo/alert/Ring;->deadline:J
    const-wide/16 v2, 0x0
    cmp-long v2, v0, v2
    if-nez v2, :schedule
    invoke-static {}, Landroid/os/SystemClock;->uptimeMillis()J
    move-result-wide v0
    const-wide/16 v2, 0x7530
    add-long/2addr v0, v2
    iput-wide v0, p0, Linfo/kinojo/alert/Ring;->deadline:J
    :schedule
    iget-object v2, p0, Linfo/kinojo/alert/Ring;->ui:Landroid/os/Handler;
    new-instance v3, Linfo/kinojo/alert/Ring$Deadline;
    invoke-direct {v3, p0}, Linfo/kinojo/alert/Ring$Deadline;-><init>(Linfo/kinojo/alert/Ring;)V
    invoke-virtual {v2, v3, v0, v1}, Landroid/os/Handler;->postAtTime(Ljava/lang/Runnable;J)Z
    return-void
.end method

.method expireGroup()V
    .locals 5
    iget-boolean v0, p0, Linfo/kinojo/alert/Ring;->active:Z
    if-eqz v0, :done
    iget-boolean v0, p0, Linfo/kinojo/alert/Ring;->closing:Z
    if-nez v0, :done
    iget-boolean v0, p0, Linfo/kinojo/alert/Ring;->alarm:Z
    if-eqz v0, :finish
    :try_start
    const-string v1, "missed162"
    const/4 v2, 0x0
    invoke-virtual {p0, v1, v2}, Linfo/kinojo/alert/Ring;->note(Ljava/lang/String;Z)Landroid/app/Notification$Builder;
    move-result-object v0
    const-string v1, "미확인 알림"
    invoke-virtual {v0, v1}, Landroid/app/Notification$Builder;->setSubText(Ljava/lang/CharSequence;)Landroid/app/Notification$Builder;
    invoke-virtual {v0}, Landroid/app/Notification$Builder;->build()Landroid/app/Notification;
    move-result-object v0
    :try_end
    .catch Ljava/lang/Exception; {:try_start .. :try_end} :failed
    invoke-virtual {p0}, Linfo/kinojo/alert/Ring;->finishRing()V
    :notify_start
    const-class v2, Landroid/app/NotificationManager;
    invoke-virtual {p0, v2}, Linfo/kinojo/alert/Ring;->getSystemService(Ljava/lang/Class;)Ljava/lang/Object;
    move-result-object v2
    check-cast v2, Landroid/app/NotificationManager;
    const-string v3, "미확인 알림"
    const/4 v4, 0x2
    invoke-virtual {p0, v2, v1, v3, v4}, Linfo/kinojo/alert/Ring;->channel(Landroid/app/NotificationManager;Ljava/lang/String;Ljava/lang/String;I)V
    iget v1, p0, Linfo/kinojo/alert/Ring;->session:I
    const-string v3, "missed"
    invoke-virtual {v2, v3, v1, v0}, Landroid/app/NotificationManager;->notify(Ljava/lang/String;ILandroid/app/Notification;)V
    :notify_end
    .catch Ljava/lang/Exception; {:notify_start .. :notify_end} :ignored
    :done
    return-void
    :ignored
    move-exception v4
    return-void
    :failed
    move-exception v4
    :finish
    invoke-virtual {p0}, Linfo/kinojo/alert/Ring;->finishRing()V
    return-void
.end method
""")

def update(name, data):
    if name == 'assets/index.html':
        return data.replace(b'1.6.1', b'1.6.2')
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
                    assert data[3736:3740] == bytes([53,0,0,0])
                    assert data[968:978] == '1.6.1'.encode('utf-16le')
                    data[3736] = 54
                    data[968:978] = '1.6.2'.encode('utf-16le')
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
