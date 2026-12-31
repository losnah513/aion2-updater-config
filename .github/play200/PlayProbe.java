package info.kinojo.alert;

import android.app.*;
import android.content.*;
import com.google.android.play.core.appupdate.testing.FakeAppUpdateManager;
import com.google.android.play.core.install.model.AppUpdateType;

/** Only compiled into the disposable emulator harness. */
public final class PlayProbe {
    private PlayUpdates flow;
    private FakeAppUpdateManager fake;
    private Activity host;

    private Dialog dialog() {
        try {
            java.lang.reflect.Field field = PlayUpdates.class.getDeclaredField("dialog");
            field.setAccessible(true);
            return (Dialog) field.get(flow);
        } catch (Exception e) { throw new AssertionError(e); }
    }

    private static void check(boolean ok, String reason) {
        if (!ok) throw new AssertionError(reason);
    }

    private void choose(int button, String label) {
        check(dialog()!=null && dialog().isShowing(), "missing "+label);
        android.widget.Button action=dialog().findViewById(button==-1?android.R.id.button1:android.R.id.button2);
        check(label.contentEquals(action.getText()), label);
        action.performClick();
    }

    public static void run(Instrumentation test) {
        new PlayProbe().exercise(test);
        SharedPreferences p=test.getTargetContext().getSharedPreferences("offline-qa",0);
        try {
            String good="{\"schema\":1,\"revision\":5,\"title\":\"정보\",\"notice\":\"공지\",\"tip\":\"도움말\"}";
            check(Bulletins.apply(p,good),"valid content");
            check(!Bulletins.apply(p,good),"duplicate revision");
            String saved=p.getString("data","");
            for(String bad:new String[]{"{",good.replace("5","4"),good.replace("5","6").replace("공지","<script>"),
                    good.replace("5","6").replace("tip","url"),good.replace(":1,",":3,")}){
                try{Bulletins.apply(p,bad);throw new AssertionError("unsafe content");}
                catch(java.io.IOException|org.json.JSONException expected){}
                check(saved.equals(p.getString("data","")),"cache changed");
            }
        } catch(Exception e){throw new AssertionError(e);}
    }

    private void exercise(Instrumentation test) {
        host = test.startActivitySync(new Intent().setClassName(test.getTargetContext(),
            "info.kinojo.alert.Main").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TASK));
        test.runOnMainSync(() -> {
            check(PlayUpdates.orientationFor(1080,2400,3)==1,"phone");
            check(PlayUpdates.orientationFor(1620,688,2)==1,"cover");
            check(PlayUpdates.orientationFor(1080,1440,2)==-1,"inner");
            check(PlayUpdates.orientationFor(2660,2100,3)==-1,"tablet");
            check(host.getRequestedOrientation()==1,"portrait request");
            fake = new FakeAppUpdateManager(host);
            fake.setUpdateNotAvailable();
            flow = new PlayUpdates(host,fake);
            flow.resume();
        });
        test.waitForIdleSync();
        test.runOnMainSync(() -> {
            check(dialog()==null,"unexpected prompt");
            flow.pause();
            fake.setUpdateAvailable(63,AppUpdateType.FLEXIBLE);
            flow.resume();
        });
        test.waitForIdleSync();
        test.runOnMainSync(() -> choose(-2,"나중에"));
        test.waitForIdleSync();
        test.runOnMainSync(() -> { flow.pause(); flow.resume(); });
        test.waitForIdleSync();
        test.runOnMainSync(() -> {
            check(dialog()==null && !fake.isConfirmationDialogVisible(),"postpone");
            flow.pause();
            flow = new PlayUpdates(host,fake);
            flow.resume();
        });
        test.waitForIdleSync();
        test.runOnMainSync(() -> choose(-1,"업데이트"));
        test.waitForIdleSync();
        test.runOnMainSync(() -> {
            check(fake.isConfirmationDialogVisible() && !fake.isImmediateFlowVisible(),"flexible");
            fake.userAcceptsUpdate();
            fake.downloadStarts();
            fake.setTotalBytesToDownload(10485760L);
            fake.setBytesDownloaded(5242880L);
        });
        test.waitForIdleSync();
        test.runOnMainSync(() -> {
            java.util.ArrayList<android.view.View> found=new java.util.ArrayList<>();
            host.getWindow().getDecorView().findViewsWithText(found,"50%",android.view.View.FIND_VIEWS_WITH_TEXT);
            check(!found.isEmpty(),"missing progress");
            fake.downloadCompletes();
        });
        test.waitForIdleSync();
        test.runOnMainSync(() -> choose(-2,"나중에"));
        test.waitForIdleSync();
        test.runOnMainSync(() -> {
            check(!fake.isInstallSplashScreenVisible(),"early restart");
            flow.pause();
            flow = new PlayUpdates(host,fake);
            flow.resume();
        });
        test.waitForIdleSync();
        test.runOnMainSync(() -> choose(-1,"지금 다시 시작"));
        test.waitForIdleSync();
        test.runOnMainSync(() -> {
            check(fake.isInstallSplashScreenVisible(),"restart");
            flow.pause();
            host.finish();
        });
    }
}
