package app.sara.health;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.ParcelFileDescriptor;
import android.os.SystemClock;
import android.speech.RecognitionListener;
import android.speech.RecognitionSupport;
import android.speech.RecognitionSupportCallback;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.IOException;
import java.io.OutputStream;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.function.Consumer;

/**
 * One utterance of speech recognition with partial results and a microphone level. Uses the phone's own
 * recognizer; offline when the language pack is installed (Android 13+ tells us which packs are installed;
 * on older phones, or if a network error happens, an offline try is made). Main thread only.
 */
final class Stt {
    private static final String TAG = "SaraStt";
    private static final long LEVEL_EVERY_MS = 100;  // at most 10 level events a second
    private static final int NONSTOP_SILENCE_MS = 8000;
    private static final int MAX_TRIES = 6;
    private static final long QUICK_FAIL_MS = 300;
    private static final long TRY_AGAIN_MS = 80;
    private static final int RATE = 16000;
    private static final int PAST = 30;  // tenths of a second the microphone remembers

    private final Context act;
    private final Consumer<JSONObject> sink;  // null: events go to the page
    private final Handler main = new Handler(Looper.getMainLooper());
    private SpeechRecognizer rec;
    private Session session;
    private Mic mic;
    private Telugu telugu;
    private int sentence;  // the number of the sentence Telugu is hearing
    private final Set<String> offlineLangs = new HashSet<>();

    Stt(Context a) {
        this(a, null);
    }

    /** For WakeService: its events go to sink, never to the page. */
    Stt(Context a, Consumer<JSONObject> sink) {
        act = a;
        this.sink = sink;
        learnOfflineLanguages();
    }

    boolean available() {
        return SpeechRecognizer.isRecognitionAvailable(act);
    }

    /**
     * nonstop (Android 13+): the microphone stays open between sentences, each comes as a "segment", until 8 s of silence.
     * waiting (Android 13+): for her name. Sara reads the microphone herself and hands the sound to the recognizer: one session until
     * stop(), and the phone plays none of its start and stop sounds (they came every 5 to 8 s: measured on the A36, 11 Dec 2026).
     */
    void start(String lang, boolean nonstop, boolean waiting) {
        if (act.checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            emit(Events.obj("type", "stt", "state", "error", "error", "no_permission"));
            emit(Events.obj("type", "stt", "state", "end"));
            return;
        }
        if (!available()) {
            emit(Events.obj("type", "stt", "state", "error", "error", "unavailable"));
            emit(Events.obj("type", "stt", "state", "end"));
            return;
        }
        boolean silent = waiting && Build.VERSION.SDK_INT >= 33;
        // Her name is heard in English, also from a Telugu speaker (12 of 12; the Telugu recognizer wrote "కీసర"): on the phone itself, without internet.
        String tag = !silent && lang != null && lang.trim().toLowerCase(Locale.ROOT).startsWith("te") ? "te-IN" : "en-IN";
        begin(new Session(tag, offlineLangs.contains(tag.toLowerCase(Locale.ROOT)), nonstop && Build.VERSION.SDK_INT >= 33, silent));
    }

    /** An open talk (Android 13+): the same silent session, with English and Telugu side by side. Before Android 13: one sentence in `lang`. */
    void talk(String lang) {
        start(lang, false, true);
        hearBoth();
    }

    /** The session that waits for her name becomes a talk. Telugu gets its last 3 seconds too: "Hey Sara, …" comes in one breath. */
    void hearBoth() {
        if (session == null || !session.waiting || session.talk || mic == null) return;
        session.talk = true;
        sentence++;
        hearTelugu(0, "");
    }

    /** The page has taken a sentence: Telugu starts afresh, or the next one would come with the old words in front. */
    void nextSentence() {
        if (session == null || !session.talk || mic == null) return;
        sentence++;
        hearTelugu(mic.now(), "");
    }

    private void hearTelugu(long from, String before) {
        if (telugu != null) telugu.close();
        telugu = new Telugu(from, before);
        telugu.open();
    }

    void stop() {
        if (session != null && session.waiting) cancel();  // nothing said there is for Sara: no last result to wait for
        else if (rec != null && session != null) rec.stopListening();
    }

