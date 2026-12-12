package app.sara.health;

import android.app.Notification;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.util.Log;

import org.json.JSONObject;

/**
 * Reads a reminder aloud when it rings, even with the app closed: a short-lived foreground service (type
 * mediaPlayback) so Android lets the speech finish. It stops itself as soon as everything queued was said.
 * If Android refuses the foreground service, the text is still spoken without it, as a best effort.
 */
public class SpeakService extends Service {
    private static final String TAG = "SaraSpeak";
    private static final int NOTIFICATION_ID = 77;
    private static final long MAX_RUN_MS = 120_000;
    private static volatile SpeakService instance;

    private final Handler main = new Handler(Looper.getMainLooper());
    private Tts tts;
    private int outstanding;
    private PowerManager.WakeLock wake;
    private final Runnable finisher = this::finish;
    private final Runnable idleCheck = () -> {
        if (outstanding <= 0) finish();
    };

    /** Ask for text to be spoken. usage: AudioAttributes.USAGE_*. delayMs lets the notification sound play first. */
    static void speak(Context c, String text, String lang, int usage, long delayMs) {
        if (text == null || text.trim().isEmpty()) return;
        Intent i = new Intent(c, SpeakService.class)
                .putExtra("text", text).putExtra("lang", lang).putExtra("usage", usage).putExtra("delay", delayMs);
        try {
            c.startForegroundService(i);
        } catch (RuntimeException e) {  // ForegroundServiceStartNotAllowedException and friends
            Log.w(TAG, "foreground speech refused (" + e.getClass().getSimpleName() + "), speaking without it");
            Inline.speak(c, text, lang, usage, delayMs);
        }
    }

    static boolean busy() {
        return instance != null;
    }

    /** Stop any reminder being read (the person tapped Taken or Snooze). */
    static void stopSpeaking() {
        SpeakService s = instance;
        if (s != null) s.main.post(s::finish);
        Inline.stop();
    }

    @Override
    public void onCreate() {
        super.onCreate();
        instance = this;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (!goForeground()) {
            // Without the foreground state Android would kill the app shortly; speak the simple way and stop.
            if (intent != null) {
                Inline.speak(this, intent.getStringExtra("text"), intent.getStringExtra("lang"),
                        intent.getIntExtra("usage", android.media.AudioAttributes.USAGE_ALARM), intent.getLongExtra("delay", 0));
            }
            stopSelf();
            return START_NOT_STICKY;
        }
        if (intent == null) {
            finishIfIdle();
            return START_NOT_STICKY;
        }
        if (wake == null) {
            PowerManager pm = getSystemService(PowerManager.class);
            wake = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "sara:speak");
            wake.setReferenceCounted(false);
        }
        wake.acquire(MAX_RUN_MS);
        if (tts == null) tts = new Tts(this, this::onTts);
        String text = intent.getStringExtra("text");
        String lang = intent.getStringExtra("lang");
        int usage = intent.getIntExtra("usage", android.media.AudioAttributes.USAGE_ALARM);
        outstanding++;
        main.postDelayed(() -> {
            if (tts != null) tts.speak(text, lang, "reminder", 0.95f, usage, false);
        }, Math.max(0, intent.getLongExtra("delay", 0)));
        main.removeCallbacks(idleCheck);
        main.removeCallbacks(finisher);
        main.postDelayed(finisher, MAX_RUN_MS);  // never hang around
        return START_NOT_STICKY;
    }

    private boolean goForeground() {
        Reminders.ensureChannels(this);
        Notification n = new Notification.Builder(this, Reminders.CH_VOICE)
                .setSmallIcon(R.drawable.ic_stat_sara)
                .setColor(Reminders.ACCENT)
                .setContentTitle("Sara")
                .setContentText("Reading your reminder aloud")
                .setOngoing(true)
                .build();
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                startForeground(NOTIFICATION_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            } else {
                startForeground(NOTIFICATION_ID, n);
            }
            return true;
        } catch (RuntimeException e) {
            Log.w(TAG, "startForeground refused: " + e.getClass().getSimpleName());
            return false;
        }
    }

    private void onTts(JSONObject e) {
        String state = e.optString("state");
        if (!"reminder".equals(e.optString("id"))) return;  // the "ready" event has no id
        if ("done".equals(state) || "error".equals(state)) {
            outstanding--;
            if ("error".equals(state)) Log.w(TAG, "reminder not spoken: " + e.optString("error"));
            finishIfIdle();
        }
    }

    private void finishIfIdle() {
        main.removeCallbacks(idleCheck);
        if (outstanding <= 0) main.postDelayed(idleCheck, 300);
    }

    private void finish() {
        Events.emit(this, Events.obj("type", "reminderSpoken"));
        main.removeCallbacksAndMessages(null);
        if (tts != null) {
            tts.shutdown();
            tts = null;
        }
        outstanding = 0;
        if (wake != null && wake.isHeld()) wake.release();
        stopForeground(STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    @Override
    public void onDestroy() {
        if (instance == this) instance = null;
        main.removeCallbacksAndMessages(null);
        if (tts != null) tts.shutdown();
        tts = null;
        if (wake != null && wake.isHeld()) wake.release();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    /** Speaking without a service: works while Android keeps the app's process alive, which is usually enough. */
    private static final class Inline {
        private static Tts tts;
        private static final Handler MAIN = new Handler(Looper.getMainLooper());

        static void speak(Context c, String text, String lang, int usage, long delayMs) {
            if (text == null || text.trim().isEmpty()) return;
            MAIN.postDelayed(() -> {
                if (tts == null) tts = new Tts(c, e -> {
                    String s = e.optString("state");
                    if ("done".equals(s) || "error".equals(s)) {
                        MAIN.postDelayed(Inline::stop, 300);
                        Events.emit(c, Events.obj("type", "reminderSpoken"));
                    }
                });
                tts.speak(text, lang, "reminder", 0.95f, usage, false);
            }, Math.max(0, delayMs));
            MAIN.postDelayed(Inline::stop, MAX_RUN_MS);
        }

        static void stop() {
            MAIN.post(() -> {
                if (tts != null) {
                    tts.shutdown();
                    tts = null;
                }
            });
        }
    }
}
