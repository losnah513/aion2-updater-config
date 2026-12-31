"""Extend the alarm regression test in a disposable CI workspace only."""
from pathlib import Path
p=Path('.github/android55/Check.java')
text=p.read_text().replace('super.onCreate(args);start();', r'''super.onCreate(args);
    android.content.SharedPreferences prefs=getTargetContext().getSharedPreferences("kino",0);
    String sample="{\"server\":\"지켈\",\"night\":false,\"quiet\":true,\"vol\":62,\"ev\":{},\"priority\":[4,3,6,7,0,1,2,5,8]}";
    if ("seed".equals(args.getString("phase"))) {
        if(!prefs.edit().putString("state",sample).commit())throw new AssertionError();
        Bundle b=new Bundle();b.putString("result","PASS_SEED");finish(-1,b);return;
    }
    if(!sample.equals(prefs.getString("state","")))throw new AssertionError("settings changed");
    try {
        Class<?> state=Class.forName("info.kinojo.alert.AlertState");
        Method read=state.getMethod("read",android.content.SharedPreferences.class);
        Method save=state.getMethod("save",android.content.SharedPreferences.class,String.class);
        if(!sample.equals(read.invoke(null,prefs))) throw new AssertionError("settings read");
        if((Boolean)save.invoke(null,prefs,sample)) throw new AssertionError("duplicate save");
        if((Boolean)save.invoke(null,prefs,"{")) throw new AssertionError("bad JSON");
        prefs.edit().putString("state","{").commit();
        if(!sample.equals(read.invoke(null,prefs))||!sample.equals(prefs.getString("state","")))throw new AssertionError("restore");
        String next=sample.replace("62","71");
        if(!(Boolean)save.invoke(null,prefs,next))throw new AssertionError("new state");
        prefs.edit().remove("state").commit();
        if(!next.equals(read.invoke(null,prefs))) throw new AssertionError("latest state");
    }catch(Exception ex){throw new AssertionError(ex);}
    start();''')
assert "PASS_SEED" in text
# Exercise the actual backup request and delivery path under airplane mode.
text=text.replace('calls++;', '''calls++;
                        if(mode.equals("failover")){
                            if(url.getPath().equals("/rest/v1/rpc/kj_game_gate_v1"))return 402;
                            if(!url.getPath().equals("/v1/gate") || !"GET".equals(getRequestMethod())
                                ||getRequestProperty("apikey")!=null)throw new IOException("backup contract");
                            backupHits++;
                        }''').replace("volatile int calls;", "volatile int calls,backupHits;")
text=text.replace('mode="clear";send();SystemClock.sleep(1500);', '''mode="failover";int previous=calls;send();SystemClock.sleep(2200);
        check(calls-previous==2&&backupHits==1,"402 backup recovery");''')
assert '402 backup recovery' in text and 'backupHits++' in text
p.write_text(text)
