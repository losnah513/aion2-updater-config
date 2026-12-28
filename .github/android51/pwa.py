"""Regenerate bundled helper and cache digest from the current shared UI."""
from layout import ROOT, tools, shell
from hashlib import sha256
import json
p=ROOT/'app/index.html'
s=p.read_text()
tag='/* app tool layout */'
if tag in s:
    a,_,b=s.split(tag)
    s=a+tag+tools()+tag+b
else:
    s=shell(s).replace('1.0.60','1.0.61')
    s=s.replace("    if(n===4)return;", "    if(n===4){mountTool(d);return;}")
    s=s.replace('    installOrbit(f.contentWindow);','    installOrbit(f.contentWindow);\n    if(n!==3)mountTool(d);')
    s=s.replace('function mountFeature(w,account,notify){',tag+tools()+tag+'\nfunction mountFeature(w,account,notify){')
assert s.count('mountTool(d)')==2 and '.toolMode' in s
p.write_text(s)
sw=ROOT/'app/sw.js'
a,b=sw.read_text().split(',ROUTES=',1)
files=json.loads(a.split('FILES=')[1])
files['/app/']=sha256(p.read_bytes()).hexdigest()
raw=json.dumps(files,separators=(',',':'),ensure_ascii=False)
sw.write_text("const VERSION='1.0.61',REV='"+sha256(raw.encode()).hexdigest()[:15]+"',FILES="+raw+",ROUTES="+b)
