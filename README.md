# Sara · Care at home

A zero-budget, voice-first care-plan prototype for a fictional older adult in Hyderabad. Sara speaks Telugu and English, answers only from a fixed sample care plan, keeps doctor instructions, reminders and patient reports separate, and never diagnoses, prescribes or changes treatment.

> **Fictional demo.** All names, prescriptions, lab values, contacts and locations are synthetic. The emergency flow is a drill. It does not call emergency services, send real SMS or read your location.

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:17ce6ff418b32eaa582b7e6d0ee0144abf1a52803aa169868420abc774f71fe9 -->

**Earlier walkthrough (2:28, unlisted):** <https://youtu.be/7fFpy_7ZdRs>  
**Source:** <https://github.com/professor-200629/sara-care-at-home>

## Try the medicine conversation

Choose English or Telugu, press **Start conversation** once and allow the microphone. Keep Sara open; after each reply finishes she listens again. Try these in order:

| English | Telugu (includes a mixed-language example) |
| --- | --- |
| Sara, what medicine is on my plan today? | నా plan లో మందు ఏమిటి? |
| I took it. | అది తీసుకున్నాను. |
| Did I already log it? | ఇప్పటికే నమోదు చేశానా? |

On a fresh demo the **current prescription** says fictional sample BP tablet, 5 mg, one each evening. After reopening, start a new voice session and ask the last question again. Sara repeats your reported time. An unknown tablet name needs clarification. Use fictional records only.

**Android over USB:** Start the computer app below. With Android USB debugging enabled and the phone authorized, run `adb reverse tcp:3000 tcp:3000` on the computer. Open `http://localhost:3000` in Chrome on the phone. The computer runs the speech models; the phone needs no paid app or API key.

<!-- /coderabbit-ai-generated:v1 -->

## What works

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:f547571796df86f47516662bee8629ab3de2bb3812b4def9866d7e5bc5a4a6df -->

- **Appointment and source line.** Ask “When is my appointment?” in Telugu, English or mixed speech. Sara answers Friday at 9 AM and can read the original plan line.
- **Reminders.** “Remind me Thursday evening to pack my diary” asks one short question (“What time on Thursday evening?”). “Seven” saves Thursday at 7 PM. “Actually, move the reminder to Wednesday at six in the evening” moves only the reminder; the Friday visit stays.
- **Night Guide.** “Did I log my evening tablet?” returns the reported time, or “I have no entry for tonight.” A missing entry stays unknown. Sara never suggests another dose. Log, duplicate, correct and undo are supported, with midnight rollover.
- **Clinician questions are separate.** “Save question: should I bring my tablet?” creates a clinician question, not a note or a dose. “Clear my meal notes” preserves questions.
- **Emergency drill.** A fictional dispatcher is contacted first, then the selected neighbor, then the selected son or daughter. Each missed personal contact gets one simulated text. A neighbour who answers gets a spoken drill message; family is still contacted next. Only the selected details are shared. “Request sent” is never presented as “ambulance confirmed.” Cancel, duplicate, already-called and timeout are handled.
- **Voice loop.** Local faster-whisper is preferred. The UI rechecks readiness while the model loads, asks consent before browser speech recognition, retries one noisy or silent turn, releases the microphone before speaking, blocks stale callbacks and TTS self-triggering, and keeps captions visible. Without a matching device voice, Sara asks the local app server to speak the reply using eSpeak NG.
- **Accessibility.** Large text, night mode, 44 px controls, visible focus, skip link, labelled controls, live regions and a single-column phone layout.
- **Persistence.** The care plan, reminders, dose reports, notes, questions and emergency setup survive reload in `localStorage`. A two-press “Delete my demo data” control clears them.

<!-- /coderabbit-ai-generated:v1 -->

## Run it

### Docker Compose (recommended)

Requirements: Docker Desktop with Compose. No `.env` file, API key or paid service is needed.

```sh
docker compose up --build
```

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:b3abf3bf92792bb42255039c3dd94a953217e352fe1ffd1c252d0c83aad7ef70 -->

Open <http://localhost:3000>. The `sara` service serves the app and proxies short audio clips to the private `speech` service. The English base and Telugu models are downloaded on first startup and cached in the `speech_models` volume. You can use the saved plan while the models load.

