"""Build unsigned 1.3.6 from the certificate-verified 1.3.5 release."""
import hashlib, base64
import struct
import subprocess
import sys
import tempfile
import zlib
from pathlib import Path
from zipfile import ZipFile, ZipInfo

base = Path(sys.argv[1])
if hashlib.sha256(base.read_bytes()).hexdigest() != '2a4a232c310731484270b22737b6a96b70cf6aaeeac0f17bb560cf54a4c4b211':
    raise ValueError('Unexpected base APK')


def bump(name, data):
    if name == 'AndroidManifest.xml':
        # versionCode attribute, not the other 32 (minSdkVersion).
        assert data[3724:3728] == struct.pack('<I', 11)
        assert data[3732:3740] == bytes.fromhex('0800001021000000')
        assert data[968:978] == '1.3.5'.encode('utf-16le')
        data[3736] = 34
        data[968:978] = '1.3.6'.encode('utf-16le')
    elif name in ('classes.dex','classes2.dex'):
        with tempfile.TemporaryDirectory() as work:
            before,after=Path(work)/'base',Path(work)/'patched'
            before.write_bytes(data)
            patch=Path(work)/'native.patch'
            patch.write_bytes(base64.b64decode(Path(__file__).with_name(name+'.patch64').read_bytes()))
            if sys.platform=='win32':
                import bsdiff4
                after.write_bytes(bsdiff4.patch(bytes(data),patch.read_bytes()))
            else:
                subprocess.run(['bspatch',before,after,patch],check=True)
            data=bytearray(after.read_bytes())
    elif name == 'classes3.dex':
        assert data.count(b'1.3.5') == 1
        data = data.replace(b'1.3.5', b'1.3.6')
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
            data=data.replace(b'1.3.5',b'1.3.6')
        if name=='assets/site/arcana/board/index.html':
            data=Path('app/board/index.html').read_bytes()
        info = ZipInfo(name)
        # Keep ZIP central-directory bytes identical on the Windows QA host and Linux CI.
        info.create_system = 0
        info.compress_type = item.compress_type
        if not info.compress_type:
            info.extra = bytes((-(dst.fp.tell()+30+len(name.encode())))%4)
        dst.writestr(info,data)

    info=ZipInfo('classes4.dex')
    info.create_system=0
    info.compress_type=8
    dst.writestr(info,base64.b64decode(Path(__file__).with_name('gate64').read_bytes()))
