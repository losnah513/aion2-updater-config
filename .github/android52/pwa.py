from bundle import ROOT,shell
from hashlib import sha256
import json
p=ROOT/'app/index.html'
s=shell(p.read_text().replace('1.0.61','1.0.62'),True)
p.write_text(s)
sw=ROOT/'app/sw.js'
a,b=sw.read_text().split(',ROUTES=',1)
files=json.loads(a.split('FILES=')[1])
files['/app/']=sha256(p.read_bytes()).hexdigest()
raw=json.dumps(files,separators=(',',':'),ensure_ascii=False)
sw.write_text("const VERSION='1.0.62',REV='"+sha256(raw.encode()).hexdigest()[:15]+"',FILES="+raw+",ROUTES="+b)
