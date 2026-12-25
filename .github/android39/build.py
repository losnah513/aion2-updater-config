"""Build the unsigned Android 1.4.1 package from 1.4.0 and Apktool 2.11.1."""
import base64
import hashlib
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path
from zipfile import ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[2]
BASE = 'df1431034a4b1a309cd9248712841ce9e32a9eb118cb220532a551199e8e366d'
TOOL = '56d59c524fc764263ba8d345754d8daf55b1887818b15cd3b594f555d249e2db'
REMOVED = re.compile('sanctuary|성역|san-v3', re.I)


def cut(s, start, end):
    a = s.index(start)
    return s[:a] + s[s.index(end, a):]


def native(directory):
    # Slot 0 belongs to the alarm shell. The remaining slots are Arcana,
    # the board and the account view, in the same order as the PWA.
    main = directory / 'smali/info/kinojo/alert'
    extra = directory / 'smali_classes3/info/kinojo/alert'
    for path in [main/'Main$Bridge.smali', main/'UpdateJob.smali']:
        s = path.read_text('utf8')
        assert s.count('0x26') == (3 if path.stem == 'UpdateJob' else 2)
        path.write_bytes(s.replace('0x26', '0x27').encode())
    counts = extra/'Counts.smali'
    counts.write_bytes(counts.read_bytes().replace(b'1.4.0', b'1.4.1'))

    path = main/'Portal.smali'
    s = path.read_text('utf8')
    s = cut(s, '    const-string v1, "https://kinojo.info/m/', '    const-string v2, "https://kinojo.info/arcana/')
    s = s.replace('{v3, v1, v2, v4, v5}', '{v3, v2, v4, v5}')
    s = cut(s, '    .line 68\n', '    const/4 v0, 0x3\n')
    s = s.replace('const/4 v0, 0x3', 'const/4 v0, 0x2')
    s = s.replace('const/4 v0, 0x4', 'const/4 v0, 0x3')
    s = s.replace('const/4 v0, 0x5', 'const/4 v0, 0x4')
    s = s.replace('const/4 v5, 0x3', 'const/4 v5, 0x2')
    s = cut(s, '    if-ne p1, v4, :cond_1', '    const-string v3, "\\uc544')
    s = cut(s, '    :cond_1\n    const-string v3, "\\uc131', '    :goto_0')
    path.write_bytes(s.encode())

    path = main/'Portal$1.smali'
    s = path.read_text('utf8').replace('const/4 v1, 0x3', 'const/4 v1, 0x2')
    s = cut(s, '    :cond_1\n    const/4 v1, 0x1', '    const-string v0, "arcana.js"')
    s = s.replace('    const-string v0, "arcana.js"', '    :cond_1\n    const-string v0, "arcana.js"')
    path.write_bytes(s.encode())
    path = main/'LocalSite.smali'
    s = cut(path.read_text('utf8'), '    .line 28\n', '    .line 29\n')
    path.write_bytes(s.encode())

    # Channel 29 is also consumed by older clients. Filter the signed file
    # list BEFORE cache lookup and download, including on rollback. Shared
    # website modules and legacy board packages must never override our copies.
    path = extra/'Bundles.smali'
    s = path.read_text('utf8')
    s = cut(s, '.method static synthetic lambda$3(', '.method static synthetic lambda$5(')
    s = cut(s, '    .line 183\n', '    .line 184\n')
    a = s.index('.method static theme(')
    s = s[:a] + s[s.index('.end method', a)+len('.end method'):]
    for i in [2, 12]:
        (extra/f'Bundles$$ExternalSyntheticLambda{i}.smali').unlink()
    # Only a new, signed three-tab board may supersede the bundled one.
    s = s.replace('    .line 75\n', '''    const-string v1, "threeTabBoard"

    invoke-virtual {p0, v1}, Lorg/json/JSONObject;->optBoolean(Ljava/lang/String;)Z

    move-result v2

    .line 75
''', 1)
    s = s.replace('    .line 76\n', '''    if-nez v2, :board_ready

    const-string v1, "site/arcana/board/index.html"

    invoke-virtual {p0, v1}, Lorg/json/JSONObject;->remove(Ljava/lang/String;)Ljava/lang/Object;

    :board_ready
    .line 76
''', 1)
    start = s.index('    .line 81\n    const-string v4, "(?:site/')
    end = s.index('    const-string v4, ".."', start)
    s = s[:start] + r'''    const-string v4, "(?:site/arcana/[a-zA-Z0-9_./-]+\\.(?:html|js|css|json|webp|png|svg|woff2)|arcana\\.js|(?:abyss|festa|shugo|fortress|gate)\\.webp)"

    invoke-virtual {v3, v4}, Ljava/lang/String;->matches(Ljava/lang/String;)Z

    move-result v4

    if-eqz v4, :goto_0

''' + s[end:]
    path.write_bytes(s.encode())


