# Sara Android shell

A thin Java shell (`android/`) around the web app in `app/`. It shows the bundled web build in a full-screen WebView
and gives the page `window.SaraNative` (the contract is [NATIVE_BRIDGE.md](NATIVE_BRIDGE.md)). Plain Java, framework
APIs only, no AndroidX, no dependencies. Package `app.sara.health`, label "Sara", minSdk 26, targetSdk 35,
compileSdk 36, version 0.1.0 (1).

## Build and install

```powershell
# From the project root. Builds the web app, bundles it, builds the APK, installs on a USB phone.
powershell -ExecutionPolicy Bypass -File .\android\build-apk.ps1

# While the web app is unfinished: bundle the shell test page instead (no npm build at all).
powershell -ExecutionPolicy Bypass -File .\android\build-apk.ps1 -WebDir android\test-page
```

| Switch | Effect |
|---|---|
| `-WebDir <folder>` | Bundle that folder (must contain `index.html`); `npm run build` is skipped. |
| `-SkipWeb` | Do not run `npm run build`; bundle the existing `app\dist`. |
| `-Online` | Let Gradle download (default is `--offline`, from the laptop's cache). |
| `-NoInstall` | Build only. |
| `-Launch` | Open the app after installing. |

Steps: (1) `npm run build` in `app\` — if it fails or `app\dist\index.html` is missing the script stops and says
so; (2) copy into `android\app\src\main\assets\web` (git-ignored); (3) `gradle --offline --no-daemon assembleDebug`
with the cached Gradle 9.3.1 (`%USERPROFILE%\.gradle\wrapper\dists\gradle-9.3.1-bin`), Java from
`C:\Program Files\Android\Android Studio\jbr`, SDK from `ANDROID_HOME` or `%LOCALAPPDATA%\Android\Sdk`;
(4) `adb install -r` on every phone listed as `device` (an `unauthorized` phone gets a hint: tap Allow on it).
Runs in Windows PowerShell 5.1. The APK is `android\app\build\outputs\apk\debug\app-debug.apk`.

The Gradle setup copies AuraHealth's: AGP 9.1.0, and the root `build.gradle` swaps the Kotlin Gradle plugin 2.2.10
that AGP asks for with the cached 2.2.21, so no download is needed. Lint also runs offline:
`gradle --offline --no-daemon lintDebug` (0 errors; the only warning left is targetSdk 35, fixed by the contract).

## How the page is served

- `https://appassets.sara/` maps to `assets/web/` in `shouldInterceptRequest` (not `file://`); the start URL is
  `https://appassets.sara/index.html`. A path without a file extension gets `index.html` (client-side routes); a
  missing file is a 404. Responses carry `Cache-Control: no-cache`. Service-worker requests are served the same
  way, but **the web app should not register a service worker in the shell** (`window.SaraNative` present): it
  could keep serving old files after an APK update.
- Only Sara's own origin loads in the WebView. Other links open outside (browser, Maps, WhatsApp); `tel:` links
  only open the dialer. Third-party iframes are blocked where WebView lets the shell see them — the bridge is
  visible to every frame, so never embed third-party frames. Calls, texts, `getAiKey`, `setAiKey`,
  `saveBackup`/`loadBackup` refuse to work if the main page is not `https://appassets.sara`.
- JavaScript and DOM storage on, media plays without a gesture, mixed content blocked, file access off, text zoom
  follows the phone's font size up to 130 %. WebView debugging (CDP) is on in debug builds only.
- `navigator.onLine` follows the phone's network. If the WebView renderer crashes, the screen restarts instead of
  the app crashing.

## Edge to edge and bar colours (choice: the WebView is padded)

The window is drawn edge to edge, and the shell **pads the WebView** by the status bar, navigation bar, display
cutout and on-screen keyboard. The page never sits under a bar, so it needs no `--sat`/`--sab` or
`env(safe-area-inset-*)`: they are effectively 0. Behind the status bar and the navigation bar are two plain views
that take the colours from `setBarColors(statusHex, navHex, lightIcons)`:

- `statusHex`, `navHex`: `#RGB`, `#RRGGBB` or `#AARRGGBB` (an unreadable value leaves that bar as it was).
- `lightIcons: true` = **white** bar icons, for a dark page (the voice screen). `false` = dark icons, for the warm
  light dashboard. Start state: both bars `#F5F3EE`, dark icons (same as the splash background).
- With the keyboard up, the page ends at the top of the keyboard (the page is resized, not slid up).

## Implementation notes (the contract, plus what the contract leaves open)

**Events.** Delivered on the UI thread with `window.saraNativeEvent(json)` when the page has defined it. Events of
type `dose`, `sms`, `call` and `open` go to a persisted queue (newest 300 kept) when no page is listening, and
`drainEvents()` returns them oldest first and empties the queue. Other events (tts, stt, location, permissions,
reminder) are live only. The page should define `saraNativeEvent` first, then call `drainEvents()` at start and when
`visibilitychange` makes it visible again. Times in events (`at`) are epoch milliseconds.

**Extra fields and events** (harmless to ignore): `{type:"tts",state:"ready",en,te}` once the voices are known;
`{type:"stt",state:"ready",lang,offline}`; `{type:"call",phone,state:"offhook"}` when the call connects/dials;
`dose` and `sms` events carry the reminder `id` (and sms events `source:"escalation"|"page"`); `missed` dose events
carry `escalated` (texts handed to Android); a location from the last-known fallback has `stale:true`;
`speak` `done` after `stopSpeaking`/a new `speak` has `interrupted:true`; a `reminder` repeat has `again:true`.

**Argument counts.** Java bridge methods are matched by argument count, so these also accept fewer arguments:
`speak(text[, lang[, id[, rate]]])`, `startListening([lang])`, `placeCall(phone[, speaker])`,
`speakIntoCall(text[, lang])`. `undefined`/`null` strings are treated as empty.

**Speech out.** Default TTS engine; `en` → en-IN, `te` → te-IN. If the default engine has no Telugu (Samsung's own
engine) and Google's engine is installed, Telugu is spoken by Google's engine. Otherwise any English voice is used and
the events say `fallback:true`; with no voice at all: `{state:"error",error:"no_voice"}`. Long text is split at
sentence ends. `ttsLanguages()` reports voices that are installed (offline), not network-only voices, plus
`ready` (the engines have loaded; called in the first moments after start it waits up to 1.5 s for them). The page's
speech plays on the media volume; `startListening` stops speech first so Sara never hears herself.

**Speech in.** The phone's own recognizer, one utterance, partial results, level events normalised 0..1 (from
about -2..10 dB) at most 10 per second. On Android 13+ the shell asks the recognizer which languages are installed
on the device and sets `EXTRA_PREFER_OFFLINE` for those; on a network error it retries once offline before
reporting `network`. Error names: `no_match`, `silence`, `network`, `no_permission`, `audio`, `busy`, `client`,
`language_unavailable`, `unavailable` (no recognizer), `interrupted` (the app went to the background — the
microphone is never kept open behind another app), `other_<code>`. Every session ends with `{state:"end"}`.

