package org.alilm.library;

import android.app.*;
import android.content.*;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.*;
import android.view.*;
import android.widget.*;
import java.io.*;
import java.net.HttpURLConnection;
import java.util.*;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.*;

public class Main extends Activity {
  final ExecutorService io = Executors.newSingleThreadExecutor();
  final Handler timer = new Handler(Looper.getMainLooper());
  JSONObject catalog = new JSONObject();
  LinearLayout root, body;
  TextView status;
  String exportSlug = "";
  String section = "home", current = "", query = "", pending = "", category = "";
  boolean busy = false, active = false;
  final Set<String> downloads=new HashSet<>();
  String connection="";
  Typeface urdu;

  final String[] ids = {
    "home", "books", "articles", "audio", "videos", "about", "search", "saved", "settings", "news"
  };
  final String[][] words = {
    {
      "Home",
      "Books",
      "Articles",
      "Audio",
      "Videos",
      "About the Scholar",
      "Search",
      "Saved Content",
      "Settings", "Announcements and events"
    },
    {
      "صفحۂ اول",
      "کتابیں",
      "مضامین",
      "آڈیو",
      "ویڈیوز",
      "تعارفِ مصنف",
      "تلاش",
      "محفوظ مواد",
      "ترتیبات", "اعلانات و تقریبات"
    },
    {
      "الرئيسية",
      "الكتب",
      "المقالات",
      "الصوتيات",
      "المرئيات",
      "عن المؤلف",
      "بحث",
      "المحفوظات",
      "الإعدادات", "الإعلانات والفعاليات"
    }
  };

  int visibleLimit=40;
  int lang() {
    return Store.prefs(this).getInt("language", 0);
  }

  int dp(int x) {
    return Math.round(x * getResources().getDisplayMetrics().density);
  }

  public void onCreate(Bundle b) {
    super.onCreate(b);
    urdu=Typeface.createFromAsset(getAssets(),"urdu.ttf");
    if (b != null) {
      section = b.getString("section", "home");
      current = b.getString("current", "");
      query=b.getString("query",""); category=b.getString("category","");
    }
    loadDisk();
    link(getIntent());
    draw();
  }

  void loadDisk() {
    try {
      catalog = Store.validateCatalogue(Store.read(new File(Store.folder(this), "catalog.json")));
    } catch (Exception e) {
      catalog = new JSONObject();
    }
  }

  void link(Intent i) {
    Uri u = i.getData();
    if(u!=null && Store.origin(this).endsWith("/Library") && "https".equals(u.getScheme()) && "al-ilm-scholarly-project.github.io".equals(u.getAuthority()) && "/Library/".equals(u.getPath()) && u.getFragment()!=null && u.getFragment().matches("p/[A-Za-z0-9_-]+")){
      pending=u.getFragment().substring(2);
      return;
    }
    if (u != null
        && Store.origin(this).equals(u.getScheme() + "://" + u.getAuthority())
        && u.getPathSegments().size() == 2
        && "p".equals(u.getPathSegments().get(0))) pending = u.getPathSegments().get(1);
  }

  protected void onNewIntent(Intent i) {
    super.onNewIntent(i);
    link(i);
    sync();
  }

  protected void onSaveInstanceState(Bundle b) {
    super.onSaveInstanceState(b);
    b.putString("section", section);
    b.putString("current", current);
    b.putString("query",query);b.putString("category",category);
  }

  protected void onResume() {
    super.onResume();
    active = true;
    tick.run();
    
  }

  protected void onPause() {
    active = false;

    timer.removeCallbacks(tick);
    super.onPause();
  }

  protected void onDestroy() {
    io.shutdownNow();
    super.onDestroy();
  }

  final Runnable tick =
      new Runnable() {
        public void run() {
          if (active) {
            sync();
            timer.postDelayed(this, 15000);
          }
        }
      };

