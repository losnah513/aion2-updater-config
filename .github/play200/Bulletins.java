package info.kinojo.alert;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.webkit.WebView;
import java.lang.ref.WeakReference;
import android.content.SharedPreferences;
import java.io.*;
import java.net.URL;
import javax.net.ssl.HttpsURLConnection;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;
import org.json.JSONException;

/** One small public, text-only channel. No WebView cookies, account, device or alarm fields. */
public final class Bulletins {
    private static final String URL_TEXT = "https://raw.githubusercontent.com/losnah513/aion2-updater-config/codex/play204-content-update/.github/play200/channel.json";
    private static final String DEFAULT = "{\"schema\":1,\"revision\":1,\"title\":\"알림을 놓치지 않으려면\",\"notice\":\"전체 설정의 알림 권한에서 알림과 정확한 알람이 허용되어 있는지 확인해 주세요.\",\"tip\":\"자주 보는 이벤트는 전체 설정에서 알림 우선순위를 바꿀 수 있어요.\"}";
    private static volatile String status = "";
    // All lifecycle/scheduling state is confined to the main looper.
    private static final Handler ui = new Handler(Looper.getMainLooper());
    private static WeakReference<WebView> screen = new WeakReference<>(null);
    private static final long FOREGROUND_MS = 120_000L;
    private static boolean busy, pending;
    private static String validator;
    private static final Runnable tick = () -> {
        WebView view = screen.get();
        if (view != null) start(view.getContext(),false);
    };

    public static void resume(WebView view) {
        if (view==null) return;
        screen = new WeakReference<>(view);
        notifyScreen();
        start(view.getContext(),true);
    }

    public static void pause(WebView view) {
        if (screen.get()!=view) return;
        screen.clear();
        pending=false;
        ui.removeCallbacks(tick);
    }

    // No remote values are interpolated into JavaScript.
    private static void notifyScreen() {
        WebView view=screen.get();
        if (view!=null) view.evaluateJavascript(
            "window.dispatchEvent(new Event('kinojo:bulletin'))",null);
    }

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("kinojo_bulletins_v1",Context.MODE_PRIVATE);
    }

    private static JSONObject validate(String raw) throws JSONException {
        JSONObject obj = new JSONObject(raw);
        if (obj.length()!=5 || !Integer.valueOf(1).equals(obj.get("schema")) ||
            !(obj.get("revision") instanceof Integer) || obj.getInt("revision")<1)
            throw new JSONException("schema");
        for (String name : new String[]{"title","notice","tip"}) {
            Object value = obj.get(name);
            if (!(value instanceof String)) throw new JSONException("text");
            String text = (String)value;
            if (text.trim().isEmpty() || text.length() > (name.equals("title")?48:240)
                || text.matches("(?s).*[<>\\p{Cntrl}\\u202a-\\u202e\\u2066-\\u2069].*"))
                throw new JSONException("format");
        }
        return obj;
    }

    private static JSONObject current(SharedPreferences p) throws JSONException {
        JSONObject base = validate(DEFAULT);
        try {
            JSONObject saved = validate(p.getString("data",DEFAULT));
            if (saved.getInt("revision") >= base.getInt("revision")) return saved;
        } catch (JSONException | ClassCastException ignored) {}
        return base;
    }

    public static String snapshot(Context context) {
        try { return current(prefs(context)).put("status",status).toString(); }
        catch (Exception ignored) { return DEFAULT; }
    }

    private static boolean fetch(SharedPreferences p) throws JSONException,IOException {
        HttpsURLConnection h = (HttpsURLConnection)new URL(URL_TEXT).openConnection();
        h.setConnectTimeout(6000);
        h.setReadTimeout(6000);
        h.setInstanceFollowRedirects(false);
        h.setUseCaches(false);
        h.setRequestProperty("Accept-Encoding","identity");
        try {
            if (validator!=null) h.setRequestProperty("If-None-Match",validator);
            int code=h.getResponseCode();
            if (code==304 && validator!=null) return false;
            if (code!=200 || h.getContentLengthLong()>4096)
                throw new IOException("response");
            try (InputStream in = h.getInputStream()) {
                byte[] bytes = new byte[4097];
                int count=0, n;
                while ((n=in.read(bytes,count,bytes.length-count))!=-1) {
                    count+=n;
                    if (count>4096) throw new IOException("length");
                }
                String raw=StandardCharsets.UTF_8.newDecoder().decode(ByteBuffer.wrap(bytes,0,count)).toString();
                boolean changed=apply(p,raw);
                validator=h.getHeaderField("ETag");
                return changed;
            }
        } finally { h.disconnect(); }
    }

    static boolean apply(SharedPreferences p,String raw) throws JSONException,IOException {
        JSONObject next=validate(raw);
        int revision=next.getInt("revision"), previous=current(p).getInt("revision");
        if (revision<previous) throw new IOException("stale");
        if (revision==previous) return false;
        if (!p.edit().putString("data",next.toString()).commit()) throw new IOException("cache");
        return true;
    }

    // The JavascriptInterface may invoke this from a background thread.
    public static void refresh(Context context) {
        Context app=context.getApplicationContext();
        ui.post(()->{ if (screen.get()!=null) start(app,false); });
    }

    private static void start(Context context,boolean resumed) {
        ui.removeCallbacks(tick);
        if (busy) {
            if (resumed) pending=true;
            return;
        }
        final SharedPreferences p=prefs(context.getApplicationContext());
        busy=true;
        status="checking";
        notifyScreen();
        new Thread(()->{
            try {
                boolean changed=fetch(p);
                status=changed?"updated":"current";
            } catch (Exception failure) {
                status="offline";
            } finally {
                ui.post(()->{
                    busy=false;
                    boolean again=pending;
                    pending=false;
                    WebView view=screen.get();
                    if (view==null) return;
                    notifyScreen();
                    if (again) start(view.getContext(),false);
                    else ui.postDelayed(tick,FOREGROUND_MS);
                });
            }
        },"KinojoBulletins").start();
    }
}
