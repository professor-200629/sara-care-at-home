package app.sara.health;

import android.Manifest;
import android.app.Activity;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.annotation.SuppressLint;
import android.telephony.SmsManager;
import android.telephony.SmsMessage;
import android.telephony.SubscriptionInfo;
import android.telephony.SubscriptionManager;
import android.util.Log;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.BitSet;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Texts, with their real result: Android reports later whether the phone network accepted each part, and one
 * {type:"sms",phone,ok,reason,at} event is sent per text when all its parts are reported. (That report does not
 * prove the other phone received it.) A text sent with delivery=true also asks the network for a delivery report:
 * one {type:"sms-delivery",phone,ref?,ok,at} event when every part has a final report (ok = every part delivered).
 * Many networks send no report at all: then there is no such event, never a guessed one. Numbers and texts are never
 * logged, except by the test build (src/logtexts), which sends nothing at all and writes them into the log instead.
 */
final class Sms {
    static final String ACTION_SENT = "app.sara.health.SMS_SENT";
    static final String ACTION_DELIVERED = "app.sara.health.SMS_DELIVERED";
    private static final String TAG = "SaraSms";
    private static final AtomicInteger REQUEST = new AtomicInteger(7000);
    private static final Map<String, Pending> PENDING = new ConcurrentHashMap<>();
    private static final Map<String, Pending> DELIVERY = new ConcurrentHashMap<>();

    private static final class Pending {
        int left;
        boolean ok = true;
        String reason = "";
        final BitSet seen = new BitSet();  // delivery: parts with a final report (a network may report a part twice)
        final JSONObject event;

        Pending(int parts, JSONObject event) {
            this.left = parts;
            this.event = event;
        }
    }

    private Sms() {}

    /**
     * Hands one text to Android. extra: fields copied into the result event (for example source, id).
     * recordFailures: also emit an sms event when the text cannot even be queued (used by FamilyText, which
     * has no caller to return to).
     */
    static String send(Context c, String phone, String text, JSONObject extra, boolean recordFailures) {
        return send(c, phone, text, extra, recordFailures, false);
    }

    /** delivery: also ask the network whether the other phone received it (an "sms-delivery" event, if it answers). */
    static String send(Context c, String phone, String text, JSONObject extra, boolean recordFailures, boolean delivery) {
        String to = cleanNumber(phone);
        JSONObject event = Events.obj("type", "sms", "phone", to);
        if (extra != null) {
            for (Iterator<String> it = extra.keys(); it.hasNext(); ) {
                String k = it.next();
                Events.put(event, k, extra.opt(k));
            }
        }
        if (to.isEmpty() || text == null || text.trim().isEmpty()) {
            if (recordFailures) fail(c, event, "bad_input");
            return "error";
        }
        if (c.getResources().getBoolean(R.bool.texts_only_in_log)) {
            Log.w(TAG, "TEST BUILD, not sent. To " + to + ": " + text);
            emit(c, event, true, "test");
            return "queued";
        }
        if (c.checkSelfPermission(Manifest.permission.SEND_SMS) != PackageManager.PERMISSION_GRANTED) {
            if (recordFailures) fail(c, event, "no_permission");
            return "no_permission";
        }
        String token = UUID.randomUUID().toString();
        try {
            SmsManager sms = manager(c);
            ArrayList<String> parts = sms.divideMessage(text);
            int n = parts.size();
            PENDING.put(token, new Pending(n, event));
            ArrayList<PendingIntent> sent = new ArrayList<>();
            for (int i = 0; i < n; i++) sent.add(report(c, ACTION_SENT, token, i, n, event, PendingIntent.FLAG_IMMUTABLE));
            ArrayList<PendingIntent> got = null;
            if (delivery) {
                JSONObject d = Events.obj("type", "sms-delivery", "phone", to);
                if (extra != null && extra.has("ref")) Events.put(d, "ref", extra.opt("ref"));
                DELIVERY.put(token, new Pending(n, d));
                // Mutable: Android adds the network's report (extras "pdu", "format") to this intent.
                int flags = Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0;
                got = new ArrayList<>();
                for (int i = 0; i < n; i++) got.add(report(c, ACTION_DELIVERED, token, i, n, d, flags));
            }
            if (n == 1) sms.sendTextMessage(to, null, parts.get(0), sent.get(0), got == null ? null : got.get(0));
            else sms.sendMultipartTextMessage(to, null, parts, sent, got);
            return "queued";
        } catch (RuntimeException e) {
            PENDING.remove(token);
            DELIVERY.remove(token);
            Log.w(TAG, "text not accepted: " + e.getClass().getSimpleName());
            if (recordFailures) fail(c, event, "not_accepted");
            return "error";
        }
    }

    /** Android's report for one part of a text. */
    static void onSent(Context c, Intent intent, int resultCode) {
        String token = intent.getStringExtra("token");
        boolean ok = resultCode == Activity.RESULT_OK;
        String reason = ok ? "" : reason(resultCode);
        Pending p = token == null ? null : PENDING.get(token);
        if (p == null) {
            // The app was restarted while the text was out: report this part on its own.
            try {
                emit(c, new JSONObject(intent.getStringExtra("event")), ok, reason);
            } catch (JSONException e) {
                Log.w(TAG, "report without its text");
            }
            return;
        }
        synchronized (p) {
            p.left--;
            if (!ok && p.ok) {
                p.ok = false;
                p.reason = reason;
            }
            if (p.left > 0) return;
        }
        PENDING.remove(token);
        emit(c, p.event, p.ok, p.reason);
        if (!p.ok) Log.w(TAG, "text failed: " + p.reason);
    }

