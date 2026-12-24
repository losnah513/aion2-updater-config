"""Build an unsigned, local preview from the existing 1.3.9 APK."""
import zlib,hashlib,sys,struct
from pathlib import Path
from zipfile import ZipFile,ZipInfo
root=Path(__file__).resolve().parent
base=Path(sys.argv[1])
assert hashlib.sha256(base.read_bytes()).hexdigest()=='2c0e3bc1ec9dec176ae3d7f9448e12fca6301253c7cf8ab49f8a4a10375baddd'
def patch(s):
 a=s.index('#kjTour .shot{');b=s.index('</style>',a)
 s=s[:a]+(root/'tour.css').read_text()+s[b:]
 a=s.index('<div class="device">',s.index('function startWelcome'));b=s.index('</div>',a)
 s=s[:a]+"""<div class="device" data-kind="'+file+'"><img draggable="false" alt="'+name+' 예시">"""+s[b:]
 s=s.replace('const observer=new ResizeObserver(()=>go(index,false));',(root/'layout.js').read_text())
 s=s.replace('el.focus();go(0,false);observer.observe(track)','el.focus();fitTour();observer.observe(el);observer.observe(track)')
 assert 'function fitTour()' in s and 'welcome-' not in s and 'observer.observe(el)' in s
 mark=" ['잠금화면','밀어서 확인을 끝까지"
 assert s.count(mark)==1
 return s.replace('1.3.9','1.4.0').replace(mark," ['첫 실행 안내','폴드를 접거나 펼치면 일정 목록, 잠금화면, 상단 배너 예시가 화면 비율에 맞춰 바뀌어요. 화면을 돌려도 보던 안내에서 이어져요.'],\n ['상단 배너 예시','웹과 같은 파란색 배경에 알림만 담아 한눈에 볼 수 있어요.'],\n"+mark)
def update(n,data):
 if n=='AndroidManifest.xml':
  assert data[3736:3740]==struct.pack('<I',37) and data[968:978]=='1.3.9'.encode('utf-16le')
  data[3736]=38
  data[968:978]='1.4.0'.encode('utf-16le')
 elif n in ('classes.dex','classes3.dex'):
  if n=='classes.dex':
   for off in [42336,42770,52898,53196,53394]:
    assert data[off]==37
    data[off]=38
  else:
   assert data[11302:11307]==b'1.3.9'
   data[11302:11307]=b'1.4.0'
  data[12:32]=hashlib.sha1(data[32:]).digest()
  data[8:12]=struct.pack('<I',zlib.adler32(data[12:]))
 return data
out=Path(sys.argv[2]);assert out.resolve()!=base.resolve()
with ZipFile(base) as z,ZipFile(out,'w') as dst:
 def put(name,data,method):
  info=ZipInfo(name);info.create_system=0;info.compress_type=method
  if not method: info.extra=bytes((-(dst.fp.tell()+30+len(name.encode())))%4)
  dst.writestr(info,data)
 for item in z.infolist():
  n=item.filename
  if n.startswith(('META-INF/','assets/welcome-')):continue
  data=z.read(n)
  if n=='assets/index.html':data=patch(data.decode()).encode()
  put(n,update(n,bytearray(data)),item.compress_type)
 assets=root.parents[1]/'alert'
 for kind in ('list','lock'):
  for i in range(6):
   name=f'{kind}-{i}.webp'
   put('assets/guide-'+name,(assets/'screens'/name).read_bytes(),0)
 put('assets/guide-banner.webp',(assets/'intro-banner.webp').read_bytes(),0)
with ZipFile(out) as result:assert result.testzip() is None
