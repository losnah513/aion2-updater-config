package info.kinojo.qa;

import android.app.Instrumentation;
import android.content.Context;
import android.os.*;
import android.webkit.*;
import java.io.*;
import java.lang.reflect.Method;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicReference;
import org.json.JSONObject;

/** Disposable emulator only. Real app code, public feed and bundled bulletin panel. */
public final class BulletinCheck {
    final Instrumentation test;
    final Context ctx;
    final Class<?> api;
    WebView view;

    private BulletinCheck(Instrumentation test) throws Exception {
        this.test=test;
        ctx=test.getTargetContext();
        api=Class.forName("info.kinojo.alert.Bulletins");
    }

    @JavascriptInterface public String bulletin(){
        try {return (String)api.getMethod("snapshot",Context.class).invoke(null,ctx);}
        catch (Exception e){throw new AssertionError(e);}
    }

    private String eval(String js) throws Exception {
        CountDownLatch done=new CountDownLatch(1);
        AtomicReference<String> out=new AtomicReference<>();
        test.runOnMainSync(()->view.evaluateJavascript(js,s->{out.set(s);done.countDown();}));
        if(!done.await(8,TimeUnit.SECONDS)) throw new AssertionError("JS timeout");
        return out.get();
    }

    private void open() throws Exception {
        StringBuilder html=new StringBuilder();
        try(BufferedReader in=new BufferedReader(new InputStreamReader(ctx.getAssets().open("index.html"),"UTF-8"))){
            String line;
            while((line=in.readLine())!=null)html.append(line).append('\n');
        }
        String script=html.substring(html.indexOf("function bulletin(){"),html.indexOf("function prefs(){"));
        CountDownLatch ready=new CountDownLatch(1);
        test.runOnMainSync(()->{
            view=new WebView(ctx);
            view.getSettings().setBlockNetworkLoads(true);
            view.getSettings().setJavaScriptEnabled(true);
            view.addJavascriptInterface(this,"Kino");
            view.setWebViewClient(new WebViewClient(){
                public void onPageFinished(WebView w,String url){ready.countDown();}
            });
            view.loadDataWithBaseURL("https://localhost/","<section id='sheet'></section>","text/html","UTF-8",null);
        });
        if(!ready.await(12,TimeUnit.SECONDS))throw new AssertionError("webview");
        String init="const sheet=document.querySelector('#sheet'),shade=sheet,esc=String,B=()=>'',settingsPage=(n,h)=>sheet.innerHTML=h;"+
            "window.events=0;window.addEventListener('kinojo:bulletin',()=>window.events++);"+
            script+"\nshowBulletin();!!document.querySelector('#kjBulletin')";
        if(!"true".equals(eval(init)))throw new AssertionError("panel");
    }

    void lifecycle(String method) throws Exception {
        Method m=api.getMethod(method,WebView.class);
        test.runOnMainSync(()->{
            try{m.invoke(null,view);}catch(Exception e){throw new AssertionError(e);}
        });
    }

    private int awaitResult(int min,int revision,long timeout) throws Exception {
        long until=SystemClock.elapsedRealtime()+timeout;
        String last="";
        while(SystemClock.elapsedRealtime()<until){
            SystemClock.sleep(400);
            JSONObject item=new JSONObject(bulletin());
            int count=Integer.parseInt(eval("window.events"));
            String status=item.optString("status");
            last=count+" events, revision "+item.getInt("revision")+" "+status;
            if(count>=min && ("updated".equals(status)||"current".equals(status)) &&
                item.getInt("revision")==revision &&
                "true".equals(eval("sheet.textContent.includes('콘텐츠 "+revision+"') && sheet.textContent.includes(bulletin().title)")))return count;
        }
        throw new AssertionError(last);
    }

    String check(String phase,int expected) throws Exception {
        if("cached".equals(phase)){
            int cached=new JSONObject(bulletin()).getInt("revision");
            if(cached!=expected)throw new AssertionError("cache "+cached);
            return "cached "+cached;
        }
        if(expected==4){
            JSONObject previous=new JSONObject(bulletin());
            previous.remove("status");
            previous.put("revision",3).put("title","이전 공지");
            ctx.getSharedPreferences("kinojo_bulletins_v1",0).edit().putString("data",previous.toString()).commit();
        }
        int initial=new JSONObject(bulletin()).getInt("revision");
        open();
        lifecycle("resume");
        int first=awaitResult(3,expected,25000);
        lifecycle("pause");
        SystemClock.sleep(600);
        lifecycle("resume");
        int second=awaitResult(first+3,expected,25000);
        int third=awaitResult(second+2,expected,150000);
        lifecycle("pause");
        test.runOnMainSync(()->view.destroy());
        return "live "+initial+" -> "+expected+" panel resume timer events="+first+"/"+second+"/"+third;
    }

    public static void run(Instrumentation test, Bundle args){
        new Thread(()->{
            Bundle out=new Bundle();
            try{
                String result=new BulletinCheck(test).check(args.getString("phase"),Integer.parseInt(args.getString("revision")));
                out.putString("result","PASS_CONTENT "+result);
            }catch(Throwable e){out.putString("result","FAIL_CONTENT "+e.getClass().getSimpleName()+" "+(e instanceof AssertionError?e.getMessage():""));}
            test.finish(-1,out);
        }).start();
    }
}
