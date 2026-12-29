package info.kinojo.qa;

import android.app.*;
import android.content.*;
import android.os.*;
import android.service.notification.StatusBarNotification;
import org.json.*;
import java.lang.reflect.*;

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
    public void onCreate(Bundle args){super.onCreate(args);start();}
    public void onStart(){
        Bundle report=new Bundle();
        try{
            app=getTargetContext();
            manager=app.getSystemService(NotificationManager.class);
            ring=Class.forName("info.kinojo.alert.Ring");
            app.getSharedPreferences("kino",0).edit().putString("state","{\"night\":false,\"quiet\":true}").commit();
            fire(0);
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
            report.putString("result","PASS_ALARM_54");
            finish(-1,report);
        }catch(Throwable e){
            report.putString("failure",android.util.Log.getStackTraceString(e));
            finish(1,report);
        }
    }
}
