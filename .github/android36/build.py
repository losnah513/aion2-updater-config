"""Build 1.3.8 from pinned 1.3.7. Apply reviewed DEX and WebView deltas (apktool 2.11.1) and local artwork."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo
import sys,struct,hashlib,tempfile,subprocess,base64
root=Path(__file__).parent
base=Path(sys.argv[1])
assert hashlib.sha256(base.read_bytes()).hexdigest()=='21a47b3b07a9067f46d08b180fc630d039c624f9161acfe4d23a69c39b84a1ad'
def update(name,data):
 if name=='AndroidManifest.xml':
  assert data[3736:3740]==struct.pack('<I',35) and data[968:978]=='1.3.7'.encode('utf-16le')
  data[3736]=36
  data[968:978]='1.3.8'.encode('utf-16le')
 elif name in ('classes.dex','classes2.dex','classes3.dex','assets/index.html','assets/popup127.html','assets/alarm121.html'):
  patch=base64.b64decode((root/(Path(name).name+'.patch64')).read_bytes())
  with tempfile.TemporaryDirectory() as d:
   a,b,p=[Path(d)/x for x in 'abp']
   a.write_bytes(data); p.write_bytes(patch)
   try: subprocess.run(['bspatch',a,b,p],check=True)
   except FileNotFoundError:
    import bsdiff4
    return bsdiff4.patch(bytes(data),patch)
   return b.read_bytes()
 return data
with ZipFile(base) as src, ZipFile(sys.argv[2],'w') as dst:
 def put(name,data,method):
  info=ZipInfo(name);info.create_system=0;info.compress_type=method
  if not method:info.extra=bytes((-(dst.fp.tell()+30+len(name.encode())))%4)
  dst.writestr(info,data)
 for item in src.infolist():
  name=item.filename
  if not name.startswith('META-INF/'):put(name,update(name,bytearray(src.read(item))),item.compress_type)
 for boss in ('dimension','rift','nahme','welcome-schedule','welcome-lock','welcome-banner'):
  put('assets/'+boss+'.webp',(root/(boss+'.webp')).read_bytes(),0)