def shell(data):
    s = data.decode().replace('\r\n', '\n')
    s = s.replace(",'성역'", '').replace(",'team'", '').replace('accountOpen?4', 'accountOpen?3')
    s = s.replace('1.4.0', '1.4.1').replace(' id="phoneTheme"', '')
    s = re.sub(r',\nhtml body\.kinophone\.san-v3 [^{]+{', '{', s)
    s = cut(s, 'html body.kinophone.san-v3 #kSchedule{', '}\n</style>')
    s = re.sub(r"^(team:| \['.*성역).*\n", '', s, flags=re.M)
    assert "navs=['알림','아르카나','데바니온']" in s
    return s.encode()


def build(base, jar, out):
    for file, expected in [(base, BASE), (jar, TOOL)]:
        if hashlib.sha256(file.read_bytes()).hexdigest() != expected:
            raise ValueError(f'Unexpected input: {file}')
    with tempfile.TemporaryDirectory() as tmp:
        directory = Path(tmp)/'src'
        cmd = ['java', '-jar', jar]
        subprocess.run(cmd+['d', '-r', '-o', directory, base], check=True)
        native(directory)
        rebuilt = Path(tmp)/'rebuilt.apk'
        subprocess.run(cmd+['b', directory, '-o', rebuilt], check=True)
        with ZipFile(rebuilt) as z:
            overrides = {name:z.read(name) for name in ('classes.dex','classes3.dex')}
    # Use the same app-only modules on both platforms.
    for file in (ROOT/'app').glob('pack*.json'):
        for name, (_, body) in json.loads(file.read_bytes()).items():
            if name in ('/app.css', '/arcana/data/skills/chanter.json') or name.startswith(('/core/', '/ui/')):
                overrides['assets/site'+name] = base64.b64decode(body)
    overrides['assets/site/arcana/board/index.html'] = (ROOT/'app/board/index.html').read_bytes().replace(b'\r\n', b'\n')
    with ZipFile(base) as z, ZipFile(out, 'x') as dst:
        for item in z.infolist():
            name = item.filename
            if name.startswith('META-INF/') or REMOVED.search(name):
                continue
            data = z.read(name)
            if name == 'AndroidManifest.xml':
                assert data[3736:3740] == bytes([38,0,0,0]) and data[968:978] == '1.4.0'.encode('utf-16le')
                data = data[:968] + '1.4.1'.encode('utf-16le') + data[978:3736] + bytes([39]) + data[3737:]
            elif name == 'assets/index.html':
                data = shell(data)
            elif name == 'assets/routes.txt':
                data = b''.join(line for line in data.splitlines(True) if not REMOVED.search(line.decode()))
            elif name in overrides and (name.endswith(('.dex', '/board/index.html', '/skills/chanter.json')) or REMOVED.search(data.decode())):
                data = overrides[name]
            if name in ('assets/index.html','assets/arcana.js'):
                data = data.replace(b',#kTeams,', b',')
            if REMOVED.search(data.decode('utf8','ignore')):
                raise ValueError(name)
            info = ZipInfo(name)
            info.create_system = 0
            info.compress_type = item.compress_type
            if not info.compress_type:
                info.extra = bytes((-(dst.fp.tell()+30+len(name.encode())))%4)
            dst.writestr(info, data)
    with ZipFile(out) as z:
        assert z.testzip() is None


if __name__ == '__main__':
    base, jar, output = map(Path, sys.argv[1:])
    if output.exists():
        raise FileExistsError(output)
    with tempfile.TemporaryDirectory(dir=output.parent) as tmp:
        staged = Path(tmp)/'unsigned.apk'
        build(base, jar, staged)
        staged.rename(output)
