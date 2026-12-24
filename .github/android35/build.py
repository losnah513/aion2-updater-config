"""Build 1.3.7 from pinned 1.3.6. Generate deltas from patch.py with apktool 2.11.1."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo
import sys,struct,hashlib,tempfile,subprocess,base64
root=Path(__file__).parent
base=Path(sys.argv[1])
assert hashlib.sha256(base.read_bytes()).hexdigest()=='d3b741d8bb939be057bbb27071802822bbbb1f065fb0ce7a97564e9e7da65c2a'
def update(name,data):
 if name=='AndroidManifest.xml':
  assert data[3736:3740]==struct.pack('<I',34) and data[968:978]=='1.3.6'.encode('utf-16le')
  data[3736]=35
  data[968:978]='1.3.7'.encode('utf-16le')
 elif name in ('classes.dex','classes2.dex','classes3.dex'):
  patch=base64.b64decode((root/(name+'.patch64')).read_bytes())
  with tempfile.TemporaryDirectory() as d:
   a,b,p=[Path(d)/x for x in 'abp']
   a.write_bytes(data); p.write_bytes(patch)
   try: subprocess.run(['bspatch',a,b,p],check=True)
   except FileNotFoundError:
    import bsdiff4
    return bsdiff4.patch(bytes(data),patch)
   return b.read_bytes()
 elif name in ('assets/alarm121.html','assets/popup127.html'):
  assert data.count(b"4:'gate'}")==1
  data=data.replace(b"4:'gate'}",b"4:'gate',6:'agro',7:'kaira'}")
  if name.endswith('121.html'):
   data=data.replace(b'</style>',b'<FIX></style>'.replace(b'<FIX>',b'.band article:is(.agro,.kaira)::before{background:var(--image) 78% center/auto 100% no-repeat;transform:none;mask-image:none}'))
 elif name=='assets/index.html':
  data=data.replace(b'1.3.6',b'1.3.7')
  data=data.replace(b'</style>',(root/'portraits.css').read_bytes()+b'</style>',1)
  data=data.replace(" ['폴드 화면 개선',".encode()," ['보스 이미지','감시자 카이라와 정령왕 아그로의 전용 이미지를 알림과 시간표에 적용했어요.'],\n ['폴드 화면 개선',".encode(),1)
 return data
with ZipFile(base) as src, ZipFile(sys.argv[2],'w') as dst:
 def put(name,data,method):
  info=ZipInfo(name);info.create_system=0;info.compress_type=method
  if not method:info.extra=bytes((-(dst.fp.tell()+30+len(name.encode())))%4)
  dst.writestr(info,data)
 for item in src.infolist():
  name=item.filename
  if not name.startswith('META-INF/'):put(name,update(name,bytearray(src.read(item))),item.compress_type)
 for boss in ('agro','kaira'):
  put('assets/'+boss+'.webp',Path('app/'+boss+'.webp').read_bytes(),0)