    /** Ends listening without waiting for a result (the app went to the background). */
    void cancel() {
        if (session == null) return;
        session.ended = true;
        session = null;
        destroyRecognizer();
        emit(Events.obj("type", "stt", "state", "error", "error", "interrupted"));
        emit(Events.obj("type", "stt", "state", "end"));
    }

    void destroy() {
        destroyRecognizer();
        session = null;
    }

    private void begin(Session s) {
        destroyRecognizer();  // a fresh recognizer per utterance avoids "recognizer busy" after errors
        rec = SpeechRecognizer.createSpeechRecognizer(act);
        s.startedAt = SystemClock.uptimeMillis();
        session = s;
        rec.setRecognitionListener(new Listener(s));
        Intent i = ask(s.tag, s.waiting ? 3 : 1);
        if (s.offline) i.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true);
        if (s.nonstop) {
            i.putExtra(RecognizerIntent.EXTRA_SEGMENTED_SESSION, RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS)
                    .putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, NONSTOP_SILENCE_MS);
        }
        if (s.waiting) {
            try {
                ParcelFileDescriptor[] pipe = ParcelFileDescriptor.createPipe();
                from(i, pipe[0]).putExtra(RecognizerIntent.EXTRA_SEGMENTED_SESSION, RecognizerIntent.EXTRA_AUDIO_SOURCE);
                mic = new Mic(s, pipe[0], pipe[1]);
                mic.start();
            } catch (IOException e) {
                Log.w(TAG, "no pipe for the microphone: " + e.getMessage());  // then the phone's own microphone session, with its sounds
            }
        }
        rec.startListening(i);
        if (s.talk && mic != null) hearTelugu(mic.now(), "");
    }

    private Intent ask(String tag, int results) {
        return new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE, tag)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, tag)
                .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
                .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, results)
                .putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, act.getPackageName());
    }

    private static Intent from(Intent i, ParcelFileDescriptor sound) {
        return i.putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE, sound)
                .putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE_CHANNEL_COUNT, 1)
                .putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE_ENCODING, AudioFormat.ENCODING_PCM_16BIT)
                .putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE_SAMPLING_RATE, RATE);
    }

    /** Reads the microphone and writes it into the pipe the recognizer listens to, until end(). */
    private final class Mic extends Thread {
        private final Session s;
        private final ParcelFileDescriptor in;
        private final ParcelFileDescriptor out;
        private volatile boolean on = true;
        private final ArrayDeque<byte[]> past = new ArrayDeque<>();
        private long count;  // tenths of a second read so far
        private Feed also;
        private int still;  // tenths of a second of pure silence in a row
        private boolean muted;

        Mic(Session s, ParcelFileDescriptor in, ParcelFileDescriptor out) {
            super("sara-mic");
            this.s = s;
            this.in = in;
            this.out = out;
        }

        /** Our copy of the recognizer's end: kept until it has its own, or a closed recognizer would leave this thread writing forever. */
        void given() {
            try {
                in.close();
            } catch (IOException ignored) {
            }
        }

        void end() {
            on = false;
            given();
        }

        synchronized long now() {
            return count;
        }

        /** One more recognizer gets the sound, from that moment on (as far as it is still remembered). */
        synchronized void feed(Feed f, long from) {
            long at = count - past.size();
            for (byte[] b : past) if (at++ >= from) f.sound.offer(b);
            also = f;
        }

        private synchronized void keep(byte[] b) {
            count++;
            past.add(b);
            if (past.size() > PAST) past.remove();
            if (also != null) also.sound.offer(b);
        }

        /**
         * A real microphone always hears a little noise. A whole second of zeros means the phone silences Sara: its microphone switch is off,
         * or a call or another app has the microphone. The page must not show a listening microphone then.
         */
        private void silenced(byte[] b, int n) {
            boolean zero = true;
            for (int i = 0; i < n && zero; i++) zero = b[i] == 0;
            still = zero ? still + 1 : 0;
            if ((still >= 10) == muted) return;
            muted = !muted;
            boolean m = muted;
            main.post(() -> {
                if (session == s) emit(Events.obj("type", "stt", "state", "muted", "muted", m));
            });
        }

        @Override
        public void run() {
            AudioRecord r = null;
            boolean broken = false;
            try (OutputStream o = new ParcelFileDescriptor.AutoCloseOutputStream(out)) {
                int min = AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
                r = new AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION, RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, Math.max(min, RATE));
                r.startRecording();
                byte[] buf = new byte[RATE / 5];  // a tenth of a second
                while (on) {
                    int n = r.read(buf, 0, buf.length);
                    if (n <= 0) {
                        broken = true;
                        break;
                    }
                    keep(Arrays.copyOf(buf, n));
                    o.write(buf, 0, n);
                    silenced(buf, n);
                }
            } catch (IOException e) {
                // The recognizer closed its end: it reports why by itself.
            } catch (RuntimeException e) {
                broken = true;
            } finally {
                if (r != null) r.release();
            }
            if (broken && on) main.post(() -> {
                if (session != s) return;
                s.ended = true;
                session = null;
                destroyRecognizer();
                emit(Events.obj("type", "stt", "state", "error", "error", "audio"));
                emit(Events.obj("type", "stt", "state", "end"));
            });
        }
    }

    /** The way of the sound to a second recognizer. Its own thread: one that stalls (bad internet) must not hold English back. */
    private static final class Feed extends Thread {
        final BlockingQueue<byte[]> sound = new LinkedBlockingQueue<>(100);
        private final ParcelFileDescriptor in;
        private final ParcelFileDescriptor out;

        Feed(ParcelFileDescriptor in, ParcelFileDescriptor out) {
            super("sara-feed");
            this.in = in;
            this.out = out;
        }

        void given() {
            try {
                in.close();
            } catch (IOException ignored) {
            }
        }

        void end() {
            given();
            sound.clear();
            interrupt();
        }

        @Override
        public void run() {
            try (OutputStream o = new ParcelFileDescriptor.AutoCloseOutputStream(out)) {
                while (!isInterrupted()) o.write(sound.take());
            } catch (IOException | InterruptedException e) {
                // closed
            }
        }
    }

    /**
     * Telugu, beside English. This recognizer needs the internet. In a session like this it never gives a result, only words so far: sure
     * ones, and unsure ones beside them in UNSTABLE_TEXT, which it sometimes takes back in the end (then unsure words are better than none).
     * The last of a sentence has "final_result" (A36, 12 Dec 2026; Android does not describe it). The page puts the two together (voice/hear.ts).
     */
    private final class Telugu implements RecognitionListener {
        private final long from;
        private String before;  // the part of the sentence that is complete, also from before the recognizer had to be opened again
        private final SpeechRecognizer r = SpeechRecognizer.createSpeechRecognizer(act);
        private final long openedAt = SystemClock.uptimeMillis();
        private Feed feed;
        private String last = "";

        Telugu(long from, String before) {
            this.from = from;
            this.before = before;
        }

        void open() {
            try {
                ParcelFileDescriptor[] pipe = ParcelFileDescriptor.createPipe();
                feed = new Feed(pipe[0], pipe[1]);
                feed.start();
                mic.feed(feed, from);
                r.setRecognitionListener(this);
                r.startListening(from(ask("te-IN", 1), pipe[0]));
            } catch (IOException e) {
                Log.w(TAG, "no pipe for Telugu: " + e.getMessage());
            }
        }

        void close() {
            if (feed != null) feed.end();
            try {
                r.cancel();
                r.destroy();
            } catch (RuntimeException ignored) {
            }
        }

        private void heard(Bundle b) {
            if (telugu != this) return;
            boolean done = b.getBoolean("final_result");
            ArrayList<String> unsure = b.getStringArrayList("android.speech.extra.UNSTABLE_TEXT");
            String text = (first(b) + (unsure == null || unsure.isEmpty() ? "" : unsure.get(0))).trim();
            if (!text.isEmpty()) last = text;
            else if (!done) return;
            text = (before + " " + last).trim();
            emit(Events.obj("type", "stt", "state", "partial", "text", text, "lang", "te", "n", sentence, "done", done));
            if (!done) return;
            before = text;
            last = "";
        }

        private void again(long wait) {
            if (telugu != this) return;
            Session s = session;
            long since = last.isEmpty() ? from : mic.now();
            main.postDelayed(() -> {
                if (telugu == this && session == s && mic != null) hearTelugu(since, (before + " " + last).trim());
            }, wait);
        }

        @Override
        public void onReadyForSpeech(Bundle params) {
            feed.given();
        }

        @Override
        public void onPartialResults(Bundle partial) {
            heard(partial);
        }

        @Override
        public void onResults(Bundle results) {
            heard(results);
            again(0);
        }

        @Override
        public void onError(int error) {
            if (telugu != this) return;
            String name = errorName(error);
            boolean deaf = "network".equals(name) || "language_unavailable".equals(name);
            Log.i(TAG, "Telugu: " + error + " " + name);
            if (deaf) emit(Events.obj("type", "stt", "state", "deaf", "lang", "te"));
            again(deaf ? 5000 : SystemClock.uptimeMillis() - openedAt < 1000 ? 2000 : 200);  // never in a tight loop
        }

        @Override
        public void onBeginningOfSpeech() {}

        @Override
        public void onRmsChanged(float rmsdB) {}

        @Override
        public void onBufferReceived(byte[] buffer) {}

        @Override
        public void onEndOfSpeech() {}

        @Override
        public void onEvent(int eventType, Bundle params) {}
    }

    private void destroyRecognizer() {
        if (telugu != null) {
            Telugu t = telugu;
            telugu = null;
            t.close();
        }
        if (mic != null) {
            mic.end();
            mic = null;
        }
        if (rec != null) {
            try {
                rec.cancel();
                rec.destroy();
            } catch (RuntimeException ignored) {
            }
            rec = null;
        }
    }

    /** Android 13+: ask the recognizer which languages it can do offline right now. */
    private void learnOfflineLanguages() {
        if (Build.VERSION.SDK_INT < 33 || !available()) return;
        try {
            SpeechRecognizer probe = SpeechRecognizer.createSpeechRecognizer(act);
            Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                    .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            probe.checkRecognitionSupport(i, act.getMainExecutor(), new RecognitionSupportCallback() {
                @Override
                public void onSupportResult(RecognitionSupport support) {
                    for (String l : support.getInstalledOnDeviceLanguages()) offlineLangs.add(l.toLowerCase(Locale.ROOT));
                    Log.i(TAG, "offline speech: installed " + support.getInstalledOnDeviceLanguages() + ", can be downloaded " + support.getSupportedOnDeviceLanguages());
                    probe.destroy();
                }

                @Override
                public void onError(int error) {
                    probe.destroy();
                }
            });
        } catch (RuntimeException e) {
            Log.w(TAG, "could not check offline languages: " + e.getClass().getSimpleName());
        }
    }

    private void emit(JSONObject e) {
        if (sink != null) sink.accept(e);
        else Events.emit(act, e);
    }

    private static final class Session {
        final String tag;
        final boolean offline;
        final boolean nonstop;
        final boolean waiting;
        boolean talk;  // Telugu is heard beside it
        boolean retried;
        boolean ended;
        boolean ready;
        int tries;
        long startedAt;
        long lastLevelAt;

        Session(String tag, boolean offline, boolean nonstop, boolean waiting) {
            this.tag = tag;
            this.offline = offline;
            this.nonstop = nonstop;
            this.waiting = waiting;
        }
    }

    private final class Listener implements RecognitionListener {
        private final Session s;

        Listener(Session s) {
            this.s = s;
        }

        private boolean current() {
            return session == s && !s.ended;
        }

        @Override
        public void onReadyForSpeech(Bundle params) {
            if (!current()) return;
            s.ready = true;
            if (mic != null) mic.given();
            emit(Events.obj("type", "stt", "state", "ready", "lang", s.tag, "offline", s.offline, "silent", mic != null));
        }

        @Override
        public void onBeginningOfSpeech() {}

        @Override
        public void onRmsChanged(float rmsdB) {
            if (!current()) return;
            long now = System.currentTimeMillis();
            if (now - s.lastLevelAt < LEVEL_EVERY_MS) return;
            s.lastLevelAt = now;
            // Recognizers report roughly -2 dB (silence) to 10 dB (loud speech).
            double level = Math.max(0, Math.min(1, (rmsdB + 2.0) / 12.0));
            emit(Events.obj("type", "stt", "state", "level", "level", Math.round(level * 100) / 100.0));
        }

        @Override
        public void onBufferReceived(byte[] buffer) {}

        @Override
        public void onEndOfSpeech() {}

        @Override
        public void onPartialResults(Bundle partial) {
            if (!current()) return;
            String text = first(partial);
            if (!text.isEmpty()) emit(mark(Events.obj("type", "stt", "state", "partial", "text", text)));
        }

        @Override
        public void onEvent(int eventType, Bundle params) {}

        @Override
        public void onResults(Bundle results) {
            if (!current()) return;
            String text = first(results);
            if (text.isEmpty()) emit(Events.obj("type", "stt", "state", "error", "error", "no_match"));
            else emit(Events.obj("type", "stt", "state", "final", "text", text));
            finish();
        }

        @Override
        public void onSegmentResults(Bundle segment) {
            String text = first(segment);
            // Waiting: an empty one counts too, her name may have been heard on the way and the page is waiting for the end of the sentence.
            if (!current() || (!s.waiting && text.isEmpty())) return;
            ArrayList<String> all = segment.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
            emit(mark(Events.obj("type", "stt", "state", "segment", "text", text, "others", new JSONArray(all == null || !s.talk ? new ArrayList<>() : all))));
        }

        @Override
        public void onEndOfSegmentedSession() {
            if (!current()) return;
            emit(Events.obj("type", "stt", "state", "error", "error", "silence"));
            finish();
        }

        @Override
        public void onError(int error) {
            if (!current()) return;
            String name = errorName(error);
            if (!"no_match".equals(name) && !"silence".equals(name)) Log.w(TAG, "recognizer error " + error + " " + name + (s.ready ? "" : ", not ready yet, try " + s.tries));
            // The phone's speech service needs a moment after a running recognizer was closed (Sara was waiting for her name when
            // the person tapped the microphone). Until then a new one fails within 30 ms, with "server disconnected" or "client".
            if (!s.ready && s.tries < MAX_TRIES && SystemClock.uptimeMillis() - s.startedAt < QUICK_FAIL_MS
                    && !"no_permission".equals(name) && !"language_unavailable".equals(name)) {
                Session again = new Session(s.tag, s.offline, s.nonstop, s.waiting);
                again.retried = s.retried;
                again.talk = s.talk;
                again.tries = s.tries + 1;
                s.ended = true;
                session = again;
                main.postDelayed(() -> {
                    if (session == again) begin(again);
                }, TRY_AGAIN_MS);
                return;
            }
            if ("network".equals(name) && !s.offline && !s.retried) {
                // No internet: try once more with the offline recognizer, in case the language pack is there.
                Session again = new Session(s.tag, true, s.nonstop, s.waiting);
                again.retried = true;
                again.talk = s.talk;
                s.ended = true;
                session = again;  // so a stop() in between still applies to this utterance
                main.post(() -> {
                    if (session == again) begin(again);
                });
                return;
            }
            emit(Events.obj("type", "stt", "state", "error", "error", name));
            finish();
        }

        /** In a talk every word comes with its language. */
        private JSONObject mark(JSONObject e) {
            return s.talk ? Events.put(e, "lang", "en") : e;
        }

        private void finish() {
            s.ended = true;
            emit(Events.obj("type", "stt", "state", "end"));
            if (session == s) {
                session = null;
                destroyRecognizer();
            }
        }
    }

    private static String first(Bundle b) {
        ArrayList<String> r = b == null ? null : b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        return r == null || r.isEmpty() || r.get(0) == null ? "" : r.get(0).trim();
    }

    static String errorName(int error) {
        switch (error) {
            case SpeechRecognizer.ERROR_NO_MATCH: return "no_match";
            case SpeechRecognizer.ERROR_SPEECH_TIMEOUT: return "silence";
            case SpeechRecognizer.ERROR_NETWORK:
            case SpeechRecognizer.ERROR_NETWORK_TIMEOUT:
            case SpeechRecognizer.ERROR_SERVER:
            case 11: // ERROR_SERVER_DISCONNECTED (API 31)
                return "network";
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS: return "no_permission";
            case SpeechRecognizer.ERROR_AUDIO: return "audio";
            case SpeechRecognizer.ERROR_RECOGNIZER_BUSY:
            case 10: // ERROR_TOO_MANY_REQUESTS (API 31)
                return "busy";
            case SpeechRecognizer.ERROR_CLIENT: return "client";
            case 12: // ERROR_LANGUAGE_NOT_SUPPORTED (API 31)
            case 13: // ERROR_LANGUAGE_UNAVAILABLE (API 31)
                return "language_unavailable";
            default: return "other_" + error;
        }
    }
}
