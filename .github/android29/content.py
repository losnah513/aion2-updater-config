"""Rebuild the complete Android 29 overlay from the original signed release."""
import base64
import hashlib
from functools import lru_cache
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import zipfile

from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding
from cryptography.hazmat.primitives.serialization import pkcs12

BASE = "5996837030d1c4eda8f70e07988aff132f8662ce"
APK = "c399cd9003ddf4ccda9135cfd1741c9fd172b32400289a075d8eb024d6467e3c"
ROOT = Path("alert/content/29")
MANIFEST = ROOT / "manifest.json"
GEAR = "arcana/js/gearPlan.js"
WORKER = "arcana/js/solver.js"
PUBLIC = serialization.load_pem_public_key(Path(__file__).with_name("android29.pub").read_bytes())


def check(ok, message):
    if not ok:
        raise ValueError(message)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def git(*args):
    return subprocess.check_output(["git", *args])


def decode(raw, public=PUBLIC):
    envelope = json.loads(raw)
    body = base64.b64decode(envelope["body"], validate=True)
    public.verify(base64.b64decode(envelope["signature"], validate=True),
                  body, padding.PKCS1v15(), hashes.SHA256())
    m = json.loads(body)
    check(m["type"] == "kinojo-content-v1" and m["build"] == 29
          and 0 < m["rev"] < 2**31, "Unexpected content channel")
    return m


def encode(m, key, public=PUBLIC):
    body = json.dumps(m, separators=(",", ":")).encode()
    sig = key.sign(body, padding.PKCS1v15(), hashes.SHA256())
    raw = json.dumps(dict(body=base64.b64encode(body).decode(),
                          signature=base64.b64encode(sig).decode())).encode()
    check(len(raw) <= 131072 and decode(raw, public) == m, "Invalid signed manifest")
    return raw


def merge(name, app, base, web):
    if app == base or app == web:
        return web
    if web == base:
        return app
    # The packaged Arcana map uses compact JSON and its own icon URLs.
    if name == 'arcana/data/skills/chanter.json':
        old, new = '"질풍 난타"'.encode(), '"질풍 난무"'.encode()
        if base.count(old) == 1 and web == base.replace(old, new):
            check(app.count(old) == 1 and new not in app and
                  'ICON_CH_SKILL_030.png' in json.loads(app)['질풍 난타'], 'Unexpected Chanter icon')
            return app.replace(old, new)
    # The APK owns alerts. Keep its listener when adjacent web menu handlers change.
    if name == 'ui/kinojo-common-ui.js':
        start = b'    setTimeout(()=>loadSanctuaryAlert_(info,0),220);'
        end = b'    // The shared header can execute'
        listener = b"    window.addEventListener('kinojo:auth-changed',syncAuthRequiredUi_);\n"
        if base.count(start) == base.count(end) == 1 and listener + end in app:
            alerts = base[base.index(start):base.index(end)]
            if alerts and web.count(alerts) == 1:
                base = base.replace(alerts, listener)
                web = web.replace(alerts, listener)
        # The packaged drawer omits the app download and web-only board.
        for href in (b'/alert/', b'/daevanion/'):
            anchor = b'<a href="' + href + b'"'
            if anchor not in app:
                pattern = rb'(?m)^ +' + re.escape(anchor) + rb'[^\n]*</a>\n'
                base = re.sub(pattern, b'', base)
                web = re.sub(pattern, b'', web)
        if b"href:'/daevanion/'" not in app:
            web = re.sub(rb"(?m)^ +[{]key:'daevanion',label:'[^']+',href:'/daevanion/'[}],?\n", b'', web)
    # Web-only shell cache keys must not override packaged navigation or script order.
    if name in ('arcana/index.html', 'm/sanctuary/index.html'):
        web = re.sub(rb'(/ui/kinojo-(?:common-ui|bgm-navigation)[.]js[?][^"]+?)(?:&amp;(?:frame|menu|arcana)=[0-9]+)+(?=")', rb'\1', web)
        if name == 'm/sanctuary/index.html':
            # Web lookup cache keys do not change the packaged file paths.
            web = re.sub(rb'((?:kinojo-common-ui[.]css|sanctuary-management-(?:draft|inline-slot)[.]js)[?][^"]+?)&amp;lookup=[0-9]+(?=")', rb'\1', web)
        guard = rb'/core/kinojo-route-guard[.]js[?]cache=[0-9]+(?=")'
        original_guard = re.search(guard, base)
        if original_guard:
            web = re.sub(guard, original_guard[0], web)
        if web == base:
            return app
    # The APK keeps its own script order and worker tags. Replay version-only
    # changes for shared scripts and stylesheets without replacing the Android HTML wrapper.
    if name == "arcana/index.html":
        pattern = rb'((?:<script src="js/[A-Za-z0-9_-]+[.]js|<link rel="stylesheet" href="css/[A-Za-z0-9_-]+[.]css)[?]v=)([0-9]+)(">(?:</script>)?)'
        old = {m[1]: m[2] for m in re.finditer(pattern, base)}
        for m in re.finditer(pattern, web):
            prefix, version, suffix = m.groups()
            if prefix not in old or old[prefix] == version:
                continue
            prior = prefix + old[prefix] + suffix
            if base.count(prior) != 1:
                continue
            updated, count = re.subn(re.escape(prefix) + rb'[0-9]+' + re.escape(suffix),
                                    lambda _: m[0], app)
            if count == 1:
                app = updated
                base = base.replace(prior, m[0])
        if base == web:
            return app
    with tempfile.TemporaryDirectory() as d:
        paths = [Path(d) / k for k in ("app", "base", "web")]
        for p, data in zip(paths, (app, base, web)):
            p.write_bytes(data)
        r = subprocess.run(["git", "merge-file", "-p", *paths], stdout=subprocess.PIPE)
        check(r.returncode == 0, "Android patch conflict: " + name)
        return r.stdout


