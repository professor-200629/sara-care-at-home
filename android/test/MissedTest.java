package app.sara.health;

import android.app.Notification;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.telephony.SmsManager;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** A medicine nobody confirms: two rings, then one text to the family, and one more when it is confirmed after all. */
public class MissedTest {
    static final long MIN = 60_000L, T = 1_765_420_200_000L;  // 8:00 in the morning, somewhere in December
    static Context phone;
    static int failed, passed;

    interface Body { void run() throws Exception; }

    static void test(String name, Body b) {
        phone = new Context();
        Clock.now = T - 60 * MIN;
        SpeakService.said.clear();
        Log.lines.clear();
        restart();
        try {
            b.run();
            passed++;
            System.out.println("  ok    " + name);
        } catch (Throwable e) {
            failed++;
            System.out.println("  FAIL  " + name + ": " + e.getMessage());
        }
    }

    static void is(Object got, Object want, String what) {
        if (!String.valueOf(got).equals(String.valueOf(want))) throw new AssertionError(what + ": got " + got + ", want " + want);
    }

    /** The process is gone and starts again: only what is on the disk stays. */
    static void restart() {
        try {
            for (String name : new String[] {"PENDING", "DELIVERY"}) {
                java.lang.reflect.Field f = Sms.class.getDeclaredField(name);
                f.setAccessible(true);
                ((Map<?, ?>) f.get(null)).clear();
            }
        } catch (ReflectiveOperationException e) {
            throw new RuntimeException(e);
        }
    }

    /** Time goes by: the phone wakes Sara at every moment she asked for. */
    static void until(long min) {
        long end = T + min * MIN;
        while (phone.alarms.next > 0 && phone.alarms.next <= end) {
            Clock.now = Math.max(Clock.now, phone.alarms.next);
            phone.alarms.next = 0;
            new SaraReceiver().onReceive(phone, new Intent(Reminders.ACTION_TICK));
        }
        Clock.now = Math.max(Clock.now, end);
    }

    static JSONObject tell(String what) {
        return Events.obj("name", "Ravi", "phone", "+91 90000 00002", "what", what,
                "text", "Sara: Lakshmi has not confirmed {what} yet.", "back", "Sara: Lakshmi has now confirmed {what}.");
    }

    static JSONObject med(String name, boolean tell) {
        JSONObject o = Events.obj("id", "med:" + name + ":2026-12-11:08:00", "kind", "med", "title", "Time for " + name, "body", "1 tablet",
                "spoken", "it's time for " + name, "lang", "en", "at", T, "medId", name, "time", "08:00", "date", "2026-12-11", "againMin", 10, "missedMin", 45);
        if (tell) Events.put(o, "escalate", tell(name + " (8 AM)"));
        return o;
    }

    /** The page says: this one is marked as taken, at this moment. */
    static JSONObject taken(String name, long at) {
        return Events.obj("id", "med:" + name + ":2026-12-11:08:00", "kind", "taken", "lang", "en", "at", at, "escalate", tell(name + " (8 AM)"));
    }

    static void sync(JSONObject... items) {
        JSONArray a = new JSONArray();
        for (JSONObject o : items) a.put(o);
        assert Reminders.sync(phone, a.toString());
    }

    static String key(String name) {
        return "med:" + name + ":2026-12-11:08:00@" + T;
    }

    static List<String> texts() {
        List<String> l = new ArrayList<>();
        for (SmsManager.Out o : phone.sms.out) l.add(o.text);
        return l;
    }

    /** Android's answer for the last text. */
    static void network(int code) {
        for (PendingIntent p : phone.sms.out.get(phone.sms.out.size() - 1).sent) {
            SaraReceiver r = new SaraReceiver();
            r.code = code;
            r.onReceive(phone, p.intent);
        }
    }

    static List<JSONObject> events(String type) throws Exception {
        List<JSONObject> l = new ArrayList<>();
        JSONArray a = new JSONArray(Store.drainEvents(phone));
        for (int i = 0; i < a.length(); i++) if (type.equals(a.getJSONObject(i).optString("type"))) l.add(a.getJSONObject(i));
        return l;
    }

