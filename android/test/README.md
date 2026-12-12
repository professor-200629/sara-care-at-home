# Tests for the missed-medicine text

**On the laptop** (no phone, no text): `bash android/test/run.sh`. It compiles the real Reminders, FamilyText, Sms, Store and receivers
with small stand-ins for Android and a clock that can be moved.

**On a phone, without sending anything:** the app "Sara TEST" (`app.sara.health.logtexts`) beside the real Sara, with its own data.
It writes every text into the log, and has no right to send texts or to call (`app/src/logtexts/AndroidManifest.xml`).

    cd android
    JAVA_HOME="C:/Program Files/Android/Android Studio/jbr" <gradle 9.3.1>/bin/gradle --offline --no-daemon assembleLogtexts
    adb install -r app/build/outputs/apk/logtexts/app-logtexts.apk
    adb logcat -s SaraSms SaraFamily SaraReminders      # "TEST BUILD, not sent. To …"
    adb uninstall app.sara.health.logtexts              # afterwards

`build-apk.ps1` builds only the real app.