<!-- /coderabbit-ai-generated:v1 -->

### Local development

Requirements: Node 22+ (Node 20 also works) and optionally Python 3.11 for local speech.

```sh
node server.mjs
# open http://localhost:3000
```

To enable local speech beside the Node server:

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:07ffac9194fca132724fe056e0c1c46b1d2fb086fc70e0f53b2744b38bcd1ec0 -->

```sh
# Python 3.11 with faster-whisper, av and numpy installed
# in a second terminal, with the Python environment active
python speech.py
```

<!-- /coderabbit-ai-generated:v1 -->

The server checks `http://127.0.0.1:3031` by default. Set `SARA_SPEECH_URL` to change it. Set the same random `SARA_SPEECH_TOKEN` on both services to require a shared token. `SARA_BIND` defaults to `127.0.0.1`; Docker sets it to `0.0.0.0`.

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:92e4133e072e295625358d873238a70e7b670228c0a567c44aefd2d963c4fc4d -->

The earlier release was verified with Python 3.11 at `C:\Users\Balu\AppData\Local\Programs\Python\Python311\python.exe`, `faster_whisper 1.0.3`, `av 12.3.0`, `numpy 2.3.5` and the cached `Systran/faster-whisper-base` model. The current speech container pins `faster-whisper==1.2.1`.