**Reminders** (`syncReminders`). Each item needs `id` and `at`. `at` is epoch ms. State is kept per **id + at**, so reusing an id on another day
is a new reminder. One exact alarm (`setExactAndAllowWhileIdle`) is kept for the next due moment.

- At `at`: high-priority notification (`sara_meds` for `kind:"med"`, `sara_general` otherwise) and `spoken` is read
  aloud in `lang`, even with the app closed (a few seconds of foreground service "Reading your reminder aloud"),
  plus a live `{type:"reminder",...}` event. A reminder whose time passed more than 60 min ago (phone was off) is not
  rung late.
- `med` only: Taken / Snooze 10 min buttons (Telugu labels when `lang` is `te`). Not Taken → notified and read once more 10 min after it rang. Snooze → again 10 min after the tap
  (replaces the automatic repeat; can be snoozed again). Taken → notification removed, speech stopped.
- `med` still not Taken `escalate.afterMin` after it rang (no `escalate`: 60 min) → `{type:"dose",status:"missed"}`; if
  `escalate` is set, `escalate.text` is texted unchanged to each contact (at most 5), each with its own `sms` event.
  It is recorded as missed **before** any text is sent, so a crash can never send it twice.
- **Leaving an occurrence out of a later `syncReminders` finishes it**: its notification, repeat and escalation are
  cancelled. This is how the app says "taken in the app" or "deleted". So the web app must keep sending an occurrence
  that has rung but is not yet Taken (with its original `at`) until it is Taken or past its escalation time —
  otherwise its escalation is silently cancelled. Sending `[]` clears everything.
