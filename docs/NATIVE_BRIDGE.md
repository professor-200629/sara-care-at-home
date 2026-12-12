# Sara native bridge (Android shell ↔ web app)

The Android app is a thin native shell around the web app in `app/` (built into `android/app/src/main/assets/web`).
The shell exposes **`window.SaraNative`** (a `@JavascriptInterface` object) and reports async results by calling
**`window.saraNativeEvent(json)`** with one JSON event object. The web app also runs in a normal browser (no
`SaraNative`): `app/src/native/bridge.ts` falls back to Web Speech and browser APIs there.

Package `app.sara.health`, plain Java, framework APIs only (no AndroidX), same Gradle/AGP setup as AuraHealth
(`C:\Users\Balu\Documents\aurahealth-gemini\android`) so it builds offline from the laptop's cache.
The page is served from `https://appassets.sara/` via `shouldInterceptRequest` (not `file://`).

All arguments and return values are strings, booleans or numbers. JSON is passed as a string.

## Methods

| Method | Returns | Notes |
|---|---|---|
| `isNative()` | `true` | |
| `appVersion()` | `"0.1.0 (1)"` | |
| **Speech** | | |
| `speak(text, lang, id, rate)` | void | `lang` `en`/`te` → `en-IN`/`te-IN` voice (fall back to any English voice and report `fallback:true`). Events: `{type:"tts",state:"start"|"done"|"error",id}` |
| `stopSpeaking()` | void | |
| `prepareVoice(lang)` | void | Sets the engine to the language and Sara's voice ahead of the first sentence. It holds the screen thread for 0.1 s, so the page calls it once at start, while its warm-up holds the screen anyway. `speak` does the same by itself when the language changes. |
| `ttsLanguages()` | JSON `{"en":true,"te":false}` | which languages have an installed voice |
| `canListen()` | bool | `SpeechRecognizer.isRecognitionAvailable` |
| `startListening(lang)` | void | One utterance with partial results. Events: `{type:"stt",state:"ready"}`, `{type:"stt",state:"level",level:0..1}` (≤10/s), `{type:"stt",state:"partial",text}`, `{type:"stt",state:"final",text}`, `{type:"stt",state:"error",error:"no_match"|"network"|"no_permission"|…}`, `{type:"stt",state:"end"}`. Prefer offline recognition when the language pack is installed. |
| `startListening(lang, true)` | void | Nonstop, for writing down what a doctor says (Android 13+; on older phones the same as above). The microphone stays open between sentences: each comes as `{type:"stt",state:"segment",text}`. It ends with `error:"silence"` after 8 s without speech, or on `stopListening()`. |
| `startWaiting(lang)` | void | Waiting for "Hey Sara" (Android 13+; on older phones the same as `startListening(lang)`). One session without the phone's start and stop sounds, until `stopListening()`. Each sentence comes as `{type:"stt",state:"segment",text}`, also an empty one. `stopListening()` ends it at once with `error:"interrupted"`. |
| `stopListening()` | void | |
| **Reminders** (work with the app closed and after reboot) | | |
| `syncReminders(json)` | bool | Replaces ALL scheduled reminders. Array of `{id, kind:"med"|"appointment"|"water"|"checkin"|"advice"|"reminder", title, body, spoken, lang, at, alarm?, medId?, time?, date?, escalate?:{afterMin, text, contacts:[{name,phone}]}}`. Exact alarms. On fire: high-priority notification ("I took it" / "Snooze 10 min" actions for `med`), and the shell **speaks `spoken` aloud** in `lang`. A `med` not marked Taken is re-notified once after 10 min. A `reminder` (one the person asked for) rings on the alarm volume too, with Done / Snooze 10 min, but is never repeated, missed or reported back as a dose. A `reminder` with `alarm:true` rings (phone's alarm tune, vibration, `spoken` every 25 s) until Done or Snooze is tapped, 10 minutes at most; on a locked phone `RingActivity` shows the two big buttons. If `escalate` is set and the dose is still not Taken after `afterMin`, text each contact `text` and record it; `afterMin` counts from when the reminder actually rang. An occurrence left out of a later `syncReminders` is finished (notification, repeat and escalation cancelled), so the web app keeps sending an unmarked dose for 2 hours after its time and books 14 days ahead. The web app only sends `escalate` when the person consented and emergency mode is real. Live event when the app is open: `{type:"reminder",id,kind,medId,time,date,aloud,alarm?}`; `alarm` true: it rings until it is stopped; `aloud` true: it is being read now, and `{type:"reminderSpoken"}` follows at the end. The page keeps its microphone closed in between |
| `drainEvents()` | JSON array | Events that happened while the page was not listening, oldest first, then cleared: `{type:"dose",medId,date,time,status:"taken"|"snoozed"|"missed",at}`, `{type:"sms",phone,ok,reason,ref?,at}`, `{type:"open",route,medId?,time?}` |
| **Phone** | | |
| `dialEmergency(number)` | `"ok"` | `ACTION_DIAL` with the number filled in. Android does not let apps place emergency calls themselves; the person presses Call. Used for 112 and, when the person asks for it, for the helpline 14416. |
| `placeCall(phone, speaker)` | `"ok"`/`"no_permission"`/`"error"` | `ACTION_CALL`. If `speaker`, turn speakerphone on once the call is off-hook. Off-hook (dialing has started, not answered): `{type:"call",phone,state:"offhook"}`. When the call ends: `{type:"call",phone,state:"ended",answered:true|false|null,durationSec}` (`answered` from the CallLog when `READ_CALL_LOG` is granted, else `null`). The end comes from the phone-state callback; as a backup (Android may drop that callback), from off-hook on the shell checks every 2 s and ends the call when `inCall()` is false twice in a row. |
| `inCall()` | bool | True while a phone call is active or dialing out: call state OFFHOOK (read only with `READ_PHONE_STATE`) or the audio in call mode. Cheap, no waiting on the screen thread. `bridge.ts` `inCall()` gives `false` in a browser and on an older APK without it. |
| `speakIntoCall(text, lang)` | void | Best effort: speak `text` loudly on the speakerphone during an active call so the other person hears it. Events as `speak` with `id:"call"`. |
| `sendSms(phone, text)` | `"queued"`/`"no_permission"`/`"error"` | Multipart if long. Event `{type:"sms",phone,ok,reason}` from the sent PendingIntent: the network took the text, not proof it arrived. |
| `sendSmsRef(phone, text, ref)` | as `sendSms` | 12 Dec. The same, plus: `ref` is copied into the `sms` event, and the shell asks the network for a delivery report of every part. When every part has a final report: `{type:"sms-delivery",phone,ref,ok,at}`, `ok` = every part reached the other phone (GSM/LTE TP-Status 0; 0x40 and up is a failure; "still trying" and "done without proof" wait). Many networks send no report: then no `sms-delivery` event ever comes, and none is made up. Never type `sms` for it (listeners take every `sms` event as the send result). `bridge.ts`: `sendSms(phone, text, ref?)` uses `sendSmsRef` when `ref` is given and the APK has it, else `sendSms` (an older APK: no ref, no delivery report). `sms-delivery` is a live event only (not in `drainEvents`): it is lost if the page is gone when the report comes. |
| **Location** | | |
| `requestLocation()` / `requestLocation(withinMs)` | void | Without a time: for the emergency text, best fix within 20 s, done at 20 m. With a time: the person asked where they are, best fix within that time, done at 8 m (GPS + network, last known as fallback with `stale:true`). Event `{type:"location",lat,lon,accuracy,at,stale?}` or `{type:"location",error:"no_permission"\|"off"\|"unavailable"}` |
| `requestAddress(lat, lon, lang)` | void | Street address from Android's own `Geocoder` (free, no key, needs the internet), off the screen thread. Event `{type:"address",text}` or `{type:"address",error}` |
| **Device** | | |
| `permissions()` | JSON | `{mic,notifications,calls,sms,location,callLog,exactAlarm,battery}` each `true`/`false` |
| `requestPermissions(json)` | void | e.g. `["mic","notifications","calls","sms","location","callLog"]`. Event `{type:"permissions",...same shape}` when done |
| `openSettings(which)` | void | `"app"`, `"battery"` (ignore battery optimisation request), `"notifications"`, `"exact_alarm"` |
| `ringing(show)` | void | The alarm that rings now: `true` shows its Done / Snooze screen (Sara is in front), `false` stops it (an emergency). Nothing rings: nothing happens |
| `keepScreenOn(on)` | void | |
| `setCanGoBack(can)` | void | Optional. The page says whether it wants the Back key: it has something to go back to (a screen on the stack or an open sheet), or an emergency is running. Android 13+: the shell takes the Back gesture only while `can` is true; otherwise the system keeps it and shows its back-to-home preview (predictive back). |
| `vibrate(ms)` | void | |
| `share(text)` | void | Android share sheet |
| **Storage** | | |
| `getAiKey()` / `setAiKey(key)` | string / bool | Claude (Anthropic) API key in app-private files (`files/ai_key.txt`), trimmed, BOM stripped. Never in the APK or repo. |
| `getMapsKey()` / `setMapsKey(key)` | string / bool | Optional Google Maps key for star ratings, the same way, in `files/maps_key.txt`. |
| `saveBackup(json)` / `loadBackup()` | bool / string | Copy of the app state in app-private files, in case WebView storage is cleared. |

## Shell behaviour
- Back key: call `window.saraBack && window.saraBack()`; if it returns `true` the page handled it, otherwise leave the app. The manifest opts in to predictive back (`android:enableOnBackInvokedCallback`), so on Android 13+ this runs from an `OnBackInvokedCallback` that is registered only while the page said `setCanGoBack(true)`; older phones still use `onBackPressed`. Leaving the app always means `moveTaskToBack(true)`, never finishing the activity: the page holds live state (an emergency in progress, the open conversation). When the system handles Back itself it finishes a root activity unless it was started from the launcher icon, so the shell overrides `finish()` to move the task to the back (overriding only `finishAfterTransition()` is not enough: Samsung One UI 8 calls `finish()` directly).
- File chooser (`<input type=file accept="image/*">`): offer camera and gallery; camera via a FileProvider-free path (MediaStore insert) as in AuraHealth; no CAMERA permission (the camera app needs none unless it is declared). The camera copy in Pictures/Sara is deleted once the page has read it.
- Microphone permission for `getUserMedia` / WebView permission requests: grant `RESOURCE_AUDIO_CAPTURE` when the app holds `RECORD_AUDIO`.
- The page reaches the edges of the screen (11 Dec): `safeArea()` gives the height of the status bar and of the gesture line in CSS pixels ("35.6,15.3"), Android calls `window.saraEdges()` when they change, the page keeps the room free (`--sat`, `--sab`). Only the keyboard and a bar with three buttons push the page up.
- `setBarColors(statusHex, navHex, lightIcons)`: colour behind that bar with three buttons, and light or dark signs.
- WebView debugging enabled on debug builds (CDP over adb for tests).
- Notifications: channel `sara_meds` (high importance, alarm sound), `sara_general`. Tapping opens the app at the right screen (`{type:"open",...}` event).
- Boot: re-schedule from the last `syncReminders` payload.

## 12 Dec 2026: talking on, two languages, missed medicine (joined from the night's side chats)
- `startTalking(lang)`: one talk; after every answer the microphone opens again (ends by Stop, "bye", 150 s silence, leaving the screen). On Android 13+ English and Telugu are heard side by side; `lang` only counts on older phones.
- `hearBoth()`: the session that waits for her name becomes a talk; Telugu also gets the last 3 seconds ("Hey Sara, ..." in one breath). `nextSentence()`: the page took a sentence, the Telugu recognizer starts afresh.
- In a talk `partial` and `segment` carry `lang: "en" | "te"`. Telugu comes only as `partial` with `n` (sentence number) and `done: true` on its last one. An English `segment` comes after every sentence, also empty, with `others`. `{type:"stt", state:"deaf", lang:"te"}`: Telugu cannot be heard (no internet). `{type:"stt", state:"muted", muted}`: the microphone gives pure silence for 1 s or more, or no longer.
- `keepScreenOn(on, holder)`: holders (`'talk'`, others) so the end of a talk never switches the screen off under an emergency or Night Guide.
- `syncReminders` items of kind `med` may carry `againMin`, `missedMin` and `escalate {name, phone, text, back, what}`; new kind `taken` (marked after the text went out). Events: `dose` with `status: "missed"` carries `rang [t1, t2]`, `to`, `text`; new `doseText {ids, back, state: sent|failed|test, reason, at}`. New quiet channel `sara_family`. Java: `FamilyText.java`, `Reminders.java`, `Sms.java`, `Store.java`, `Events.java`, `res/values/bools.xml` belong together. Laptop tests: `bash android/test/run.sh`.
- Start colours: `MainActivity.STAGE` and `res/values*/styles.xml` are the light page ground `#F2F2F5` with dark bar icons (final look, 12 Dec); Night Guide and the alarm keep `night`.
