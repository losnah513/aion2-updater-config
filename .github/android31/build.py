"""Rebuild the pinned 1.3.3 package from the official 1.3.2 archive."""
import base64, hashlib, json, subprocess, sys, tempfile
from pathlib import Path
from zipfile import ZipFile, ZipInfo

folder = Path(__file__).parent
src = Path(sys.argv[1])
if hashlib.sha256(src.read_bytes()).hexdigest() != 'c47eb806dec69cc8982496b13b0cc9108d9830b7b2221de0630f65556a013c33':
    raise ValueError('Unexpected base APK')
delta = json.loads((folder/'delta.json').read_text())
assert set(delta) == {'AndroidManifest.xml','classes.dex','classes3.dex','assets/index.html','assets/site/sanctuary/css/public.css'}
with tempfile.TemporaryDirectory() as tmp, ZipFile(src) as old, ZipFile('aligned.apk','w') as out:
    for item in old.infolist():
        name = item.filename
        if name.startswith('META-INF/'):
            continue
        data = old.read(item)
        if name in delta:
            a,b,d = (Path(tmp)/n for n in ('old','new','diff'))
            a.write_bytes(data)
            d.write_bytes(base64.b64decode(delta.pop(name),validate=True))
            subprocess.run(['bspatch',a,b,d],check=True)
            data = b.read_bytes()
        info = ZipInfo(name)
        info.compress_type = item.compress_type
        if not info.compress_type:
            offset = out.fp.tell()+30+len(name.encode())
            info.extra = bytes((-offset)%4)
        out.writestr(info,data)
assert not delta
