package app.sara.health;

import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

/** Did the person say yes or no? For "did you take your medicine?" (RingActivity). English, Telugu and Telugu in Latin letters. */
final class YesNo {
    private YesNo() {
    }

    // "no" is checked first: "not taken" and "తీసుకోలేదు" hold the words for yes.
    private static final Pattern NO = Pattern.compile(
            "\\b(no|nope|nah|not yet|not taken|didn't|did not|haven't|have not|forgot|nahi|nahin|ledu|ledhu|inka ledu)\\b"
            + "|లేదు|లేదండి|వేసుకోలేదు|తీసుకోలేదు|మర్చిపోయాను");
    private static final Pattern YES = Pattern.compile(
            "\\b(yes|yeah|yep|yup|ya|haan|han|done|taken|took|already|avunu|vesukunnanu)\\b"
            + "|అవును|అవునండి|వేసుకున్నాను|వేసుకున్నా|తీసుకున్నాను|తీసుకున్నా|^హా$|^ఆ$");

    /** 1 yes, -1 no, 0 not clear.  */
    static int answer(List<String> said) {
        if (said == null) return 0;
        for (String s : said) {
            String t = s == null ? "" : s.toLowerCase(Locale.ROOT).replaceAll("[.,!?।]", " ").replaceAll("\\s+", " ").trim();
            if (t.isEmpty()) continue;
            if (NO.matcher(t).find()) return -1;
            if (YES.matcher(t).find()) return 1;
        }
        return 0;
    }
}