  void sync() {
    final String origin = Store.origin(this);
    if (origin.isEmpty() || busy) return;
    busy = true;
    final File dir = Store.folder(this);
    final String etagKey = Store.key(this, "", "etag");
    io.execute(
        () -> {
          HttpURLConnection h = null;
          try {
            h = Store.connect(origin + (origin.endsWith("/Library") ? "/catalog.json" : "/api/v1/catalog/"));
            if (new File(dir, "catalog.json").exists())
              h.setRequestProperty("If-None-Match", Store.prefs(this).getString(etagKey, ""));
            if (h.getResponseCode() == 304) {
              runOnUiThread(
                  () -> {
                    if (isDestroyed()||!origin.equals(Store.origin(this)))return;
                    if (!pending.isEmpty()) {
                      current = pending;
                      pending = "";
                      draw();
                    }
                    connection="Catalogue up to date";status.setText(localized(connection));
                  });
              return;
            }
            if (h.getResponseCode() != 200) throw new IOException();
            String raw = Store.text(h.getInputStream());
            JSONObject data = Store.validateCatalogue(new JSONObject(raw));
            JSONArray items = data.getJSONArray("items");
            Set<String> allowed = new HashSet<>();
            for (int i = 0; i < items.length(); i++) {
              JSONObject p = items.getJSONObject(i);
              if (p.optString("access").equals("download"))
                allowed.add(
                    p.optString("slug") + "-" + p.optString("updated").hashCode() + ".offline");
            }
            File[] files = dir.listFiles();
            if (files != null)
              for (File f : files)
                if (f.getName().endsWith(".offline") && !allowed.contains(f.getName())) f.delete();
            OfflineBooks.prune(dir,items);
            Store.write(new File(dir, "catalog.json"), raw);
            Store.prefs(this).edit().putString(etagKey, h.getHeaderField("ETag")).apply();
            runOnUiThread(
                () -> {
                  if (!origin.equals(Store.origin(this)) || isDestroyed()) return;
                  boolean changed=!catalog.toString().equals(data.toString());
                  catalog = data;
                  if (!pending.isEmpty()) {
                    current = pending;
                    pending = ""; changed=true;
                  }
                  connection="Catalogue up to date";
                  if(changed)draw();else status.setText(localized(connection));
                });
          } catch (Exception e) {
            runOnUiThread(
                () -> {
                  if (!isDestroyed()&&origin.equals(Store.origin(this))) {connection=catalog.has("items")?"Offline · Showing the last available catalogue":"Unable to load catalogue · Tap Refresh catalogue";status.setText(localized(connection));}
                });
          } finally {
            if (h != null) h.disconnect();
            runOnUiThread(() -> busy = false);
          }
        });
  }

  TextView text(String s, int size) {
    TextView v = new TextView(this);
    v.setText(s);
    v.setTextSize(size);
    v.setTextColor(dark() ? 0xfff5f1e7 : 0xff18233b);
    v.setPadding(0, dp(6), 0, dp(6));
    v.setTextDirection(View.TEXT_DIRECTION_FIRST_STRONG);
    body.addView(v);
    return v;
  }

  static String normalize(String value) {
    return java.text.Normalizer.normalize(value,java.text.Normalizer.Form.NFKD)
        .replaceAll("[\\p{M}ـ]","").replace('ي','ی').replace('ى','ی').replace('ك','ک').toLowerCase(Locale.ROOT);
  }

  String localized(String value) {
    if(lang()==0)return value;
    String[][] labels={
      {"Save","محفوظ کریں","حفظ"},{"✓ Saved","✓ محفوظ","✓ محفوظ"},
      {"Read online","مطالعہ کریں","قراءة"},{"Play","چلائیں","تشغيل"},
      {"Share","شیئر کریں","مشاركة"},{"Save for offline use","آف لائن محفوظ کریں","حفظ دون اتصال"},
      {"Download a copy","ڈاؤن لوڈ","تنزيل نسخة"},{"Purchase","خریدیں","شراء"},
      {"Show more","مزید دیکھیں","عرض المزيد"},{"Playback speed","رفتار","السرعة"},
      {"Reading appearance","مطالعے کی وضع","مظهر القراءة"},{"Privacy","رازداری","الخصوصية"},
      {"Connect","رابطہ قائم کریں","اتصال"},{"Refresh catalogue","فہرست تازہ کریں","تحديث الفهرس"},{"Open navigation","راستہ فہرست","فتح التنقل"},{"Catalogue up to date","فہرست تازہ ہے","الفهرس محدّث"},{"Remove offline book","آف لائن نقل ہٹائیں","إزالة النسخة المحلية"},{"Remove offline copy","آف لائن نقل ہٹائیں","إزالة النسخة المحلية"},{"Stop","روکیں","إيقاف"},
      {"Pause / resume","وقفہ یا دوبارہ آغاز","إيقاف مؤقت أو متابعة"}};
    for(String[] option:labels)if(option[0].equals(value))return option[lang()];
    return value;
  }

