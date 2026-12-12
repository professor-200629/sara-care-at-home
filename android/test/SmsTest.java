package app.sara.health;

import android.content.Intent;
import android.telephony.SmsManager;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

import static app.sara.health.MissedTest.*;

/** A text from the page (the emergency flow): its ref travels with it, and "delivered" only when every part is. */
public class SmsTest {
    static final String TO = "+91 98480 12345";

    static void send(String text, boolean delivery) {
        is(Sms.send(phone, TO, text, Events.obj("source", "page", "ref", "e1"), false, delivery), "queued", "send");
    }

    /** The network's delivery report for one part of the last text: its TP-Status, or null for a report without one. */
    static void report(int part, Integer status) {
        Intent i = new Intent(phone.sms.out.get(phone.sms.out.size() - 1).delivery.get(part).intent);  // Android's fill-in
        if (status != null) i.putExtra("pdu", new byte[] {(byte) (int) status}).putExtra("format", "3gpp");
        new SaraReceiver().onReceive(phone, i);
    }

    static List<JSONObject> live(String type) throws Exception {
        List<JSONObject> l = new ArrayList<>();
        for (String s : MainActivity.live) if (type.equals(new JSONObject(s).optString("type"))) l.add(new JSONObject(s));
        return l;
    }

    static void t(String name, Body b) {
        test(name, () -> {
            MainActivity.live.clear();
            b.run();
        });
    }

    public static void main(String[] a) {
        MainActivity.current = new MainActivity();  // the page is open and listening
        t("three parts: sent carries the ref; delivered only when every part is, a part reported twice counts once", () -> {
            send("x".repeat(250), true);
            is(phone.sms.out.get(0).delivery.size(), 3, "delivery reports asked for");
            network(-1);
            is(live("sms").size(), 1, "sent results");
            is(live("sms").get(0).optString("ref") + " " + live("sms").get(0).optBoolean("ok"), "e1 true", "sent result");
            report(0, 0);
            report(0, 0);
            report(1, 0x20);  // still trying
            is(live("sms-delivery").size(), 0, "delivery before every part");
            report(1, 0);
            is(live("sms-delivery").size(), 0, "delivery before the last part");
            report(2, 0);
            List<JSONObject> d = live("sms-delivery");
            is(d.size(), 1, "delivery events");
            is(d.get(0).optString("phone") + " " + d.get(0).optString("ref") + " " + d.get(0).optBoolean("ok"), "+919848012345 e1 true", "delivery");
            is(live("sms").size(), 1, "sent results after the delivery report");
        });
        t("one part failed for good: not delivered", () -> {
            send("x".repeat(150), true);
            report(0, 0);
            report(1, 0x41);
            is(live("sms-delivery").get(0).optBoolean("ok"), false, "ok");
        });
        t("the network sends no report, or one without a status: no delivery event", () -> {
            send("Help", true);
            network(-1);
            report(0, null);
            report(0, 0x01);  // done, but the network cannot confirm it arrived
            is(live("sms-delivery").size(), 0, "delivery events");
            is(live("sms").size(), 1, "sent results");
        });
        t("a text without delivery (the missed-medicine path, plain sendSms): no report asked for", () -> {
            is(Sms.send(phone, TO, "Sara: Lakshmi has not confirmed Metformin yet.", Events.obj("source", "page"), false), "queued", "send");
            is(phone.sms.out.get(0).delivery, null, "delivery reports asked for");
        });
        t("the app restarted while the text was out: one part still reports; a longer text reports only a failure", () -> {
            send("Help", true);
            restart();
            report(0, 0);
            is(live("sms-delivery").size() + " " + live("sms-delivery").get(0).optString("ref"), "1 e1", "one part");
            MainActivity.live.clear();
            send("x".repeat(250), true);
            restart();
            report(0, 0);
            is(live("sms-delivery").size(), 0, "a delivered part of three");
            report(1, 0x60);
            is(live("sms-delivery").get(0).optBoolean("ok"), false, "a failed part of three");
        });
        t("what a status means", () -> {
            is(Sms.deliveryStatus(0, "3gpp"), true, "GSM 0");
            is(Sms.deliveryStatus(0x01, "3gpp"), null, "GSM forwarded, not confirmed");
            is(Sms.deliveryStatus(0x22, "3gpp"), null, "GSM still trying");
            is(Sms.deliveryStatus(0x40, "3gpp"), false, "GSM failed");
            is(Sms.deliveryStatus(0x7F, null), false, "no format: GSM");
            is(Sms.deliveryStatus(0x02 << 16, "3gpp2"), true, "CDMA no error");
            is(Sms.deliveryStatus(0x0202 << 16, "3gpp2"), null, "CDMA still trying");
            is(Sms.deliveryStatus(0x0300 << 16, "3gpp2"), false, "CDMA failed");
            is(Sms.deliveryStatus(0xFF00 << 16, "3gpp2"), null, "CDMA unknown");
            is(Sms.delivered(null, "3gpp"), null, "no pdu");
        });
        t("sms reasons are unchanged for a failed send", () -> {
            send("Help", true);
            network(SmsManager.RESULT_ERROR_NO_SERVICE);
            is(live("sms").get(0).optString("reason") + " " + live("sms").get(0).optString("ref"), "no_service e1", "sent result");
        });
        System.out.println(passed + " passed, " + failed + " failed");
        if (failed > 0) System.exit(1);
    }
}
