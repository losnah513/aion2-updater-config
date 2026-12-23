package info.kinojo.alert;
import android.content.*;
import android.content.pm.*;
import android.content.res.AssetManager;
import android.webkit.WebView;
import java.io.*;
import java.net.*;
import java.security.*;
import java.security.cert.CertificateFactory;
import java.util.*;
import org.json.*;
import android.util.Base64;
import android.os.Handler;
import android.os.Looper;

/** Each signed manifest is a full list of overrides relative to the base APK.
 * Downloads are immutable. A verified site snapshot can be promoted at foreground entry.
 */
public final class Bundles {
 static final String ROOT="https://kinojo.info/alert/content/29/";
 static final int CAP=16*1024*1024;
 static volatile Map<String,File> current=Collections.emptyMap();
 static final Object LOCK=new Object();
 static volatile int running=0;
 static boolean initialized,trial;
 static SharedPreferences prefs(Context c){return c.getSharedPreferences("content29",0);}
 static File dir(Context c){return new File(c.getNoBackupFilesDir(),"content29");}
 public static InputStream open(AssetManager a,String path)throws IOException{
  File f=current.get(path);
  return f==null?a.open(path):new FileInputStream(f);
 }
 static byte[] read(InputStream stream,int max)throws IOException{
  try(InputStream in=stream;ByteArrayOutputStream buf=new ByteArrayOutputStream()){
   byte[] b=new byte[16384];int count;
   while((count=in.read(b))!=-1){
    if(buf.size()+count>max)throw new IOException("size");
    buf.write(b,0,count);
   }
   return buf.toByteArray();
  }
 }
 static byte[] get(String name,int max)throws IOException{
  HttpURLConnection h=(HttpURLConnection)new URL(ROOT+name).openConnection();
  try{h.setInstanceFollowRedirects(false);h.setConnectTimeout(6000);h.setReadTimeout(12000);h.setUseCaches(false);
   if(h.getResponseCode()!=200)throw new IOException("HTTP "+h.getResponseCode());
   return read(h.getInputStream(),max);
  }finally{h.disconnect();}
 }
 static void write(File f,byte[] bytes)throws IOException{
  File tmp=new File(f.getParentFile(),f.getName()+".partial");
  try(FileOutputStream out=new FileOutputStream(tmp)){out.write(bytes);out.getFD().sync();}
  if(!tmp.renameTo(f))throw new IOException("rename");
 }
 static String hash(byte[] bytes)throws Exception{
  StringBuilder s=new StringBuilder();for(byte b:MessageDigest.getInstance("SHA-256").digest(bytes))
   s.append(Integer.toHexString(256+(b&255)).substring(1));return s.toString();
 }
 static PublicKey key(Context c)throws Exception{
  PackageInfo p=c.getPackageManager().getPackageInfo(c.getPackageName(),PackageManager.GET_SIGNING_CERTIFICATES);
  return CertificateFactory.getInstance("X.509").generateCertificate(new ByteArrayInputStream(p.signingInfo.getApkContentsSigners()[0].toByteArray())).getPublicKey();
 }
 static JSONObject verify(byte[] encoded,PublicKey pk)throws Exception{
  JSONObject wrap=new JSONObject(new String(encoded,"UTF-8"));
  byte[] body=Base64.decode(wrap.getString("body"),Base64.NO_WRAP);
  java.security.Signature s=java.security.Signature.getInstance("SHA256withRSA");
  s.initVerify(pk);s.update(body);
  if(!s.verify(Base64.decode(wrap.getString("signature"),Base64.NO_WRAP)))throw new SecurityException();
  JSONObject m=new JSONObject(new String(body,"UTF-8"));
  if(!"kinojo-content-v1".equals(m.getString("type"))||m.getInt("build")!=29||m.getInt("rev")<=0)throw new SecurityException();
  return m;
 }
 interface Fetch {byte[] fetch(String name,int size)throws Exception;}
 static Map<String,File> resolve(JSONObject m,File d,AssetManager a,Fetch fetch)throws Exception{
  Map<String,File> map=new HashMap<>();
  JSONObject files=m.getJSONObject("files");
  if(files.length()>256)throw new IOException("count");
  int total=0;
  Iterator<String> it=files.keys();
  while(it.hasNext()){
   String path=it.next();
   if(!path.matches("(?:site/[a-zA-Z0-9_./-]+\\.(?:html|js|css|json|webp|png|svg|woff2)|index\\.html|arcana\\.js|sanctuary\\.js|(?:abyss|festa|shugo|fortress|gate)\\.webp)")||path.contains("..")||path.contains("//")||path.endsWith("/config.json")||path.equals("site/config.json"))throw new IOException("path");
   try(InputStream in=a.open(path)){if(in==null)throw new IOException("missing");}
   JSONObject item=files.getJSONObject(path);String sha=item.getString("sha256");int n=item.getInt("bytes");
   if(!sha.matches("[a-f0-9]{64}")||n<=0||n>6*1024*1024||(total+=n)>CAP)throw new IOException("bounds");
   File f=new File(d,sha);
   if(f.length()!=n||!sha.equals(hash(read(new FileInputStream(f),n)))){
    if(fetch==null)throw new IOException("damaged");
    byte[] b=fetch.fetch(sha,n);
    if(b.length!=n||!sha.equals(hash(b)))throw new IOException("hash");
    write(f,b);
   }
   map.put(path,f);
  }
  return map;
 }
 static Map<String,File> load(Context c,int rev)throws Exception{
  if(rev==0)return Collections.emptyMap();
  File d=dir(c);JSONObject m=verify(read(new FileInputStream(new File(d,"m"+rev)),131072),key(c));
  if(m.getInt("rev")!=rev)throw new SecurityException();
  return resolve(m,d,c.getAssets(),null);
 }
 static final java.util.concurrent.atomic.AtomicBoolean checking=new java.util.concurrent.atomic.AtomicBoolean();
 public static void schedule(Context c){
  if(!checking.compareAndSet(false,true))return;
  Context app=c.getApplicationContext();
  new Thread(()->{try{sync(app);}finally{checking.set(false);}},"KinoContent").start();
 }
 public static void sync(Context context){
  Context c=context.getApplicationContext();
  synchronized(LOCK){
   SharedPreferences p=prefs(c);
   try{
    byte[] encoded=get("manifest.json",131072);JSONObject m=verify(encoded,key(c));int rev=m.getInt("rev");
    if(rev<=p.getInt("highest",0))return;
    File d=dir(c);if(!d.isDirectory()&&!d.mkdirs())throw new IOException("dir");
    resolve(m,d,c.getAssets(),(sha,n)->get("objects/"+sha,n));
    write(new File(d,"m"+rev),encoded);
    if(!p.edit().putInt("highest",rev).putInt("pending",rev).putString("msg","새 콘텐츠 준비 완료").commit())throw new IOException("stage");
    staged();
   }catch(Exception e){p.edit().putString("msg","기존 콘텐츠 사용 · "+e.getClass().getSimpleName()).apply();}
  }
 }
 static synchronized void select(Context c){
  if(initialized)return;
  initialized=true;
  SharedPreferences p=prefs(c);
  int good=p.getInt("good",0),pending=p.getInt("pending",0);
  if(p.contains("trial"))p.edit().remove("trial").putString("msg","이전 콘텐츠로 복구됨").commit();
  if(pending>good){
   try{
    Map<String,File> next=load(c,pending);
    if(p.edit().remove("pending").putInt("trial",pending).commit()){
     trial=true;running=pending;current=next;return;
    }
   }catch(Exception e){p.edit().remove("pending").putString("msg","콘텐츠 검증 실패 · 이전 버전 사용").apply();}
  }
  restore(c);
 }
 static void restore(Context c){
  SharedPreferences p=prefs(c);
  for(int v:new int[]{p.getInt("good",0),p.getInt("previous",0),0}){
   try{current=load(c,v);running=v;return;}catch(Exception e){p.edit().putInt("good",p.getInt("previous",0)).putString("msg","손상된 콘텐츠 복구").apply();}
  }
 }
 public static void start(WebView w){
  Context c=w.getContext().getApplicationContext();select(c);display(w);
  if(trial)w.postDelayed(()->{if(w.isAttachedToWindow()&&trial)rollback(w);},10000);
 }
 static void display(WebView w){
  File html=current.get("index.html");
  if(html==null){w.loadUrl("file:///android_asset/index.html");return;}
  try{w.loadDataWithBaseURL("file:///android_asset/index.html",new String(read(new FileInputStream(html),6*1024*1024),"UTF-8"),"text/html","UTF-8",null);}
  catch(Exception e){if(trial)rollback(w);else w.loadUrl("file:///android_asset/index.html");}
 }
 static synchronized void rollback(WebView w){
  Context c=w.getContext().getApplicationContext();
  if(!trial)return;trial=false;
  prefs(c).edit().remove("trial").putString("msg","실행 오류 · 이전 콘텐츠 복구").commit();
  restore(c);display(w);
 }
 // Only the signed, already verified phone stylesheet is used. Never execute remote script.
 static void theme(Main m){
  File css=current.get("site/sanctuary/css/public.css");
  if(css==null||m==null||m.web==null)return;
  int version=running;
  new Thread(()->{
   try{
    String all=new String(read(new FileInputStream(css),524288),"UTF-8");
    String marker="/* KJ_PHONE_V1 */";
    int start=all.lastIndexOf(marker);
    if(start<0)return;
    String styles=all.substring(start+marker.length());
    if(styles.length()>96000||styles.trim().isEmpty())return;
    ui.post(()->{
     if(owner.get()!=m||m.isDestroyed()||version!=running||!m.web.isAttachedToWindow())return;
     m.web.evaluateJavascript("(()=>{const e=document.getElementById('phoneTheme');if(e)e.textContent="+JSONObject.quote(styles)+"})()",null);
    });
   }catch(IOException ignore){/* packaged theme remains available */}
  },"KinoTheme").start();
 }
 public static void ready(Context c){
  new Handler(Looper.getMainLooper()).post(()->{
   theme(owner.get());
   if(!trial)return;
   SharedPreferences p=prefs(c);
   if(p.edit().putInt("previous",p.getInt("good",0)).putInt("good",running).remove("trial").putString("msg","적용 완료").commit())trial=false;
  });
 }
 public static String status(Context c){
  SharedPreferences p=prefs(c);int next=p.getInt("pending",0);
  return (running==0?"기본 콘텐츠":"콘텐츠 "+running)+(next>running?" · 새 콘텐츠 준비 완료":" · "+p.getString("msg","사용 중"));
 }
 static final Handler ui=new Handler(Looper.getMainLooper());
 static java.lang.ref.WeakReference<Main> owner=new java.lang.ref.WeakReference<>(null);
 static int epoch;
 static boolean live(Main m,int id){
  return owner.get()==m&&id==epoch&&!m.isFinishing()&&!m.isDestroyed()&&m.web.isAttachedToWindow();
 }
 public static void pause(Main m){
  if(owner.get()==m){epoch++;owner.clear();}
 }
 public static void resume(Main m){
  owner=new java.lang.ref.WeakReference<>(m);
  int id=++epoch;
  ui.postDelayed(()->attempt(m,id),300);
  schedule(m);
 }
 static void staged(){
  ui.post(()->{Main m=owner.get();if(m!=null)attempt(m,epoch);});
 }
 static int preparing;
 static void attempt(Main m,int id){
  if(!live(m,id)||trial||preparing==id)return;
  int n=prefs(m).getInt("pending",0);
  if(n<=running)return;
  preparing=id;
  Context c=m.getApplicationContext();
  new Thread(()->{
   try{
    Map<String,File> map=load(c,n);
    ui.post(()->{
     if(preparing==id)preparing=0;
     if(!live(m,id)||trial||n<=running)return;
     for(String key:map.keySet())if(!key.startsWith("site/"))return;
     for(String key:current.keySet())if(!key.startsWith("site/"))return;
     m.web.evaluateJavascript("typeof shade!=='undefined'&&shade.hidden&&!document.hidden&&typeof progress==='function'&&!document.querySelector('#transfer')",ok->{
      if(live(m,id)&&"true".equals(ok))checkPanels(m,id,n,map,1);
      else if(live(m,id))ui.postDelayed(()->waitForClose(m,id),1500);
     });
    });
   }catch(Exception e){ui.post(()->{if(preparing==id)preparing=0;});}
  },"KinoVerify").start();
 }
 static void checkPanels(Main m,int id,int rev,Map<String,File> map,int i){
  if(!live(m,id)||trial||running>=rev)return;
  Portal p=m.portal;
  while(i<p.pages.length&&p.pages[i]==null)i++;
  if(i<p.pages.length){
   final int next=i+1;
   p.pages[i].evaluateJavascript("!window.kjEditing&&!document.querySelector('input:focus,textarea:focus,dialog[open],[contenteditable]:focus')&&!(window.ArcanaApp?.state?.importedCharacter)",ok->{
    if("true".equals(ok))checkPanels(m,id,rev,map,next);
   });return;
  }
  m.web.evaluateJavascript("shade.hidden&&!document.hidden",ok->{
   if(!live(m,id)||!"true".equals(ok)||trial||running>=rev)return;
   SharedPreferences s=prefs(m);
   if(s.getInt("pending",0)!=rev)return;
   if(!s.edit().remove("pending").putInt("trial",rev).commit())return;
   trial=true;running=rev;current=map;
   int a=p.active;
   if(a!=0)p.open(0,p.fraction);
   for(int j=1;j<p.pages.length;j++){
    WebView w=p.pages[j];if(w==null)continue;
    p.layer.removeView(w);p.pages[j]=null;p.loaded[j]=false;w.destroy();
   }
   m.web.evaluateJavascript("progress('최신 정보를 반영하고 있어요');setTimeout(()=>{finishProgress();panelLayout();Kino.packReady()},750)",null);
   ui.postDelayed(()->{if(trial&&running==rev&&!m.isDestroyed()){rollback(m.web);}},10000);
  });
 }
 static void waitForClose(Main m,int id){
  if(!live(m,id)||trial)return;
  m.web.evaluateJavascript("typeof shade!=='undefined'&&shade.hidden&&!document.hidden",ok->{
   if("true".equals(ok))attempt(m,id);
   else if(live(m,id))ui.postDelayed(()->waitForClose(m,id),1500);
  });
 }
}