  void button(String s, Runnable action) {
    Button b = new Button(this);
    b.setText(localized(s));
    b.setTextColor(dark()?0xfff3ead2:0xff14264f);
    b.setGravity(Gravity.CENTER_VERTICAL|Gravity.START);
    b.setMinHeight(dp(52));
    b.setPadding(dp(14),dp(10),dp(14),dp(10));
    android.graphics.drawable.GradientDrawable tile=new android.graphics.drawable.GradientDrawable();
    tile.setColor(dark()?0xff132245:0xffffffff);
    tile.setStroke(dp(1),dark()?0xff394a68:0xffded7c6);
    tile.setCornerRadius(dp(10));
    b.setBackground(new android.graphics.drawable.RippleDrawable(android.content.res.ColorStateList.valueOf(0x30c8a24a),tile,null));
    LinearLayout.LayoutParams params=new LinearLayout.LayoutParams(-1,-2);
    params.bottomMargin=dp(8);
    b.setLayoutParams(params);
    if(lang()==1)b.setTypeface(urdu);
    b.setAllCaps(false);
    b.setOnClickListener(v -> action.run());
    body.addView(b);
  }

  boolean dark() {
    return Store.prefs(this).getInt("theme", 0) == 1;
  }

  void draw() {
    root = new LinearLayout(this);
    root.setOrientation(1);
    root.setLayoutDirection(lang() == 0 ? 0 : 1);
    root.setBackgroundColor(
        dark() ? 0xff0c1730 : Store.prefs(this).getInt("theme", 0) == 2 ? 0xffeee0c0 : 0xfff7f4ec);
    root.setOnApplyWindowInsetsListener(
        (v, i) -> {
          v.setPadding(
              i.getSystemWindowInsetLeft(),
              i.getSystemWindowInsetTop(),
              i.getSystemWindowInsetRight(),
              i.getSystemWindowInsetBottom());
          return i;
        });
    setContentView(root);
    LinearLayout head = new LinearLayout(this);
    head.setGravity(Gravity.CENTER_VERTICAL);
    head.setPadding(dp(16), dp(10), dp(12), dp(10));
    head.setBackgroundColor(0xff14264f);
    root.addView(head);
    ImageView mark = new ImageView(this);
    mark.setImageResource(R.drawable.emblem);
    head.addView(mark, dp(44), dp(44));
    TextView title = new TextView(this);
    title.setText("  Al Ilm  العلم");
    title.setTextSize(26);
    title.setTextColor(0xfff2dfb6);
    head.addView(title, new LinearLayout.LayoutParams(0, -2, 1));
    Button menu = new Button(this);
    menu.setText("☰");
    menu.setContentDescription(localized("Open navigation"));
    menu.setMinWidth(dp(48));menu.setMinHeight(dp(48));
    head.addView(menu);
    menu.setOnClickListener(
        v ->
            new AlertDialog.Builder(this)
                .setItems(
                    words[lang()],
                    (d, n) -> {
                      section = ids[n];
                      category = ""; visibleLimit=40;
                      current = "";
                      draw();
                    })
                .show());
    ScrollView scroll = new ScrollView(this);
    root.addView(scroll,new LinearLayout.LayoutParams(-1,0,1));
    body = new LinearLayout(this);
    body.setOrientation(1);
    body.setPadding(dp(20), dp(14), dp(20), dp(32));
    scroll.addView(body);
    status = text(localized(connection), 14);
    status.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
    if (Store.origin(this).isEmpty() && !section.equals("settings")) {
      text("Connect to Al Ilm", 30);
      text("Enter the scholar’s library address to open the catalogue.", 18);
      button(
          words[lang()][8],
          () -> {
            section = "settings";
            draw();
          });
      return;
    }
    if (!current.isEmpty()) {
      JSONObject p = find(current);
      if (p == null) {
        text("This publication is unavailable.", 20);
        return;
      }
      detail(p);
      return;
    }
    if (section.equals("settings")) {
      settings();
      return;
    }
    if (section.equals("about")) {
      text(words[lang()][5], 30);
      JSONObject p = catalog.optJSONObject("profile");
      if (p != null)
        for (String k :
            new String[] {
              "name",
              "biography",
              "education",
              "academic_interests",
              "contributions",
              "research_interests",
              "contact",
              "official_links"
            }) {
          if (!p.optString(k).isEmpty()) text(p.optString(k), 18);
        }
      else text("The scholar’s profile has not been published.", 18);
      return;
    }
    text(words[lang()][Arrays.asList(ids).indexOf(section)], 32);
    button("Refresh catalogue",()->{if(!busy){connection="Refreshing catalogue…";status.setText(localized(connection));sync();}});
    if (section.equals("home")) {
      text(lang()==1?"علم و تحقیق کا ذخیرہ":lang()==2?"مستودع العلم والبحث":"A Repository of Knowledge and Scholarship", 19);
      String last=Store.prefs(this).getString(Store.key(this,"","last"),"");
      JSONObject previous=find(last);
      if(previous!=null)button((lang()==1?"مطالعہ جاری رکھیں":lang()==2?"متابعة القراءة":"Continue reading")+" · "+previous.optString("title"),()->{current=last;draw();});
      button(words[lang()][6],()->{section="search";draw();});
      button(words[lang()][7],()->{section="saved";draw();});
      button(
          words[lang()][1],
          () -> {
            section = "books";
            draw();
          });
    }
    if (section.equals("search")) {
      EditText input = new EditText(this);
      input.setSingleLine();
      input.setHint(words[lang()][6]);
      input.setText(query);
      body.addView(input);
      button(
          words[lang()][6],
          () -> {
            query = input.getText().toString().trim();
            draw();
          });
    }
    JSONArray items = catalog.optJSONArray("items");
    if(items!=null && !section.equals("saved")){
      java.util.TreeSet<String> subjects=new java.util.TreeSet<>();
      for(int n=0;n<items.length();n++){JSONObject q=items.optJSONObject(n);if(q!=null && !q.optString("category").isEmpty())subjects.add(q.optString("category"));}
      if(!subjects.isEmpty()){ArrayList<String> choices=new ArrayList<>();choices.add("All subjects");choices.addAll(subjects);
        button(category.isEmpty()?"All subjects":category,()->new AlertDialog.Builder(this).setTitle("Subject").setItems(choices.toArray(new String[0]),(dialog,n)->{category=n==0?"":choices.get(n);draw();}).show());}
    }
    int count = 0;
    if (items != null) {
      ArrayList<JSONObject> sorted = new ArrayList<>();
      for (int i = 0; i < items.length(); i++) sorted.add(items.optJSONObject(i));
      sorted.removeIf(java.util.Objects::isNull);
      if (section.equals("home")) sorted.sort((a, b) -> Integer.compare(rank(b), rank(a)));
      for (JSONObject p : sorted) {
        if (p!=null && (category.isEmpty()||category.equals(p.optString("category"))) && matches(p)) {
          count++;
          if(count>visibleLimit)continue;
          if(p.optBoolean("featured")&&!p.optString("cover").isEmpty())cover(p,140);
          button(
              p.optString("title") + "  ·  " + p.optString("kind"),
              () -> {
                current = p.optString("slug");
                draw();
              });
        }
      }
    }
    if(count>visibleLimit)button("Show more",()->{visibleLimit+=40;draw();});
    if (count==0 && items==null)text("Connecting to the library…",18);
    else if (count == 0)
      text(
          lang() == 0
              ? "No publications to display."
              : lang() == 1 ? "کوئی اشاعت دستیاب نہیں۔" : "لا توجد منشورات.",
          18);
  }