    private static PendingIntent report(Context c, String action, String token, int part, int parts, JSONObject event, int flags) {
        Intent r = new Intent(c, SaraReceiver.class).setAction(action)
                .setData(Uri.parse("sara://sms/" + token + "/" + part))
                .putExtra("token", token).putExtra("part", part).putExtra("parts", parts).putExtra("event", event.toString());
        return PendingIntent.getBroadcast(c, REQUEST.incrementAndGet(), r, flags);
    }

    /** The network's report on whether one part reached the other phone. */
    static void onDelivered(Context c, Intent intent) {
        Boolean ok = delivered(intent.getByteArrayExtra("pdu"), intent.getStringExtra("format"));
        if (ok == null) return;  // still trying, or nothing we can read: wait for a final report, never guess
        String token = intent.getStringExtra("token");
        Pending p = token == null ? null : DELIVERY.get(token);
        if (p == null) {
            // The app was restarted while the text was out: a one-part text or a failed part still tells the truth.
            if (intent.getIntExtra("parts", 0) != 1 && ok) return;
            try {
                emitDelivery(c, new JSONObject(intent.getStringExtra("event")), ok);
            } catch (JSONException e) {
                Log.w(TAG, "delivery report without its text");
            }
            return;
        }
        synchronized (p) {
            int part = intent.getIntExtra("part", -1);
            if (part < 0 || p.seen.get(part)) return;
            p.seen.set(part);
            p.left--;
            if (!ok) p.ok = false;
            if (p.left > 0) return;
        }
        DELIVERY.remove(token);
        emitDelivery(c, p.event, p.ok);
    }

    /** true: delivered. false: failed for good. null: still trying, not confirmed, or unreadable. */
    static Boolean delivered(byte[] pdu, String format) {
        if (pdu == null) return null;
        try {
            SmsMessage m = SmsMessage.createFromPdu(pdu, format);
            return m == null ? null : deliveryStatus(m.getStatus(), format);
        } catch (RuntimeException e) {
            return null;
        }
    }

    /**
     * GSM/LTE (TP-Status): 0 = received by the other phone; 0x01-0x3F = done without proof, or still trying;
     * 0x40 and up = failed. CDMA ("3gpp2"): Android puts the error class in bits 24-31: 0 none, 2 still trying, 3 failed.
     */
    static Boolean deliveryStatus(int status, String format) {
        if ("3gpp2".equals(format)) {
            int cls = (status >>> 24) & 0xFF;
            return cls == 0 ? Boolean.TRUE : cls == 3 ? Boolean.FALSE : null;
        }
        return status == 0 ? Boolean.TRUE : status >= 0x40 ? Boolean.FALSE : null;
    }

    private static void emitDelivery(Context c, JSONObject event, boolean ok) {
        Events.put(event, "ok", ok);
        Events.put(event, "at", System.currentTimeMillis());
        Events.emit(c, event);  // never FamilyText.result or type "sms": listeners take every "sms" event as the send result
    }

    private static void fail(Context c, JSONObject event, String reason) {
        emit(c, event, false, reason);
    }

    private static void emit(Context c, JSONObject event, boolean ok, String reason) {
        Events.put(event, "ok", ok);
        Events.put(event, "reason", reason);
        Events.put(event, "at", System.currentTimeMillis());
        if (event.has("ids")) FamilyText.result(c, event);
        else Events.emit(c, event);
    }

    private static String reason(int code) {
        switch (code) {
            case SmsManager.RESULT_ERROR_GENERIC_FAILURE: return "generic_failure";
            case SmsManager.RESULT_ERROR_NO_SERVICE: return "no_service";
            case SmsManager.RESULT_ERROR_NULL_PDU: return "null_pdu";
            case SmsManager.RESULT_ERROR_RADIO_OFF: return "radio_off";
            default: return "code_" + code;
        }
    }

    /** Digits, with + * # kept. */
    static String cleanNumber(String phone) {
        return phone == null ? "" : phone.replaceAll("[^0-9+*#]", "");
    }

    @SuppressWarnings("deprecation")
    private static SmsManager manager(Context c) {
        int sub = SubscriptionManager.getDefaultSmsSubscriptionId();
        if (sub == SubscriptionManager.INVALID_SUBSCRIPTION_ID) sub = firstSim(c);  // dual SIM on "Ask every time"
        boolean known = sub != SubscriptionManager.INVALID_SUBSCRIPTION_ID;
        if (Build.VERSION.SDK_INT >= 31) {
            SmsManager base = c.getSystemService(SmsManager.class);
            return known ? base.createForSubscriptionId(sub) : base;
        }
        return known ? SmsManager.getSmsManagerForSubscriptionId(sub) : SmsManager.getDefault();
    }

    /** With no default SIM Android asks the person (or fails in the background): use the first active SIM instead. */
    @SuppressLint("MissingPermission")  // READ_PHONE_STATE comes with the "calls" permission; without it Android picks
    static int firstSim(Context c) {
        try {
            List<SubscriptionInfo> sims = c.getSystemService(SubscriptionManager.class).getActiveSubscriptionInfoList();
            if (sims != null && !sims.isEmpty()) return sims.get(0).getSubscriptionId();
        } catch (RuntimeException ignored) {
        }
        return SubscriptionManager.INVALID_SUBSCRIPTION_ID;
    }
}
