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

    private AlertDialog dialog() {
        try {
            java.lang.reflect.Field field = PlayUpdates.class.getDeclaredField("dialog");
            field.setAccessible(true);
            return (AlertDialog) field.get(flow);
        } catch (Exception e) { throw new AssertionError(e); }
    }

    private static void check(boolean ok, String reason) {
        if (!ok) throw new AssertionError(reason);
    }

    private void choose(int button, String label) {
        check(dialog()!=null && dialog().isShowing(), "missing "+label);
        check(label.contentEquals(dialog().getButton(button).getText()), label);
        dialog().getButton(button).performClick();
    }

    public static void run(Instrumentation test) {
        new PlayProbe().exercise(test);
    }

    private void exercise(Instrumentation test) {
        host = test.startActivitySync(new Intent().setClassName(test.getTargetContext(),
            "info.kinojo.alert.Main").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TASK));
        test.runOnMainSync(() -> {
            fake = new FakeAppUpdateManager(host);
            fake.setUpdateNotAvailable();
            flow = new PlayUpdates(host,fake);
            flow.resume();
        });
        test.waitForIdleSync();
        test.runOnMainSync(() -> {
            check(dialog()==null,"unexpected prompt");
            flow.pause();
            fake.setUpdateAvailable(60,AppUpdateType.FLEXIBLE);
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