  int rank(JSONObject p) {
    return (Arrays.asList("book", "manuscript").contains(p.optString("kind")) ? 2 : 0)
        + (p.optBoolean("featured") ? 1 : 0);
  }

  boolean matches(JSONObject p) {
    String k = p.optString("kind");
    switch (section) {
      case "books":
        return k.equals("book") || k.equals("manuscript");
      case "audio":
        return k.equals("audio");
      case "videos":
        return k.equals("video");
      case "articles":
        return Arrays.asList("article", "essay", "reflection", "review", "research").contains(k);
      case "news":
        return Arrays.asList("announcement","event","forthcoming").contains(k);
      case "saved":
        return Store.prefs(this).getBoolean(Store.key(this, p.optString("slug"), "saved"), false);
      case "search":
        return normalize(p.optString("title")
                + " "
                + p.optString("author")
                + " "
                + p.optString("description")
                + " "
                + p.optString("category")+" "+p.optString("subtitle")+" "+p.optString("toc")+" "+p.optString("body"))
            .contains(normalize(query));
      default:
        return true;
    }
  }

  JSONObject find(String slug) {
    JSONArray arr = catalog.optJSONArray("items");
    if (arr != null)
      for (int i = 0; i < arr.length(); i++) {
        JSONObject p = arr.optJSONObject(i);
        if (p!=null&&p.optString("slug").equals(slug)) return p;
      }
    return null;
  }