def worker(original, before, after):
    prefix = "window.kinoSolver="
    check(original.startswith(prefix.encode()), "Unexpected worker")
    code = json.loads(original.decode()[len(prefix):].rstrip(";\n"))
    target = before.decode().strip()
    check(code.count(target) == 1, "Worker source mismatch")
    result = code.replace(target, after.decode().strip())
    syntax(result.encode())
    return (prefix + json.dumps(result, ensure_ascii=False) + ";").encode()


def syntax(data):
    subprocess.run(["node", "--check"], input=data, check=True, stderr=subprocess.PIPE)


def info(data):
    return {"bytes": len(data), "sha256": sha(data)}


def validate(name, data):
    check(re.fullmatch(r"site/[a-zA-Z0-9_./-]+\.(js|html|css|png|webp|json|svg|woff2)", name)
          and ".." not in name and "//" not in name and not name.endswith("/config.json"), name)
    check(0 < len(data) <= 6 * 1024**2, "Asset size: " + name)
    check(not any(k in data.lower() for k in
                  (b"readkey", b"private key", b"?access=", b"sb_secret_", b"service_role")), name)
    if name.endswith(".js"):
        syntax(data)
    if name.endswith(".json"):
        json.loads(data)


def without_web_meter(web):
    web = re.sub(rb'(?m)^<link rel="stylesheet" href="(?:\.\./)*ui/kinojo-bgm-meter\.css\?v=\d+">\n', b'', web)
    web = re.sub(rb'(?m)^<script type="module" src="(?:\.\./)*ui/kinojo-bgm-meter\.js\?v=\d+"></script>\n', b'', web)
    return web


