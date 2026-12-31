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
chanter_app = '{"질풍 난타":"https://kinojo.info/skills/ICON_CH_SKILL_030.png.webp"}'.encode()
chanter_base = '{"질풍 난타": "ICON_CH_SKILL_030.png"}'.encode()
assert merge('arcana/data/skills/chanter.json', chanter_app, chanter_base,
             chanter_base.replace('난타'.encode(),'난무'.encode())) == chanter_app.replace('난타'.encode(),'난무'.encode())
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
base_html = b'<script src="js/gearPlan.js?v=2"></script>'
app_html = base_html.replace(b'v=2', b'v=1') + b'<script src="js/solver.js"></script>'
web_html = base_html.replace(b'v=2', b'v=3')
assert merge("arcana/index.html", app_html, base_html, web_html) == app_html.replace(b'v=1', b'v=3')
css = b'<link rel="stylesheet" href="css/workspace.css?v=1">'
android = css + b'<link rel="stylesheet" href="/app.css">'
assert merge('arcana/index.html', android, css, css.replace(b'v=1',b'v=2')) == android.replace(b'v=1',b'v=2')
shell = b'<script src="../ui/kinojo-common-ui.js?cache=1"></script>'
for entry in ('arcana/index.html', 'm/sanctuary/index.html'):
    assert merge(entry, b'phone', shell, shell.replace(b'1"', b'1&amp;frame=2026122201"')) == b'phone'
    guard = b'<script src="../core/kinojo-route-guard.js?cache=1"></script>'
    updated = guard.replace(b'cache=1', b'cache=2') + shell.replace(b'1"', b'1&amp;frame=2&amp;menu=3"')
    assert merge(entry, b'phone', guard + shell, updated) == b'phone'
shell_base = b"menu\n    setTimeout(()=>loadSanctuaryAlert_(info,0),220);\n    // The shared header can execute\n"
shell_app = b"menu\n    window.addEventListener('kinojo:auth-changed',syncAuthRequiredUi_);\n    // The shared header can execute\n"
download = b'    <a href="/alert/">app</a>\n'
board = b'    <a href="/daevanion/">board</a>\n'
assert merge('ui/kinojo-common-ui.js', shell_app, shell_base + download,
             shell_base.replace(b'menu', b'new menu') + board + download) == shell_app.replace(b'menu', b'new menu')
for asset in (b'kinojo-common-ui.css',b'sanctuary-management-draft.js',b'sanctuary-management-inline-slot.js'):
    base_lookup = b'src="' + asset + b'?cache=10"'
    web_lookup = base_lookup.replace(b'10"',b'10&amp;lookup=2026122301"')
    assert merge('m/sanctuary/index.html', b'phone', base_lookup, web_lookup) == b'phone'

# Keep the legacy frame coherent while allowing later shared changes.
for entry in ("arcana/index.html", "m/sanctuary/index.html", "ui/kinojo-common-ui.js",
              "ui/kinojo-staged-loading.js", "ui/kinojo-public-shell.css"):
    before = git("show", f"{WEB_FIRST_PAINT}^:{entry}")
    after = git("show", f"{WEB_FIRST_PAINT}:{entry}")
    assert without_web_first_paint(entry, after) == before
    assert without_web_first_paint(entry, b"future\n" + after) == b"future\n" + before
    assert b"kj-preparing" not in legacy_source(entry)

# The old WebView cannot load the new shared login and pointer assets.
for entry in GUIDE_HOSTS:
    before = git("show", f"{GUIDE_WEB}^:{entry}")
    after = git("show", f"{GUIDE_WEB}:{entry}")
    assert without_web_guides(entry, after) == before
    assert without_web_guides(entry, b"future\n" + after) == b"future\n" + before
    assert b"guideShare" not in legacy_source(entry)
selector = legacy_source('arcana/js/skillSelector.js')
assert all(key in selector for key in (b'accessoryTabs', b'starRail', b'selectChangedAccessory()'))
assert b'guides.' not in selector and b'pendingView' not in selector
assert b'gearPlan.js?v=2026122610' not in packaged_source('arcana/index.html', legacy_source('arcana/index.html'))

for entry in ("arcana/index.html", "m/sanctuary/index.html", "ui/kinojo-common-ui.css"):
    offline = legacy_source(entry)
    for missing in (b"kinojo-star-motion.js", b"kinojo-login-panel.css", b"&amp;login=2026122603"):
        assert missing not in offline, (entry, missing)
assert merge("legacy/test", b"mobile\nb\nc\n", b"desktop\nb\nc\n",
             b"desktop\nb\nnext\n") == b"mobile\nb\nnext\n"

# Moving the web player across a phone-only wrapper must not mask shared edits.
for entry, root in (("arcana/index.html", b"../"), ("m/sanctuary/index.html", b"../../")):
    meter = b'<script type="module" src="' + root + b'ui/kinojo-bgm-meter.js?v=1"></script>\n'
    style = b'<link rel="stylesheet" href="' + root + b'ui/kinojo-bgm-meter.css?v=1">\n'
    phone = b"mobile\nshared\nold\n"
    web = b"desktop\nshared\nold\n"
    before = style + phone + meter
    after = style + web + meter
    moved = (meter + style).replace(b"?v=1", b"?v=2") + web
    assert merge_legacy_shell(entry, before, after, moved) == phone
    assert merge_legacy_shell(entry, before, after, moved.replace(b"old", b"new")) == phone.replace(b"old", b"new")
    try:
        merge_legacy_shell(entry, before, after, moved.replace(b"desktop", b"other"))
    except ValueError as error:
        assert "Android patch conflict" in str(error)
    else:
        raise AssertionError("Conflicting wrapper edit accepted")

for entry in ("arcana/index.html", "m/sanctuary/index.html", "arcana/js/characterImport.js"):
    before = git("show", f"{WEB_RENDER}^:{entry}")
    after = git("show", f"{WEB_RENDER}:{entry}")
    assert without_web_render(entry, after) == before
    assert without_web_render(entry, b"future\n" + after) == b"future\n" + before

for entry, blob in WEB_READ_BLOBS.items():
    baseline = git("show", f"6eedcaa1:{entry}")
    web = git("show", blob)
    assert without_web_reads(entry, web) == baseline
    assert without_web_reads(entry, b"future\n" + web) == b"future\n" + baseline

for entry, blob in WEB_GUEST_BLOBS.items():
    baseline = git("show", f"{WEB_GUEST_BASE}:{entry}")
    web = git("show", blob)
    assert without_public_home(entry, web) == baseline
    assert without_public_home(entry, web + b"\n/* future */\n") == baseline + b"\n/* future */\n"