  static String offlineSuffix(JSONObject p) {
    return "-" + p.optString("updated").hashCode() + ".offline";
  }

  void cover(JSONObject p,int height) {
    if(p.optString("cover").isEmpty())return;
    ImageView img=new ImageView(this);
    img.setContentDescription(p.optString("title"));
    img.setAdjustViewBounds(true);img.setMaxHeight(dp(height));
    body.addView(img);
    io.execute(()->{try{
      File local=Store.file(this,p,"-"+p.optString("cover").hashCode()+"-cover.cache");
      if(!local.isFile())Store.fetch(this,p.optString("cover"),local,4L<<20);
      android.graphics.BitmapFactory.Options opts=new android.graphics.BitmapFactory.Options();opts.inSampleSize=2;
      android.graphics.Bitmap bm=android.graphics.BitmapFactory.decodeFile(local.getPath(),opts);
      runOnUiThread(()->{if(!isDestroyed())img.setImageBitmap(bm);});
    }catch(Exception ignored){}});
  }

  void detail(JSONObject p) {
    cover(p,215);
    text(p.optString("kind") + "  ·  " + p.optString("language"), 15);
    TextView name = text(p.optString("title"), 32);
    if ("ur".equals(p.optString("language")))
      name.setTypeface(urdu);
    for (String k :
        new String[] {
          "subtitle",
          "author",
          "edition",
          "publication_details",
          "description",
          "contents",
          "preview",
          "duration"
        }) if (!p.optString(k).isEmpty()) text(p.optString(k), 18);
    if(!p.optString("transcript").isEmpty()&&Arrays.asList("download","read").contains(p.optString("access"))) button("Transcript",()->new AlertDialog.Builder(this).setTitle(p.optString("title")).setMessage(p.optString("transcript")).setPositiveButton(android.R.string.ok,null).show());
    String saveKey = Store.key(this, current, "saved");
    boolean saved = Store.prefs(this).getBoolean(saveKey, false);
    button(
        saved ? "✓ Saved" : "Save",
        () -> {
          Store.prefs(this).edit().putBoolean(saveKey, !saved).apply();
          draw();
        });
    final boolean readable=Arrays.asList("read","download").contains(p.optString("access"));
    if(readable && !p.optString("body").isEmpty()) {
      TextView content=text(p.optString("body"),20);
      if("ur".equals(p.optString("language")))content.setTypeface(urdu);
      content.setTextIsSelectable(true);
    }
    if(readable&&!p.optString("source_url").isEmpty())button("Open publication or media",()->open(p.optString("source_url")));
    if (readable && (!p.optString("reader").isEmpty()||(".pdf".equals(p.optString("format"))&&!p.optString("file").isEmpty())))
      button(
          "Read online",
          () -> startActivity(new Intent(this, Reader.class).putExtra("slug", current)));
    if (readable && !p.optString("file").isEmpty()
        && Arrays.asList("audio", "video").contains(p.optString("kind")))
      button(
          "Play",
          () -> {
            Intent i =
                new Intent(this, p.optString("kind").equals("audio") ? Playback.class : Film.class)
                    .putExtra("slug", current);
            if (p.optString("kind").equals("audio")) startForegroundService(i);
            else startActivity(i);
          });
    if (readable && "audio".equals(p.optString("kind")) && !p.optString("file").isEmpty()) {
      button("Pause / resume", () -> control("toggle"));
      button("Playback speed", () -> control("speed"));
      button("Stop", () -> control("stop"));
    }
    if (readable && p.optString("youtube").matches("[A-Za-z0-9_-]{11}"))
      button(
          "Watch on YouTube",
          () -> open("https://www.youtube.com/watch?v=" + p.optString("youtube")));
    if (!p.optString("purchase").isEmpty()) button("Purchase", () -> open(p.optString("purchase")));
    if(OfflineBooks.permitted(p)){
      if(OfflineBooks.complete(this,p))button("Remove offline book",()->new AlertDialog.Builder(this).setMessage("Remove this offline copy?").setPositiveButton("Remove",(a,b)->{OfflineBooks.remove(this,p);draw();}).setNegativeButton("Cancel",null).show());
      else if(downloads.contains(p.optString("slug")))text("Downloading book…",16);
      else button("Save for offline use",()->offlineBook(p));
    } else if (p.optString("access").equals("download")
        && (!p.optString("reader").isEmpty() || !p.optString("download").isEmpty() || !p.optString("file").isEmpty()))
      {
      try {File savedFile=Store.file(this,p,offlineSuffix(p));
      if(savedFile.isFile())button("Remove offline copy",()->new AlertDialog.Builder(this).setMessage("Remove this offline copy?").setPositiveButton("Remove",(a,b)->{if(savedFile.delete())draw();else status.setText("Unable to remove the copy");}).setNegativeButton("Cancel",null).show());
      else if(downloads.contains(p.optString("slug")))text("Downloading…",16);
      else button("Save for offline use", () -> offline(p));}catch(Exception e){text("Offline storage unavailable",16);}
      }
    if ("download".equals(p.optString("access"))&&!p.optString("download").isEmpty())
      button(
          "Download a copy",
          () -> {
            exportSlug = current;
            Intent dest =
                new Intent(Intent.ACTION_CREATE_DOCUMENT)
                    .setType("application/octet-stream")
                    .addCategory(Intent.CATEGORY_OPENABLE)
                    .putExtra(Intent.EXTRA_TITLE, current + p.optString("format"));
            startActivityForResult(dest, 88);
          });
    button(
        "Share",
        () ->
            startActivity(
                Intent.createChooser(
                    new Intent(Intent.ACTION_SEND)
                        .setType("text/plain")
                        .putExtra(Intent.EXTRA_TEXT, Store.origin(this) + (p.optString("url").isEmpty()?"/#p/"+p.optString("slug"):p.optString("url"))),
                    "Share publication")));
    JSONArray related=catalog.optJSONArray("items");int count=0;
    if(related!=null)for(int n=0;n<related.length()&&count<4;n++){
      JSONObject next=related.optJSONObject(n);if(current.equals(next.optString("slug")))continue;
      boolean match=p.optString("category").isEmpty()?p.optString("kind").equals(next.optString("kind")):p.optString("category").equals(next.optString("category"));
      if(match){if(count++==0)text("Related publications",22);button(next.optString("title"),()->{current=next.optString("slug");draw();});}
    }
    String series = p.optString("series");
    if (!series.isEmpty()) {
      text(series, 22);
      JSONArray arr = catalog.optJSONArray("items");
      List<JSONObject> list = new ArrayList<>();
      for (int n = 0; n < arr.length(); n++) {
        JSONObject x = arr.optJSONObject(n);
        if (series.equals(x.optString("series"))) list.add(x);
      }
      list.sort((a, b) -> Integer.compare(a.optInt("series_order"), b.optInt("series_order")));
      for (JSONObject x : list)
        button(
            x.optString("title"),
            () -> {
              current = x.optString("slug");
              draw();
            });
    }
  }

