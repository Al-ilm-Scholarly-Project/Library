package org.alilm.library.preview;
import android.app.Activity;
import android.os.Bundle;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.view.View;
import android.webkit.*;
import android.widget.*;

public final class MainActivity extends Activity {
 private static final String HOME="https://al-ilm-scholarly-project.github.io/Library/";
 private WebView web;
 private TextView status;
 private ProgressBar progress;
 private boolean trusted(Uri u){return "https".equals(u.getScheme()) && "al-ilm-scholarly-project.github.io".equalsIgnoreCase(u.getHost()) && u.getPort()==-1 && u.getUserInfo()==null && u.getPath()!=null && u.getPath().startsWith("/Library/") && !u.getPath().startsWith("/Library/admin/") && !u.getPath().endsWith(".apk");}
 @Override public void onCreate(Bundle b){
  super.onCreate(b);
  LinearLayout root=new LinearLayout(this);root.setOrientation(LinearLayout.VERTICAL);root.setBackgroundColor(Color.rgb(247,244,236));
  root.setFitsSystemWindows(true);
  LinearLayout toolbar=new LinearLayout(this);toolbar.setPadding(8,4,8,4);toolbar.setBackgroundColor(Color.rgb(20,38,79));
  TextView title=new TextView(this);title.setText("Al Ilm · العلم");title.setTextColor(Color.WHITE);title.setTextSize(20);title.setPadding(12,12,8,12);toolbar.addView(title,new LinearLayout.LayoutParams(0,-2,1));
  Button home=new Button(this);home.setText("Library");home.setOnClickListener(v->web.loadUrl(HOME));toolbar.addView(home);
  Button reload=new Button(this);reload.setText("Refresh");reload.setOnClickListener(v->web.reload());toolbar.addView(reload);root.addView(toolbar);
  progress=new ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal);progress.setMax(100);root.addView(progress,new LinearLayout.LayoutParams(-1,4));
  status=new TextView(this);status.setPadding(12,8,12,8);status.setTextColor(Color.rgb(20,38,79));status.setVisibility(View.GONE);root.addView(status);
  web=new WebView(this);web.setBackgroundColor(Color.rgb(247,244,236));root.addView(web,new LinearLayout.LayoutParams(-1,0,1));setContentView(root);
  WebView.setWebContentsDebuggingEnabled(false);
  WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);s.setJavaScriptCanOpenWindowsAutomatically(false);s.setSupportMultipleWindows(false);s.setMediaPlaybackRequiresUserGesture(true);s.setSafeBrowsingEnabled(true);
  CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
  web.setWebChromeClient(new WebChromeClient(){@Override public void onProgressChanged(WebView v,int n){progress.setProgress(n);progress.setVisibility(n==100?View.GONE:View.VISIBLE);}});
  web.setWebViewClient(new WebViewClient(){
   @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){
    Uri u=r.getUrl();if(trusted(u))return false;if(!r.isForMainFrame())return true;
    if("https".equals(u.getScheme())||"mailto".equals(u.getScheme())){try{startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(Exception e){show("No external app available.");}}return true;
   }
   @Override public void onPageStarted(WebView v,String u,android.graphics.Bitmap icon){status.setVisibility(View.GONE);}
   @Override public void onReceivedError(WebView v,WebResourceRequest r,WebResourceError e){if(r.isForMainFrame())show("Unable to open the library. Check your connection and tap Refresh.");}
   @Override public void onReceivedHttpError(WebView v,WebResourceRequest r,WebResourceResponse e){if(r.isForMainFrame())show("Library temporarily unavailable. Tap Refresh.");}
   @Override public void onReceivedSslError(WebView v,SslErrorHandler h,android.net.http.SslError e){h.cancel();show("Secure connection failed.");}
  });
  if(b==null||web.restoreState(b)==null)web.loadUrl(HOME);
 }
 private void show(String message){status.setText(message);status.setVisibility(View.VISIBLE);}
 @Override protected void onSaveInstanceState(Bundle b){super.onSaveInstanceState(b);web.saveState(b);}
 @Override public void onBackPressed(){if(web.canGoBack())web.goBack();else super.onBackPressed();}
 @Override protected void onDestroy(){web.destroy();super.onDestroy();}
}