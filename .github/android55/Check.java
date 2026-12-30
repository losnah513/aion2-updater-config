package info.kinojo.qa;

import android.app.*;
import android.content.*;
import android.os.*;
import android.service.notification.StatusBarNotification;
import org.json.*;
import java.lang.reflect.*;
import java.net.*;
import java.io.*;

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
        if(mode.equals("edge"))a.put(new JSONArray().put(boundary).put(boundary+3600000).put("planned"));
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
                        if(mode.equals("slow")){SystemClock.sleep(11000);return 503;}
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
    long boundary;
    void send()throws Exception{
        JSONObject job=new JSONObject().put("title","슈고 페스타").put("text","QA")
          .put("alarm",true).put("push",true).put("vibrate",true).put("startMinute",660).put("leadMinute",0);
        long now=System.currentTimeMillis();
        long at=now;
        if(mode.equals("edge")){
            at=now-now%60000;
            boundary=at+300000;
            job.put("leadMinute",5).put("startMinute",720);
        }
        JSONObject p=new JSONObject().put("jobs",new JSONArray().put(job)).put("at",at);
        gate.getMethod("gate",BroadcastReceiver.class,Context.class,Intent.class)
          .invoke(null,receiver,app,new Intent().putExtra("plan",p.toString()));
    }
    void cases()throws Exception{
        gate=Class.forName("info.kinojo.alert.Guard");
        SharedPreferences p=app.getSharedPreferences("notice-gate-v2",0);
        Class<?> base=Class.forName("info.kinojo.alert.Maintenance");
        check(String.valueOf(field(base,null,"URL_BASE")).startsWith("https://josvoltpktvwysrasffq.supabase.co"),"production endpoint");
        check(String.valueOf(field(base,null,"PUBLIC")).length()>20,"client configuration");
        check(app.getSystemService(AlarmManager.class).canScheduleExactAlarms(),"alarm permission");
        mode="offline";
        send();SystemClock.sleep(1300);SystemClock.sleep(5400);
        check(current()==null&&p.getAll().toString().contains("suppressed"),"airplane mode");
        mock();
        mode="slow";send();SystemClock.sleep(1200);
        SystemClock.sleep(10400);
        check(current()==null&&calls>0&&p.getAll().toString().contains("deadline-suppressed"),"11 second timeout");
        for(String s:new String[]{"active","planned","extended","stale","down"}){
            mode=s;int count=calls;send();SystemClock.sleep(1100);
            check(current()==null&&calls>count,s);
            if(s.equals("down")||s.equals("stale"))check(calls-count==2,"retry "+s);
        }
        Method filter=gate.getDeclaredMethod("filter",JSONObject.class,JSONObject.class);
        filter.setAccessible(true);
        long noon=java.time.Instant.parse("2026-12-30T03:00:00Z").toEpochMilli();
        JSONObject window=new JSONObject().put("windows",new JSONArray().put(
            new JSONArray().put(noon).put(noon+3600000).put("planned")));
        JSONObject plan=new JSONObject().put("at",noon-300000).put("jobs",new JSONArray()
            .put(new JSONObject().put("leadMinute",5)).put(new JSONObject().put("leadMinute",4))
            .put(new JSONObject().put("leadMinute",10)));
        check((Integer)filter.invoke(null,plan,window)==1&&plan.getJSONArray("jobs").getJSONObject(0).getInt("leadMinute")==4,"11:55 -> 12:00 inclusive and 11:59 unaffected");
        mode="edge";send();SystemClock.sleep(1100);
        check(current()==null&&p.getAll().toString().contains("blocked-at-event"),"event coincides with maintenance");
        mode="early";
        gate.getMethod("pre",BroadcastReceiver.class,Context.class,Intent.class)
          .invoke(null,receiver,app,new Intent("info.kinojo.alert.CHECK_WINDOW"));
        SystemClock.sleep(600);
        check(p.getString("snapshot","").contains("planned"),"planned cached");
        mode="clear";send();SystemClock.sleep(1500);
        check(current()!=null,"game restored after cancellation or early close");
    }
    public void onCreate(Bundle args){super.onCreate(args);start();}
    public void onStart(){
        Bundle report=new Bundle();
        try{
            app=getTargetContext();
            manager=app.getSystemService(NotificationManager.class);
            ring=Class.forName("info.kinojo.alert.Ring");
            app.getSharedPreferences("kino",0).edit().putString("state","{\"night\":false,\"quiet\":true}").commit();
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
            report.putString("result","PASS_ALARM_55 noon-boundary mixed offline slow11 active planned extended stale retry prefetch clear replay30 missed ack");
            finish(-1,report);
        }catch(Throwable e){
            report.putString("failure",android.util.Log.getStackTraceString(e));
            finish(1,report);
        }
    }
}
