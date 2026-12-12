package app.sara.health;
import java.util.ArrayList;
import java.util.List;
/** The app is closed in these tests (current == null): nobody listens, so events wait in the queue. A test that sets current gets them in "live". */
class MainActivity {
    static final String ACTION_OPEN = "open";
    static MainActivity current;
    static final List<String> live = new ArrayList<>();
    void deliver(String json, Runnable onMissed) { live.add(json); }
}