def packaged_source(path, web):
    """Keep web-only assets out of the offline wrappers."""
    if path == "arcana/index.html":
        # The offline solver is refreshed by the signed content manifest.
        web = web.replace(b'js/gearPlan.js?v=2026122616', b'js/gearPlan.js?v=2026122324')
    if path.endswith('index.html'):
        web = web.replace(b'<script defer src="../ui/kinojo-orbit.js?v=2026122602"></script>\n', b'')
        web = without_web_meter(web)
    if path in ('m/sanctuary/index.html', 'sanctuary/index.html'):
        web = re.sub(rb'(?m)^<link data-page-theme rel="stylesheet" href="(?:\.\./)+ui/kinojo-page-theme\.css\?v=\d+">\n\n', b'', web)
        web = re.sub(rb'(?m)^<link data-page-theme rel="stylesheet" href="(?:\.\./)+ui/legion-controls\.css\?v=\d+">\n', b'', web)
        web = web.replace(b'host.js?v=26122404', b'host.js?v=26121726')
        web = web.replace(b'fixed.js?v=26122404', b'fixed.js?v=26121727')
    elif path in ('sanctuary/temporary/fixed.js', 'sanctuary/temporary/host.js'):
        web = web.replace(b'weekly.css?v=26122404', b'weekly.css?v=26121726')
        web = web.replace(b"  more.className='team-detail'\n", b'')
    elif path == 'sanctuary/temporary/weekly.css':
        web = web.removeprefix(b'@import url("/ui/legion-controls.css?v=2026122404");\n')
        web = web.removesuffix(b"""
/* The team builder renders in its own shadow root. */
#result .panel,#result .rolebar {border-radius:16px}
#result .rail button,#result .actions button,#result .options button,button.primary {border-radius:10px}
#result .rail button.on small {color:inherit}
#result .role,#result .vacant {border-radius:8px}
""")
    return web


# The live revision 42 predates the web-only player, preview and shell redesign.
# For those divergent files, merge future edits against the reviewed web snapshot
# and its signed phone counterpart, not the previous desktop layout.
SHELL_BASE = "0c5d11827701f9eff4627e2e50ac39bc65e0c97c"
SHELL_FILES = {
    'arcana/index.html', 'arcana/js/skillSelector.js', 'm/sanctuary/index.html',
    'core/kinojo-auth-ui.js', 'core/kinojo-motion.css', 'core/kinojo-motion.js',
    'ui/kinojo-admin-notifications.js', 'ui/kinojo-common-ui.js',
    'ui/kinojo-data-layout.css', 'ui/kinojo-home-bgm.css',
    'ui/kinojo-home-bgm.js', 'ui/kinojo-public-shell.css',
}


# Build 29 has no Orbit loader, login panel stylesheet or new skill view.
# Exclude the coordinated web/PWA shell migration as a unit. Replay later
# changes on the compatible wrapper, stopping on overlapping edits.
WEB_SHELL = "d08c1f44eda87e3d5cbe9c491ce7cacdd01dbd29"
WEB_SHELL_FILES = {
    "arcana/index.html", "arcana/css/workspace.css", "arcana/js/characterCarousel.js",
    "arcana/js/skillSelector.js", "core/kinojo-auth-ui.js", "ui/kinojo-common-ui.css",
    "m/sanctuary/index.html", "sanctuary/css/public.css", "app/board/index.html",
}


def merge_legacy_shell(path, before, after, current):
    # Web player placement can overlap the Android-only script order.
    # Remove only the web meter tags on all three sides before merging.
    if path in ("arcana/index.html", "m/sanctuary/index.html"):
        before, after, current = map(without_web_meter, (before, after, current))
    # Both shells share accessory selection next to the web-only page reset.
    if path == "arcana/js/skillSelector.js" and b'function selectChangedAccessory(' in current:
        old = b'ri=Math.max(0,keys.findIndex((_,i)=>changes(rowsFor(true,i))))'
        before, after = (src.replace(old, b'selectChangedAccessory()') for src in (before, after))
    return merge("legacy/" + path, before, after, current)


# Build 29 has its own skill editor and no web guide dialog. Undo only the
# coordinated web sharing change, retaining subsequent compatible edits.
GUIDE_WEB = "020d83234699027b03791e11e9a6b0a81f44a366"
GUIDE_HOSTS = {"arcana/index.html", "arcana/js/skillSelector.js", "arcana/js/app.js"}
GUIDE_MODULE = "arcana/js/guideShare.js"


