package info.kinojo.alert;

import android.app.Activity;
import android.app.Dialog;
import android.content.res.ColorStateList;
import android.graphics.*;
import android.graphics.drawable.*;
import android.view.*;
import android.widget.*;
import java.util.Locale;

/** Branded prompts around the separate Google Play consent and install UI. */
final class UpdateCard {
    private final Activity host;
    private LinearLayout banner;
    private TextView amount;
    private ProgressBar meter;
    private boolean hidden;

    UpdateCard(Activity host) { this.host=host; }
    private int dp(int n){ return Math.round(n*host.getResources().getDisplayMetrics().density); }
    private GradientDrawable fill(int a,int b,int radius){
        GradientDrawable g=new GradientDrawable(GradientDrawable.Orientation.TL_BR,new int[]{a,b});
        g.setCornerRadius(dp(radius));
        return g;
    }
    private LinearLayout box(int axis,int padding){
        LinearLayout v=new LinearLayout(host);
        v.setOrientation(axis);
        int p=dp(padding);
        v.setPadding(p,p,p,p);
        return v;
    }
    private TextView text(String s,int size,int color,boolean bold){
        TextView v=new TextView(host);
        v.setText(s);
        v.setTextSize(size);
        v.setTextColor(color);
        if(bold)v.setTypeface(Typeface.create("sans-serif-medium",Typeface.NORMAL),Typeface.BOLD);
        return v;
    }
    private Button action(String title,boolean primary){
        Button b=new Button(host);
        b.setAllCaps(false);
        b.setText(title);
        b.setTextSize(15);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        b.setTextColor(primary?Color.WHITE:0xff34476a);
        b.setPadding(dp(6),dp(12),dp(6),dp(12));
        b.setMinimumHeight(dp(50));
        b.setBackground(new RippleDrawable(ColorStateList.valueOf(0x305197ee),
            primary?fill(0xff2664cf,0xff174cae,14):fill(0xffedf2fa,0xffedf2fa,14),null));
        return b;
    }
    Dialog ask(boolean ready,String detail,Runnable accept){
        Dialog dialog=new Dialog(host);
        dialog.requestWindowFeature(Window.FEATURE_NO_TITLE);
        ScrollView scroll=new ScrollView(host);
        scroll.setBackground(fill(Color.WHITE,Color.WHITE,24));
        scroll.setClipToOutline(true);
        LinearLayout card=box(LinearLayout.VERTICAL,0);
        scroll.addView(card);
        LinearLayout hero=box(LinearLayout.VERTICAL,22);
        hero.setBackground(fill(0xff142d55,0xff245cb9,0));
        LinearLayout brand=box(LinearLayout.HORIZONTAL,0);
        brand.setGravity(Gravity.CENTER_VERTICAL);
        ImageView logo=new ImageView(host);
        logo.setImageDrawable(host.getApplicationInfo().loadIcon(host.getPackageManager()));
        brand.addView(logo,dp(32),dp(32));
        TextView name=text("키노조 알리미",14,0xffe4efff,true);
        name.setPadding(dp(10),0,0,0);
        brand.addView(name);
        hero.addView(brand);
        TextView heading=text(ready?"업데이트 준비 완료":"새 버전이 있어요",23,Color.WHITE,true);
        heading.setAccessibilityHeading(true);
        heading.setPadding(0,dp(20),0,dp(4));
        hero.addView(heading);
        hero.addView(text(detail,13,0xffdcecff,false));
        card.addView(hero);
        LinearLayout body=box(LinearLayout.VERTICAL,20);
        TextView desc=text(ready?"앱을 다시 시작하면 설치가 완료돼요. 지금 다시 시작할까요?":"다운로드하는 동안에도 앱을 사용할 수 있어요. 설치할 때 다시 시작할지 물어볼게요.",15,0xff344762,false);
        desc.setLineSpacing(dp(3),1);
        desc.setPadding(0,0,0,dp(20));
        body.addView(desc);
        boolean vertical=host.getResources().getConfiguration().fontScale>1.25f ||
                         host.getResources().getConfiguration().screenWidthDp<350;
        LinearLayout buttons=box(vertical?LinearLayout.VERTICAL:LinearLayout.HORIZONTAL,0);
        Button later=action("나중에",false), yes=action(ready?"지금 다시 시작":"업데이트",true);
        later.setId(android.R.id.button2);
        yes.setId(android.R.id.button1);
        later.setOnClickListener(v->dialog.dismiss());
        yes.setOnClickListener(v->{dialog.dismiss();accept.run();});
        buttons.addView(later,new LinearLayout.LayoutParams(vertical?-1:0,-2,vertical?0:1));
        buttons.addView(new Space(host),dp(10),dp(10));
        buttons.addView(yes,new LinearLayout.LayoutParams(vertical?-1:0,-2,vertical?0:1.55f));
        body.addView(buttons);
        card.addView(body);
        dialog.setContentView(scroll);
        dialog.setCanceledOnTouchOutside(true);
        Window w=dialog.getWindow();
        w.setBackgroundDrawable(new ColorDrawable(Color.TRANSPARENT));
        w.setDimAmount(.50f);
        w.setLayout(Math.min(dp(392),host.getWindowManager().getCurrentWindowMetrics().getBounds().width()-dp(36)),-2);
        return dialog;
    }

