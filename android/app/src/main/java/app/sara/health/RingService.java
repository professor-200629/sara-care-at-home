package app.sara.health;

import android.app.Notification;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.util.Log;

import org.json.JSONObject;

import java.io.IOException;

/**
 * An alarm the person asked for: rings until Done or Snooze is tapped, 10 minutes at most. The phone's own alarm tune
 * loops on the alarm volume, with vibration, and Sara says what it is for again and again. The reminder's notification
 * is the foreground notification; RingActivity is the big screen with the two buttons.
 * shortcut: one alarm at a time, a second one in the same minutes takes the place of the first; queue them if people miss one.
 */
public class RingService extends Service {
    private static final String TAG = "SaraRing";
    private static final long MAX_RING_MS = 10 * 60_000L;  // nobody is there: save the battery and the neighbours
    private static final long FIRST_WORDS_MS = 4000;
    private static final long WORDS_EVERY_MS = 25_000;
    private static final long WORDS_LIMIT_MS = 15_000;
    private static final float LOW = 0.12f;
    private static final int[] TUNES = {RingtoneManager.TYPE_ALARM, RingtoneManager.TYPE_RINGTONE, RingtoneManager.TYPE_NOTIFICATION};
    private static final AudioAttributes ALARM = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();

    private static volatile RingService instance;
    private static volatile String ringing;