def without_web_guides(path, current):
    if path not in GUIDE_HOSTS:
        return current
    before = git("show", f"{GUIDE_WEB}^:{path}")
    after = git("show", f"{GUIDE_WEB}:{path}")
    # Preserve accessory tabs in the offline editor but omit their web-only
    # link state together with the rest of the guide bridge.
    if path == "arcana/js/skillSelector.js":
        current = current.replace(b'if(!pendingView)selectChangedAccessory()', b'selectChangedAccessory()')
        bridge = rb'(?ms)^ const guides=A[.]guides=A[.]guideShare\(A,\{.*?^ \}\)$'
        match = re.search(bridge, current)
        if match:
            after = re.sub(bridge, lambda _: match[0], after)
    if path == "arcana/index.html":
        tag = rb'js/skillSelector[.]js[?]v=\d+'
        match = re.search(tag, current)
        if match and match[0] not in after:
            after = re.sub(tag, match[0], after)
    return merge("web-guides/" + path, before, after, current)


# The desktop/Fold web chrome in #769 is not part of the packaged UI.
# Reverse just that commit on shared paths before replaying later changes.
WEB_LAYOUT = "9668d2254a5d03be5b6940187b063870f2389f64"


@lru_cache(maxsize=1)
def web_layout_paths():
    return set(git("diff", "--diff-filter=M", "--name-only", WEB_LAYOUT + "^", WEB_LAYOUT).decode().splitlines())


def without_web_layout(path, current):
    if path not in web_layout_paths():
        return current
    before = git("show", f"{WEB_LAYOUT}^:{path}")
    after = git("show", f"{WEB_LAYOUT}:{path}")
    return merge("web-layout/" + path, before, after, current)


# Build 29 uses its own player, tabs and lookup shell. Peel off #774
# before #769 so the new web cache keys do not collide with removed tags.
WEB_RENDER = "4d75b493a594ecf64ac19b5a92aa4e8bd326c771"


@lru_cache(maxsize=1)
def web_render_paths():
    return set(git("diff", "--diff-filter=M", "--name-only", WEB_RENDER + "^", WEB_RENDER).decode().splitlines())


def without_web_render(path, current):
    if path not in web_render_paths():
        return current
    before = git("show", f"{WEB_RENDER}^:{path}")
    after = git("show", f"{WEB_RENDER}:{path}")
    return merge("web-render/" + path, before, after, current)


# The simulator requires Portal panel 4 in build 49. Preserve the old
# native navigation. Strip #777 web BGM tags and #778 menu edits before #774.
WEB_PET = "074a0f2d96d9b02f860ac6ff3f61a6852c96dbbc"


# The legacy APK has neither the web lookup bundle nor the document zoom script.
# Undo only #787 before replaying later shared edits onto that native shell.
WEB_LOOKUP = "c63b9c294cc92318f3e1c6aca29d47057820040a"


# The native shell still builds its heading and filters at runtime. Undo the
# web-only frame as a unit before merging older HTML and lookup changes.
WEB_FIRST_PAINT = "96752e509fabfa09e80acd8bd530eafd898b08bb"
WEB_COST = "81b2a81a1ce121f9af6311988a4c7d6f65b5fb46"
WEB_COST_UPDATE = "f7887c4a9bdd942b75cfa1bd544048570095b22b"
COST_ICONS = {"arcana/assets/images/noble.png", "arcana/assets/images/shining-noble.png"}


@lru_cache(maxsize=1)
def web_first_paint_paths():
    return set(git("diff", "--diff-filter=M", "--name-only", WEB_FIRST_PAINT + "^",
                   WEB_FIRST_PAINT, "--", "*.html", "ui/*.js", "ui/*.css").decode().splitlines())


def without_web_first_paint(path, current):
    if path not in web_first_paint_paths():
        return current
    before = git("show", f"{WEB_FIRST_PAINT}^:{path}")
    after = git("show", f"{WEB_FIRST_PAINT}:{path}")
    if path in ("arcana/index.html", "m/sanctuary/index.html"):
        # Ignore later web-only meter version changes near the frame edit.
        current = current.replace(b'kinojo-bgm-meter.css?v=26123021"', b'kinojo-bgm-meter.css?v=26122820"')
        current = current.replace(b'kinojo-bgm-meter.js?v=26123021"', b'kinojo-bgm-meter.js?v=26122810"')
    return merge("web-first-paint/" + path, before, after, current)


