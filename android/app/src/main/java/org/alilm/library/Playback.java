package org.alilm.library;

import android.app.*;
import android.content.*;
import android.media.*;
import android.media.session.*;
import android.os.*;
import java.io.File;
import org.json.JSONObject;

public class Playback extends Service {
  MediaPlayer player;
  MediaSession session;
  AudioManager audio;
  AudioFocusRequest focus;
  JSONObject item;
  boolean ready;
  String slug = "";
  float speed = 1;
  static final String CH = "lectures";
  final Handler handler = new Handler(Looper.getMainLooper());
  final Runnable checkpoint =
      new Runnable() {
        public void run() {
          if (ready && player != null && player.isPlaying()) save();
          handler.postDelayed(this, 5000);
        }
      };

  public void onCreate() {
    super.onCreate();
    getSystemService(NotificationManager.class)
        .createNotificationChannel(
            new NotificationChannel(CH, "Lecture playback", NotificationManager.IMPORTANCE_LOW));
    audio = getSystemService(AudioManager.class);
    focus =
        new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
            .setOnAudioFocusChangeListener(
                change -> {
                  if (change < 0) pause();
                })
            .build();
    session = new MediaSession(this, "Al Ilm");
    session.setCallback(
        new MediaSession.Callback() {
          public void onPlay() {
            play();
          }

          public void onPause() {
            pause();
          }

          public void onStop() {
            stopSelf();
          }

          public void onSkipToNext() {
            skip(1);
          }

          public void onSkipToPrevious() {
            skip(-1);
          }

          public void onSeekTo(long ms) {
            if (ready) {
              player.seekTo((int) ms);
              state();
            }
          }

          public void onSetPlaybackSpeed(float value) {
            rate(value);
          }
        });
    session.setActive(true);
    handler.post(checkpoint);
  }

  public int onStartCommand(Intent i, int flags, int id) {
    startForeground(31, notification());
    if (i == null) {
      stopSelf();
      return START_NOT_STICKY;
    }
    String action = i.getAction();
    if ("next".equals(action)) {
      skip(1);
      return START_NOT_STICKY;
    }
    if(action!=null && player==null){stopSelf();return START_NOT_STICKY;}
    if ("stop".equals(action)) {
      stopSelf();
      return START_NOT_STICKY;
    }
    if ("toggle".equals(action)) {
      if (ready && player.isPlaying()) pause();
      else play();
      return START_NOT_STICKY;
    }
    if ("speed".equals(action)) {
      rate(speed >= 2 ? 1 : speed + .25f);
      return START_NOT_STICKY;
    }
    try {
      String next = i.getStringExtra("slug");
      if (next != null && next.equals(slug) && ready) {
        play();
        return START_NOT_STICKY;
      }
      releasePlayer();
      slug = next;
      item = Main.publication(this, slug);
      if (!"audio".equals(item.optString("kind")) || item.optString("file").isEmpty() || !java.util.Arrays.asList("read","download").contains(item.optString("access")))
        throw new IllegalArgumentException();
      File local = Store.file(this, item, Main.offlineSuffix(item));
      String source =
          item.optString("access").equals("download") && local.exists()
              ? local.getPath()
              : Store.url(this, item.optString("file"));
      player = new MediaPlayer();
      player.setAudioAttributes(
          new AudioAttributes.Builder()
              .setUsage(AudioAttributes.USAGE_MEDIA)
              .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
              .build());
      player.setDataSource(source);
      player.setOnPreparedListener(
          p -> {
            if(p!=player)return;
            ready = true;
            p.seekTo(Math.min(Store.prefs(this).getInt(Store.key(this, slug, "time"), 0),Math.max(0,p.getDuration()-1000)));
            session.setMetadata(
                new MediaMetadata.Builder()
                    .putString(MediaMetadata.METADATA_KEY_TITLE, item.optString("title"))
                    .putString(MediaMetadata.METADATA_KEY_ARTIST, item.optString("author"))
                    .putLong(MediaMetadata.METADATA_KEY_DURATION, p.getDuration())
                    .build());
            play();
          });
      player.setOnCompletionListener(
          p -> {
            ready = false;
            Store.prefs(this).edit().remove(Store.key(this, slug, "time")).apply();
            skip(1);
          });
      player.setOnErrorListener(
          (p, a, b) -> {
            ready = false;
            handler.post(()->android.widget.Toast.makeText(this,"Audio unavailable. Check the connection or offline copy.",android.widget.Toast.LENGTH_LONG).show());
            stopSelf();
            return true;
          });
      player.prepareAsync();
    } catch (Exception e) {
      stopSelf();
    }
    return START_NOT_STICKY;
  }