    private final Handler main = new Handler(Looper.getMainLooper());
    private final AudioFocusRequest focus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT).setAudioAttributes(ALARM).build();
    private AudioManager audio;
    private Vibrator vibrator;
    private PowerManager.WakeLock wake;
    private MediaPlayer player;
    private Tts tts;
    private JSONObject item;
    private int lastStart;
    private boolean speaking;
    private boolean hushed;
    private final Runnable wordsOver = () -> {
        speaking = false;
        level();
    };
    private final Runnable words = this::sayWords;
    private final Runnable tick = this::watch;

    /** false: Android refused, the caller rings the short way. */
    static boolean start(Context c, String key) {
        ringing = key;
        try {
            c.startForegroundService(new Intent(c, RingService.class).putExtra("key", key));
            return true;
        } catch (RuntimeException e) {  // ForegroundServiceStartNotAllowedException and friends
            Log.w(TAG, "ringing refused: " + e.getClass().getSimpleName());
            ringing = null;
            return false;
        }
    }

    /** The key of the alarm that rings now, or null. */
    static String ringing() {
        return ringing;
    }

    /** Stop this alarm; null stops whatever rings. */
    static void stop(String key) {
        if (ringing == null || (key != null && !key.equals(ringing))) return;
        ringing = null;
        RingService s = instance;
        if (s != null) s.main.post(() -> s.finish(false));
    }

    @Override
    public void onCreate() {
        super.onCreate();
        instance = this;
        audio = getSystemService(AudioManager.class);
        vibrator = getSystemService(Vibrator.class);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        lastStart = startId;
        String key = intent == null ? null : intent.getStringExtra("key");
        JSONObject o = key == null ? null : Reminders.item(this, key);
        if (!goForeground(key, o)) {
            ringing = null;
            if (o != null) Reminders.ringShort(this, o);
            finish(false);
            return START_NOT_STICKY;
        }
        if (o == null || !key.equals(ringing)) {  // cancelled before it began
            if (ringing == null || o == null) finish(false);
            return START_NOT_STICKY;
        }
        item = o;
        if (wake == null) {
            wake = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "sara:ring");
            wake.setReferenceCounted(false);
        }
        wake.acquire(MAX_RING_MS + 60_000);
        main.removeCallbacksAndMessages(null);
        speaking = false;
        audio.requestAudioFocus(focus);  // music pauses
        if (tts == null) tts = new Tts(this, this::onTts);
        if (player == null) play(0);
        hushed = false;
        vibrate();
        main.post(tick);
        main.postDelayed(words, FIRST_WORDS_MS);
        main.postDelayed(() -> finish(true), MAX_RING_MS);
        Log.i(TAG, "ringing");
        return START_NOT_STICKY;
    }

    private boolean goForeground(String key, JSONObject o) {
        Reminders.ensureChannels(this);
        Notification n = o != null ? Reminders.alarmNotification(this, o)
                : new Notification.Builder(this, Reminders.CH_VOICE).setSmallIcon(R.drawable.ic_stat_sara).setContentTitle("Sara").build();
        int id = Reminders.notificationId(String.valueOf(key));
        try {
            if (Build.VERSION.SDK_INT >= 29) startForeground(id, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            else startForeground(id, n);
            return true;
        } catch (RuntimeException e) {
            Log.w(TAG, "startForeground refused: " + e.getClass().getSimpleName());
            return false;
        }
    }

    /** The phone's alarm tune. One that is missing or not readable: the next kind. None at all: Sara's voice and the vibration stay. */
    private void play(int which) {
        if (which >= TUNES.length) return;
        MediaPlayer p = new MediaPlayer();
        player = p;
        p.setAudioAttributes(ALARM);
        p.setLooping(true);
        p.setOnPreparedListener(x -> {
            if (player != x) return;
            level();
            x.start();
        });
        p.setOnErrorListener((x, what, extra) -> {
            if (player == x) next(which);
            return true;
        });
        try {
            p.setDataSource(this, RingtoneManager.getDefaultUri(TUNES[which]));
            p.prepareAsync();
        } catch (IOException | RuntimeException e) {
            next(which);
        }
    }

    private void next(int which) {
        Log.w(TAG, "tune " + which + " not playable");
        player.release();
        player = null;
        play(which + 1);
    }

    private void sayWords() {
        main.postDelayed(words, WORDS_EVERY_MS);
        if (hushed) return;
        speaking = true;
        level();
        tts.speak(item.optString("spoken"), item.optString("lang", "en"), "ring", 0.95f, AudioAttributes.USAGE_ALARM, false);
        main.postDelayed(wordsOver, WORDS_LIMIT_MS);
    }

    private void onTts(JSONObject e) {
        String state = e.optString("state");
        if (!"ring".equals(e.optString("id")) || !("done".equals(state) || "error".equals(state))) return;
        main.removeCallbacks(wordsOver);
        wordsOver.run();
    }

    /** During a phone call (112!) and while Sara reads a medicine aloud, the alarm is only a quiet tune. */
    private void watch() {
        boolean hush = audio.getMode() != AudioManager.MODE_NORMAL || SpeakService.busy();
        if (hush != hushed) {
            hushed = hush;
            level();
            if (hush) vibrator.cancel();
            else vibrate();
        }
        main.postDelayed(tick, 1000);
    }

    private void level() {
        float v = speaking || hushed ? LOW : 1f;
        if (player != null) player.setVolume(v, v);
    }

    @SuppressWarnings("deprecation")  // the audio attributes let it vibrate with the screen off, on every Android version
    private void vibrate() {
        vibrator.vibrate(VibrationEffect.createWaveform(new long[] {0, 700, 800}, 0), ALARM);
    }

    private void finish(boolean nobodyCame) {
        if (nobodyCame) {
            ringing = null;
            Log.i(TAG, "nobody came, quiet now");
        }
        main.removeCallbacksAndMessages(null);
        release();
        stopForeground(STOP_FOREGROUND_REMOVE);
        if (nobodyCame) Reminders.post(this, item);  // stays to be seen, with Done and Snooze
        RingActivity.close();
        Events.emit(this, Events.obj("type", "reminderSpoken"));
        stopSelf(lastStart);  // not if another alarm is just being started
    }

    private void release() {
        if (player != null) player.release();
        player = null;
        if (tts != null) tts.shutdown();
        tts = null;
        vibrator.cancel();
        audio.abandonAudioFocusRequest(focus);
        if (wake != null && wake.isHeld()) wake.release();
    }

    @Override
    public void onDestroy() {
        if (instance == this) instance = null;
        main.removeCallbacksAndMessages(null);
        release();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