# Keep browser-only polling and retry changes out of the signed WebView.
# Pin only the affected blobs so unrelated later edits still merge.
WEB_READ_BLOBS = {
    "core/kinojo-auth-service.js": "3c2e8edaa22340ff05dcc9a38f78e8d7801d9add",
    "core/kinojo-supabase-features.js": "312dd2b612eabaad4e105184b77c8f6cb5d64813",
    "core/kinojo-supabase-rpc.js": "49756e1a7200d94fe07e75c03b0af8130e9f7946",
    "sanctuary-management/js/sanctuary-management.js": "0a254f25a6e28f211bf08373cfeb4acaad133596",
    "ui/kinojo-banner-runtime.js": "b67d650592b0eaf3241c0b5aa588e3b63df20a7a",
}


def without_web_reads(path, current):
    if path not in WEB_READ_BLOBS:
        return current
    return merge("web-reads/" + path, git("show", f"6eedcaa1:{path}"),
                 git("show", WEB_READ_BLOBS[path]), current)


# The signed legacy bundle has its own login, navigation, alerts and music.
# Remove only this web revision, then run all earlier compatibility transforms.
WEB_GUEST_BASE = "e18764f350127a4558965fd136bf478d475e6b23"
WEB_GUEST_BLOBS = {
    "arcana/index.html": "b78d87b03b59a8e415eccfc1a7278b25e159122c",
    "arcana/js/characterCarousel.js": "0c323bb97114420fe53d6520e6dbb32f2dca8959",
    "core/kinojo-auth-ui.js": "ec49eb504ea6a995ee3c698804a85c047a3a09de",
    "core/kinojo-route-guard.js": "5073cfcb668b738692642e8a0e6707fec6593d9d",
    "core/kinojo-supabase-client.js": "e60528dc7989f6e2b8a3364b3c3d6af6d5f2e6c9",
    # Also exclude the web-only roster reservation action from PR #834.
    "core/kinojo-supabase-features.js": "d9e31d0778b50f0e1881a6d69618fa5917c99f8b",
    "core/kinojo-supabase-rpc.js": "6b125cba44738475caf71202370ad83f2f560e60",
    "m/sanctuary/index.html": "b4ea235b14550951c90487a25de4e7a889866538",
    "sanctuary-management/js/sanctuary-management.js": "09e739eb04430fdb1d9b44a5da5cc0a25db1bd9a",
    "ui/kinojo-common-navigation.js": "f9be96cceb3b050ba615ea4247c116704d5be403",
    "ui/kinojo-common-ui.js": "12f9486466994f050322ea9bc86a444f57a4c8ff",
    "ui/kinojo-home-bgm.js": "1477699b8c32079ed5dcd669e44db6c192afaf78",
}


def without_public_home(path, current):
    if path not in WEB_GUEST_BLOBS:
        return current
    return merge("web-guest/" + path, git("show", f"{WEB_GUEST_BASE}:{path}"),
                 git("show", WEB_GUEST_BLOBS[path]), current)


