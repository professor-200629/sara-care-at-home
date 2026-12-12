package app.sara.health;

import android.content.Context;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

/**
 * Events from Android to the page. Delivered live with window.saraNativeEvent(json) when the page is listening;
 * the kinds the page must not miss (doses, texts, calls, "open this screen") go to a persisted queue instead when
 * nobody is listening, and the page collects them with SaraNative.drainEvents().
 */
final class Events {
    /** Kept for drainEvents() if the page is not listening. Everything else (tts, stt, location, ...) is live only. */
    private static final Set<String> KEEP = new HashSet<>(Arrays.asList("dose", "doseText", "sms", "sms-delivery", "open", "call"));

    private Events() {}

    static void emit(Context c, JSONObject e) {
        final Context app = c.getApplicationContext();
        boolean keep = KEEP.contains(e.optString("type"));
        Runnable onMissed = keep ? () -> Store.queueEvent(app, e) : null;
        MainActivity a = MainActivity.current;
        if (a == null) {
            if (onMissed != null) onMissed.run();
            return;
        }
        a.deliver(e.toString(), onMissed);
    }

    /** {"k1": v1, "k2": v2, ...}; null values become JSON null. */
    static JSONObject obj(Object... kv) {
        JSONObject o = new JSONObject();
        for (int i = 0; i + 1 < kv.length; i += 2) put(o, (String) kv[i], kv[i + 1]);
        return o;
    }

    static JSONObject put(JSONObject o, String key, Object value) {
        try {
            o.put(key, value == null ? JSONObject.NULL : value);
        } catch (JSONException ignored) {
            // only NaN / infinite numbers end up here; the field is left out
        }
        return o;
    }
}
