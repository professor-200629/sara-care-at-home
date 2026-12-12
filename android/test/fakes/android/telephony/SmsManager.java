package android.telephony;
import android.app.PendingIntent;
import java.util.*;
/** Nothing is ever sent: every text lands in "out". */
public class SmsManager {
    public static final int RESULT_ERROR_GENERIC_FAILURE = 1, RESULT_ERROR_RADIO_OFF = 2, RESULT_ERROR_NULL_PDU = 3, RESULT_ERROR_NO_SERVICE = 4;
    public static class Out { public String to, text; public List<PendingIntent> sent, delivery; }
    public final List<Out> out = new ArrayList<>();
    public static SmsManager getDefault() { throw new IllegalStateException(); }
    public static SmsManager getSmsManagerForSubscriptionId(int i) { throw new IllegalStateException(); }
    public SmsManager createForSubscriptionId(int i) { return this; }
    public ArrayList<String> divideMessage(String s) {
        ArrayList<String> p = new ArrayList<>();
        for (int i = 0; i < s.length(); i += 100) p.add(s.substring(i, Math.min(s.length(), i + 100)));
        return p;
    }
    public void sendTextMessage(String to, String sc, String text, PendingIntent sent, PendingIntent d) { add(to, text, List.of(sent), d == null ? null : List.of(d)); }
    public void sendMultipartTextMessage(String to, String sc, ArrayList<String> parts, ArrayList<PendingIntent> sent, ArrayList<PendingIntent> d) { add(to, String.join("", parts), sent, d); }
    private void add(String to, String text, List<PendingIntent> sent, List<PendingIntent> d) {
        Out o = new Out(); o.to = to; o.text = text; o.sent = new ArrayList<>(sent); o.delivery = d == null ? null : new ArrayList<>(d); out.add(o);
    }
}