  void control(String action) {
    startService(new Intent(this, Playback.class).setAction(action));
  }

  protected void onActivityResult(int req, int result, Intent data) {
    super.onActivityResult(req, result, data);
    if (result != RESULT_OK || data == null) return;
    if (req == 88 && data.getData() != null) {
      Uri target = data.getData();
      JSONObject p = find(exportSlug);
      if (p == null || !"download".equals(p.optString("access")) || p.optString("download").isEmpty()) return;
      io.execute(
          () -> {
            try {
              HttpURLConnection h = Store.connect(Store.url(this, p.optString("download")));
              try {
                if (h.getResponseCode() != 200) throw new IOException();
                try (InputStream in = h.getInputStream();
                    OutputStream out = getContentResolver().openOutputStream(target, "wt")) {
                  Store.copy(in, out, 512L << 20);
                }
              } finally {
                h.disconnect();
              }
              runOnUiThread(() -> status.setText("Download complete"));
            } catch (Exception e) {
              runOnUiThread(() -> status.setText("Download interrupted"));
            }
          });
    }
  }

  void open(String link) {
    try { Uri uri=Uri.parse(link);
      if("https".equals(uri.getScheme())&&uri.getHost()!=null&&uri.getUserInfo()==null)startActivity(new Intent(Intent.ACTION_VIEW,uri));
    }catch(Exception e){status.setText("Unable to open the link.");}
  }

