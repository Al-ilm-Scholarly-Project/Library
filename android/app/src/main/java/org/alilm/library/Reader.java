package org.alilm.library;

import android.app.*;
import android.content.*;
import android.graphics.*;
import android.graphics.pdf.PdfRenderer;
import android.os.*;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.io.*;
import java.util.concurrent.*;
import org.json.*;

public class Reader extends Activity {
  LinearLayout root, bar;
  WebView web;
  ImageView page;
  PdfRenderer pdf;
  ParcelFileDescriptor fd;
  int index, theme, size;
  File temporary;
  JSONObject item;
  String key;
  TextView status;
  final ExecutorService io = Executors.newSingleThreadExecutor();

  int count;
  int lastLoaded=-1;
  volatile int request;
  void openPages(){
    key+=".page";
    count=item.optInt("pages");
    if(java.util.Arrays.asList("nawjawan","maulvi-bezariyat").contains(item.optString("slug"))){
      Button search=new Button(this);
      search.setText("Search book text (approximate)");search.setAllCaps(false);
      search.setMinHeight((int)(48*getResources().getDisplayMetrics().density));
      search.setOnClickListener(v->searchPages());root.addView(search,new LinearLayout.LayoutParams(-1,-2));
    }
    web=new WebView(this);
    web.getSettings().setAllowFileAccess(false);
    web.getSettings().setAllowContentAccess(false);
    web.getSettings().setBlockNetworkLoads(true);
    web.getSettings().setBuiltInZoomControls(true);
    web.getSettings().setDisplayZoomControls(false);
    root.addView(web,new LinearLayout.LayoutParams(-1,0,1));
    btn("Contents",this::chapters);
    btn("Previous",()->seek(index-1));
    btn("Next",()->seek(index+1));
    btn("Retry",()->seek(index));
    btn("Go to page",()->{EditText input=new EditText(this);input.setInputType(android.text.InputType.TYPE_CLASS_NUMBER);input.setHint("1–"+count);new AlertDialog.Builder(this).setTitle("Go to page").setView(input).setPositiveButton("Go",(d,n)->{try{seek(Integer.parseInt(input.getText().toString())-1);}catch(Exception e){Toast.makeText(this,"Enter a valid page number",Toast.LENGTH_SHORT).show();}}).setNegativeButton("Cancel",null).show();});
    web.setWebViewClient(new WebViewClient(){
      public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest req){
        String n=req.getUrl().getLastPathSegment();
        if("contents".equals(n))chapters();
        else if(n!=null&&n.matches("[0-9]{1,4}"))seek(Integer.parseInt(n)-1);
        return true;
      }
    });
    seek(Store.prefs(this).getInt(key,0));
  }
  void searchPages(){
    final EditText input=new EditText(this);
    input.setHint("اردو لفظ / Urdu word");input.setSingleLine(true);
    input.setFilters(new android.text.InputFilter[]{new android.text.InputFilter.LengthFilter(80)});
    AlertDialog dialog=new AlertDialog.Builder(this).setTitle("متن میں تلاش / Search text")
      .setMessage("Approximate page matches. Check the original page. Enter at least three Urdu letters per word.")
      .setView(input).setPositiveButton("Search",null).setNegativeButton("Cancel",null).create();
    dialog.setOnShowListener(v->dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(w->{
      final java.util.Set<Integer> query;
      try{query=PageSearch.slots(input.getText().toString());}catch(Exception e){input.setError("Enter at least three Urdu letters per word");dialog.setMessage("Enter at least three Urdu letters per word");return;}
      dialog.getButton(AlertDialog.BUTTON_POSITIVE).setEnabled(false);
      final String slug=item.optString("slug");
      io.execute(()->{
        try{
          JSONObject idx=new JSONObject(Store.text(getAssets().open("search/"+slug+".json")));
          JSONArray arr=idx.getJSONArray("pages");
          if(idx.getInt("schema")!=1||!idx.getString("algorithm").equals("urdu-page-grams-v1")||!idx.getString("slug").equals(slug)||idx.getInt("bits")!=PageSearch.BITS||arr.length()!=count)throw new IOException("Invalid index");
          java.util.ArrayList<Integer> hits=new java.util.ArrayList<>();
          java.util.ArrayList<String> labels=new java.util.ArrayList<>();
          for(int i=0;i<arr.length();i++)if(PageSearch.matches(java.util.Base64.getDecoder().decode(arr.getString(i)),query)){hits.add(i);labels.add("Page "+(i+1));}
          runOnUiThread(()->{if(isDestroyed()||!dialog.isShowing())return;dialog.dismiss();
            AlertDialog.Builder result=new AlertDialog.Builder(this).setTitle("Possible pages ("+hits.size()+")");
            if(hits.isEmpty())result.setMessage("No possible pages found. Try a different word or use Contents.");
            else result.setItems(labels.toArray(new String[0]),(d,k)->seek(hits.get(k)));
            result.setNegativeButton("Close",null).show();
          });
        }catch(Exception e){runOnUiThread(()->{if(!isDestroyed()&&dialog.isShowing()){dialog.getButton(AlertDialog.BUTTON_POSITIVE).setEnabled(true);input.setError("Search index unavailable. Try again.");}});}
      });
    }));
    dialog.show();
  }
  void chapters(){
    JSONArray arr=item.optJSONArray("toc");
    if(arr==null)return;
    String[] labels=new String[arr.length()];
    for(int k=0;k<arr.length();k++){
      JSONArray row=arr.optJSONArray(k);if(row==null)return;
      labels[k]=row.optString(1)+" · "+row.optInt(0);
    }
    new AlertDialog.Builder(this).setTitle("فہرست مضامین").setItems(labels,(dialog,k)->seek(arr.optJSONArray(k).optInt(0)-1)).show();
  }
  void loadPage(int n){
    index=Math.min(count-1,Math.max(n,0));
    int p=index+1,tag=++request;
    status.setText(p+" / "+count+" …");
    web.loadUrl("about:blank");
    io.execute(()->{
      if(request!=tag)return;
      try{
        String slug=item.getString("slug");
        if(!slug.matches("[a-z0-9-]+"))throw new IOException();
        JSONObject data=OfflineBooks.page(this,item,p);
        String image=data.getString("image");
        if(!image.matches("[A-Za-z0-9+/=]+"))throw new IOException();
        StringBuilder html=new StringBuilder("<html lang='ur' dir='rtl'><meta name=viewport content='width=device-width,initial-scale=1'><body style='margin:0'><div style='position:relative'><img alt='Scanned page "+p+" of "+count+"' style='display:block;width:100%;"+(theme==1?"filter:invert(1)":"")+"' src='data:image/webp;base64,"+image+"'>");
        if(p==1)html.append("<a style='position:absolute;inset:0' aria-label='فہرست مضامین' href='/contents'></a>");
        JSONArray links=data.getJSONArray("links");
        for(int j=0;j<links.length();j++){
          JSONArray row=links.getJSONArray(j);
          html.append("<a aria-label='صفحہ "+row.getInt(0)+"' href='/"+row.getInt(0)+"' style='position:absolute;right:6%;width:88%;top:"+row.getDouble(1)+"%;height:"+row.getDouble(2)+"%'></a>");
        }
        runOnUiThread(()->{if(request==tag&&!isDestroyed()){
          lastLoaded=index;Store.prefs(this).edit().putInt(key,lastLoaded).apply();
          status.setText(p+" / "+count+(OfflineBooks.complete(this,item)?" · Offline copy":""));
          web.loadDataWithBaseURL("https://reader.invalid/",html.toString()+"</div>","text/html","UTF-8",null);
        }});
      }catch(Exception e){runOnUiThread(()->{if(tag==request&&!isDestroyed())status.setText("Page "+p+" unavailable. Tap Retry.");});}
    });
  }
  void btn(String s, Runnable f) {
    Button b = new Button(this);
    b.setText(s);
    b.setAllCaps(false);b.setMinHeight((int)(48*getResources().getDisplayMetrics().density));
    if(s.equals("‹"))b.setContentDescription("Back");
    b.setOnClickListener(v -> f.run());
    bar.addView(b);
  }

  public void onCreate(Bundle b) {
    super.onCreate(b);
    root = new LinearLayout(this);
    root.setOrientation(1);
    root.setFitsSystemWindows(true);
    setContentView(root);
    HorizontalScrollView tools = new HorizontalScrollView(this);
    root.addView(tools);
    bar = new LinearLayout(this);
    tools.addView(bar);
    btn("‹", this::finish);
    status = new TextView(this);status.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
    root.addView(status);
    status.setText("Opening publication…");
    try {
      item = Main.publication(this, getIntent().getStringExtra("slug"));
      if (!java.util.Arrays.asList("read","download").contains(item.optString("access")) || (item.optString("reader").isEmpty() && !(".pdf".equals(item.optString("format"))&&!item.optString("file").isEmpty()))) throw new IOException();
      key = Store.key(this, item.optString("slug"), "reader");
      Store.prefs(this).edit().putString(Store.key(this,"","last"),item.optString("slug")).apply();
      theme = Store.prefs(this).getInt("theme", 0);
      size = Store.prefs(this).getInt("font", 20);
    } catch (Exception e) {
      status.setText("Unavailable");
      return;
    }
    if(item.optInt("pages")>0&&item.has("toc"))openPages();
    btn(
        "Bookmark",
        () -> {
          if(count>0&&lastLoaded!=index){Toast.makeText(this,"Wait until this page loads",Toast.LENGTH_SHORT).show();return;}
          int value = position();
          String old = Store.prefs(this).getString(key + "marks", "");
          if(java.util.Arrays.asList(old.split(",")).contains(Integer.toString(value))){Toast.makeText(this,"Already bookmarked",Toast.LENGTH_SHORT).show();return;}
          Store.prefs(this).edit().putString(key + "marks", old + value + ",").apply();
          Toast.makeText(this, "Bookmark added", 0).show();
        });
    btn(
        "Bookmarks",
        () -> {
          String all = Store.prefs(this).getString(key + "marks", "");
          if (all.isEmpty()) return;
          String[] marks = all.split(",");
          String[] names = new String[marks.length];
          for (int n = 0; n < marks.length; n++)
            names[n] =
                count>0 || pdf != null
                    ? "Page " + (Integer.parseInt(marks[n]) + 1)
                    : Math.round(Integer.parseInt(marks[n]) / 100f) + "%";
          new AlertDialog.Builder(this)
              .setItems(names, (d, n) -> seek(Integer.parseInt(marks[n])))
              .show();
        });
    if(count>0)return;
    io.execute(
        () -> {
          try {
            boolean isPdf = ".pdf".equals(item.optString("format"));
            File file = Store.file(this, item, Main.offlineSuffix(item));
            if (!item.optString("access").equals("download") || !file.isFile()) {
              file = File.createTempFile("reader-", null, getCacheDir());
              temporary = file;
              Store.fetch(
                  this,
                  isPdf ? item.optString("file") : item.optString("reader") + "?format=json",
                  file,
                  512L << 20);
            }
            File ready = file;
            String html = isPdf ? "" : Store.read(file).getString("html");
            runOnUiThread(
                () -> {
                  if (isDestroyed()) return;
                  status.setText(item.optString("title"));
                  if (isPdf) showPdf(ready);
                  else showHtml(html);
                });
          } catch (Exception e) {
            runOnUiThread(
                () ->
                    status.setText(
                        "Unable to open this publication. Check the connection or save an"
                            + " authorized offline copy."));
          }
        });
  }

  void showPdf(File file) {
    try {
      fd = ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY);
      pdf = new PdfRenderer(fd);
      page = new ImageView(this);
      page.setAdjustViewBounds(true);
      root.addView(page, new LinearLayout.LayoutParams(-1, 0, 1));
      btn("Previous", () -> seek(index - 1));
      btn("Next", () -> seek(index + 1));
      seek(Store.prefs(this).getInt(key, 0));
    } catch (Exception e) {
      status.setText("Unable to display this PDF.");
    }
  }

  void showHtml(String html) {
    web = new WebView(this);
    web.getSettings().setAllowFileAccess(false);
    web.getSettings().setAllowContentAccess(false);
    web.getSettings().setBlockNetworkLoads(true);
    web.getSettings().setDefaultFontSize(size);
    web.setWebViewClient(
        new WebViewClient() {
          public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
            return !req.getUrl().toString().startsWith("https://reader.invalid/#");
          }

          public void onPageFinished(WebView v, String u) {
            v.postDelayed(() -> seek(Store.prefs(Reader.this).getInt(key, 0)), 150);
          }
        });
    root.addView(web, new LinearLayout.LayoutParams(-1, 0, 1));
    btn("A−", () -> font(-2));
    btn("A+", () -> font(2));
    btn(
        "Find",
        () -> {
          EditText input = new EditText(this);
          new AlertDialog.Builder(this)
              .setTitle("Find in text")
              .setView(input)
              .setPositiveButton("Find", (d, n) -> web.findAllAsync(input.getText().toString()))
              .show();
        });
    btn("Next match", () -> web.findNext(true));
    String bg = theme == 1 ? "#0c1730" : theme == 2 ? "#eee0c0" : "#f7f4ec",
        ink = theme == 1 ? "#f5f1e7" : "#18233b";
    String css =
        "body{font-family:serif;line-height:1.8;padding:12px;background:"
            + bg
            + ";color:"
            + ink
            + "}table{display:block;overflow:auto}a{color:inherit}";
    if ("ur".equals(item.optString("language"))) {
      try (java.io.InputStream font = getAssets().open("urdu.ttf");
          ByteArrayOutputStream out = new ByteArrayOutputStream()) {
        Store.copy(font, out, 4L << 20);
        css +=
            "@font-face{font-family:Nastaliq;src:url(data:font/ttf;base64,"
                + android.util.Base64.encodeToString(out.toByteArray(), android.util.Base64.NO_WRAP)
                + ")}body{font-family:Nastaliq,serif;line-height:2.3}";
      } catch (Exception ignored) {
      }
    }
    web.loadDataWithBaseURL(
        "https://reader.invalid/",
        "<meta charset=utf-8><meta name=viewport content='width=device-width'><style>"
            + css
            + "</style><article dir=auto>"
            + html
            + "</article>",
        "text/html",
        "UTF-8",
        null);
  }

  void font(int step) {
    size = Math.max(14, Math.min(36, size + step));
    web.getSettings().setDefaultFontSize(size);
    Store.prefs(this).edit().putInt("font", size).apply();
  }

  int height() {
    return Math.max(1, (int) (web.getContentHeight() * web.getScale()) - web.getHeight());
  }

  int position() {
    return count>0 || pdf != null ? index : web == null ? 0 : Math.round(10000f * web.getScrollY() / height());
  }

  void seek(int n) {
    if(count>0){loadPage(n);return;}
    if (pdf != null) {
      index = Math.min(pdf.getPageCount() - 1, Math.max(0, n));
      try (PdfRenderer.Page p = pdf.openPage(index)) {
        int w = Math.min(1600, getResources().getDisplayMetrics().widthPixels);
        int h = Math.min(3200, Math.max(1, w * p.getHeight() / Math.max(1, p.getWidth())));
        Bitmap bm = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        bm.eraseColor(Color.WHITE);
        p.render(bm, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY);
        page.setImageBitmap(bm);
        status.setText((index + 1) + " / " + pdf.getPageCount());
      }
    } else if (web != null) web.scrollTo(0, (int) (height() * (n / 10000f)));
  }

  protected void onPause() {
    if (key != null && count==0 && (pdf != null || web != null))
      Store.prefs(this).edit().putInt(key, position()).apply();
    super.onPause();
  }

  protected void onDestroy() {
    io.shutdownNow();
    if (pdf != null) pdf.close();
    try {
      if (fd != null) fd.close();
    } catch (Exception ignored) {
    }
    request++;
    if (temporary != null) temporary.delete();
    if (web != null) web.destroy();
    super.onDestroy();
  }
}