def legacy_source(path):
    source = Path(path).read_bytes()
    if path == "arcana/index.html":
        # Web-only parser warning assets are not part of the signed APK.
        source = re.sub(rb'(?m)^  <(?:link |script defer )[^\r\n]+/pvpBanner\.(?:js|css)\?v=\d+[^\r\n]*\r?\n', b'', source)
    current = without_web_reads(path, without_public_home(path, source))
    current = without_web_first_paint(path, current)
    # The build 29 APK lacks the two crystal icons. Keep its pre-#791 selector
    # and cache tag together, without dropping unrelated changes to either file.
    if path in ("arcana/index.html", "arcana/js/skillSelector.js"):
        for revision in (WEB_COST_UPDATE, WEB_COST):
            current = merge("web-cost/" + path, git("show", f"{revision}^:{path}"),
                            git("show", f"{revision}:{path}"), current)
    if path in ("arcana/index.html", "arcana/js/skillSelector.js", "m/sanctuary/index.html",
                "sanctuary/index.html", "sanctuary/temporary/editor.html", "ui/kinojo-bgm-meter.css",
                "ui/kinojo-unified.css", "ui/kinojo-unified.js"):
        current = merge("web-lookup/" + path, git("show", f"{WEB_LOOKUP}^:{path}"),
                        git("show", f"{WEB_LOOKUP}:{path}"), current)
    if path in ("arcana/index.html", "m/sanctuary/index.html", "sanctuary/index.html",
                "ui/kinojo-common-ui.js", "ui/kinojo-bgm-navigation.js"):
        # Cache keys belong to web-only tags removed in the older shell.
        if path.endswith(".html"):
            for asset, version in ((b"unified.css", b"26122623"), (b"unified.js", b"26122703"),
                                   (b"bgm-meter.css", b"26122704"), (b"bgm-meter.js", b"26122704")):
                key = b"kinojo-" + asset + b"?v="
                for web_version in (b"26122810", b"26122811", b"26122813", b"26122814", b"26122815", b"26122816"):
                    current = current.replace(key + web_version, key + version)
        before = git("show", f"{WEB_PET}~2:{path}")
        after = git("show", f"{WEB_PET}:{path}")
        current = merge("web-pet/" + path, before, after, current)
    current = without_web_render(path, current)
    current = without_web_layout(path, current)
    current = without_web_guides(path, current)
    if path not in WEB_SHELL_FILES:
        return current
    before = git("show", f"{WEB_SHELL}^:{path}")
    after = git("show", f"{WEB_SHELL}:{path}")
    return merge_legacy_shell(path, before, after, current)


