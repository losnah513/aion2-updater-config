"""Extend the alarm regression test in a disposable CI workspace only."""
from pathlib import Path
p=Path('.github/android54/Check.java')
text=p.read_text().replace('super.onCreate(args);start();', r'''super.onCreate(args);
    android.content.SharedPreferences prefs=getTargetContext().getSharedPreferences("kino",0);
    String sample="{\"night\":false,\"quiet\":true}";
    if ("seed".equals(args.getString("phase"))) {
        if(!prefs.edit().putString("state",sample).commit())throw new AssertionError();
        Bundle b=new Bundle();b.putString("result","PASS_SEED");finish(-1,b);return;
    }
    if(!sample.equals(prefs.getString("state","")))throw new AssertionError("settings changed");
    start();''')
assert "PASS_SEED" in text
p.write_text(text)
