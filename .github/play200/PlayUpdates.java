package info.kinojo.alert;

import android.app.Activity;
import android.app.AlertDialog;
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
    private final Activity activity;
    private final AppUpdateManager manager;
    private final InstallStateUpdatedListener listener;
    private AlertDialog dialog;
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
        manager = m;
        listener = state -> {
            if (state.installStatus() == InstallStatus.DOWNLOADED) downloaded();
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

    private void inspect(AppUpdateInfo info) {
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
        dialog = new AlertDialog.Builder(activity)
            .setTitle("새 버전이 있어요")
            .setMessage("키노조 알리미를 업데이트할까요? 로그인 정보와 알림 설정은 그대로 유지돼요.")
            .setNegativeButton("나중에", null)
            .setPositiveButton("업데이트", (d, which) -> start(info))
            .create();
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
        postponedInstall = true;
        offered = true;
        if (dialog != null) dialog.dismiss();
        dialog = new AlertDialog.Builder(activity)
            .setTitle("업데이트 준비 완료")
            .setMessage("설치를 마치려면 키노조 알리미를 다시 시작해 주세요.")
            .setNegativeButton("나중에", null)
            .setPositiveButton("지금 다시 시작", (d, which) -> {
                if (!visible()) return;
                try {
                    manager.completeUpdate().addOnFailureListener(error -> failed());
                } catch (RuntimeException unavailable) { failed(); }
            }).create();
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
