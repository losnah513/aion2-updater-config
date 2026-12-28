from pathlib import Path
from hashlib import sha256
import json,re
from shell import patch
p=Path('app/index.html')
s=p.read_text()
if "navs=['알림','아르카나','데바니온']" in s:
    s=patch(s).replace('1.0.58','1.0.59').replace("f.title=navs[n]||'계정'","f.title=n===4?'이해도 시뮬레이터':n===3?'계정':navs[n]").replace("mountFeature(f.contentWindow,n===3","if(n===4)return;\n    mountFeature(f.contentWindow,n===3").replace("'./arcana/?account=1'][n]","'./arcana/?account=1','/pet/view.html'][n]")
    assert "'/pet/view.html'" in s
    p.write_text(s)
p=Path('app/sw.js')
s=p.read_text()
s=re.sub(r"'[a-f0-9]{64}'(?=\)throw Error\('stale character panel'\))","'"+sha256(Path('app/character-panel.json').read_bytes()).hexdigest()+"'",s)
files=json.loads(s.split('FILES=',1)[1].split(',ROUTES=',1)[0])
routes=json.loads(s.split('ROUTES=',1)[1].split(';',1)[0])
def dump(a):return json.dumps(a,separators=(',',':'),ensure_ascii=False)
def digest(a):return sha256(a).hexdigest()
files['/app/']=digest(Path('app/index.html').read_bytes())
for file in sorted(Path('pet').glob('*')):
    if file.name=='index.html':continue
    key='/'+str(file)
    files[key]=digest(file.read_bytes())
    if key not in routes:routes.append(key)
rev=digest(dump(files).encode())[:15]
p.write_text("const VERSION='1.0.59',REV='"+rev+"',FILES="+dump(files)+",ROUTES="+dump(routes)+";"+s.split(';',1)[1])
