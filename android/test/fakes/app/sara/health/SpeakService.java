package app.sara.health;
import java.util.*;
class SpeakService {
    static final List<String> said = new ArrayList<>();
    static void speak(android.content.Context c, String text, String lang, int usage, long delay) { said.add(text); }
    static void stopSpeaking() {}
}
