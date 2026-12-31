"""Compile the Play variant from the same guard as direct release 55."""
def prepare(folder,url):
    import re
    if not re.fullmatch(r'https://kinojo-alerts\.[a-z0-9-]+\.workers\.dev/v1/gate',url):
        raise ValueError("Configure the verified KINOJO_ALERT_GATE URL")
    (folder/'Stubs.java').write_text("""package info.kinojo.alert;
import android.content.*;
class Maintenance {static String URL_BASE,PUBLIC;}
class Tick {static String[] names; static boolean ok(Context c){return false;} static void deliver(Context c,Intent i){}}
class AlertEndpoint {static final String GATE="%s";}
"""%url)
