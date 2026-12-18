package org.alilm.library;

import android.content.Context;
import java.io.*;
import org.json.*;

final class OfflineBooks {
    interface Progress { void update(int done,int total); }
    static boolean permitted(JSONObject p){
        String slug=p.optString("slug");
        int expected="nawjawan".equals(slug)?216:"maulvi-bezariyat".equals(slug)?126:0;
        return expected>0 && p.optInt("pages")==expected && "book".equals(p.optString("kind")) &&
            ("read".equals(p.optString("access"))||"download".equals(p.optString("access")));
    }
    static String name(JSONObject p){return p.optString("slug")+"-"+p.optString("updated").hashCode()+".pages";}
    static File folder(Context c,JSONObject p){return new File(Store.folder(c),name(p));}
    static boolean complete(Context c,JSONObject p){return permitted(p)&&new File(folder(c,p),"complete").isFile();}
    static void validate(JSONObject page)throws Exception{
        if(!page.getString("image").matches("[A-Za-z0-9+/=]+"))throw new IOException("Invalid page");
        page.getJSONArray("links");
    }
    static JSONObject page(Context c,JSONObject p,int n)throws Exception{
        if(n<1||n>p.optInt("pages")||!p.optString("slug").matches("[a-z0-9-]+"))throw new IOException("Invalid page");
        if(complete(c,p)){try{return Store.read(new File(folder(c,p),n+".json"));}catch(Exception ignored){}}
        java.net.HttpURLConnection h=Store.connect(Store.url(c,"/books/"+p.optString("slug")+"/"+n+".json"));
        try{if(h.getResponseCode()!=200)throw new IOException("Page unavailable");JSONObject result=new JSONObject(Store.text(h.getInputStream()));validate(result);return result;}finally{h.disconnect();}
    }
    static void download(Context c,JSONObject p,Progress progress)throws Exception{
        if(!permitted(p))throw new IOException("Offline reading unavailable");
        File target=folder(c,p),tmp=new File(target.getPath()+".partial"); removeTree(tmp);
        if(!tmp.mkdirs())throw new IOException("Storage unavailable");
        try{
            int total=p.optInt("pages");
            for(int n=1;n<=total;n++){
                if(Thread.currentThread().isInterrupted())throw new InterruptedIOException();
                File f=new File(tmp,n+".json");
                Store.fetch(c,"/books/"+p.optString("slug")+"/"+n+".json",f,1L<<20);
                validate(Store.read(f));progress.update(n,total);
            }
            Store.write(new File(tmp,"complete"),Integer.toString(total));
            removeTree(target);
            if(!tmp.renameTo(target))throw new IOException("Could not finalize download");
        }finally{removeTree(tmp);}
    }
    static void remove(Context c,JSONObject p){removeTree(folder(c,p));}
    static void removeTree(File f){File[] children=f.listFiles();if(children!=null)for(File child:children)removeTree(child);f.delete();}
    static void prune(File dir,JSONArray items){
        java.util.HashSet<String> allowed=new java.util.HashSet<>();
        for(int n=0;n<items.length();n++){JSONObject p=items.optJSONObject(n);if(p!=null&&permitted(p))allowed.add(name(p));}
        File[] all=dir.listFiles();if(all!=null)for(File f:all)if(f.getName().endsWith(".pages")&&!allowed.contains(f.getName()))removeTree(f);
    }
}
