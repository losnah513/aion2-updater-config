package info.kinojo.alert;

import android.app.Activity;
import android.app.Dialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.IntentSender;
import android.net.Uri;
import android.widget.Toast;
import com.google.android.play.core.appupdate.*;
import com.google.android.play.core.install.InstallStateUpdatedListener;
import com.google.android.play.core.install.model.*;

/** One instance per Main activity. No access to account data or alarm state. */
public final class PlayUpdates {
    // Use the full display rather than a keyboard- or inset-reduced content view.
    public static int orientationFor(int width, int height, float density) {
        int small = Math.min(width, height), large = Math.max(width, height);
        // Compact, nearly square inner displays can be below 600dp.
        boolean wide = small >= 600f*density ||
            (small >= 500f*density && small >= large*.70f);
        return wide ? android.content.pm.ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED :
            android.content.pm.ActivityInfo.SCREEN_ORIENTATION_PORTRAIT;
    }

    public static void orient(Activity activity) {
        android.graphics.Rect display = activity.getWindowManager().getMaximumWindowMetrics().getBounds();
        int mode = activity.isInMultiWindowMode() ?
            android.content.pm.ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED :
            orientationFor(display.width(),display.height(),activity.getResources().getDisplayMetrics().density);
        if(activity.getRequestedOrientation()!=mode)activity.setRequestedOrientation(mode);
    }

    private final Activity activity;
    private final AppUpdateManager manager;
    private final InstallStateUpdatedListener listener;
    private Dialog dialog;
    private final UpdateCard card;
    private boolean active, offered, postponedInstall, registered;
    private int generation;

    public static PlayUpdates create(Activity a) {
        try {
            return new PlayUpdates(a, AppUpdateManagerFactory.create(a.getApplicationContext()));
        } catch (RuntimeException | LinkageError unavailable) {
            return null;
        }
    }

    PlayUpdates(Activity a, AppUpdateManager m) {
        activity = a;
        card = new UpdateCard(a);
        manager = m;
        listener = state -> {
            if (visible()) render(state.installStatus(),state.bytesDownloaded(),state.totalBytesToDownload());
        };
    }

    public void resume() {
        if (active) return;
        active = true;
        int request = ++generation;
        try {
            if (!registered) {
                manager.registerListener(listener);
                registered = true;
            }
            manager.getAppUpdateInfo().addOnSuccessListener(info -> {
                if (request == generation && visible()) inspect(info);
            });
        } catch (RuntimeException | LinkageError unavailable) {
            // Play may be absent or temporarily unavailable. Never block startup.
        }
    }

    public void pause() {
        active = false;
        card.remove();
        ++generation;
        if (registered) {
            try {
                manager.unregisterListener(listener);
                registered = false;
            } catch (RuntimeException ignored) {}
        }
        if (dialog != null) {
            dialog.dismiss();
            dialog = null;
        }
    }

    private boolean visible() {
        return active && !activity.isFinishing() && !activity.isDestroyed();
    }

    private void render(int status,long done,long total) {
        if (status==InstallStatus.DOWNLOADED) downloaded();
        else if (status==InstallStatus.PENDING || status==InstallStatus.DOWNLOADING) {
            if (!postponedInstall) card.progress(done,total);
        } else {
            card.remove();
            if (status==InstallStatus.FAILED) failed();
        }
    }

    private void inspect(AppUpdateInfo info) {
        if (info.installStatus()==InstallStatus.DOWNLOADING || info.installStatus()==InstallStatus.PENDING) {
            render(info.installStatus(),info.bytesDownloaded(),info.totalBytesToDownload());
            return;
        }
        if (info.installStatus() == InstallStatus.DOWNLOADED) {
            downloaded();
            return;
        }
        if (offered || postponedInstall || dialog != null ||
                info.updateAvailability() != UpdateAvailability.UPDATE_AVAILABLE ||
                info.installStatus() == InstallStatus.DOWNLOADING ||
                info.installStatus() == InstallStatus.PENDING ||
                info.installStatus() == InstallStatus.INSTALLING) return;
        offered = true;
        long size=info.totalBytesToDownload();
        String detail="Google Play"+(size>0?String.format(java.util.Locale.KOREA,"  ·  %.1f MB",size/1048576.):"");
        dialog = card.ask(false, detail, () -> start(info));
        show();
    }

    private void start(AppUpdateInfo info) {
        if (!visible()) return;
        try {
            AppUpdateOptions options = AppUpdateOptions.newBuilder(AppUpdateType.FLEXIBLE).build();
            if (info.isUpdateTypeAllowed(options) &&
                    manager.startUpdateFlowForResult(info, activity, options, 2058)) return;
        } catch (IntentSender.SendIntentException | RuntimeException unavailable) {}
        // Only after explicit consent. No sideload or forced immediate update.
        try {
            activity.startActivity(new Intent(Intent.ACTION_VIEW,
                Uri.parse("market://details?id=" + activity.getPackageName()))
                .setPackage("com.android.vending"));
        } catch (ActivityNotFoundException | SecurityException unavailable) {
            failed();
        }
    }

    private void downloaded() {
        if (!visible() || postponedInstall) return;
        card.remove();
        postponedInstall = true;
        offered = true;
        if (dialog != null) dialog.dismiss();
        dialog = card.ask(true, "Google Play  ·  다운로드 완료", () -> {
                if (!visible()) return;
                try {
                    manager.completeUpdate().addOnFailureListener(error -> failed());
                } catch (RuntimeException unavailable) { failed(); }
            });
        show();
    }

    private void show() {
        dialog.setOnDismissListener(d -> { if (dialog == d) dialog = null; });
        try { dialog.show(); }
        catch (android.view.WindowManager.BadTokenException gone) { dialog = null; }
    }

    private void failed() {
        if (visible()) Toast.makeText(activity, "Google Play에서 업데이트를 확인해 주세요.",
                Toast.LENGTH_SHORT).show();
    }
}
