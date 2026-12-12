package android.util;
import java.util.*;
public class Log {
    public static final List<String> lines = new ArrayList<>();
    public static int i(String t, String m) { return lines.add(m) ? 0 : 1; }
    public static int w(String t, String m) { return lines.add(m) ? 0 : 1; }
}
