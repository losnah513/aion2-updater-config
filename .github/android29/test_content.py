from content import *
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.exceptions import InvalidSignature

key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
m = decode(MANIFEST.read_bytes())
test = encode(m, key, key.public_key())
try:
    decode(test)
except InvalidSignature:
    pass
else:
    raise AssertionError("Wrong signing key accepted")
assert merge("x", b"app\nb\nc\n", b"a\nb\nc\n", b"a\nb\nweb\n") == b"app\nb\nweb\n"
try:
    merge("x", b"app", b"base", b"web")
except ValueError:
    pass
else:
    raise AssertionError("Conflict missed")
for name, data in [("site/config.json", b"{}"), ("site/a.js", b"// ?access="),
                   ("site/../x.css", b"x"), ("site/x.js", b"let = ;")]:
    try:
        validate(name, data)
    except (ValueError, subprocess.CalledProcessError):
        continue
    raise AssertionError(name)
print("Signature, merge and rejection tests passed")