  void offlineBook(JSONObject p){
    if(!OfflineBooks.permitted(p)||downloads.contains(p.optString("slug")))return;
    new AlertDialog.Builder(this).setTitle("Save book for offline reading").setMessage("Download all "+p.optInt("pages")+" pages for private reading on this device?").setNegativeButton("Cancel",null).setPositiveButton("Download",(dialog,n)->{
      downloads.add(p.optString("slug"));status.setText("Downloading book…");
      io.execute(()->{try{OfflineBooks.download(this,p,(done,total)->runOnUiThread(()->{if(!isDestroyed())status.setText("Downloading "+done+" / "+total);}));
        runOnUiThread(()->{downloads.remove(p.optString("slug"));if(!isDestroyed()){draw();status.setText("Book available offline.");}});
      }catch(Exception e){runOnUiThread(()->{downloads.remove(p.optString("slug"));if(!isDestroyed())status.setText("Download interrupted; retry while connected.");});}});
    }).show();
  }

  void offline(JSONObject p) {
    if(!downloads.add(p.optString("slug")))return;
    status.setText("Downloading…");
    io.execute(
        () -> {
          try {
            String path =
                !p.optString("reader").isEmpty() && !p.optString("format").equals(".pdf")
                    ? p.optString("reader") + "?format=json"
                    : (p.optString("download").isEmpty()?p.optString("file"):p.optString("download"));
            Store.fetch(this, path, Store.file(this, p, offlineSuffix(p)), 512L << 20);
            runOnUiThread(() -> {downloads.remove(p.optString("slug"));if(!isDestroyed()){draw();status.setText("Available offline");}});
          } catch (Exception e) {
            runOnUiThread(() -> {downloads.remove(p.optString("slug"));if(!isDestroyed())status.setText("Download interrupted. Tap to try again.");});
          }
        });
  }

  void settings() {
    text(words[lang()][8], 30);
    EditText address = new EditText(this);
    address.setSingleLine();
    if(Store.origin(this).endsWith("/Library"))button("Privacy",()->open(Store.origin(this)+"/privacy/"));
    address.setHint("https://");
    address.setText(Store.origin(this));
    body.addView(address);
    button(
        "Connect",
        () -> {
          try {
            if(!downloads.isEmpty()||busy){address.setError("Wait for the current operation to finish.");return;}
            String url = Store.origin(address.getText().toString());
            
            Store.prefs(this).edit().putString("origin", url).apply();
            loadDisk();
            connection=""; current="";category="";
            section = "home";
            draw();
            sync();
          } catch (Exception e) {
            address.setError("Enter the library’s HTTPS address.");
          }
        });
    button(
        "English · اردو · العربية",
        () ->
            new AlertDialog.Builder(this)
                .setItems(
                    new String[] {"English", "اردو", "العربية"},
                    (d, n) -> {
                      Store.prefs(this).edit().putInt("language", n).apply();
                      draw();
                    })
                .show());
    button(
        "Reading appearance",
        () ->
            new AlertDialog.Builder(this)
                .setItems(
                    new String[] {"Light", "Dark", "Sepia"},
                    (d, n) -> {
                      Store.prefs(this).edit().putInt("theme", n).apply();
                      draw();
                    })
                .show());
  }

  public void onBackPressed() {
    if (!current.isEmpty()) {
      current = "";
      draw();
    } else if (!section.equals("home")) {
      section = "home";
      draw();
    } else super.onBackPressed();
  }

  static JSONObject publication(Context c, String slug) throws Exception {
    JSONArray arr = Store.read(new File(Store.folder(c), "catalog.json")).getJSONArray("items");
    for (int i = 0; i < arr.length(); i++) {
      JSONObject p = arr.getJSONObject(i);
      if (slug!=null&&slug.equals(p.optString("slug"))) return p;
    }
    throw new IOException("Unavailable");
  }
}

