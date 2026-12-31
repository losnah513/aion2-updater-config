"""Extend the alarm regression test in a disposable CI workspace only."""
from pathlib import Path
p=Path('.github/android55/Check.java')
text=p.read_text().replace('super.onCreate(args);start();', r'''super.onCreate(args);
    String phase=args.getString("phase","");
    if("live".equals(phase)||"cached".equals(phase)){
        new Thread(()->{
            try{
                Context c=getTargetContext();
                Class<?> type=Class.forName("info.kinojo.alert.Bulletins");
                Method snapshot=type.getMethod("snapshot",Context.class);
                int expected=Integer.parseInt(args.getString("revision"));
                int previous=new JSONObject((String)snapshot.invoke(null,c)).getInt("revision");
                if("live".equals(phase)){
                    if(previous!=1)throw new AssertionError("initial content");
                    type.getMethod("refresh",Context.class,boolean.class).invoke(null,c,false);
                }
                JSONObject obj=null;
                for(int i=0;i<120;i++){
                    obj=new JSONObject((String)snapshot.invoke(null,c));
                    if(!"checking".equals(obj.optString("status")))break;
                    SystemClock.sleep(200);
                }
                int actual=obj.getInt("revision");
                String status=obj.optString("status");
                if(expected!=actual||("live".equals(phase)&&!"updated".equals(status)&&!"current".equals(status)))
                    throw new AssertionError(phase+" "+previous+" -> "+actual+" "+status);
                Bundle result=new Bundle();
                result.putString("result","PASS_CONTENT "+phase+" "+previous+" -> "+actual+" "+status);
                finish(-1,result);
            }catch(Exception e){throw new AssertionError(e);}
        }).start();
        return;
    }
    if("play".equals(phase)){
        new Thread(()->{
            try{
                Class.forName("info.kinojo.alert.PlayProbe").getMethod("run",Instrumentation.class).invoke(null,this);
                Bundle b=new Bundle();b.putString("result","PASS_PLAY");finish(-1,b);
            }catch(Exception ex){throw new AssertionError(ex);}
        }).start();
        return;
    }
    if(phase.startsWith("storage")){
        android.webkit.WebView view=new android.webkit.WebView(getTargetContext());
        view.getSettings().setBlockNetworkLoads(true);
        view.getSettings().setJavaScriptEnabled(true);
        view.getSettings().setDomStorageEnabled(true);
        view.setWebViewClient(new android.webkit.WebViewClient(){
            public void onPageFinished(android.webkit.WebView w,String url){
                String write="localStorage.setItem('__upgrade_probe','persist-57');";
                w.evaluateJavascript((phase.equals("storageWrite")?write:"")+"localStorage.getItem('__upgrade_probe')",value->{
                    if(!"\"persist-57\"".equals(value)) throw new AssertionError("storage changed");
                    new Handler(Looper.getMainLooper()).postDelayed(()->{
                        Bundle b=new Bundle();b.putString("result","PASS_STORAGE");finish(-1,b);
                    },2500);
                });
            }
        });
        view.loadDataWithBaseURL("https://kinojo.info/arcana/?view=mobile&account=1","<html></html>","text/html","UTF-8",null);
        return;
    }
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