For direct development, install `faster-whisper==1.2.1` in a Python 3.11 environment and install `espeak-ng` on the Node server for fallback playback. The speech container uses the same Whisper engine for both languages. Telugu uses a pinned [Telugu model](https://huggingface.co/ukta-app/whisper-telugu-ct2/tree/bbe04dab5f753b0fb572b2ce783ea07d8fd93cb0). Initial downloads need internet; later runs can reuse the cache.

<!-- /coderabbit-ai-generated:v1 -->

## Demo script (about 2 minutes)

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:1ff667232096d395b81e3b5a0426f496bc8586c95ef91b58c3e5148a3944cc1c -->

1. Open the app. The care plan already shows the fictional Friday 9 AM visit.
2. Choose **తెలుగు**. Press **సంభాషణ ప్రారంభించు** and allow the microphone. Say “నా appointment ఎప్పుడు?” Sara answers in Telugu. Listen for the reply and check its caption.
3. Say “Read the original line.” Sara shows the matching plan line.
4. Say “Remind me Thursday evening to pack my diary.” Answer “Seven.” Sara reads back Thursday at 7 PM and confirms the Friday visit is unchanged.
5. Say “Actually, move the reminder to Wednesday at six in the evening.” Only the reminder moves. Reload the page; the Wednesday reminder and Friday visit are still there.
6. Open **Night Guide**. Ask “Did I log my evening tablet?” With no report, Sara says she has no entry and will not suggest another dose. Say “I took my evening tablet,” then ask again. Correct it or say “undo dose.”
<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:8fa3c916c509db11c978181da5fdebcee5edd5206a216183fc26c29f9d874462 -->

7. Open **Help at home**. Choose a neighbour and a daughter, and leave the drill idle. Say “Sara, help. I’m having trouble breathing.” Sara labels the drill and reports that live location is unavailable. Say “My neighbor answered the call” to hear the message to the neighbour, then “My daughter did not answer” for one simulated text. No ambulance is dispatched.

<!-- /coderabbit-ai-generated:v1 -->

<!-- /coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:561ce2884b0f9c2196b0b33a6209c430f32913920a7ef9d49d3d5302aa69c178 -->

## Tests

With both local models ready, run `node qa/medicine-audio.mjs`. It sends six synthetic FLAC clips through the real speech proxy and checks the active prescription, one daily report, and recall after loading saved state. It does not operate a physical microphone. English fixtures use Flite (SLT); Telugu fixtures use [Piper Padmavathi](https://huggingface.co/rhasspy/piper-voices/tree/main/te/te_IN/padmavathi/medium), trained by PravalX on AI4Bharat IndicVoices-R (CC BY 4.0).

<!-- /coderabbit-ai-generated:v1 -->

```sh
node --test
```

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:1a19dc43ec59a03988b392acf83ba665f5bb0006aed5fd21cd1feac28fad4381 -->

32 domain and server tests cover the main acceptance flow, 24-hour and mixed times, interrupted reminders, medicine-word questions, note/question separation, dose log/correct/undo/rollover, stale reminders, all four neighbor/family combinations, migration, malformed data, security headers, proxy behavior and rate limiting.

<!-- /coderabbit-ai-generated:v1 -->

```sh
node qa/browser.e2e.mjs
```

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:ac3aa265b10fbd6263cf481c408e612d3006899bc884e9a6fbb02964baf7b7db -->

43 browser checks cover the typed flow, reload persistence, Night Guide, clinician questions, emergency drill, Telugu controls and captions, large text, night mode, 390 px phone width, and a fake-audio microphone turn through the real local Whisper service. Screenshots are written to `test/screens/`.

<!-- /coderabbit-ai-generated:v1 -->

The microphone check uses Chrome’s synthetic audio device and a recorded sample phrase. It verifies the browser capture → local transcription → intent → spoken/captioned answer path; it is **not** a claim that a physical phone microphone was tested.

### Real local speech check

With `speech.py` running:

```powershell
Invoke-RestMethod -Uri 'http://127.0.0.1:3031/transcribe?lang=en' `
  -Method Post -InFile 'test/speech-sample.wav' -ContentType 'audio/wav'
```

Expected result from the verification run:

```json
{"text":"When is my appointment?","lang":"en","model":"base"}
```

## Privacy and safety

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:755b795b9d47d6efec9a9348e6375cb421ff60a50b2cf0d83a824373220bc3a8 -->

- No analytics, accounts, cloud database, paid API or secret is used.
- Audio is decoded in memory by the local speech service and discarded after transcription. It is not written to disk.
- Demo state stays in the browser’s `localStorage`. “Delete my demo data” clears it.
- Browser speech recognition is offered only after consent. It may send audio to the browser vendor’s online service; the consent dialog says so. Local faster-whisper processes microphone clips on the computer hosting Sara. The local playback fallback sends reply text only to that same app server for synthesis in memory.
- The emergency flow is simulation-only. There is no telephony, SMS, geolocation or emergency-service integration in the code.
- Sara does not diagnose, prescribe, adjust a dose or change a doctor’s treatment. Lab explanations are general information and defer treatment decisions to a clinician.

<!-- /coderabbit-ai-generated:v1 -->

## Limitations

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:4bab9029d93c21af76d2fc682c2b11446369cd2cd5276552c58234f8a3509e51 -->

- Reminder alerts fire only while the Sara page is open. There is no background service, push notification or locked-phone alarm.
- There is no wake word or locked-screen listening. Start once per session. Sara releases the mic for playback, then listens for the next turn.
- The emergency dispatcher, neighbor and family calls are scripted simulations.
- Speech recognition is tuned for short English or Telugu care-plan phrases, not open-ended conversation. The intent engine is deterministic, not an LLM.
- Browser speech recognition depends on the browser and may use the vendor’s cloud service. Playback needs a matching device voice or local eSpeak NG; if both fail, read the caption.
- Microphone access needs `localhost` or HTTPS. A phone opening a laptop’s plain-HTTP LAN address may be blocked; use `adb reverse tcp:3000 tcp:3000` and open `http://localhost:3000` on the phone.
- USB phone check: Chrome on a Samsung SM-A366E (Android 16) loaded the tested care-plan code and granted microphone access. The automated layout check uses Chrome mobile emulation at 390 × 844.
- Reminders are not push notifications and do not survive a closed tab.

## Current verification

At 390 × 844, synthetic recorded speech ran through Chromium capture, the local speech service and the real reply player. English and Telugu each returned the active prescription, stored one report and read it back after reload. A mixed Telugu/English clip reached the right plan despite an imperfect transcript. The English reply audio was transcribed back to check the tablet strength and evening timing. These checks do not measure native-speaker pronunciation quality or test a physical microphone or phone speaker.

The emergency drill has no live GPS, calls, SMS or dispatch. Reminders need an open page. Additional Indian languages, real record import, caregiver accounts and background alerts are future work.

## Previous release verification (e19a4bd)

<!-- /coderabbit-ai-generated:v1 -->

- `node --test`: 25 of 25 tests passed.
- `node qa/browser.e2e.mjs`: 44 of 44 browser checks passed, including the fake-audio microphone turn through the real local Whisper service.
- Real local speech service (Python 3.11 + faster-whisper 1.0.3): a synthetic clip returned `{"text":"When is my appointment?","lang":"en","model":"base"}`.
- Clean-copy Docker Compose build: both images built, both services reported healthy, the app served, and the same clip returned the same transcript through the Node proxy. The clean-copy test used host port 3200 because port 3000 was occupied by an unrelated local container; the published Compose file still maps 3000.
- No physical Android device was attached (`adb devices` returned no devices).

## Project layout

| File | Purpose |
| --- | --- |
| `care.mjs` | Deterministic bilingual intent engine, care plan, reminders, dose reports, questions, emergency drill, migration |
| `server.mjs` | Zero-dependency static server, speech proxy, security headers, health endpoint, rate limit |
| `speech.py` | Local faster-whisper HTTP service with status/health and optional token |
| `audio.mjs` | Microphone capture, silence detection, upload and error mapping |
| `app.mjs` | Browser controller, i18n, voice loop, rendering, local persistence |
| `index.html`, `style.css` | Accessible bilingual UI |
| `care.test.mjs`, `server.test.mjs` | Domain and server tests |
| `qa/browser.e2e.mjs` | Headless Chrome end-to-end checks and screenshots |
| `test/fake-mic.wav`, `test/speech-sample.wav` | Synthetic speech fixtures; not real recordings |
| `docs/sara-deck.html`, `docs/Sara-Pitch.pdf` | Pitch deck source and exported PDF |
| `Dockerfile`, `Dockerfile.speech`, `docker-compose.yml` | Two-service zero-key deployment |

## Competition notes

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:3cc114c2df8a1e1e3ffb663295b7be3898c5b7b3bdbeb66856b8e54c0a13f05f -->

Coding assistant: Codex. No Wispr Flow dictation session was used to produce this verification build. The linked video shows the earlier build. The Android companion walkthrough uses typed input and fictional records for the medicine history and contact drill.


<!-- /coderabbit-ai-generated:v1 -->
### Installed Android demo

Build the debug APK with JDK 17+, Android SDK 36 and Gradle 9.3.1:

```powershell
gradle -p android assembleDebug
adb install -r android/build/outputs/apk/debug/Sara-debug.apk
```

Launch **Sara** from the phone's app drawer. The APK packages the bilingual care screens and uses an app-private store for fictional records. Chrome demo history stays in Chrome. Typed questions and saved records work without the computer.

When the computer is unavailable, the app tries Android’s on-device recognizer (Android 12+); language availability depends on the phone. Playback uses an installed offline voice when available. For the USB voice demo, run the Node and Python services described above and forward the phone's app port to your computer's actual Node port. For the default Node port, run `adb reverse tcp:3227 tcp:3000`. For Node on port 3227, use `adb reverse tcp:3227 tcp:3227`. The computer's eSpeak NG installation supplies reply audio when the phone lacks a matching voice.

The app opens in Telugu. Tap **మాట్లాడండి** (Speak to Sara) for one turn and allow Android microphone access when asked. Quiet input ends with a caption. **మళ్లీ వినండి** (Hear reply again) plays the last reply. Enable the checkbox to listen again automatically after each reply. Switching away from the app ends voice capture.


### Physical Android verification

The isolated QA package uses the same screens, care logic and speech bridge as Sara. It keeps test records separate from the user's app. Start the local speech services and USB reverse mapping before the test. The checked-in test clears only the QA package's fictional WebView storage.

```powershell
gradle -p android assemblePhoneQa
adb install -r android/build/outputs/apk/phoneQa/Sara-phoneQa.apk
adb shell am start -n org.saracare.home.qa/org.saracare.home.SaraActivity
node qa/android.mjs
```

On the Samsung SM-A366E running Android 16, typed turns verified the prescription, one patient report across reload, duplicate suppression, appointment source, lab, allergy recall, reminder correction, and both drill branches. Separate injected microphone tests covered permission denial, silence, low-level generated noise and two prerecorded phrases. Version 1.1-demo also opened the physical microphone and recognized the builder’s live English appointment question. The builder heard Friday at 9 AM and the diary instruction. The English replay completed via Android TTS. The previous Chrome session separately verified a live Telugu prescription reply and one patient report at 12:19 PM. Chrome and the APK keep separate records.