- Notification tap → app opens and `{type:"open",route,id,kind,medId,time,date}` is delivered (or queued). `route` is
  `meds` / `appointments` / `nutrition` / `checkin` / `home` by kind.
- After a restart, an app update, a clock/time-zone change or the exact-alarm permission being granted, the alarm is
  set again from the last payload.
- Sound: `sara_meds` plays the phone's short notification chime **on the alarm stream** (heard even with the ringer
  on silent) and vibrates; the reminder is read aloud 1.5 s later, also on the alarm stream. A long alarm tune would
  drown out the spoken reminder. Android does not let an app change a channel's sound after it is created; to change
  it, use a new channel id. `sara_general` uses the default notification sound and the reminder is read on the
  notification stream (silent mode silences it).

**Calls.** `dialEmergency(n)` opens the dialer with `n` (112 if empty) and returns `"ok"` (or `"error"` if no dialer
could open); it never calls.
`placeCall(phone, speaker)` uses `ACTION_CALL` with Telecom's start-with-speakerphone flag, and switches the speaker
on again when the call goes off-hook. The call is followed with the phone-state callback (or, without
`READ_PHONE_STATE`, the audio mode), and when it ends `{type:"call",phone,state:"ended",answered,durationSec,at}` is
sent: `answered` is call-log duration > 0 (needs `READ_CALL_LOG`, else `null`); `durationSec` is the call-log
duration, or without the call log the time from off-hook to hang-up (includes ringing). A call that never goes
off-hook within 60 s reports `answered:false, durationSec:0`. `speakIntoCall` turns the speaker on, raises the
call volume to maximum while it speaks (put back afterwards) and speaks with voice-call audio. Events as `speak`
with `id:"call"`.

**SMS.** `sendSms` returns `"queued"`, `"no_permission"` or `"error"`; long texts go as multipart; one `sms` event per
text when all parts are reported (`ok:false` with `reason` such as `no_service`, `radio_off`, `generic_failure`).
"ok" means the network accepted it, not that it was delivered. Uses the default SMS SIM.

**Location.** GPS + network (+ fused on Android 12+) for up to 20 s; stops early at 20 m accuracy; otherwise the most
accurate fix, else the newest last-known location (`stale:true`). Errors: `no_permission`, `off`, `unavailable`.

**Storage.** `files/ai_key.txt` (trimmed, UTF-8 BOM stripped; `setAiKey("")` deletes it; a key must be 16–400
characters of `A-Z a-z 0-9 . _ -`). `files/backup.json` must be a JSON object or array (≤ 20 MB). Both are written
atomically. Android backup and phone-to-phone transfer are switched off for the whole app, so neither leaves the
phone.

**File chooser.** `<input type=file accept="image/*">` offers the camera and the gallery (no CAMERA permission: the camera app needs none unless
the app declares it). The camera writes into a new MediaStore entry in `Pictures/Sara` (no FileProvider); if
the person picks from the gallery instead, the empty entry is deleted; a used photo is deleted once the page has
read it (on the next pick, or when the app closes), so it never stays in the Gallery. `capture` goes straight to the camera.
**Note:** photos taken this way stay in the phone's gallery (Pictures/Sara).

**Microphone in the page.** `getUserMedia` / WebView permission requests from Sara's origin get
`RESOURCE_AUDIO_CAPTURE` when the app holds `RECORD_AUDIO`; if it does not, the system permission dialog is shown
first. Video capture is not granted.

**Back key.** Calls `window.saraBack()`; `true` means the page handled it, anything else sends the app to the
background (the page keeps its state).

## Permissions and what each is for

