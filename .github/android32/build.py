"""Build unsigned 1.3.4 from the certificate-verified 1.3.3 release."""
import hashlib
import struct
import subprocess
import sys
import tempfile
import zlib
from pathlib import Path
from zipfile import ZipFile, ZipInfo

base = Path(sys.argv[1])
if hashlib.sha256(base.read_bytes()).hexdigest() != '9bff893d2f214a96e920f1a97068130fb19d05d6c1fddbdc9b5513561629e82b':
    raise ValueError('Unexpected base APK')


def bump(name, data):
    if name == 'AndroidManifest.xml':
        # versionCode attribute, not the other 31 (minSdkVersion).
        assert data[3724:3728] == struct.pack('<I', 11)
        assert data[3732:3740] == bytes.fromhex('080000101f000000')
        assert data[968:978] == '1.3.3'.encode('utf-16le')
        data[3736] = 32
        data[968:978] = '1.3.4'.encode('utf-16le')
    elif name == 'classes.dex':
        # Main.Bridge pendingNotes/seenNotes and UpdateJob ready/status/sync.
        for pos, reg in [(0xa22a,3),(0xa3dc,2),(0xca50,1),(0xcb7a,7),(0xcc3a,0)]:
            assert data[pos:pos+4] == bytes([0x13,reg,31,0])
            data[pos+2] = 32
    elif name == 'classes3.dex':
        assert data.count(b'1.3.3') == 1
        data = data.replace(b'1.3.3', b'1.3.4')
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
            subprocess.run(['node','scripts/alert-board.cjs','android',page],check=True)
            data = page.read_bytes()
        info = ZipInfo(name)
        # Keep ZIP central-directory bytes identical on the Windows QA host and Linux CI.
        info.create_system = 0
        info.compress_type = item.compress_type
        if not info.compress_type:
            info.extra = bytes((-(dst.fp.tell()+30+len(name.encode())))%4)
        dst.writestr(info,data)
