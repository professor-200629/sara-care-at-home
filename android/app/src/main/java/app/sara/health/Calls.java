package app.sara.health;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.CallLog;
import android.telecom.PhoneAccount;
import android.telecom.PhoneAccountHandle;
import android.telecom.TelecomManager;
import android.telephony.PhoneStateListener;
import android.telephony.TelephonyCallback;
import android.telephony.TelephonyManager;
import android.util.Log;

import org.json.JSONObject;

import java.util.List;

/**
 * Phone calls. 112 (and any emergency number) only ever opens the dialer: Android does not let apps place
 * emergency calls, and Sara never pretends it did. placeCall rings a trusted contact directly and reports when
 * the call ends, with "answered" taken from the call log (a call with duration > 0 was answered).
 */
final class Calls {
    private static final String TAG = "SaraCalls";
    private static int savedCallVolume = -1;

    private Calls() {}

    /** ACTION_DIAL with the number filled in; the person presses Call. */
    static String dialEmergency(Activity a, String number) {
        String n = Sms.cleanNumber(number);
        if (n.isEmpty()) n = "112";
        try {
            a.startActivity(new Intent(Intent.ACTION_DIAL, Uri.fromParts("tel", n, null)));
            return "ok";
        } catch (ActivityNotFoundException | SecurityException e) {
            return "error";
        }
    }

    static String placeCall(Activity a, String phone, boolean speaker) {
        String n = Sms.cleanNumber(phone);
        if (n.isEmpty()) return "error";
        if (!Perms.granted(a, Manifest.permission.CALL_PHONE)) return "no_permission";
        Intent call = new Intent(Intent.ACTION_CALL, Uri.fromParts("tel", n, null))
                .putExtra(TelecomManager.EXTRA_START_CALL_WITH_SPEAKERPHONE, speaker);
        noSimQuestion(a, call);
        try {
            a.startActivity(call);
        } catch (ActivityNotFoundException | SecurityException e) {
            Log.w(TAG, "call not started: " + e.getClass().getSimpleName());
            return "error";
        }
        new Monitor(a.getApplicationContext(), n, speaker).start();
        return "ok";
    }

    /**
     * True while a phone call is active or dialing out: the call state is OFFHOOK (read only with READ_PHONE_STATE)
     * or the audio is in call mode. Cheap (two system-service reads), safe on any thread.
     */
    @SuppressLint("MissingPermission")
    @SuppressWarnings("deprecation")  // getCallState: the device-wide state, unlike getCallStateForSubscription
    static boolean inCall(Context c) {
        try {
            if (Perms.granted(c, Manifest.permission.READ_PHONE_STATE)
                    && c.getSystemService(TelephonyManager.class).getCallState() == TelephonyManager.CALL_STATE_OFFHOOK) {
                return true;
            }
        } catch (RuntimeException ignored) {
        }
        try {
            return c.getSystemService(AudioManager.class).getMode() == AudioManager.MODE_IN_CALL;
        } catch (RuntimeException e) {
            return false;
        }
    }

    /** Dual SIM on "Ask every time" shows a SIM picker the person may not manage in an emergency: use the first SIM. */
    @SuppressLint("MissingPermission")  // READ_PHONE_STATE comes with the "calls" permission; without it Android asks
    private static void noSimQuestion(Context c, Intent call) {
        try {
            TelecomManager tm = c.getSystemService(TelecomManager.class);
            List<PhoneAccountHandle> sims = tm.getCallCapablePhoneAccounts();
            if (tm.getDefaultOutgoingPhoneAccount(PhoneAccount.SCHEME_TEL) == null && !sims.isEmpty()) {
                call.putExtra(TelecomManager.EXTRA_PHONE_ACCOUNT_HANDLE, sims.get(0));
            }
        } catch (RuntimeException ignored) {
        }
    }

    /** Best effort: loud text-to-speech on the speakerphone during a call, so the other person may hear it. */
    static void speakIntoCall(MainActivity a, String text, String lang) {
        speakerOn(a);
        try {
            AudioManager am = a.getSystemService(AudioManager.class);
            if (savedCallVolume < 0) savedCallVolume = am.getStreamVolume(AudioManager.STREAM_VOICE_CALL);
            am.setStreamVolume(AudioManager.STREAM_VOICE_CALL, am.getStreamMaxVolume(AudioManager.STREAM_VOICE_CALL), 0);
        } catch (RuntimeException ignored) {
        }
        a.tts.speak(text, lang, "call", 0.9f, android.media.AudioAttributes.USAGE_VOICE_COMMUNICATION, true);
    }

