"""Build unsigned 1.3.5 from the certificate-verified 1.3.4 release."""
import hashlib
import struct
import subprocess
import sys
import tempfile
import zlib
from pathlib import Path
from zipfile import ZipFile, ZipInfo

base = Path(sys.argv[1])
if hashlib.sha256(base.read_bytes()).hexdigest() != '1ce17d4051e5b1fb7b14d83d6f164cf73fac7eff8e6ef3d1b2f75ff238a90d07':
    raise ValueError('Unexpected base APK')


def bump(name, data):
    if name == 'AndroidManifest.xml':
        # versionCode attribute, not the other 32 (minSdkVersion).
        assert data[3724:3728] == struct.pack('<I', 11)
        assert data[3732:3740] == bytes.fromhex('0800001020000000')
        assert data[968:978] == '1.3.4'.encode('utf-16le')
        data[3736] = 33
        data[968:978] = '1.3.5'.encode('utf-16le')
    elif name == 'classes.dex':
        with tempfile.TemporaryDirectory() as work:
            before,after=Path(work)/'base',Path(work)/'patched'
            before.write_bytes(data)
            patch=Path(__file__).with_name('native.patch')
            if sys.platform=='win32':
                import bsdiff4
                after.write_bytes(bsdiff4.patch(bytes(data),patch.read_bytes()))
            else:
                subprocess.run(['bspatch',before,after,patch],check=True)
            data=bytearray(after.read_bytes())
            assert hashlib.sha256(data).hexdigest()=='5d621ee6d1b8b3213f617f6aafe0f8ec71a5a8038a6f6c6b468902b52eeb0058'
    elif name == 'classes3.dex':
        assert data.count(b'1.3.4') == 1
        data = data.replace(b'1.3.4', b'1.3.5')
    if name in ('classes.dex','classes3.dex'):
        data[12:32] = hashlib.sha1(data[32:]).digest()
        data[8:12] = struct.pack('<I', zlib.adler32(data[12:]))
    return data


with tempfile.TemporaryDirectory() as tmp, ZipFile(base) as src, ZipFile(sys.argv[2], 'w') as dst:
    for item in src.infolist():
        name = item.filename
        if name.startswith('META-INF/'):
            continue
        data = bump(name, bytearray(src.read(item)))
        if name == 'assets/index.html':
            page = Path(tmp)/'index.html'
            page.write_bytes(data)
            subprocess.run(['node','-e',"const f=require('fs'),p=process.argv[1];f.writeFileSync(p,require('./scripts/alert-shell.cjs')(f.readFileSync(p,'utf8'),false))",page],check=True)
            data = page.read_bytes()
        if name=='assets/routes.txt':
            data+=b'/arcana/board/index.html\n'
        info = ZipInfo(name)
        # Keep ZIP central-directory bytes identical on the Windows QA host and Linux CI.
        info.create_system = 0
        info.compress_type = item.compress_type
        if not info.compress_type:
            info.extra = bytes((-(dst.fp.tell()+30+len(name.encode())))%4)
        dst.writestr(info,data)

    feature=Path('app/board/feature.js').read_text(encoding='utf8')
    feature+="\nmountFeature(window,new URLSearchParams(location.search).has('account'),v=>location.href='kinojo-ui://'+v)"
    for name,data in [('site/arcana/board/index.html',Path('app/board/index.html').read_bytes()),
                      ('board.js',b'!!document.getElementById("character")'),('feature.js',feature.encode())]:
        info=ZipInfo('assets/'+name)
        info.create_system=0
        info.compress_type=8
        dst.writestr(info,data)
