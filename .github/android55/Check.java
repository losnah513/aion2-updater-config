package info.kinojo.qa;

import android.app.*;
import android.content.*;
import android.os.*;
import android.service.notification.StatusBarNotification;
import org.json.*;
import java.lang.reflect.*;
import java.net.*;
import java.io.*;
import java.time.*;

public class Check extends Instrumentation {
    Context app;
    NotificationManager manager;
    Class<?> ring;
    static Object field(Class<?> c, Object obj, String name) throws Exception {
        Field f=c.getDeclaredField(name);
        f.setAccessible(true);
        return f.get(obj);
    }
    Object current() throws Exception { return field(ring,null,"current"); }
    long deadline() throws Exception { return (Long)field(ring,current(),"deadline"); }
    void check(boolean ok,String name) {
        if(!ok) throw new AssertionError(name);
        System.out.println("OK "+name);
    }
    void fire(int i) throws Exception {
        String[] titles=(String[])field(Class.forName("info.kinojo.alert.Tick"),null,"names");
        JSONObject job=new JSONObject().put("title",titles[i]).put("text","QA "+i)
            .put("alarm",true).put("push",true).put("vibrate",true);
        app.startForegroundService(new Intent(app,ring).putExtra("jobs",new JSONArray().put(job).toString()));
        SystemClock.sleep(1600);
        check(current()!=null,"ring active "+i);
    }
    int records() {
        int n=0;
        for(StatusBarNotification item:manager.getActiveNotifications()){
            if(!"missed".equals(item.getTag())) continue;
            n++;
            Notification note=item.getNotification();
            NotificationChannel c=manager.getNotificationChannel(note.getChannelId());
            check(!c.shouldVibrate() && c.getSound()==null && c.getImportance()==2,"silent channel");
            check(note.fullScreenIntent==null && (note.flags&Notification.FLAG_ONGOING_EVENT)==0,"dismissible");
            check(note.extras.getCharSequenceArray(Notification.EXTRA_TEXT_LINES).length==2,"two events");
        }
        return n;
    }
    volatile String mode="slow";
    volatile int calls;
    String feed()throws Exception{
        long now=System.currentTimeMillis();
        JSONObject f=new JSONObject().put("fresh",!mode.equals("stale")).put("now",now).put("blocked",mode.equals("active"));
        JSONArray a=new JSONArray();
        if(mode.equals("planned")||mode.equals("extended"))a.put(new JSONArray().put(now-20000).put(now+120000).put(mode));
        if(mode.equals("early"))a.put(new JSONArray().put(now+300000).put(now+3600000).put("planned"));
        return f.put("windows",a).toString();
    }
    void mock(){
        URL.setURLStreamHandlerFactory(protocol->!"https".equals(protocol)?null:new URLStreamHandler(){
            protected URLConnection openConnection(URL u){
                return new HttpURLConnection(u){
                    public void connect(){}
                    public void disconnect(){}
                    public boolean usingProxy(){return false;}
                    public OutputStream getOutputStream(){return new ByteArrayOutputStream();}
                    public int getResponseCode() throws IOException {
                        calls++;
                        if(mode.equals("slow"))SystemClock.sleep(11000);
                        if(mode.equals("down"))throw new IOException("offline");
                        return 200;
                    }
                    public InputStream getInputStream()throws IOException{
                        try{return new ByteArrayInputStream(feed().getBytes("UTF-8"));}
                        catch(Exception e){throw new IOException();}
                    }
                };
            }
        });
    }
    Class<?> gate;
    final BroadcastReceiver receiver=new BroadcastReceiver(){public void onReceive(Context c,Intent i){}};
    void send(boolean hourly)throws Exception{
        JSONObject job=new JSONObject().put("title","슈고 페스타").put("text","QA")
          .put("alarm",true).put("push",true).put("vibrate",true).put("startMinute",660).put("leadMinute",0);
        long now=System.currentTimeMillis();
        long at=hourly?now-now%3600000L:now;
        JSONObject p=new JSONObject().put("jobs",new JSONArray().put(job)).put("at",at).put("hourly",hourly);
        gate.getMethod("gate",BroadcastReceiver.class,Context.class,Intent.class)
          .invoke(null,receiver,app,new Intent().putExtra("plan",p.toString()));
    }
    void clock()throws Exception{
        boolean seen=false;
        for(StatusBarNotification item:manager.getActiveNotifications())if("hourly".equals(item.getTag())){
            check(manager.getNotificationChannel(item.getNotification().getChannelId()).getSound()!=null,"audible hourly channel");
            seen=true;
        }
        check(seen,"clock while "+mode);
        manager.cancel("hourly",55);
        app.getSharedPreferences("notice-gate-v2",0).edit().remove("hour").commit();
    }
    void cases()throws Exception{
        gate=Class.forName("info.kinojo.alert.Guard");
        SharedPreferences p=app.getSharedPreferences("notice-gate-v2",0);
        Method merge=gate.getDeclaredMethod("merge",JSONObject.class,JSONObject.class,long.class);
        merge.setAccessible(true);
        long at=Instant.parse("2026-12-30T02:00:00Z").toEpochMilli();
        JSONObject plan=new JSONObject().put("at",at).put("jobs",new JSONArray().put(1));
        JSONObject config=new JSONObject().put("hourly",true);
        merge.invoke(null,plan,config,at-60000);
        check(plan.optBoolean("hourly")&&plan.getJSONArray("jobs").length()==1,"combined plan");
        JSONObject paused=new JSONObject().put("at",Long.MAX_VALUE);
        merge.invoke(null,paused,config.put("pause",true),at-60000);
        check(!paused.has("hourly"),"pause");
        check(app.getSystemService(AlarmManager.class).canScheduleExactAlarms(),"alarm permission");
        mode="offline";
        send(true);SystemClock.sleep(1300);clock();SystemClock.sleep(5400);
        check(current()==null&&p.getAll().toString().contains("suppressed"),"airplane mode");
        mock();
        mode="slow";send(true);SystemClock.sleep(1200);clock();
        SystemClock.sleep(10400);
        check(current()==null&&calls>0&&p.getAll().toString().contains("deadline-suppressed"),"11 second timeout");
        for(String s:new String[]{"active","planned","extended","stale","down"}){
            mode=s;int count=calls;send(true);SystemClock.sleep(1100);clock();
            check(current()==null,s);
            if(s.equals("down")||s.equals("stale"))check(calls-count==2,"retry "+s);
        }
        mode="early";
        gate.getMethod("pre",BroadcastReceiver.class,Context.class,Intent.class)
          .invoke(null,receiver,app,new Intent("info.kinojo.alert.CHECK_WINDOW"));
        SystemClock.sleep(600);
        check(p.getString("snapshot","").contains("planned"),"planned cached");
        mode="clear";send(false);SystemClock.sleep(1500);
        check(current()!=null,"game restored after cancellation or early close");
    }
    public void onCreate(Bundle args){super.onCreate(args);start();}
    public void onStart(){
        Bundle report=new Bundle();
        try{
            app=getTargetContext();
            manager=app.getSystemService(NotificationManager.class);
            ring=Class.forName("info.kinojo.alert.Ring");
            app.getSharedPreferences("kino",0).edit().putString("state","{\"night\":false,\"quiet\":true,\"hourly\":true}").commit();
            cases();
            long end=deadline();
            check(end-SystemClock.uptimeMillis()>26000 && end-SystemClock.uptimeMillis()<=30000,"30 seconds");
            SystemClock.sleep(Math.max(0,end-SystemClock.uptimeMillis()-10000));
            fire(1);
            check(deadline()==end,"unchanged deadline");
            SystemClock.sleep(Math.max(0,end-SystemClock.uptimeMillis()-500));
            check(current()!=null && records()==0,"no early record");
            SystemClock.sleep(1600);
            check(current()==null && records()==1,"single missed group");
            fire(0);
            check(deadline()>end+26000,"fresh deadline");
            int id=(Integer)field(ring,current(),"session");
            app.startService(new Intent(app,ring).setAction("info.kinojo.alert.ACK").putExtra("session",id));
            SystemClock.sleep(1500);
            check(current()==null && records()==1,"ACK creates no record and preserves previous history");
            report.putString("result","PASS_ALARM_55");
            finish(-1,report);
        }catch(Throwable e){
            report.putString("failure",android.util.Log.getStackTraceString(e));
            finish(1,report);
        }
    }
}
