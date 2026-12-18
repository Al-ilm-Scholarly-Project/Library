package org.alilm.library;

import android.content.Context;
import android.content.SharedPreferences;
import android.util.AtomicFile;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import org.json.JSONObject;

final class Store {
  static SharedPreferences prefs(Context c) {
    return c.getSharedPreferences("library", Context.MODE_PRIVATE);
  }

  static String origin(Context c) {
    return prefs(c).getString("origin", BuildConfig.LIBRARY_ORIGIN);
  }

  static String origin(String raw) throws Exception {
    String address=raw.trim();
    if(address.equals("https://al-ilm-scholarly-project.github.io/Library")||address.equals("https://al-ilm-scholarly-project.github.io/Library/"))return "https://al-ilm-scholarly-project.github.io/Library";
    URI u = new URI(address);
    boolean loop =
        BuildConfig.DEBUG
            && "http".equals(u.getScheme())
            && ("localhost".equals(u.getHost()) || "127.0.0.1".equals(u.getHost()));
    if (!("https".equals(u.getScheme()) || loop)
        || u.getHost() == null
        || u.getUserInfo() != null
        || u.getQuery() != null
        || u.getFragment() != null
        || !(u.getPath().isEmpty() || u.getPath().equals("/")))
      throw new IOException("Enter an HTTPS website address.");
    return u.getScheme() + "://" + u.getRawAuthority();
  }

  static String url(Context c, String path) throws Exception {
    if (!path.startsWith("/") || path.startsWith("//") || path.contains("\\"))
      throw new IOException("Invalid publication address");
    URI resource=new URI(path);
    if(resource.isAbsolute()||resource.getRawAuthority()!=null||resource.getFragment()!=null||!resource.normalize().getPath().equals(resource.getPath())||resource.getPath().contains(".."))throw new IOException("Invalid publication path");
    return origin(origin(c)) + path;
  }

  static JSONObject validateCatalogue(JSONObject data) throws Exception {
    if(data.getInt("schema")!=1)throw new IOException("Unsupported catalogue");
    org.json.JSONArray items=data.getJSONArray("items");
    java.util.HashSet<String> ids=new java.util.HashSet<>();
    for(int i=0;i<items.length();i++){
      JSONObject p=items.getJSONObject(i);String slug=p.optString("slug");
      if(!slug.matches("[a-z0-9]+(-[a-z0-9]+)*")||slug.length()>80||!ids.add(slug)||p.optString("title").trim().isEmpty()||!java.util.Arrays.asList("read","download").contains(p.optString("access")))throw new IOException("Invalid catalogue item");
      for(String field:new String[]{"file","reader","cover","download","web","captions","url"}){
        String v=p.optString(field);if(v.isEmpty())continue;
        URI u=new URI(v);
        if(!v.startsWith("/")||v.startsWith("//")||u.isAbsolute()||u.getRawAuthority()!=null||u.getFragment()!=null||v.contains("\\")||u.getPath().contains(".."))throw new IOException("Invalid catalogue resource");
      }
      org.json.JSONArray toc=p.optJSONArray("toc");if(toc!=null)for(int n=0;n<toc.length();n++){org.json.JSONArray row=toc.getJSONArray(n);if(row.getInt(0)<1||row.getInt(0)>p.optInt("pages")||row.getString(1).isEmpty())throw new IOException("Invalid contents");}
    }
    return data;
  }

  static HttpURLConnection connect(String url) throws Exception {
    HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
    h.setInstanceFollowRedirects(false);
    h.setConnectTimeout(8000);
    h.setReadTimeout(20000);
    return h;
  }

  static void copy(InputStream in, OutputStream out, long max) throws IOException {
    byte[] buf = new byte[32768];
    long total = 0;
    int n;
    while ((n = in.read(buf)) != -1) {
      total += n;
      if (total > max) throw new IOException("File too large");
      out.write(buf, 0, n);
    }
  }

  static String text(InputStream in) throws IOException {
    try (InputStream i = in;
        ByteArrayOutputStream out = new ByteArrayOutputStream()) {
      copy(i, out, 32L << 20);
      return out.toString("UTF-8");
    }
  }

  static File folder(Context c) {
    try {
      byte[] hash =
          MessageDigest.getInstance("SHA-256").digest(origin(c).getBytes(StandardCharsets.UTF_8));
      StringBuilder id = new StringBuilder();
      for (byte b : hash) id.append(String.format("%02x", b));
      File dir = new File(c.getFilesDir(), id.toString());
      dir.mkdirs();
      return dir;
    } catch (Exception e) {
      throw new IllegalStateException(e);
    }
  }

  static File file(Context c, JSONObject p, String suffix) throws IOException {
    String slug = p.optString("slug");
    if (!slug.matches("[a-zA-Z0-9_-]{1,160}")) throw new IOException("Invalid identifier");
    return new File(folder(c), slug + suffix);
  }

  static void fetch(Context c, String path, File f, long max) throws Exception {
    HttpURLConnection h = connect(url(c, path));
    AtomicFile a = new AtomicFile(f);
    FileOutputStream out = null;
    try {
      if (h.getResponseCode() != 200) throw new IOException("Publication unavailable");
      out = a.startWrite();
      try (InputStream i = h.getInputStream()) {
        copy(i, out, max);
      }
      a.finishWrite(out);
    } catch (Exception e) {
      if (out != null) a.failWrite(out);
      throw e;
    } finally {
      h.disconnect();
    }
  }

  static void write(File f, String s) throws IOException {
    AtomicFile a = new AtomicFile(f);
    FileOutputStream out = a.startWrite();
    try {
      out.write(s.getBytes(StandardCharsets.UTF_8));
      a.finishWrite(out);
    } catch (IOException e) {
      a.failWrite(out);
      throw e;
    }
  }

  static JSONObject read(File f) throws Exception {
    return new JSONObject(text(new AtomicFile(f).openRead()));
  }

  static String key(Context c, String slug, String option) {
    return origin(c) + "|" + slug + "|" + option;
  }
}

