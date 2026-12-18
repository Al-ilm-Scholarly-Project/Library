package org.alilm.library;

import android.app.*;
import android.media.*;
import android.net.Uri;
import android.os.Bundle;
import android.view.*;
import android.widget.*;
import java.io.File;
import java.net.HttpURLConnection;
import org.json.JSONObject;

public class Film extends Activity {
  VideoView video;
  String key;
  MediaPlayer player;
  float rate = 1;

  public void onCreate(Bundle b) {
    super.onCreate(b);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);
    LinearLayout layout = new LinearLayout(this);
    layout.setOrientation(1);
    setContentView(layout);
    TextView status=new TextView(this);status.setText("Opening video…");status.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);layout.addView(status);
    video = new VideoView(this);
    layout.addView(video, new LinearLayout.LayoutParams(-1, 0, 1));
    Button speed = new Button(this);
    speed.setText("1×");
    layout.addView(speed);
    speed.setOnClickListener(
        v -> {
          if (player != null) {
            rate = rate >= 2 ? 1 : rate + .25f;
            try{player.setPlaybackParams(player.getPlaybackParams().setSpeed(rate));}catch(IllegalStateException ignored){}
            speed.setText(rate + "×");
          }
        });
    try {
      JSONObject item = Main.publication(this, getIntent().getStringExtra("slug"));
      if(!"video".equals(item.optString("kind"))||!java.util.Arrays.asList("read","download").contains(item.optString("access")))throw new IllegalArgumentException();
      key = Store.key(this, item.optString("slug"), "video");
      File local = Store.file(this, item, Main.offlineSuffix(item));
      String src =
          item.optString("access").equals("download") && local.exists()
              ? local.getPath()
              : Store.url(this, item.optString("file"));
      video.setVideoURI(Uri.parse(src));
      video.setOnErrorListener((p,w,e)->{status.setText("Video unavailable. Check the connection.");return true;});
      MediaController controls = new MediaController(this);
      controls.setAnchorView(video);
      video.setMediaController(controls);
      video.setOnPreparedListener(
          p -> {
            player = p;
            video.seekTo(Math.min(Store.prefs(this).getInt(key, 0),Math.max(0,p.getDuration()-1000)));
            video.start();status.setText("Video ready");
          });
      if (!item.optString("captions").isEmpty())
        new Thread(
                () -> {
                  try {
                    HttpURLConnection h =
                        Store.connect(Store.url(this, item.optString("captions")));
                    try {
                      byte[] bytes = Store.text(h.getInputStream()).getBytes("UTF-8");
                      runOnUiThread(
                          () ->
                              video.addSubtitleSource(
                                  new java.io.ByteArrayInputStream(bytes),
                                  MediaFormat.createSubtitleFormat(
                                      MediaFormat.MIMETYPE_TEXT_VTT, item.optString("language"))));
                    } finally {
                      h.disconnect();
                    }
                  } catch (Exception ignored) {
                  }
                })
            .start();
    } catch (Exception e) {
      Toast.makeText(this, "Video unavailable", 0).show();
      finish();
    }
  }

  protected void onPause() {
    if (key != null) {
      Store.prefs(this).edit().putInt(key, video.getCurrentPosition()).apply();
      video.pause();
    }
    super.onPause();
  }
}