  void skip(int step) {
    try {
      String series = item.optString("series");
      if (series.isEmpty()) {
        stopSelf();
        return;
      }
      org.json.JSONArray arr =
          Store.read(new File(Store.folder(this), "catalog.json")).getJSONArray("items");
      java.util.ArrayList<JSONObject> all = new java.util.ArrayList<>();
      for (int n = 0; n < arr.length(); n++) {
        JSONObject p = arr.getJSONObject(n);
        if (series.equals(p.optString("series"))
            && "audio".equals(p.optString("kind"))
            && !p.optString("file").isEmpty()) all.add(p);
      }
      all.sort((a, b) -> Integer.compare(a.optInt("series_order"), b.optInt("series_order")));
      for (int i = 0; i < all.size(); i++)
        if (slug.equals(all.get(i).optString("slug"))) {
          int n = i + step;
          if (n >= 0 && n < all.size()) {
            onStartCommand(
                new Intent(this, Playback.class).putExtra("slug", all.get(n).optString("slug")),
                0,
                0);
            return;
          }
        }
    } catch (Exception ignored) {
    }
    stopSelf();
  }

  void play() {
    if (ready && audio.requestAudioFocus(focus) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED) {
      player.start();
      state();
    }
  }

  void pause() {
    if (ready && player.isPlaying()) {
      player.pause();
      audio.abandonAudioFocusRequest(focus);
      save();
      state();
    }
  }

  void rate(float r) {
    if (ready && r >= .5 && r <= 2) {
      speed = r;
      boolean wasPlaying=player.isPlaying();
      try{player.setPlaybackParams(player.getPlaybackParams().setSpeed(r));if(!wasPlaying)player.pause();}catch(IllegalStateException ignored){}
      state();
    }
  }

  void save() {
    if (ready)
      Store.prefs(this)
          .edit()
          .putInt(Store.key(this, slug, "time"), player.getCurrentPosition())
          .apply();
  }

  void state() {
    boolean playing = ready && player.isPlaying();
    session.setPlaybackState(
        new PlaybackState.Builder()
            .setActions(
                PlaybackState.ACTION_PLAY
                    | PlaybackState.ACTION_PAUSE
                    | PlaybackState.ACTION_PLAY_PAUSE
                    | PlaybackState.ACTION_STOP
                    | PlaybackState.ACTION_SEEK_TO
                    | PlaybackState.ACTION_SET_PLAYBACK_SPEED
                    | PlaybackState.ACTION_SKIP_TO_NEXT
                    | PlaybackState.ACTION_SKIP_TO_PREVIOUS)
            .setState(
                playing ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED,
                ready ? player.getCurrentPosition() : 0,
                playing ? speed : 0)
            .build());
    getSystemService(NotificationManager.class).notify(31, notification());
  }

  PendingIntent command(String action, int n) {
    return PendingIntent.getService(
        this,
        n,
        new Intent(this, Playback.class).setAction(action),
        PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
  }

  Notification notification() {
    return new Notification.Builder(this, CH)
        .setSmallIcon(R.drawable.emblem)
        .setContentTitle(item == null ? "Al Ilm" : item.optString("title"))
        .setContentIntent(
            PendingIntent.getActivity(
                this, 0, new Intent(this, Main.class), PendingIntent.FLAG_IMMUTABLE))
        .setStyle(
            new Notification.MediaStyle()
                .setMediaSession(session.getSessionToken())
                .setShowActionsInCompactView(0, 1))
        .addAction(android.R.drawable.ic_media_play, "Play / pause", command("toggle", 1))
        .addAction(android.R.drawable.ic_menu_rotate, speed + "×", command("speed", 2))
        .addAction(android.R.drawable.ic_menu_close_clear_cancel, "Stop", command("stop", 3))
        .build();
  }

  void releasePlayer() {
    if (player != null) {
      save();
      ready = false;
      player.release();
      player = null;
    }
  }

  public void onDestroy() {
    handler.removeCallbacks(checkpoint);
    releasePlayer();
    audio.abandonAudioFocusRequest(focus);
    session.release();
    stopForeground(STOP_FOREGROUND_REMOVE);
    super.onDestroy();
  }

  public IBinder onBind(Intent i) {
    return null;
  }
}