def prepare(apk):
    check(sha(apk.read_bytes()) in (APK, "c47eb806dec69cc8982496b13b0cc9108d9830b7b2221de0630f65556a013c33", "9bff893d2f214a96e920f1a97068130fb19d05d6c1fddbdc9b5513561629e82b", "1ce17d4051e5b1fb7b14d83d6f164cf73fac7eff8e6ef3d1b2f75ff238a90d07", "2a4a232c310731484270b22737b6a96b70cf6aaeeac0f17bb560cf54a4c4b211", "d3b741d8bb939be057bbb27071802822bbbb1f065fb0ce7a97564e9e7da65c2a", "df1431034a4b1a309cd9248712841ce9e32a9eb118cb220532a551199e8e366d"), "Expected a reviewed KINOJO APK (1.3.1–1.3.6 or 1.4.0). Review new APK before updating channel.")
    old = decode(MANIFEST.read_bytes())
    initial = decode(git("show", f"{BASE}:{MANIFEST.as_posix()}"))
    shell = decode(git("show", f"{SHELL_BASE}:{MANIFEST.as_posix()}"))
    check(shell["rev"] == 42, "Unexpected mobile shell baseline")
    check(old["rev"] >= initial["rev"], "Revision reduced")
    for path, item in old["files"].items():
        check(re.fullmatch("[0-9a-f]{64}", item["sha256"]), "Invalid hash")
        check(info((ROOT / "objects" / item["sha256"]).read_bytes()) == item, path)
    basefiles = set(git("ls-tree", "-r", "--name-only", BASE).decode().splitlines())
    result = {}
    with zipfile.ZipFile(apk) as z:
        names = {n[12:] for n in z.namelist() if n.startswith("assets/site/")}
        check(all(k[5:] in names for k in initial["files"]), "Missing initial APK path")
        for path in sorted(names):
            name = "site/" + path
            if path not in basefiles or path.endswith("/config.json") or path == "config.json":
                continue
            if not path.endswith((".js", ".css", ".html", ".json", ".png", ".webp", ".svg", ".woff2")):
                continue
            source = Path(path)
            check(source.is_file() and source.resolve() == source.absolute(), "Missing or linked: " + path)
            if path in SHELL_FILES:
                baseline = shell
                base = packaged_source(path, git("show", f"{SHELL_BASE}:{path}"))
            else:
                baseline = initial
                base = git("show", f"{BASE}:{path}")
            web = packaged_source(path, legacy_source(path))
            if web == base and name not in baseline["files"]:
                continue
            original = z.read("assets/" + name)
            # 31 embeds the phone theme offline. Retain the shared 29/30 channel baseline.
            if path == "sanctuary/css/public.css":
                check(sha(base)=="34910e67b47be4fa8fa54aadd23c0723830e6070c7da8ab22a0b5c2435ca6649","Unexpected CSS baseline")
                original = base
            app = original
            if name in baseline["files"]:
                item = baseline["files"][name]
                app = (ROOT / "objects" / item["sha256"]).read_bytes()
                check(info(app) == item, name)
            if path == 'arcana/js/skillSelector.js':
                # alert-preview.cjs replaces this entire block after the merge.
                # Exclude the obsolete APK placeholders from three-way matching.
                start, end = b' function placeEmpty(empty){', b' wideScreen.addEventListener'
                def preview(src):
                    left = src.index(start)
                    return src[left:src.index(end, left)]
                app = app.replace(preview(app), preview(base), 1)
            data = merge(path, app, base, web)
            if path == 'arcana/js/skillSelector.js':
                data = subprocess.check_output(['node', 'scripts/alert-preview.cjs'], input=data)
            if data != original:
                result[name] = data
            if path == GEAR and data != original:
                result["site/" + WORKER] = worker(z.read("assets/site/" + WORKER), original, data)
        for path in git("diff", "--name-only", "--diff-filter=A", BASE, "HEAD",
                        "--", "arcana", "sanctuary", "m/sanctuary", "sanctuary-management").decode().splitlines():
            if path == GUIDE_MODULE and git("show", f"HEAD:{path}") == git("show", f"{GUIDE_WEB}:{path}"):
                continue
            if path in ("arcana/css/pvpBanner.css", "arcana/js/pvpBanner.js") and path not in names:
                # Check the actual merged HTML, including the fallback APK copy.
                entry = result.get("site/arcana/index.html", z.read("assets/site/arcana/index.html"))
                check(Path(path).name.encode() not in entry, "Android shell requires " + path)
                continue
            if path in COST_ICONS and path not in names:
                check(Path(path).read_bytes() == git("show", f"{WEB_COST}:{path}"), "Changed web icon: " + path)
                check(Path(path).name.encode() not in legacy_source("arcana/js/skillSelector.js"),
                      "Android selector requires " + path)
                continue
            if path.endswith((".js", ".css", ".json", ".html", ".png", ".webp")) and path not in names:
                raise ValueError("New dependency needs APK review: " + path)
    # Only override the offline board on APKs with the existing board asset.
    board = 'arcana/board/index.html'
    if board in names:
        mobile = legacy_source('app/board/index.html')
        check(b'KinojoBoardData' in mobile and mobile.rstrip().endswith(b'</html>'), 'Incomplete board')
        check(not re.search(r'sanctuary|성역|san-v3', mobile.decode(), re.I), 'Legacy board module')
        result['site/' + board] = mobile
    check(len(result) <= 256 and sum(map(len, result.values())) <= 16 * 1024**2, "Bundle too large")
    for name, data in result.items():
        validate(name, data)
    return old, result


def main():
    p12 = os.environ.pop("P12_B64", "")
    password = os.environ.pop("P12_PASSWORD", "")
    old, result = prepare(Path(sys.argv[1]))
    files = {n: info(b) for n, b in result.items()}
    print("Android 29 overrides:", *files)
    if files == old["files"]:
        print("Content unchanged")
        return
    m = dict(old, rev=old["rev"] + 1, files=files, threeTabBoard="site/arcana/board/index.html" in files)
    if "--report" in sys.argv:
        with open(os.environ["GITHUB_OUTPUT"], "a") as out:
            print("changed=true", file=out)
    if "--publish" not in sys.argv:
        print("Preview only", m["rev"])
        return
    check(p12 and password, "Configure android-content-29 signing secrets first")
    key, _, _ = pkcs12.load_key_and_certificates(
        base64.b64decode(p12), password.encode())
    raw = encode(m, key)
    for data in result.values():
        (ROOT / "objects" / sha(data)).write_bytes(data)
    MANIFEST.write_bytes(raw)


if __name__ == "__main__":
    main()