    void progress(long done,long total){
        if(hidden)return;
        if(banner==null){
            banner=box(LinearLayout.HORIZONTAL,12);
            banner.setBackground(fill(0xff172f59,0xff2257ae,18));
            banner.setElevation(dp(8));
            banner.setGravity(Gravity.CENTER_VERTICAL);
            LinearLayout stats=box(LinearLayout.VERTICAL,0);
            amount=text("",14,Color.WHITE,true);
            amount.setPadding(dp(4),0,0,dp(4));
            stats.addView(amount);
            meter=new ProgressBar(host,null,android.R.attr.progressBarStyleHorizontal);
            meter.setMax(100);
            meter.setProgressTintList(ColorStateList.valueOf(0xff83ebff));
            meter.setProgressBackgroundTintList(ColorStateList.valueOf(0x55ffffff));
            meter.setIndeterminateTintList(ColorStateList.valueOf(Color.WHITE));
            stats.addView(meter,-1,dp(10));
            banner.addView(stats,new LinearLayout.LayoutParams(0,-2,1));
            TextView close=text("×",24,Color.WHITE,false);
            close.setGravity(Gravity.CENTER);
            close.setContentDescription("다운로드 표시 숨기기");
            close.setOnClickListener(v->{hidden=true;remove();});
            banner.addView(close,dp(48),dp(48));
            FrameLayout.LayoutParams pos=new FrameLayout.LayoutParams(-1,-2,Gravity.TOP);
            pos.setMargins(dp(14),dp(8),dp(14),0);
            host.addContentView(banner,pos);
            banner.setOnApplyWindowInsetsListener((v,i)->{
                pos.topMargin=dp(8)+i.getInsets(WindowInsets.Type.statusBars()|WindowInsets.Type.displayCutout()).top;
                v.setLayoutParams(pos);
                return i;
            });
            banner.requestApplyInsets();
        }
        meter.setIndeterminate(total<=0);
        if(total<=0){amount.setText("업데이트 다운로드 준비 중…");return;}
        int percent=(int)Math.max(0,Math.min(100,100.0*done/total));
        meter.setProgress(percent);
        amount.setText(String.format(Locale.KOREA,"다운로드 %d%%  ·  %.1f / %.1f MB",percent,done/1048576.,total/1048576.));
    }
    void remove(){
        if(banner!=null && banner.getParent() instanceof ViewGroup)
            ((ViewGroup)banner.getParent()).removeView(banner);
        banner=null;
        amount=null;
        meter=null;
    }
}