| Bridge name | Android permission | Why |
|---|---|---|
| `mic` | RECORD_AUDIO | Speech recognition and `getUserMedia`. |
| `notifications` | POST_NOTIFICATIONS (Android 13+) | Reminder notifications. Without it reminders are still read aloud. |
| `calls` | CALL_PHONE, READ_PHONE_STATE (one "Phone" dialog) | Ring a trusted contact directly; know when the call ends; pick the first SIM when a dual-SIM phone is on "Ask every time". |
| `callLog` | READ_CALL_LOG | Whether that call was answered (duration > 0). |
| `sms` | SEND_SMS | Texts to trusted contacts, missed-dose escalation. |
| `location` | ACCESS_FINE/COARSE_LOCATION | Location for an emergency text. |
| `exactAlarm` | USE_EXACT_ALARM (SCHEDULE_EXACT_ALARM ≤ Android 12L) | Reminders on the minute. Granted at install. |
| `battery` | REQUEST_IGNORE_BATTERY_OPTIMIZATIONS | `openSettings("battery")` asks to be left out of battery optimisation so reminders are not delayed. |
| — | INTERNET, ACCESS_NETWORK_STATE | The AI service; `navigator.onLine`. |
| — | MODIFY_AUDIO_SETTINGS | Speakerphone and call volume for `placeCall`/`speakIntoCall`. |
| — | FOREGROUND_SERVICE, FOREGROUND_SERVICE_MEDIA_PLAYBACK, WAKE_LOCK | Reading a reminder aloud with the app closed. |
| — | RECEIVE_BOOT_COMPLETED | Re-arm reminders after a restart. |
| — | VIBRATE | `vibrate(ms)`, reminder vibration. |
| — | WRITE_EXTERNAL_STORAGE (≤ Android 9 only) | Camera photo via MediaStore on old phones. |

`requestPermissions(["mic",...])` shows the system dialogs for the ones not yet granted and then sends
`{type:"permissions",...}` (the same shape as `permissions()`); `exactAlarm` and `battery` are settings pages
(`openSettings("exact_alarm" | "battery")`). `openSettings` also takes `"app"` and `"notifications"`.

## Testing on the phone over CDP

1. `adb devices` must show the phone as `device` (if `unauthorized`, Balu taps Allow on the phone).
2. Build and install: `.\android\build-apk.ps1 -WebDir android\test-page -Launch` (or the real web app).
3. Find the WebView and forward its DevTools socket:
   ```powershell
   $adb = "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe"
   $pid_ = (& $adb shell pidof app.sara.health).Trim()
   & $adb forward tcp:9333 localabstract:webview_devtools_remote_$pid_
   curl.exe http://127.0.0.1:9333/json      # the page target and its webSocketDebuggerUrl
   ```
4. Drive it with any CDP client (Chrome `chrome://inspect`, or a few lines of Node 22+ using the built-in
   `WebSocket` and `Runtime.evaluate` with `awaitPromise:true, returnByValue:true`). Example expressions:
   `location.href`, `SaraNative.isNative()`, `SaraNative.permissions()`, `SaraNative.ttsLanguages()`,
   `SaraNative.speak('Hello, I am Sara.','en','t1',1)`, then read `window.__events` (the test page records every
   event there).
5. Screenshots: `adb exec-out screencap -p > shot.png`. Logs: `adb logcat -s Sara SaraReminders SaraSpeak SaraTts SaraStt SaraSms SaraCalls`.

**The test page** (`android/test-page/index.html`) has a button for every bridge method and prints every event.
The call / SMS / escalation buttons are in a red "Owner only" box, need the number typed by hand and a confirm
dialog. Automated tests must never press them (CLAUDE.md safety rule 4); a reminder test must not include `escalate`.

## Known limits

- **Android does not let apps call 112 (or any emergency number).** `dialEmergency` opens the dialer with the number
  and the person presses Call. A `placeCall` to an emergency number is also turned into the dialer by Android.
- **`speakIntoCall` is best effort.** Apps cannot put audio into the call itself; the shell plays the speech loudly
  on the speakerphone so the other person may hear it through the microphone. Echo cancellation on many phones
  removes much of it. On Android 12+, switching the speaker on mid-call from an app is also best effort (the
  start-with-speakerphone flag on the call itself is the reliable part).
- `answered` needs `READ_CALL_LOG`; without it it is `null` and `durationSec` includes ringing time.
- On Android 13+ notifications need the `notifications` permission; a reminder still rings aloud without it.
- Samsung's battery management can put an unused app into "deep sleep", which delays alarms. Ask the person to allow
  `openSettings("battery")` and keep Sara out of "Sleeping apps".
- Telugu speech needs a Telugu voice (Google TTS: install "Telugu (India)" voice data); offline Telugu recognition
  needs the language pack. Without them English is used for speech (`fallback:true`) and recognition needs internet.
- The Taken / Snooze labels and the short public lock-screen text are the only words the shell writes itself; the
  title, body and spoken text are the web app's.
- A reminder occurrence missed while the phone was off for more than 60 minutes is not rung or escalated.