    static String quiet() {
        for (Notification n : phone.notes.shown.values()) if ("sara_family".equals(n.channel)) return n.title + " | " + n.text;
        return "";
    }

    public static void main(String[] a) {
        test("two rings, ten minutes apart, then one text at 45 minutes, and never another one", () -> {
            sync(med("Metformin", true));
            until(-1);
            is(SpeakService.said.size(), 0, "rings before its time");
            until(1);
            is(SpeakService.said.size(), 1, "rings at its time");
            until(11);
            is(SpeakService.said.size(), 2, "rings after ten minutes");
            until(44);
            is(texts(), "[]", "texts before 45 minutes");
            until(46);
            is(texts(), "[Sara: Lakshmi has not confirmed Metformin (8 AM) yet.]", "the text");
            is(phone.sms.out.get(0).to, "+919000000002", "to");
            until(600);
            is(SpeakService.said.size(), 2, "rings in the end");
            is(texts().size(), 1, "texts in the end");
        });
        test("the phone was off after the first ring: the second ring comes first, the family gets its text 35 minutes later", () -> {
            sync(med("Metformin", true));
            until(1);
            Clock.now = T + 50 * MIN;  // switched on again
            restart();
            new BootReceiver().onReceive(phone, new Intent(Intent.ACTION_BOOT_COMPLETED));
            is(SpeakService.said.size(), 2, "rings");
            is(texts(), "[]", "texts right after the second ring");
            until(84);
            is(texts(), "[]", "texts after 34 minutes");
            until(86);
            is(texts().size(), 1, "texts");
        });
        test("the phone was off the whole time: no ring, so no text", () -> {
            sync(med("Metformin", true));
            Clock.now = T + 90 * MIN;
            new BootReceiver().onReceive(phone, new Intent(Intent.ACTION_BOOT_COMPLETED));
            until(600);
            is(SpeakService.said.size(), 0, "rings");
            is(texts(), "[]", "texts");
        });
        test("the phone was off from the second ring until the afternoon: no text about the morning", () -> {
            sync(med("Metformin", true));
            until(20);
            Clock.now = T + 300 * MIN;
            new BootReceiver().onReceive(phone, new Intent(Intent.ACTION_BOOT_COMPLETED));
            until(600);
            is(texts(), "[]", "texts");
            is(events("dose").get(0).has("to"), false, "somebody told");
        });
        test("snoozed after the text went out: it rings again, the family gets no second one", () -> {
            sync(med("Metformin", true));
            until(47);
            Reminders.snooze(phone, key("Metformin"));
            until(600);
            is(SpeakService.said.size(), 4, "rings");
            is(texts().size(), 1, "texts");
        });
        test("a long text in parts, one of them refused: not called sent", () -> {
            JSONObject m = med("Metformin", true);
            Events.put(m.optJSONObject("escalate"), "text", "Sara: Lakshmi has not confirmed {what} yet. " + "x".repeat(150));
            sync(m);
            until(46);
            List<PendingIntent> parts = phone.sms.out.get(0).sent;
            is(parts.size(), 3, "parts");
            restart();
            int[] codes = {-1, SmsManager.RESULT_ERROR_GENERIC_FAILURE, -1};
            for (int i = 0; i < 3; i++) {
                SaraReceiver r = new SaraReceiver();
                r.code = codes[i];
                r.onReceive(phone, parts.get(i).intent);
            }
            is(quiet().startsWith("Text to Ravi not sent"), true, "says it was not sent");
        });
        test("taken on the notification between the rings and the text: no text", () -> {
            sync(med("Metformin", true));
            until(20);
            Reminders.taken(phone, key("Metformin"));
            until(600);
            is(texts(), "[]", "texts");
        });
        test("taken, skipped or stopped in the app (the dose is no longer in the list): no text", () -> {
            sync(med("Metformin", true));
            until(44);
            sync();
            until(600);
            is(texts(), "[]", "texts");
        });
        test("a snooze is an answer: it rings again twice, and only then the family is told", () -> {
            sync(med("Metformin", true));
            until(12);
            Reminders.snooze(phone, key("Metformin"));
            until(23);
            is(SpeakService.said.size(), 3, "the ring after the snooze");
            until(33);
            is(SpeakService.said.size(), 4, "its second ring");
            until(66);
            is(texts(), "[]", "texts before 45 minutes after the snooze");
            until(68);
            is(texts().size(), 1, "texts");
        });
        test("a restart before, during and after: one text", () -> {
            sync(med("Metformin", true));
            for (int m : new int[] {5, 30, 45, 46, 60, 100}) {
                until(m);
                restart();
                new BootReceiver().onReceive(phone, new Intent(Intent.ACTION_BOOT_COMPLETED));
            }
            until(600);
            is(texts().size(), 1, "texts");
        });
        test("marked and taken back after the text (the dose is in the list again): no second text", () -> {
            sync(med("Metformin", true));
            until(47);
            sync();
            sync(med("Metformin", true));
            until(600);
            is(texts().size(), 1, "texts");
        });
        test("two medicines at the same time: one text with both", () -> {
            sync(med("Metformin", true), med("Amlodipine", true));
            until(600);
            is(texts(), "[Sara: Lakshmi has not confirmed Metformin (8 AM), Amlodipine (8 AM) yet.]", "texts");
        });
        test("two medicines, one of them taken: the text names only the other", () -> {
            sync(med("Metformin", true), med("Amlodipine", true));
            until(5);
            Reminders.taken(phone, key("Metformin"));
            until(600);
            is(texts(), "[Sara: Lakshmi has not confirmed Amlodipine (8 AM) yet.]", "texts");
        });
        test("switched off: two rings, no text, and the page learns what rang", () -> {
            sync(med("Metformin", false));
            until(600);
            is(SpeakService.said.size(), 2, "rings");
            is(texts(), "[]", "texts");
            List<JSONObject> e = events("dose");
            is(e.size(), 1, "events");
            is(e.get(0).optString("status"), "missed", "status");
            is(e.get(0).optJSONArray("rang"), "[" + T + "," + (T + 10 * MIN) + "]", "rang");
            is(e.get(0).has("to"), false, "somebody told");
            is(quiet(), "", "quiet notification");
        });
        test("switched off or an emergency at that moment: not made up for later", () -> {
            sync(med("Metformin", true));
            until(40);
            sync(med("Metformin", false));  // the page takes the family out of the list while an emergency runs
            until(50);
            sync(med("Metformin", true));
            until(600);
            is(texts(), "[]", "texts");
        });
        test("a list saved by the Sara of before (real emergency mode, another form): no text without the new switch", () -> {
            JSONObject old = med("Metformin", false);
            Events.put(old, "escalate", Events.obj("afterMin", 45, "text", "Sara: …", "contacts", new JSONArray().put(Events.obj("name", "Ravi", "phone", "+919000000002"))));
            old.remove("againMin");
            old.remove("missedMin");
            sync(old);
            until(600);
            is(SpeakService.said.size(), 2, "rings");
            is(texts(), "[]", "texts");
        });
        test("what the person sees: handed to the phone, then sent", () -> {
            sync(med("Metformin", true));
            until(46);
            is(quiet(), "Text for Ravi | Not confirmed yet: Metformin (8 AM). I gave a text for Ravi to the phone.", "handed");
            List<JSONObject> e = events("dose");
            is(e.get(0).optString("to") + " " + e.get(0).optString("text"), "Ravi handed", "event");
            network(-1);
            is(quiet(), "Text sent to Ravi | Not confirmed yet: Metformin (8 AM). I told Ravi with one text.", "sent");
            JSONObject s = events("doseText").get(0);
            is(s.optJSONArray("ids") + " " + s.optBoolean("back") + " " + s.optString("state"), "[\"med:Metformin:2026-12-11:08:00\"] false sent", "event");
        });
        test("the app was closed and gone while the text was on its way: the answer still finds its medicine", () -> {
            sync(med("Metformin", true));
            until(46);
            restart();
            network(SmsManager.RESULT_ERROR_NO_SERVICE);
            is(quiet(), "Text to Ravi not sent | Not confirmed yet: Metformin (8 AM). I could not tell Ravi: the phone has no signal.", "failed");
            JSONObject s = events("doseText").get(0);
            is(s.optString("state") + " " + s.optString("reason"), "failed no_service", "event");
        });
        test("no permission for texts: nothing goes out, and the person is told why", () -> {
            phone.smsAllowed = false;
            sync(med("Metformin", true));
            until(46);
            is(texts(), "[]", "texts");
            is(quiet(), "Text to Ravi not sent | Not confirmed yet: Metformin (8 AM). I could not tell Ravi: Sara is not allowed to send texts.", "failed");
        });
        test("taken after the text, on the notification: the family learns it once, a minute later", () -> {
            sync(med("Metformin", true));
            until(46);
            network(-1);
            until(50);
            Reminders.taken(phone, key("Metformin"));
            is(texts().size(), 1, "texts right after the tap");
            until(52);
            is(texts().get(1), "Sara: Lakshmi has now confirmed Metformin (8 AM).", "the second text");
            network(-1);
            is(quiet(), "Text sent to Ravi | Confirmed now: Metformin (8 AM). I told Ravi with one text.", "quiet notification");
            sync(taken("Metformin", T + 50 * MIN));
            until(600);
            is(texts().size(), 2, "texts in the end");
        });
        test("taken after the text, in the app: the same, and once", () -> {
            sync(med("Metformin", true), med("Amlodipine", true));
            until(46);
            Clock.now = T + 50 * MIN;
            sync(taken("Metformin", T + 50 * MIN), taken("Amlodipine", T + 50 * MIN + 20_000));
            until(49 + 4);
            is(texts().subList(1, texts().size()), "[Sara: Lakshmi has now confirmed Metformin (8 AM), Amlodipine (8 AM).]", "the second text");
            restart();
            sync(taken("Metformin", T + 50 * MIN), taken("Amlodipine", T + 50 * MIN + 20_000));
            until(600);
            is(texts().size(), 2, "texts in the end");
        });
        test("marked by mistake and taken back within the minute: the family is not told it is confirmed", () -> {
            sync(med("Metformin", true));
            until(50);
            sync(taken("Metformin", T + 50 * MIN));
            Clock.now += 20_000;
            sync(med("Metformin", true));
            until(600);
            is(texts().size(), 1, "texts");
        });
        test("the first text failed, or never went: no \"confirmed now\" out of the blue", () -> {
            sync(med("Metformin", true));
            until(46);
            network(SmsManager.RESULT_ERROR_GENERIC_FAILURE);
            sync(taken("Metformin", Clock.now));
            until(600);
            is(texts().size(), 1, "texts after a failed one");
            sync(taken("Amlodipine", Clock.now));
            until(700);
            is(texts().size(), 1, "texts for a medicine nobody was told about");
        });
        test("another person was chosen in between: the new one gets no \"confirmed now\" without the first text", () -> {
            sync(med("Metformin", true));
            until(50);
            JSONObject t = taken("Metformin", T + 50 * MIN);
            Events.put(t.optJSONObject("escalate"), "phone", "+919000000003");
            sync(t);
            until(600);
            is(texts().size(), 1, "texts");
        });
        test("the test build writes the text into the log and sends nothing", () -> {
            phone.testBuild = true;
            phone.smsAllowed = false;
            sync(med("Metformin", true));
            until(46);
            is(texts(), "[]", "texts");
            is(Log.lines.stream().filter(x -> x.contains("TEST BUILD, not sent")).count(), 1, "lines in the log");
            is(quiet(), "TEST: no text was sent | Not confirmed yet: Metformin (8 AM). This would be one text for Ravi.", "quiet notification");
        });
        test("a reminder of the person's own is never repeated and tells nobody; a snoozed one rings once more", () -> {
            JSONObject own = Events.obj("id", "own:1", "kind", "reminder", "title", "Drink water", "spoken", "drink water", "lang", "en", "at", T);
            sync(own);
            until(5);
            Reminders.snooze(phone, "own:1@" + T);
            until(600);
            is(SpeakService.said.size(), 2, "rings");
            is(texts(), "[]", "texts");
        });
        System.out.println(passed + " passed, " + failed + " failed");
        if (failed > 0) System.exit(1);
    }
}
