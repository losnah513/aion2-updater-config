package info.kinojo.alert;
import android.app.*;
import android.content.*;
import android.os.*;
import java.io.*;
import java.net.*;
import java.util.concurrent.atomic.AtomicBoolean;
import org.json.*;

public final class Guard {
    static final String PRE="info.kinojo.alert.CHECK_WINDOW";
    static SharedPreferences prefs(Context c){return c.getSharedPreferences("notice-gate-v2",0);}
    static synchronized void log(Context c,String reason){
        SharedPreferences p=prefs(c);
        int n=p.getInt("slot",0);
        p.edit().putString("event"+n,System.currentTimeMillis()+" "+reason)
            .putInt("slot",(n+1)%48).apply();
    }
    public static void schedule(Context c,JSONObject plan){
        try{
            long now=System.currentTimeMillis();
            AlarmManager m=c.getSystemService(AlarmManager.class);
            PendingIntent pre=PendingIntent.getBroadcast(c,55,new Intent(c,Tick.class).setAction(PRE),PendingIntent.FLAG_IMMUTABLE);
            m.cancel(pre);
            long at=plan.optLong("at",Long.MAX_VALUE);
            if(at==Long.MAX_VALUE||plan.getJSONArray("jobs").length()==0||!Tick.ok(c))return;
            // Inexact preflight never consumes the exact idle alarm quota.
            if(at-now>180000)m.set(AlarmManager.RTC_WAKEUP,at-180000,pre);
            else if(at-now>10000&&now-prefs(c).getLong("attempt",0)>60000)
                m.set(AlarmManager.RTC_WAKEUP,now+1000,pre);
        }catch(Exception e){log(c,"preflight-unavailable");}
    }
    static boolean blocked(JSONObject feed,long t)throws Exception{
        if(!feed.getBoolean("fresh")||feed.getBoolean("blocked"))return true;
        JSONArray windows=feed.getJSONArray("windows");
        for(int i=0;i<windows.length();i++){
            JSONArray w=windows.getJSONArray(i);
            // An elapsed estimate is not an official completion.
            if(w.getString(2).equals("active")||w.isNull(0)||t>=w.getLong(0))return true;
        }
        return false;
    }
    static volatile JSONObject latest;
    static synchronized void save(Context c,JSONObject f)throws Exception{
        if(latest!=null&&latest.getLong("now")>f.getLong("now"))return;
        prefs(c).edit().putString("snapshot",f.toString()).apply();
        latest=f;
    }
    static boolean stop(JSONObject f,long at)throws Exception{
        return f==null||blocked(f,Math.max(at,f.getLong("now")+Math.max(0,SystemClock.elapsedRealtime()-f.getLong("received"))));
    }
    public static boolean muted(Context c){
        try{
            JSONObject f=latest;
            if(f==null)return true;
            long age=SystemClock.elapsedRealtime()-f.getLong("received");
            return age<0||age>60000||stop(f,System.currentTimeMillis());
        }catch(Exception e){return true;}
    }
    static JSONObject request(Context c,boolean backup)throws Exception{
        HttpURLConnection h=(HttpURLConnection)new URL(backup?AlertEndpoint.GATE:Maintenance.URL_BASE+"/rest/v1/rpc/kj_game_gate_v1").openConnection();
        try{
            h.setConnectTimeout(1200);h.setReadTimeout(1800);h.setUseCaches(false);h.setInstanceFollowRedirects(false);
            if(!backup){
            h.setRequestMethod("POST");h.setRequestProperty("apikey",Maintenance.PUBLIC);
            h.setRequestProperty("Content-Type","application/json");h.setDoOutput(true);
            try(OutputStream out=h.getOutputStream()){out.write(new byte[]{123,125});}
            }
            if(h.getResponseCode()!=200)throw new IOException();
            ByteArrayOutputStream bytes=new ByteArrayOutputStream();
            try(InputStream in=h.getInputStream()){
                byte[] b=new byte[1024];int n;
                while((n=in.read(b))>0){if(bytes.size()+n>16384)throw new IOException();bytes.write(b,0,n);}
            }
            JSONObject f=new JSONObject(bytes.toString("UTF-8"));
            if(!f.getBoolean("fresh")||f.getLong("now")<System.currentTimeMillis()-120000||f.getLong("now")>System.currentTimeMillis()+120000)throw new IOException();
            JSONArray windows=f.getJSONArray("windows");
            f.getBoolean("blocked");
            for(int j=0;j<windows.length();j++){
                JSONArray w=windows.getJSONArray(j);
                if(w.length()!=3||!java.util.Arrays.asList("active","planned","extended").contains(w.getString(2))
                   ||(!w.isNull(0)&&!w.isNull(1)&&w.getLong(1)<=w.getLong(0)))throw new IOException();
            }
            f.put("received",SystemClock.elapsedRealtime());
            save(c,f);
            return f;
        } finally {h.disconnect();}
    }
    public static boolean pre(BroadcastReceiver r,Context c,Intent i){
        if(!PRE.equals(i.getAction()))return false;
        run(r,c,null,0);return true;
    }
    // Tick stores leadMinute in minutes. Adding it to the scheduled instant
    // preserves exact boundaries even after midnight or late delivery.
    static int filter(JSONObject plan,JSONObject f)throws Exception{
        long at=plan.getLong("at");
        JSONArray jobs=plan.getJSONArray("jobs"), windows=f.getJSONArray("windows");
        for(int n=jobs.length()-1;n>=0;n--){
            int lead=jobs.getJSONObject(n).getInt("leadMinute");
            if(lead<0||lead>1440){jobs.remove(n);continue;}
            long start=at+lead*60000L;
            for(int j=0;j<windows.length();j++){
                JSONArray w=windows.getJSONArray(j);
                if(w.isNull(0)||w.getString(2).equals("active")||at>=w.getLong(0)
                    ||(start>=w.getLong(0)&&(w.isNull(1)||start<w.getLong(1)))){
                    jobs.remove(n);
                    break;
                }
            }
        }
        return jobs.length();
    }
    static void deliver(Context c,Intent intent,String events){
        try{
            JSONObject plan=new JSONObject(intent.getStringExtra("plan"));
            int total=plan.getJSONArray("jobs").length();
            int left=filter(plan,latest);
            if(left<total)log(c,"blocked-at-event"+events+" kept="+left);
            if(left==0)return;
            Intent clean=new Intent(intent).putExtra("plan",plan.toString());
            log(c,"game-authorized"+ids(clean));
            Tick.deliver(c,clean);
        }catch(Exception invalid){log(c,"bad-event"+events);}
    }
    static String ids(Intent i){
        if(i==null)return "";
        try{
            JSONArray jobs=new JSONObject(i.getStringExtra("plan")).getJSONArray("jobs");
            StringBuilder b=new StringBuilder();
            for(int n=0;n<jobs.length()&&n<9;n++){
                String title=jobs.getJSONObject(n).optString("title");
                b.append("/").append(java.util.Arrays.asList(Tick.names).indexOf(title));
            }
            return b.toString();
        }catch(Exception e){return "";}
    }
    public static void gate(BroadcastReceiver r,Context c,Intent i){
        try{
            JSONObject p=new JSONObject(i.getStringExtra("plan"));
            long at=p.getLong("at"),age=System.currentTimeMillis()-at;
            if(age<0||age>=90000){log(c,"invalid-time");return;}
            if(p.getJSONArray("jobs").length()>0)run(r,c,i,at);
        }catch(Exception e){log(c,"invalid-plan");}
    }
    static void run(BroadcastReceiver receiver,Context c,Intent i,long at){
        BroadcastReceiver.PendingResult pending=receiver.goAsync();
        String events=ids(i);
        Handler main=new Handler(Looper.getMainLooper());
        AtomicBoolean done=new AtomicBoolean();
        Runnable timeout=()->{
            if(done.compareAndSet(false,true)){
                log(c,"deadline-suppressed"+events);
                if(pending!=null)pending.finish();
            }
        };
        main.postDelayed(timeout,6200);
        new Thread(()->{
            boolean allow=false;
            String reason="unverified";
            prefs(c).edit().putLong("attempt",System.currentTimeMillis()).apply();
            for(int n=0;n<2&&!done.get();n++){
                try{
                    JSONObject f=request(c,n==1);
                    allow=!stop(f,at)&&!stop(latest,at);
                    reason=allow?"clear":"maintenance";
                    break;
                }catch(Exception e){
                    if(n==0){log(c,"retry-independent");SystemClock.sleep(400);}
                    else try{
                        if(blocked(new JSONObject(prefs(c).getString("snapshot","{}")),System.currentTimeMillis()))reason="cached-maintenance";
                    }catch(Exception ignored){}
                }
            }
            final String status=reason;
            final boolean pass=allow;
            main.post(()->{
                if(!done.compareAndSet(false,true))return;
                main.removeCallbacks(timeout);
                try{
                    if(i==null)log(c,"pre-"+status);
                    else if(pass&&!muted(c)){deliver(c,i,events);}
                    else log(c,"game-suppressed-"+status+events);
                }finally{if(pending!=null)pending.finish();}
            });
        },"KinojoGate").start();
    }
}
