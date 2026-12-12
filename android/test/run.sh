# The phone's own rules (Reminders, FamilyText, Sms, Store, Events) on this laptop: the real Java files, small stand-ins for Android
# (fakes/), and a clock the test moves. No phone, no text. bash android/test/run.sh
# MissedTest: the missed-medicine text. SmsTest: the ref and the delivery report of a text from the page.
set -e
cd "$(dirname "$0")"
J="/c/Program Files/Android/Android Studio"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
mkdir -p "$T/src"
for f in Reminders FamilyText Sms Store Events SaraReceiver BootReceiver; do
  S=../app/src/main/java/app/sara/health/$f.java
  [ -f "$S" ] && sed 's/System\.currentTimeMillis()/Clock.now()/g' "$S" > "$T/src/$f.java"
done
# org.json comes with Android Studio (layoutlib); our stand-ins come first on the path.
L=$(cygpath -m "$J/plugins/design-tools/lib/layoutlib.jar"); W=$(cygpath -m "$T")
"$J/jbr/bin/javac" -nowarn -encoding UTF-8 -d "$W/out" -cp "$L" $(find fakes -name '*.java') "$W"/src/*.java MissedTest.java SmsTest.java
for t in MissedTest SmsTest; do
  "$J/jbr/bin/java" -ea -Dfile.encoding=UTF-8 -Dstdout.encoding=UTF-8 -cp "$W/out;$L" app.sara.health.$t
done
