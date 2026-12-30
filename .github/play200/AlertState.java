package info.kinojo.alert;

import android.content.SharedPreferences;
import org.json.JSONObject;
import org.json.JSONException;

/** Device-local alert settings only. Never copy accounts, cookies or tokens. */
public final class AlertState {
    private static final String LIVE = "state", COPY = "alert_state_backup";
    private static boolean valid(String raw) {
        if (raw == null || raw.length() > 48000) return false;
        try {
            JSONObject o = new JSONObject(raw);
            if (o.length()==0 || o.has("__proto__")) return false;
            if (o.has("server") && !(o.opt("server") instanceof String)) return false;
            if (o.has("ev") && o.optJSONObject("ev")==null) return false;
            if (o.has("priority") && o.optJSONArray("priority")==null) return false;
            return o.has("server") || o.has("ev") || o.has("quiet") || o.has("night") || o.has("hourly") || o.has("pause");
        } catch (JSONException e) { return false; }
    }
    private static String string(SharedPreferences prefs,String key) {
        try { return prefs.getString(key,null); }
        catch (ClassCastException e) { return null; }
    }
    public static synchronized String read(SharedPreferences prefs) {
        String raw=string(prefs,LIVE), backup=string(prefs,COPY);
        if (valid(raw)) {
            if (!raw.equals(backup)) prefs.edit().putString(COPY,raw).apply();
            return raw;
        }
        if (valid(backup)) {
            prefs.edit().putString(LIVE,backup).apply();
            return backup;
        }
        // Preserve partial settings from earlier versions if no usable copy exists.
        if (raw!=null) try {
            JSONObject o=new JSONObject(raw);
            if (!o.has("__proto__") && (!o.has("ev") || o.optJSONObject("ev")!=null)
                    && (!o.has("priority") || o.optJSONArray("priority")!=null)) return raw;
        } catch (JSONException ignored) {}
        return "{}";
    }
    public static synchronized boolean save(SharedPreferences prefs,String raw) {
        if (!valid(raw)) return false;
        if (raw.equals(string(prefs,LIVE)) && raw.equals(string(prefs,COPY))) return false;
        prefs.edit().putString(LIVE,raw).putString(COPY,raw).apply();
        return true;
    }
}
