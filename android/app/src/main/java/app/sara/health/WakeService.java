package app.sara.health;

import android.app.KeyguardManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.graphics.PixelFormat;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.provider.Settings;
import android.util.Log;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;

import org.json.JSONObject;

import java.util.HashSet;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * "Hey Sara" while Sara is closed (Balu, 13 Dec 2026: "when i say hey sara without opening app it should work"). A foreground service
 * with the microphone and the same one long, silent session as the waiting inside the app (Stt: Sara's own microphone), so the phone
 * plays no tone. What it hears is searched for "Hey Sara" and dropped: never shown, stored or logged. It listens only while none of
 * Sara's screens is in front: there the page waits for her name itself, and a reminder's question needs the microphone.
 * On her name it opens the voice screen. Over another app Android allows that only with "Display over other apps", and from Android 15
 * only while one of the app's windows shows: a light at the lower edge, for a moment. On a dark or locked phone: a full-screen
 * notification, like an alarm, and the phone asks to be unlocked (MainActivity), so nobody reads Sara without the owner.
 * Started only from a Sara screen in front: Android allows a microphone service only then (and never from boot).
 */
public final class WakeService extends Service {
    private static final String TAG = "SaraWake";
    private static final String PREFS = "sara_wake";
    private static final String CH = "sara_wake";
    private static final String CH_HEARD = "sara_wake_heard";
    private static final int ID = 7301;
    static final int HEARD_ID = 7302;
    // Only with the greeting in front: a lone "Sara" (or "sare", Telugu for okay, heard as "Sara") must not open her over another app.
    static final Pattern NAME = Pattern.compile("\\b(?:hey|hi|hello|ok|okay)[\\s,]+sa+ra+h?\\b|(?:హే|హాయ్|హలో|ఓకే)[\\s,]+సారా(?![ఀ-౿])",
            Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);

    private static WakeService self;
    private static final Set<String> holds = new HashSet<>();  // Sara's own screens in front: the microphone is theirs
    private final Handler main = new Handler(Looper.getMainLooper());
    private final Runnable again = this::update;
    private Stt stt;
    private boolean on;  // a session runs
    private PowerManager.WakeLock cpu;
    private View light;

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, MODE_PRIVATE);
    }

    static boolean wanted(Context c) {
        return prefs(c).getBoolean("on", false);
    }

    /** The switch in Settings (Hands-free and "also when Sara is closed"). ask: open the page where the person allows the light over apps. */
    static void set(Context c, boolean want, boolean ask) {
        prefs(c).edit().putBoolean("on", want).apply();
        if (!want) {
            c.stopService(new Intent(c, WakeService.class));
            return;
        }
        if (ask && !Settings.canDrawOverlays(c)) {
            c.startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + c.getPackageName()))
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        }
        startIfWanted(c);
    }

    /** From a Sara screen in front only. */
    static void startIfWanted(Context c) {
        if (!wanted(c) || self != null) return;
        try {
            c.startForegroundService(new Intent(c, WakeService.class));
        } catch (RuntimeException e) {
            Log.w(TAG, "not started: " + e.getClass().getSimpleName());
        }
    }

    /** A Sara screen comes to the front (held) or leaves it. Main thread. */
    static void hold(Context c, String who, boolean held) {
        if (held) holds.add(who);
        else holds.remove(who);
        if (held) c.getSystemService(NotificationManager.class).cancel(HEARD_ID);
        if (self != null) self.update();
    }

    @Override
    public void onCreate() {
        super.onCreate();
        self = this;
        channels();
        Intent open = new Intent(this, MainActivity.class).setAction(MainActivity.ACTION_OPEN).putExtra("route", "settings");
        Notification n = new Notification.Builder(this, CH)
                .setSmallIcon(R.drawable.ic_stat_sara)
                .setContentTitle("Say “Hey Sara” any time")
                .setContentText("Sara listens only for her name and keeps nothing she hears. Turn off in Settings.")
                .setContentIntent(PendingIntent.getActivity(this, ID, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT))
                .setOngoing(true)
                .build();
        try {
            if (Build.VERSION.SDK_INT >= 30) startForeground(ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE);
            else startForeground(ID, n);
        } catch (RuntimeException e) {
            Log.w(TAG, "no microphone service: " + e.getClass().getSimpleName());  // not started from a screen in front
            self = null;  // hold() must not reach a service without its parts
            stopSelf();
            return;
        }
        cpu = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "sara:wake");
        stt = new Stt(this, this::heard);
        update();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        return START_NOT_STICKY;  // after Android stops it, only a Sara screen in front may start it again
    }

    @Override
    public void onDestroy() {
        halt();
        hideLight();
        if (stt != null) stt.destroy();
        self = null;
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    private void update() {
        main.removeCallbacks(again);
        boolean listen = holds.isEmpty() && wanted(this);
        if (listen && !on) {
            on = true;
            if (!cpu.isHeld()) cpu.acquire();
            stt.start("en", false, true);
        } else if (!listen) {
            halt();
        }
    }

    private void halt() {
        main.removeCallbacks(again);
        if (on) {
            on = false;  // first: cancel() reports "interrupted", which must not start a new session
            if (stt != null) stt.cancel();
        }
        if (cpu != null && cpu.isHeld()) cpu.release();
    }

    /** Events of the waiting session. Only her name counts; the words are not kept. */
    private void heard(JSONObject e) {
        if (!on) return;
        String state = e.optString("state");
        if ("partial".equals(state) || "segment".equals(state) || "final".equals(state)) {
            if (NAME.matcher(e.optString("text")).find()) {
                woke();
                return;
            }
            if ("final".equals(state)) later(300);
        } else if ("error".equals(state)) {
            String err = e.optString("error");
            if (!"no_match".equals(err) && !"silence".equals(err)) Log.i(TAG, "session ended: " + err);
            // Silence: on at once. A fault (busy, no Telugu, no microphone): again in a while, never in a tight loop.
            later("no_match".equals(err) || "silence".equals(err) ? 300 : "language_unavailable".equals(err) ? 30000 : 5000);
        }
    }

    private void later(long ms) {
        on = false;  // that session is over
        main.removeCallbacks(again);
        main.postDelayed(again, ms);
    }

    private void woke() {
        halt();
        Log.i(TAG, "name heard");
        Intent i = new Intent(this, MainActivity.class).setAction(MainActivity.ACTION_OPEN)
                .putExtra("route", "talk").putExtra("wake", "1")
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        PowerManager pm = getSystemService(PowerManager.class);
        boolean locked = !pm.isInteractive() || getSystemService(KeyguardManager.class).isKeyguardLocked();
        try {
            getSystemService(android.os.Vibrator.class).vibrate(android.os.VibrationEffect.createOneShot(30, android.os.VibrationEffect.DEFAULT_AMPLITUDE));
        } catch (RuntimeException ignored) {
        }
        if (!locked && Settings.canDrawOverlays(this) && showLight()) {
            main.postDelayed(() -> {
                try {
                    startActivity(i);
                } catch (RuntimeException e) {
                    Log.w(TAG, "screen not opened: " + e.getClass().getSimpleName());
                    notifyHeard(i);
                }
            }, 150);  // the light must be on the screen first: Android 15 lets a screen open from behind only then
            main.postDelayed(this::hideLight, 2500);
        } else {
            // Dark or locked phone: the unlock screen comes at once, like an alarm, then Sara. In use without the permission: a notification to tap.
            notifyHeard(locked ? new Intent(this, WakeActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK) : i);
        }
        main.postDelayed(again, 4000);  // nobody came to Sara: wait for her name again
    }

    private void notifyHeard(Intent i) {
        PendingIntent p = PendingIntent.getActivity(this, HEARD_ID, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification n = new Notification.Builder(this, CH_HEARD)
                .setSmallIcon(R.drawable.ic_stat_sara)
                .setContentTitle("Sara heard you")
                .setContentText("Tap to talk to Sara.")
                .setContentIntent(p)
                .setFullScreenIntent(p, true)
                .setAutoCancel(true)
                .setTimeoutAfter(60_000)
                .build();
        getSystemService(NotificationManager.class).notify(HEARD_ID, n);
    }

    /** The living light at the lower edge, over the app in front, for a moment. */
    private boolean showLight() {
        if (light != null) return true;
        try {
            View v = new View(this);
            GradientDrawable g = new GradientDrawable(GradientDrawable.Orientation.BOTTOM_TOP, new int[] {0xCC7FB8FF, 0x557FB8FF, 0x00000000});
            v.setBackground(g);
            WindowManager.LayoutParams p = new WindowManager.LayoutParams(
                    WindowManager.LayoutParams.MATCH_PARENT, (int) (160 * getResources().getDisplayMetrics().density),
                    WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
                    WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE
                            | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
                    PixelFormat.TRANSLUCENT);
            p.gravity = Gravity.BOTTOM;
            getSystemService(WindowManager.class).addView(v, p);
            light = v;
            return true;
        } catch (RuntimeException e) {
            Log.w(TAG, "no light: " + e.getClass().getSimpleName());
            return false;
        }
    }

    private void hideLight() {
        if (light == null) return;
        try {
            getSystemService(WindowManager.class).removeView(light);
        } catch (RuntimeException ignored) {
        }
        light = null;
    }

    private void channels() {
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (nm.getNotificationChannel(CH) == null) {
            NotificationChannel ch = new NotificationChannel(CH, "Listening for “Hey Sara”", NotificationManager.IMPORTANCE_MIN);
            ch.setShowBadge(false);
            nm.createNotificationChannel(ch);
        }
        if (nm.getNotificationChannel(CH_HEARD) == null) {
            NotificationChannel ch = new NotificationChannel(CH_HEARD, "Sara heard her name", NotificationManager.IMPORTANCE_HIGH);
            ch.setSound(null, null);
            nm.createNotificationChannel(ch);
        }
    }
}
