package app.sara.health;

import android.content.Context;
import android.media.AudioAttributes;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.util.Log;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Text to speech in English (India) and Telugu. Uses the phone's default engine; if that engine has no Telugu
 * (Samsung's own engine, for example) and Google's engine is installed, Telugu goes to Google's engine. If no voice
 * for the language exists, any English voice is used and the events say fallback:true.
 *
 * Call everything on the main thread. Events: {type:"tts",state:"start"|"done"|"error",id,...}.
 */
final class Tts {
    interface Listener {
        void onEvent(JSONObject event);
    }

    private static final String TAG = "SaraTts";
    private static final String GOOGLE_TTS = "com.google.android.tts";
    static final Locale EN_IN = Locale.forLanguageTag("en-IN");
    static final Locale TE_IN = Locale.forLanguageTag("te-IN");
    private static final long INIT_TIMEOUT_MS = 8000;

    private final Context ctx;
    private final Listener listener;
    private final Handler main = new Handler(Looper.getMainLooper());
    private TextToSpeech primary;
    private TextToSpeech telugu;  // only when the default engine has no Telugu
    private volatile boolean primaryReady;
    private volatile boolean teluguReady;
    private volatile boolean initDone;
    private boolean shutDown;
    private final List<Runnable> pending = new ArrayList<>();
    private final Map<String, Utterance> live = new ConcurrentHashMap<>();
    /** The language each engine was last set to. TextToSpeech keeps language and voice and sends them with every sentence. */
    private final Map<TextToSpeech, Locale> tuned = new HashMap<>();
    private int seq;

    private static final class Utterance {
        final String pageId;
        final boolean fallback;
        int chunksLeft;
        boolean started;

        Utterance(String pageId, boolean fallback, int chunks) {
            this.pageId = pageId;
            this.fallback = fallback;
            this.chunksLeft = chunks;
        }
    }

    private static final class Choice {
        final TextToSpeech engine;
        final Locale locale;
        final boolean fallback;

        Choice(TextToSpeech engine, Locale locale, boolean fallback) {
            this.engine = engine;
            this.locale = locale;
            this.fallback = fallback;
        }
    }

    Tts(Context c, Listener l) {
        ctx = c.getApplicationContext();
        listener = l;
        primary = new TextToSpeech(ctx, this::onPrimaryInit);
        main.postDelayed(this::finishInit, INIT_TIMEOUT_MS);  // a broken engine must not hold speech forever
    }

    private void onPrimaryInit(int status) {
        if (shutDown) return;
        if (status != TextToSpeech.SUCCESS) {
            Log.w(TAG, "default TTS engine failed to start: " + status);
            finishInit();
            return;
        }
        primaryReady = true;
        primary.setOnUtteranceProgressListener(progress);
        if (!has(primary, TE_IN) && !GOOGLE_TTS.equals(primary.getDefaultEngine()) && googleInstalled()) {
            telugu = new TextToSpeech(ctx, this::onTeluguInit, GOOGLE_TTS);
        } else {
            finishInit();
        }
    }

    private void onTeluguInit(int status) {
        if (shutDown) return;
        if (status == TextToSpeech.SUCCESS && telugu != null && has(telugu, TE_IN)) {
            teluguReady = true;
            telugu.setOnUtteranceProgressListener(progress);
        } else if (telugu != null) {
            telugu.shutdown();
            telugu = null;
        }
        finishInit();
    }

    private boolean googleInstalled() {
        try {
            for (TextToSpeech.EngineInfo e : primary.getEngines()) if (GOOGLE_TTS.equals(e.name)) return true;
        } catch (RuntimeException ignored) {
        }
        return false;
    }

    private void finishInit() {
        if (initDone || shutDown) return;
        initDone = true;
        List<Runnable> run = new ArrayList<>(pending);
        pending.clear();
        for (Runnable r : run) r.run();
        JSONObject ready = languages();
        Events.put(ready, "type", "tts");
        Events.put(ready, "state", "ready");
        listener.onEvent(ready);
    }

    boolean ready() {
        return initDone && (primaryReady || teluguReady);
    }

    boolean initDone() {
        return initDone;
    }

    /** {"en":bool,"te":bool}: whether an installed (offline) voice exists for the language. */
    JSONObject languages() {
        boolean en = installed(primaryReady ? primary : null, "en") || installed(teluguReady ? telugu : null, "en");
        boolean te = installed(primaryReady ? primary : null, "te") || installed(teluguReady ? telugu : null, "te");
        return Events.obj("en", en, "te", te);
    }

    private static boolean installed(TextToSpeech tts, String lang) {
        if (tts == null) return false;
        try {
            Set<Voice> voices = tts.getVoices();
            if (voices != null && !voices.isEmpty()) {
                for (Voice v : voices) {
                    if (v.getLocale() == null || !lang.equals(v.getLocale().getLanguage())) continue;
                    Set<String> f = v.getFeatures();
                    if (f != null && f.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) continue;
                    if (v.isNetworkConnectionRequired()) continue;
                    return true;
                }
                return false;
            }
        } catch (RuntimeException ignored) {
            // some engines throw from getVoices(); fall through to the simpler check
        }
        return has(tts, "te".equals(lang) ? TE_IN : EN_IN) || ("en".equals(lang) && has(tts, Locale.ENGLISH));
    }

    private static boolean has(TextToSpeech tts, Locale l) {
        try {
            return tts.isLanguageAvailable(l) >= TextToSpeech.LANG_AVAILABLE;
        } catch (RuntimeException e) {
            return false;
        }
    }

    /**
     * Sara is female. Android voices carry no gender, only names. Google's Indian voices measured on the Galaxy A36
     * (8 Dec 2026, median pitch): en-in-x-enc 287 Hz, ena 240 Hz and te-in-x-tee 246 Hz are female; en-in-x-end 144 Hz,
     * ene 164 Hz and te-in-x-teg 147 Hz are male. Other engines: a name that says female. Otherwise the engine default.
     */
    private static final String[] FEMALE = {"en-in-x-enc", "en-in-x-ena", "te-in-x-tee"};

    private static boolean female(String name) {
        String n = name.toLowerCase(Locale.ROOT);
        if (n.contains("female")) return true;
        for (String f : FEMALE) if (n.startsWith(f)) return true;
        return false;
    }

    private static void preferFemale(TextToSpeech t, Locale l) {
        try {
            Set<Voice> all = t.getVoices();
            if (all == null) return;
            for (Voice v : all) {
                Locale vl = v.getLocale();
                if (vl != null && l.getLanguage().equals(vl.getLanguage()) && l.getCountry().equals(vl.getCountry())
                        && female(v.getName()) && !v.isNetworkConnectionRequired()
                        && !v.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) {
                    t.setVoice(v);
                    return;
                }
            }
        } catch (RuntimeException ignored) {
            // some engines throw from getVoices(): keep the default voice
        }
    }

    private Choice choose(String lang) {
        boolean te = lang != null && lang.trim().toLowerCase(Locale.ROOT).startsWith("te");
        if (te) {
            if (primaryReady && has(primary, TE_IN)) return new Choice(primary, TE_IN, false);
            if (teluguReady && has(telugu, TE_IN)) return new Choice(telugu, TE_IN, false);
        } else if (primaryReady && has(primary, EN_IN)) {
            return new Choice(primary, EN_IN, false);
        }
        Locale[] english = {EN_IN, Locale.UK, Locale.US, Locale.ENGLISH};
        for (TextToSpeech t : new TextToSpeech[] {primaryReady ? primary : null, teluguReady ? telugu : null}) {
            if (t == null) continue;
            for (Locale l : english) if (has(t, l)) return new Choice(t, l, true);
        }
        return null;
    }

    /**
     * Sets the engine to the language and to Sara's voice. This took 0.11 s on the Galaxy A36 (9 Dec 2026), on the screen
     * thread, right when the answer comes in: so it is done only when the language changes, not for every sentence.
     */
    private void tune(Choice ch) {
        if (ch.locale.equals(tuned.get(ch.engine))) return;
        ch.engine.setLanguage(ch.locale);
        preferFemale(ch.engine, ch.locale);
        tuned.put(ch.engine, ch.locale);
    }

    /** Does that ahead of the first sentence, at a moment the page picks, so the first answer does not wait for it. */
    void prepare(String lang) {
        if (shutDown) return;
        if (!initDone) {
            pending.add(() -> prepare(lang));
            return;
        }
        Choice ch = choose(lang);
        if (ch != null) tune(ch);
    }

    /**
     * Speak. usage is an AudioAttributes.USAGE_* value (media for the page, alarm for medicine reminders,
     * voice communication during a call). flush=true interrupts whatever is being said.
     */
    void speak(String text, String lang, String id, float rate, int usage, boolean flush) {
        if (shutDown) return;
        if (!initDone) {
            pending.add(() -> speak(text, lang, id, rate, usage, flush));
            return;
        }
        String pageId = id == null ? "" : id;
        String say = text == null ? "" : text.trim();
        if (say.isEmpty()) {
            listener.onEvent(Events.obj("type", "tts", "state", "done", "id", pageId));
            return;
        }
        Choice ch = choose(lang);
        if (ch == null) {
            listener.onEvent(Events.obj("type", "tts", "state", "error", "id", pageId, "error", "no_voice"));
            return;
        }
        if (flush) stop();
        float r = rate > 0.1f && rate < 4f ? rate : 1f;
        tune(ch);
        ch.engine.setSpeechRate(r);
        ch.engine.setAudioAttributes(new AudioAttributes.Builder().setUsage(usage)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build());
        List<String> chunks = split(say, Math.max(200, TextToSpeech.getMaxSpeechInputLength() - 100));
        String uid = "u" + (++seq);
        live.put(uid, new Utterance(pageId, ch.fallback, chunks.size()));
        for (int i = 0; i < chunks.size(); i++) {
            int queue = (i == 0 && flush) ? TextToSpeech.QUEUE_FLUSH : TextToSpeech.QUEUE_ADD;
            int res = ch.engine.speak(chunks.get(i), queue, new Bundle(), uid + "#" + i);
            if (res != TextToSpeech.SUCCESS) {
                if (live.remove(uid) != null) {
                    listener.onEvent(Events.obj("type", "tts", "state", "error", "id", pageId, "error", "speak_failed"));
                }
                return;
            }
        }
    }

    /** Stops all speech. Every utterance still in progress or queued reports done with interrupted:true. */
    void stop() {
        for (String uid : new ArrayList<>(live.keySet())) {
            Utterance u = live.remove(uid);
            if (u != null) listener.onEvent(Events.obj("type", "tts", "state", "done", "id", u.pageId, "interrupted", true));
        }
        try {
            if (primaryReady) primary.stop();
            if (teluguReady) telugu.stop();
        } catch (RuntimeException ignored) {
        }
    }

    void shutdown() {
        shutDown = true;
        pending.clear();
        main.removeCallbacksAndMessages(null);
        try {
            if (primary != null) primary.shutdown();
            if (telugu != null) telugu.shutdown();
        } catch (RuntimeException ignored) {
        }
        primary = null;
        telugu = null;
        tuned.clear();
        live.clear();
    }

    /** Splits long text at sentence ends so each piece fits the engine's limit. */
    static List<String> split(String text, int max) {
        List<String> out = new ArrayList<>();
        String rest = text;
        while (rest.length() > max) {
            int cut = -1;
            for (String end : new String[] {". ", "। ", "? ", "! ", "\n", ", ", " "}) {
                int at = rest.lastIndexOf(end, max);
                if (at > max / 3) {
                    cut = at + end.length();
                    break;
                }
            }
            if (cut <= 0) cut = max;
            out.add(rest.substring(0, cut).trim());
            rest = rest.substring(cut).trim();
        }
        if (!rest.isEmpty()) out.add(rest);
        return out;
    }

    // Called on a TTS binder thread: hop to the main thread before telling anyone.
    private final UtteranceProgressListener progress = new UtteranceProgressListener() {
        @Override
        public void onStart(String utteranceId) {
            Utterance u = live.get(base(utteranceId));
            if (u == null || u.started) return;
            u.started = true;
            JSONObject e = Events.obj("type", "tts", "state", "start", "id", u.pageId);
            if (u.fallback) Events.put(e, "fallback", true);
            main.post(() -> listener.onEvent(e));
        }

        @Override
        public void onDone(String utteranceId) {
            String uid = base(utteranceId);
            Utterance u = live.get(uid);
            if (u == null) return;
            synchronized (u) {
                if (--u.chunksLeft > 0) return;
            }
            if (live.remove(uid) == null) return;
            JSONObject e = Events.obj("type", "tts", "state", "done", "id", u.pageId);
            if (u.fallback) Events.put(e, "fallback", true);
            main.post(() -> listener.onEvent(e));
        }

        @Override
        @SuppressWarnings("deprecation")
        public void onError(String utteranceId) {
            onError(utteranceId, TextToSpeech.ERROR);
        }

        @Override
        public void onError(String utteranceId, int errorCode) {
            Utterance u = live.remove(base(utteranceId));
            if (u == null) return;
            JSONObject e = Events.obj("type", "tts", "state", "error", "id", u.pageId, "error", "engine_" + errorCode);
            main.post(() -> listener.onEvent(e));
        }

        @Override
        public void onStop(String utteranceId, boolean interrupted) {
            Utterance u = live.remove(base(utteranceId));
            if (u == null) return;
            JSONObject e = Events.obj("type", "tts", "state", "done", "id", u.pageId, "interrupted", true);
            main.post(() -> listener.onEvent(e));
        }
    };

    private static String base(String utteranceId) {
        if (utteranceId == null) return "";
        int hash = utteranceId.indexOf('#');
        return hash < 0 ? utteranceId : utteranceId.substring(0, hash);
    }
}
