package org.saracare.home;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import org.json.JSONObject;
import java.util.ArrayList;
import java.util.Set;

final class PhoneVoice {
    private final Activity activity;
    private final WebView view;
    private final TextToSpeech tts;
    private volatile boolean ttsReady;
    private SpeechRecognizer recognizer;
    private boolean foreground;
    private String pendingLang;
    private int pendingToken;

    PhoneVoice(Activity activity, WebView view) {
        this.activity = activity;
        this.view = view;
        tts = new TextToSpeech(activity, status -> ttsReady = status == TextToSpeech.SUCCESS);
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            public void onStart(String id) {}
            public void onDone(String id) { event(Integer.parseInt(id), "played", ""); }
            public void onError(String id) { event(Integer.parseInt(id), "playback-error", ""); }
        });
    }
    private void event(int token, String kind, String value) {
        activity.runOnUiThread(() -> {
            if (foreground) view.evaluateJavascript("window.saraPhoneEvent?.(" + token + "," +
                JSONObject.quote(kind) + "," + JSONObject.quote(value) + ")", null);
        });
    }
    private static String language(String value) { return "te-IN".equals(value) ? "te-IN" : "en-IN"; }

    @JavascriptInterface public boolean hasRecognizer() {
        return Build.VERSION.SDK_INT >= 31 && SpeechRecognizer.isOnDeviceRecognitionAvailable(activity);
    }
    @JavascriptInterface public void listen(int token, String language) {
        activity.runOnUiThread(() -> {
            if (!foreground) return;
            if (activity.checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                pendingLang = language(language);
                pendingToken = token;
                activity.requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, 2);
            } else start(token, language(language));
        });
    }
    void permissionResult(boolean granted) {
        if (pendingLang == null) return;
        String lang = pendingLang;
        pendingLang = null;
        if (granted && foreground) start(pendingToken, lang);
        else event(pendingToken, "denied", "");
    }
    private void start(int token, String lang) {
        cancelRecognition();
        if (Build.VERSION.SDK_INT < 31 || !hasRecognizer()) { event(token, "unavailable", ""); return; }
        try {
            SpeechRecognizer turn = SpeechRecognizer.createOnDeviceSpeechRecognizer(activity);
            recognizer = turn;
            turn.setRecognitionListener(new RecognitionListener() {
                public void onReadyForSpeech(Bundle b) { event(token, "listening", ""); }
                public void onBeginningOfSpeech() {}
                public void onEndOfSpeech() { event(token, "processing", ""); }
                public void onRmsChanged(float rms) {}
                public void onBufferReceived(byte[] data) {}
                public void onPartialResults(Bundle b) {}
                public void onEvent(int type, Bundle b) {}
                public void onError(int code) {
                    if (recognizer != turn) return;
                    cancelRecognition();
                    String kind = code == SpeechRecognizer.ERROR_NO_MATCH || code == SpeechRecognizer.ERROR_SPEECH_TIMEOUT
                        ? "silent" : code == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS ? "denied" : "unavailable";
                    event(token, kind, "");
                }
                public void onResults(Bundle data) {
                    if (recognizer != turn) return;
                    ArrayList<String> matches = data.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    cancelRecognition();
                    String result = matches == null || matches.isEmpty() ? "" : matches.get(0).trim();
                    event(token, result.isEmpty() || result.length() > 400 ? "silent" : "result", result);
                }
            });
            Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang);
            turn.startListening(intent);
        } catch (RuntimeException e) { cancelRecognition(); event(token, "unavailable", ""); }
    }
    @JavascriptInterface public void speak(int token, String lang, String text) {
        activity.runOnUiThread(() -> {
            if (!foreground) return;
            Voice selected = null;
            Set<Voice> voices = ttsReady ? tts.getVoices() : null;
            if (voices != null) for (Voice voice : voices) {
                if (voice.isNetworkConnectionRequired() || !voice.getLocale().getLanguage().equals(language(lang).substring(0,2))) continue;
                if (voice.getFeatures() != null && voice.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) continue;
                if (selected == null || voice.getQuality() > selected.getQuality()) selected = voice;
            }
            if (selected == null || text == null || text.length() > TextToSpeech.getMaxSpeechInputLength() ||
                tts.setVoice(selected) != TextToSpeech.SUCCESS ||
                tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, Integer.toString(token)) != TextToSpeech.SUCCESS)
                event(token, "playback-error", "");
        });
    }
    private void cancelRecognition() {
        SpeechRecognizer previous = recognizer;
        recognizer = null;
        if (previous != null) { previous.cancel(); previous.destroy(); }
    }
    @JavascriptInterface public void cancel() { activity.runOnUiThread(this::stop); }
    private void stop() { pendingLang = null; cancelRecognition(); tts.stop(); }
    void setForeground(boolean value) { foreground = value; if (!value) stop(); }
    void close() { setForeground(false); tts.shutdown(); }
}
