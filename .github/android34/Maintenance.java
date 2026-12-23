package info.kinojo.alert;
import android.content.*;
import android.os.*;
import java.net.*;
import java.io.*;
import java.time.Instant;
import java.util.concurrent.atomic.AtomicBoolean;
import org.json.*;

// No account credentials, device ID or character information are sent.
public final class Maintenance {
 static final String URL_BASE="__BASE__", PUBLIC="__PUBLIC__";
 static final String PREF="notice-gate-v1";
 static long time(String s,long fallback){try{return Instant.parse(s).toEpochMilli();}catch(Exception e){return fallback;}}
 static boolean blocked(JSONObject f,long now) {
   long checked=f.optLong("received",0);
   if(f.optBoolean("blocked") && now-checked<6*3600000L)return true;
   JSONArray items=f.optJSONArray("items");
   if(items!=null)for(int i=0;i<items.length();i++){
     JSONObject j=items.optJSONObject(i);if(j==null)continue;
     String phase=j.optString("phase");
     if(!phase.equals("planned")&&!phase.equals("extended")&&!phase.equals("active"))continue;
     long start=time(j.optString("start"),Long.MAX_VALUE);
     long end=time(j.optString("end"),start==Long.MAX_VALUE?0:start+21600000L);
     if(now>=start&&now<end)return true;
   }
   return false;
 }
 static volatile JSONObject saved;
 public static boolean muted(Context c){
   try{
     JSONObject feed=saved;
     if(feed==null)feed=new JSONObject(c.getSharedPreferences(PREF,0).getString("feed","{}"));
     return blocked(feed,System.currentTimeMillis());
   }catch(Exception ignored){return false;}
 }
 static synchronized void record(Context c,JSONObject f,long requested)throws Exception{
   if(!f.has("blocked")||!f.has("items")||f.optBoolean("stale")&&!f.getBoolean("blocked"))return;
   if(saved!=null && saved.optLong("requested")>requested)return;
   JSONObject reduced=new JSONObject().put("received",System.currentTimeMillis()).put("requested",requested).put("blocked",f.getBoolean("blocked"));
   JSONArray items=f.getJSONArray("items"),windows=new JSONArray();
   for(int i=0;i<items.length();i++){
     JSONObject item=items.getJSONObject(i);
     windows.put(new JSONObject(item,new String[]{"start","end","phase"}));
   }
   reduced.put("items",windows);
   c.getSharedPreferences(PREF,0).edit().putString("feed",reduced.toString()).apply();
   saved=reduced;
 }
 public static void check(Context c){
   long requested=System.currentTimeMillis();
   HttpURLConnection h=null;
   try{
     h=(HttpURLConnection)new URL(URL_BASE+"/rest/v1/rpc/kj_aion_feed").openConnection();
     h.setConnectTimeout(2100);h.setReadTimeout(2200);h.setUseCaches(false);h.setInstanceFollowRedirects(false);
     h.setRequestMethod("POST");h.setRequestProperty("apikey",PUBLIC);h.setRequestProperty("Content-Type","application/json");h.setDoOutput(true);
     try(OutputStream o=h.getOutputStream()){o.write(new byte[]{123,125});}
     if(h.getResponseCode()!=200)return;
     try(InputStream in=h.getInputStream()){
       ByteArrayOutputStream b=new ByteArrayOutputStream(); byte[] buf=new byte[4096];int n;
       while((n=in.read(buf))>0){if(b.size()+n>262144)return;b.write(buf,0,n);}
       record(c,new JSONObject(b.toString("UTF-8")),requested);
     }
   }catch(Exception ignored){}finally{if(h!=null)h.disconnect();}
 }
 public static void gate(final BroadcastReceiver r,final Context c,final Intent intent){
   final BroadcastReceiver.PendingResult wait=r.goAsync();
   final Handler main=new Handler(Looper.getMainLooper());
   final AtomicBoolean done=new AtomicBoolean();
   final Runnable finish=()->{
     if(!done.compareAndSet(false,true))return;
     try{if(!muted(c))Tick.deliver(c,intent);}finally{wait.finish();}
   };
   main.postDelayed(finish,5500);
   new Thread(()->{try{check(c);}finally{main.post(finish);}},"KinojoNotice").start();
 }
}
