"""Publish only the public APK signing block, never the keystore or APK assets."""
from pathlib import Path
from hashlib import sha256
from base64 import b64encode
from struct import unpack_from
import json
signed=Path('signed.apk').read_bytes()
offset=unpack_from('<I', signed, len(signed)-6)[0]
assert signed[offset-16:offset]==b'APK Sig Block 42'
start=offset-8-unpack_from('<Q',signed,offset-24)[0]
assert 0<offset-start<=65536
assert signed[:start]==Path('aligned.apk').read_bytes()[:start]
Path('signature.json').write_text(json.dumps(dict(sha256=sha256(signed).hexdigest(),block=b64encode(signed[start:offset]).decode(),start=start)))