    /** After speakIntoCall finished: put the call volume back. */
    static void restoreCallVolume(Context c) {
        if (savedCallVolume < 0) return;
        try {
            c.getSystemService(AudioManager.class).setStreamVolume(AudioManager.STREAM_VOICE_CALL, savedCallVolume, 0);
        } catch (RuntimeException ignored) {
        }
        savedCallVolume = -1;
    }

    @SuppressWarnings("deprecation")
    static void speakerOn(Context c) {
        try {
            AudioManager am = c.getSystemService(AudioManager.class);
            if (Build.VERSION.SDK_INT >= 31) {
                for (AudioDeviceInfo d : am.getAvailableCommunicationDevices()) {
                    if (d.getType() == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER) {
                        am.setCommunicationDevice(d);
                        break;
                    }
                }
            } else {
                am.setSpeakerphoneOn(true);
            }
        } catch (RuntimeException e) {
            Log.w(TAG, "speaker not switched: " + e.getClass().getSimpleName());
        }
    }

    /** Follows one outgoing call from off-hook to idle. */
    private static final class Monitor {
        private static final long NEVER_STARTED_MS = 60_000;
        private static final long POLL_MS = 500;
        private static final long CHECK_MS = 2000;

        private final Context c;
        private final String phone;
        private final boolean speaker;
        private final long placedAt = System.currentTimeMillis();
        private final Handler main = new Handler(Looper.getMainLooper());
        private long offhookAt;
        private long endedAt;
        private boolean done;
        private int misses;
        private Object telephonyCallback;  // TelephonyCallback on 31+, PhoneStateListener below

        Monitor(Context c, String phone, boolean speaker) {
            this.c = c;
            this.phone = phone;
            this.speaker = speaker;
        }

        void start() {
            TelephonyManager tm = c.getSystemService(TelephonyManager.class);
            boolean registered = false;
            try {
                if (Build.VERSION.SDK_INT >= 31) {
                    if (Perms.granted(c, Manifest.permission.READ_PHONE_STATE)) {
                        registered = register31(tm);
                    }
                } else {
                    registered = registerOld(tm);
                }
            } catch (RuntimeException e) {
                Log.w(TAG, "call state not available: " + e.getClass().getSimpleName());
            }
            if (!registered) {
                main.postDelayed(this::poll, POLL_MS);  // no phone-state permission: watch the audio mode instead
            }
            main.postDelayed(() -> {
                if (offhookAt == 0 && !done) end(true);  // the call never started (cancelled, blocked, no signal)
            }, NEVER_STARTED_MS);
        }

        private boolean register31(TelephonyManager tm) {
            if (Build.VERSION.SDK_INT < 31) return false;
            final class Cb extends TelephonyCallback implements TelephonyCallback.CallStateListener {
                @Override
                public void onCallStateChanged(int state) {
                    onState(state);
                }
            }
            Cb cb = new Cb();
            tm.registerTelephonyCallback(c.getMainExecutor(), cb);
            telephonyCallback = cb;
            return true;
        }

        @SuppressWarnings("deprecation")
        private boolean registerOld(TelephonyManager tm) {
            PhoneStateListener l = new PhoneStateListener() {
                @Override
                public void onCallStateChanged(int state, String number) {
                    onState(state);
                }
            };
            tm.listen(l, PhoneStateListener.LISTEN_CALL_STATE);
            telephonyCallback = l;
            return true;
        }

        private void poll() {
            if (done) return;
            int mode = c.getSystemService(AudioManager.class).getMode();
            onState(mode == AudioManager.MODE_IN_CALL ? TelephonyManager.CALL_STATE_OFFHOOK : TelephonyManager.CALL_STATE_IDLE);
            if (!done) main.postDelayed(this::poll, POLL_MS);
        }

        /**
         * Backup for a phone-state callback that Android dropped: once the call is up, it ends when neither the call
         * state nor the audio mode shows a call twice in a row (one odd reading never cuts a real call short).
         */
        private void check() {
            if (done) return;
            misses = inCall(c) ? 0 : misses + 1;
            if (misses >= 2) end(false);
            else main.postDelayed(this::check, CHECK_MS);
        }

