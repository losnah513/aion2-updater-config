package info.kinojo.alert;
import android.app.*;
import android.content.*;
import android.os.*;
import java.io.*;
import java.net.*;
import java.time.*;
import java.util.concurrent.atomic.AtomicBoolean;
import org.json.*;

public final class Guard {
    static final String PRE="info.kinojo.alert.CHECK_WINDOW";
    static final ZoneId SEOUL=ZoneId.of("Asia/Seoul");
    static SharedPreferences prefs(Context c){return c.getSharedPreferences("notice-gate-v2",0);}
    static JSONObject settings(Context c)throws Exception{
        return new JSONObject(c.getSharedPreferences("kino",0).getString("state","{}"));
    }
    static synchronized void log(Context c,String reason){
        SharedPreferences p=prefs(c);
        int n=p.getInt("slot",0);
        p.edit().putString("event"+n,System.currentTimeMillis()+" "+reason)
            .putInt("slot",(n+1)%48).apply();
    }
    static boolean allowedHour(JSONObject state,ZonedDateTime time){
        int h=time.getHour();
        return state.optBoolean("hourly")&&!state.optBoolean("pause")&&h>=9&&h<=20
            &&(!state.optBoolean("night",true)||(h>=state.optInt("am",7)&&h<(state.optInt("pm",10)%12)+12));
    }
    static void merge(JSONObject plan,JSONObject state,long now)throws Exception{
        if(!state.optBoolean("hourly")||state.optBoolean("pause"))return;
        ZonedDateTime t=Instant.ofEpochMilli(now).atZone(SEOUL).withMinute(0).withSecond(0).withNano(0);
        for(int i=0;i<26;i++){
            t=t.plusHours(1);
            if(!allowedHour(state,t))continue;
            long at=t.toInstant().toEpochMilli(),game=plan.getLong("at");
            if(at<game)plan.put("at",at).put("jobs",new JSONArray());
            if(at<=game)plan.put("hourly",true);
            return;
        }
    }
    public static void schedule(Context c,JSONObject plan){
        try{
            long now=System.currentTimeMillis();
            merge(plan,settings(c),now);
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
    static void hour(Context c,long at)throws Exception{
        ZonedDateTime time=Instant.ofEpochMilli(at).atZone(SEOUL);
        if(time.getMinute()!=0||!allowedHour(settings(c),time)||!Tick.ok(c)||prefs(c).getLong("hour",0)==at)return;
        int h=time.getHour();
        String message=h==12?"정오예요!":(h<12?"오전 "+h:"오후 "+(h-12))+"시예요!";
        NotificationManager m=c.getSystemService(NotificationManager.class);
        m.createNotificationChannel(new NotificationChannel("hourly55","정시 알림",NotificationManager.IMPORTANCE_DEFAULT));
        Notification note=new Notification.Builder(c,"hourly55").setSmallIcon(0x7f010001)
            .setContentTitle("정시 알림").setContentText(message).setAutoCancel(true)
            .setContentIntent(PendingIntent.getActivity(c,55,new Intent(c,Main.class),PendingIntent.FLAG_IMMUTABLE))
            .build();
        m.notify("hourly",55,note);
        prefs(c).edit().putLong("hour",at).apply();
        log(c,"hourly-posted");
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
    static JSONObject request(Context c)throws Exception{
        HttpURLConnection h=(HttpURLConnection)new URL(Maintenance.URL_BASE+"/rest/v1/rpc/kj_game_gate_v1").openConnection();
        try{
            h.setConnectTimeout(1200);h.setReadTimeout(1800);h.setUseCaches(false);h.setInstanceFollowRedirects(false);
            h.setRequestMethod("POST");h.setRequestProperty("apikey",Maintenance.PUBLIC);
            h.setRequestProperty("Content-Type","application/json");h.setDoOutput(true);
            try(OutputStream out=h.getOutputStream()){out.write(new byte[]{123,125});}
            if(h.getResponseCode()!=200)throw new IOException();
            ByteArrayOutputStream bytes=new ByteArrayOutputStream();
            try(InputStream in=h.getInputStream()){
                byte[] b=new byte[1024];int n;
                while((n=in.read(b))>0){if(bytes.size()+n>16384)throw new IOException();bytes.write(b,0,n);}
            }
            JSONObject f=new JSONObject(bytes.toString("UTF-8"));
            if(!f.getBoolean("fresh")||Math.abs(f.getLong("now")-System.currentTimeMillis())>120000)throw new IOException();
            f.getJSONArray("windows");f.getBoolean("blocked");
            f.put("received",SystemClock.elapsedRealtime());
            save(c,f);
            return f;
        } finally {h.disconnect();}
    }
    public static boolean pre(BroadcastReceiver r,Context c,Intent i){
        if(!PRE.equals(i.getAction()))return false;
        run(r,c,null,0);return true;
    }
    public static void gate(BroadcastReceiver r,Context c,Intent i){
        try{
            JSONObject p=new JSONObject(i.getStringExtra("plan"));
            long at=p.getLong("at"),age=System.currentTimeMillis()-at;
            if(age<0||age>=90000)return;
            if(p.optBoolean("hourly"))try{hour(c,at);}catch(Exception e){log(c,"hourly-unavailable");}
            if(p.getJSONArray("jobs").length()>0)run(r,c,i,at);
        }catch(Exception e){log(c,"invalid-plan");}
    }
    static void run(BroadcastReceiver receiver,Context c,Intent i,long at){
        BroadcastReceiver.PendingResult pending=receiver.goAsync();
        Handler main=new Handler(Looper.getMainLooper());
        AtomicBoolean done=new AtomicBoolean();
        Runnable timeout=()->{
            if(done.compareAndSet(false,true)){
                log(c,"deadline-suppressed");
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
                    JSONObject f=request(c);
                    allow=!stop(f,at)&&!stop(latest,at);
                    reason=allow?"clear":"maintenance";
                    break;
                }catch(Exception e){
                    if(n==0){log(c,"retry");SystemClock.sleep(400);}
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
                    else if(pass&&!muted(c)){log(c,"game-authorized");Tick.deliver(c,i);}
                    else log(c,"game-suppressed-"+status);
                }finally{if(pending!=null)pending.finish();}
            });
        },"KinojoGate").start();
    }
}
