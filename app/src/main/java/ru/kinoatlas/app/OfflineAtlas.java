package ru.kinoatlas.app;

import android.app.*;
import android.content.*;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.text.*;
import android.util.TypedValue;
import android.view.*;
import android.widget.*;
import org.json.*;
import java.util.*;
import java.io.*;

/** Lightweight mode for devices where the system WebView cannot start. */
final class OfflineAtlas extends LinearLayout {
    private final Activity host;
    private static final int PAPER=0xfff5f8fc, LIME=0xffc5f861, SOFT=0xffb4c6d6, PANEL=0xff1d2b37, BG=0xff0e141b;
    private final List<JSONObject> source=new ArrayList<>(), matches=new ArrayList<>();
    private final Map<String,String> searchKeys=new HashMap<>();
    private final List<float[]> coast=new ArrayList<>();
    private final SharedPreferences stars;
    private final String[] fields={"year","country","genre","award","city"};
    private final String[] names={"Год","Страна","Жанр","Оскар","Город"};
    private final String[] selected={"","","","",""};
    private final TextView[] chips=new TextView[5];
    private EditText search;
    private TextView total, favorites;
    private ListView list;
    private BaseAdapter adapter;
    private Country overview;
    private boolean saved;
    private int dp(int n){return Math.round(n*getResources().getDisplayMetrics().density);}
    private GradientDrawable box(int color){
        GradientDrawable b=new GradientDrawable(); b.setColor(color); b.setCornerRadius(dp(15)); return b;
    }
    private TextView label(String t,int size,int color){
        TextView v=new TextView(host); v.setText(t); v.setTextColor(color); v.setTextSize(TypedValue.COMPLEX_UNIT_SP,size);
        v.setPadding(dp(10),dp(5),dp(10),dp(5)); v.setGravity(Gravity.CENTER_VERTICAL);
        if(size>=16||color==LIME)v.setTypeface(Typeface.DEFAULT,Typeface.BOLD);
        return v;
    }
    OfflineAtlas(Activity a){
        super(a);host=a;stars=a.getSharedPreferences("offline",0);
        setBackgroundColor(BG);setOrientation(VERTICAL);setPadding(dp(10),dp(6),dp(10),0);
        addView(label("КиноАтлас",25,PAPER));
        addView(label("Открываем автономную карту…",15,SOFT));
        new Thread(()->{
            try{
                JSONArray rows=read("scenes"),land=read("land").getJSONArray(1);
                for(int i=0;i<rows.length();i++){
                    JSONObject r=rows.getJSONObject(i);source.add(r);
                    StringBuilder sb=new StringBuilder();
                    for(String k:new String[]{"title","original","city","year","place","director","cast","country","genre"})sb.append(r.optString(k)).append(" ");
                    searchKeys.put(r.optString("id"),normal(sb.toString()));
                }
                for(int i=0;i<land.length();i++)paths(land.getJSONObject(i).getJSONArray("coordinates"));
                host.runOnUiThread(()->{if(!host.isDestroyed())build();});
            }catch(Exception e){host.runOnUiThread(()->addView(label("Ошибка чтения карты. "+e.getMessage(),14,SOFT)));}
        },"offline-atlas").start();
    }
    private JSONArray read(String name) throws Exception{
        try(InputStream in=host.getAssets().open(name+".json");ByteArrayOutputStream buf=new ByteArrayOutputStream()){
            byte[] data=new byte[16384];int n;while((n=in.read(data))!=-1)buf.write(data,0,n);
            return new JSONArray(buf.toString("UTF-8"));
        }
    }
    private void paths(JSONArray a)throws Exception{
        if(a.length()==0)return;
        if(a.getJSONArray(0).opt(0) instanceof Number){
            float[] pts=new float[a.length()*2];
            for(int i=0;i<a.length();i++){
                JSONArray p=a.getJSONArray(i);pts[2*i]=(float)p.getDouble(0);pts[2*i+1]=(float)p.getDouble(1);
            }
            coast.add(pts);
        }else for(int i=0;i<a.length();i++)paths(a.getJSONArray(i));
    }
    private String normal(String s){return s.toLowerCase(Locale.ROOT).replace('ё','е');}
    private void build(){
        removeAllViews();
        LinearLayout row=new LinearLayout(host);row.setGravity(Gravity.CENTER_VERTICAL);
        row.addView(label("КиноАтлас",23,PAPER),new LayoutParams(0,-2,1));
        favorites=label("☆  Избранное",14,SOFT);
        favorites.setOnClickListener(v->{saved=!saved;refresh();});
        row.addView(favorites);addView(row);
        search=new EditText(host);search.setHint("Фильм, город, место");search.setHintTextColor(SOFT);search.setTextColor(PAPER);
        search.setSingleLine();search.setTextSize(15);search.setBackground(box(PANEL));search.setPadding(dp(15),0,dp(12),0);
        addView(search,-1,dp(44));
        HorizontalScrollView bar=new HorizontalScrollView(host);bar.setHorizontalScrollBarEnabled(false);
        LinearLayout choices=new LinearLayout(host);choices.setPadding(0,dp(7),0,dp(7));bar.addView(choices);
        for(int i=0;i<chips.length;i++){
            int index=i;
            chips[i]=label(names[i],13,PAPER);chips[i].setOnClickListener(v->choose(index));
            LayoutParams params=new LayoutParams(-2,dp(37));params.rightMargin=dp(6);choices.addView(chips[i],params);
        }
        addView(bar);
        overview=new Country();addView(overview,new LayoutParams(-1,dp(180)));
        LinearLayout line=new LinearLayout(host);total=label("",15,LIME);
        line.addView(total,new LayoutParams(0,dp(40),1));
        TextView reset=label("Сбросить",14,SOFT);reset.setOnClickListener(v->reset());
        line.addView(reset,-2,dp(40));addView(line);
        list=new ListView(host);list.setDividerHeight(dp(7));list.setVerticalScrollBarEnabled(false);
        adapter=new BaseAdapter(){
            public int getCount(){return matches.size();}
            public Object getItem(int i){return matches.get(i);}
            public long getItemId(int i){return i;}
            public View getView(int i,View old,ViewGroup parent){
                JSONObject r=matches.get(i);
                LinearLayout item=new LinearLayout(host);item.setBackground(box(PANEL));item.setOrientation(VERTICAL);item.setPadding(dp(5),dp(5),dp(5),dp(5));
                item.addView(label(r.optString("title")+"  ·  "+r.optInt("year"),17,PAPER));
                item.addView(label(r.optString("city")+"  /  "+r.optString("place"),13,SOFT));
                item.addView(label("▶  "+time(r)+(starred(r)?"     ★":""),14,LIME));
                LinearLayout row=new LinearLayout(host);
                row.setBackground(box(PANEL));row.setGravity(Gravity.CENTER_VERTICAL);
                row.setPadding(dp(7),dp(6),dp(4),dp(6));
                if(!r.optString("poster").isEmpty())
                    row.addView(image("posters/"+r.optString("poster")+".jpg","Постер",true),dp(62),dp(94));
                row.addView(item,new LayoutParams(0,-2,1));
                return row;
            }
        };
        list.setAdapter(adapter);list.setOnItemClickListener((v,item,pos,id)->show(matches.get(pos)));
        addView(list,new LayoutParams(-1,0,1));
        TextView mode=label("Автономный режим  ·  Как пользоваться",12,SOFT);
        mode.setOnClickListener(v->new AlertDialog.Builder(host).setTitle("Автономная карта")
            .setMessage("Нажмите на точку, чтобы выбрать ближайший город. Повторное нажатие снимает отбор. Здесь доступны все основные сцены. Таймкод ≈ определён по субтитрам. Избранное этого режима хранится отдельно. Для полной версии обновите Android System WebView и перезапустите приложение.\n\nКарта создана по данным Natural Earth.")
            .setPositiveButton("Понятно",null).show());
        addView(mode);
        search.addTextChangedListener(new TextWatcher(){
            public void beforeTextChanged(CharSequence s,int start,int count,int after){}
            public void onTextChanged(CharSequence s,int start,int before,int count){}
            public void afterTextChanged(Editable e){refresh();}
        });
        refresh();
    }
    @Override protected void onSizeChanged(int w,int h,int oldW,int oldH){
        super.onSizeChanged(w,h,oldW,oldH);
        if(overview!=null)post(()->{overview.setVisibility(h<dp(450)?GONE:VISIBLE);overview.getLayoutParams().height=Math.min(dp(185),h/4);overview.requestLayout();});
    }
    private void reset(){Arrays.fill(selected,"");saved=false;search.setText("");refresh();}
    private boolean starred(JSONObject r){return stars.getBoolean(r.optString("id"),false);}
    private String time(JSONObject r){
        String end=r.optString("end");
        return (r.optString("ref").matches("brat|[0-9]+")?"≈ ":"")+r.optString("time")+(end.isEmpty()?"":" – "+end);
    }
    private boolean nominee(JSONObject r){return Arrays.asList("Красные","Доктор Живаго").contains(r.optString("title"));}
    private String award(JSONObject r){return r.optBoolean("winner")?"Победа":nominee(r)?"Номинация":"Без победы";}
    private void choose(int i){
        Set<String> opts=new TreeSet<>();
        if(i==3)Collections.addAll(opts,"Победа","Номинация","Без победы");
        else for(JSONObject r:source) Collections.addAll(opts,r.optString(fields[i]).split(", "));
        List<String> o=new ArrayList<>(opts);if(i==0)Collections.reverse(o);o.add(0,"Все");
        new AlertDialog.Builder(host).setTitle(i==3?"Оскар · Лучший фильм":names[i]).setItems(o.toArray(new String[0]),(dialog,n)->{
            selected[i]=n==0?"":o.get(n);refresh();
        }).show();
    }
    private void refresh(){
        favorites.setText(saved?"★  Избранное":"☆  Избранное");favorites.setTextColor(saved?LIME:SOFT);
        for(int i=0;i<selected.length;i++){
            boolean off=selected[i].isEmpty();chips[i].setText((off?names[i]:selected[i])+"  ▾");
            chips[i].setTextColor(off?PAPER:LIME);chips[i].setBackground(box(off?PANEL:0xff263c2a));
        }
        String q=normal(search.getText().toString().trim());
        matches.clear();
        outer: for(JSONObject r:source){
            if(saved&&!starred(r))continue;
            for(String token:q.split("\\s+"))if(!searchKeys.get(r.optString("id")).contains(token))continue outer;
            for(int i=0;i<fields.length;i++){
                String v=selected[i];if(v.isEmpty())continue;
                if(i==3){if(v.equals("Без победы")?!r.optBoolean("winner"):v.equals(award(r)))continue;}
                else if(Arrays.asList(r.optString(fields[i]).split(", ")).contains(v))continue;
                continue outer;
            }
            matches.add(r);
        }
        total.setText(matches.isEmpty()?"Нет совпадений":"Сцены на карте · "+matches.size());
        adapter.notifyDataSetChanged();list.setSelection(0);overview.invalidate();
    }
    private final android.util.LruCache<String,Bitmap> bitmaps =
        new android.util.LruCache<String,Bitmap>(6*1024*1024){
            @Override protected int sizeOf(String key,Bitmap image){return image.getByteCount();}
        };
    private ImageView image(String path,String description,boolean poster){
        ImageView view=new ImageView(host);
        view.setContentDescription(description);
        view.setScaleType(poster?ImageView.ScaleType.FIT_CENTER:ImageView.ScaleType.CENTER_CROP);
        Bitmap prior=bitmaps.get(path);
        if(prior!=null)view.setImageBitmap(prior);
        else android.os.AsyncTask.THREAD_POOL_EXECUTOR.execute(()->{
            try(InputStream in=host.getAssets().open(path)){
                BitmapFactory.Options opts=new BitmapFactory.Options();
                opts.inSampleSize=poster?2:1;
                Bitmap data=BitmapFactory.decodeStream(in,null,opts);
                if(data==null)return;
                bitmaps.put(path,data);
                host.runOnUiThread(()->{if(!host.isDestroyed())view.setImageBitmap(data);});
            }catch(IOException ignored){}
        });
        return view;
    }
    private void show(JSONObject r){
        String id=r.optString("id"),kind=r.optString("kind");
        String coords=r.optJSONArray("geo").optDouble(1)+","+r.optJSONArray("geo").optDouble(0);
        String msg=r.optInt("year")+" · "+r.optString("country")+" · "+r.optString("genre")+"\n\n"+
            (kind.equals("д")?"Место действия":kind.equals("р")?"Район съёмок":"Место съёмки")+"\n"+r.optString("city")+" · "+r.optString("place")+
            "\n\n▶  "+time(r)+"\n"+r.optString("note")+"\n\nВремя зависит от версии. Знак ≈ означает ориентир по субтитрам.\n\n"+
            r.optString("plot")+"\n\nРежиссёр — "+r.optString("director")+"\nВ ролях — "+r.optString("cast")+"\nОскар за лучший фильм — "+award(r).toLowerCase(Locale.ROOT);
        ScrollView scroll=new ScrollView(host);
        LinearLayout content=new LinearLayout(host);content.setOrientation(VERTICAL);
        content.setBackgroundColor(PANEL);scroll.addView(content);
        String media=r.optString("frame",r.optString("img"));
        if(!media.isEmpty())content.addView(image("photos/"+media+".jpg",r.optString("place"),false),-1,dp(175));
        TextView body=label(msg,15,PAPER);body.setSingleLine(false);body.setMaxLines(Integer.MAX_VALUE);
        body.setPadding(dp(16),dp(14),dp(16),dp(14));content.addView(body);
        new AlertDialog.Builder(host).setTitle(r.optString("title")).setView(scroll)
            .setPositiveButton("Закрыть",null)
            .setNegativeButton(starred(r)?"Убрать ★":"В избранное",(d,i)->{stars.edit().putBoolean(id,!starred(r)).apply();refresh();})
            .setNeutralButton("Карта",(d,i)->{
                try{host.startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse("https://yandex.ru/maps/?pt="+coords+"&z=15")));}
                catch(ActivityNotFoundException e){Toast.makeText(host,"Нужен браузер",Toast.LENGTH_SHORT).show();}
            }).show();
    }
    private class Country extends View{
        final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG);
        final Path path=new Path();
        Country(){super(host);setBackground(box(0xff142333));setContentDescription("Нажмите на точку, чтобы выбрать город");setClickable(true);}
        float x(double longitude){return dp(10)+(float)((longitude-18)/163*(getWidth()-dp(20)));}
        float y(double latitude){return dp(6)+(float)((83-latitude)/43*(getHeight()-dp(12)));}
        @Override protected void onSizeChanged(int w,int h,int ow,int oh){
            path.reset();for(float[] a:coast){
                path.moveTo(x(a[0]),y(a[1]));
                for(int k=2;k<a.length;k+=2)path.lineTo(x(a[k]),y(a[k+1]));
                path.close();
            }
        }
        @Override protected void onDraw(Canvas c){
            paint.setColor(0xff334c5e);c.drawPath(path,paint);
            for(JSONObject r:matches){
                JSONArray g=r.optJSONArray("geo");float px=x(g.optDouble(1)),py=y(g.optDouble(0));
                paint.setColor(0xff182432);c.drawCircle(px,py,dp(6),paint);paint.setColor(LIME);c.drawCircle(px,py,dp(4),paint);
            }
        }
        @Override public boolean onTouchEvent(MotionEvent e){
            if(e.getAction()==MotionEvent.ACTION_UP){
                performClick();double min=dp(24);String city="";
                for(JSONObject r:matches){
                    JSONArray g=r.optJSONArray("geo");
                    double dist=Math.hypot(x(g.optDouble(1))-e.getX(), y(g.optDouble(0))-e.getY());
                    if(dist<min){min=dist;city=r.optString("city");}
                }
                selected[4]=selected[4].equals(city)?"":city;refresh();
            }
            return true;
        }
    }
}