        private void onState(int state) {
            if (done) return;
            if (state == TelephonyManager.CALL_STATE_OFFHOOK && offhookAt == 0) {
                offhookAt = System.currentTimeMillis();
                Events.emit(c, Events.obj("type", "call", "phone", phone, "state", "offhook"));
                main.postDelayed(this::check, CHECK_MS);
                if (speaker) {
                    speakerOn(c);
                    main.postDelayed(() -> {
                        if (!done) speakerOn(c);  // some dialers reset the route as the call connects
                    }, 2000);
                }
            } else if (state == TelephonyManager.CALL_STATE_IDLE && offhookAt > 0) {
                end(false);
            }
        }

        private void end(boolean neverStarted) {
            if (done) return;
            done = true;
            endedAt = System.currentTimeMillis();
            unregister();
            if (Build.VERSION.SDK_INT >= 31 && speaker) {
                try {
                    c.getSystemService(AudioManager.class).clearCommunicationDevice();
                } catch (RuntimeException ignored) {
                }
            }
            restoreCallVolume(c);
            if (neverStarted) {
                report(false, 0);
                return;
            }
            // The call log entry is written a moment after the call ends.
            new Thread(() -> {
                long[] logged = null;
                if (Perms.granted(c, Manifest.permission.READ_CALL_LOG)) {
                    for (int i = 0; i < 4 && logged == null; i++) {
                        sleep(1500);
                        logged = fromCallLog();
                    }
                }
                if (logged != null) report(logged[0] > 0, logged[0]);
                else report(null, Math.max(0, (endedAt - offhookAt) / 1000));
            }, "sara-call-log").start();
        }

        private void report(Boolean answered, long durationSec) {
            JSONObject e = Events.obj("type", "call", "phone", phone, "state", "ended",
                    "answered", answered, "durationSec", durationSec, "at", System.currentTimeMillis());
            main.post(() -> Events.emit(c, e));
        }

        @SuppressWarnings("deprecation")
        private void unregister() {
            TelephonyManager tm = c.getSystemService(TelephonyManager.class);
            try {
                if (Build.VERSION.SDK_INT >= 31 && telephonyCallback instanceof TelephonyCallback) {
                    tm.unregisterTelephonyCallback((TelephonyCallback) telephonyCallback);
                } else if (telephonyCallback instanceof PhoneStateListener) {
                    tm.listen((PhoneStateListener) telephonyCallback, PhoneStateListener.LISTEN_NONE);
                }
            } catch (RuntimeException ignored) {
            }
            telephonyCallback = null;
        }

        /** {duration in seconds} of the newest outgoing call to this number since it was placed, or null. */
        @SuppressWarnings("MissingPermission")
        private long[] fromCallLog() {
            String[] cols = {CallLog.Calls.NUMBER, CallLog.Calls.DURATION};
            String where = CallLog.Calls.TYPE + "=? AND " + CallLog.Calls.DATE + ">=?";
            String[] args = {String.valueOf(CallLog.Calls.OUTGOING_TYPE), String.valueOf(placedAt - 10_000)};
            try (Cursor cur = c.getContentResolver().query(CallLog.Calls.CONTENT_URI, cols, where, args,
                    CallLog.Calls.DATE + " DESC")) {
                while (cur != null && cur.moveToNext()) {
                    if (sameNumber(cur.getString(0), phone)) return new long[] {cur.getLong(1)};
                }
            } catch (RuntimeException e) {
                Log.w(TAG, "call log not readable: " + e.getClass().getSimpleName());
            }
            return null;
        }
    }

    /** Compares the last 10 digits, so +91 98xxx and 098xxx match. */
    static boolean sameNumber(String a, String b) {
        String x = a == null ? "" : a.replaceAll("[^0-9]", "");
        String y = b == null ? "" : b.replaceAll("[^0-9]", "");
        if (x.isEmpty() || y.isEmpty()) return false;
        int n = Math.min(10, Math.min(x.length(), y.length()));
        return x.substring(x.length() - n).equals(y.substring(y.length() - n));
    }

    private static void sleep(long ms) {
        try {
            Thread.sleep(ms);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}
