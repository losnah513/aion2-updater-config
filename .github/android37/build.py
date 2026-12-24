"""KINOJO 1.3.9. Upgrade pinned build 36 with a stable swipe track and version metadata."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo
import sys,struct,hashlib,zlib
root=Path(__file__).parent
base=Path(sys.argv[1])
assert hashlib.sha256(base.read_bytes()).hexdigest()=='e441dfa799d362aaebf1f03563faa1d87dc671f6f0d4fec8bba8e62de5f12292'
def update(name,data):
 if name=='AndroidManifest.xml':
  assert data[3736:3740]==struct.pack('<I',36) and data[968:978]=='1.3.8'.encode('utf-16le')
  data[3736]=37
  data[968:978]='1.3.9'.encode('utf-16le')
 elif name in ('classes.dex','classes3.dex'):
  # Exact byte differences from reassembling Main.Bridge, UpdateJob and Counts.
  offsets=[42336,42770,52898,53196,53394] if name=='classes.dex' else [11306]
  for offset in offsets:
   assert data[offset]==(36 if name=='classes.dex' else ord('8'))
   data[offset]+=1
  data[12:32]=hashlib.sha1(data[32:]).digest()
  data[8:12]=struct.pack('<I',zlib.adler32(data[12:]))
 elif name=='assets/alarm121.html':
  old='button[aria-label="밀어서 확인"]{height:82px}'.encode()
  assert data.count(old)==1
  data=data.replace(old,b'main button{height:82px}')
 elif name=='assets/index.html':
  data=data.decode().replace('1.3.8','1.3.9')
  mark=" ['알림 화면','잠금화면에서는"
  assert data.count(mark)==1
  data=data.replace(mark," ['잠금화면','밀어서 확인을 끝까지 밀어도 버튼 높이가 그대로 유지되고 원형 손잡이가 잘리지 않아요.'],\n"+mark).encode()
 return data
with ZipFile(base) as src, ZipFile(sys.argv[2],'w') as dst:
 def put(name,data,method):
  info=ZipInfo(name);info.create_system=0;info.compress_type=method
  if not method:info.extra=bytes((-(dst.fp.tell()+30+len(name.encode())))%4)
  dst.writestr(info,data)
 for item in src.infolist():
  name=item.filename
  if not name.startswith('META-INF/'):put(name,update(name,bytearray(src.read(item))),item.compress_type)
