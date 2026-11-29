# Sara · Care at home

A zero-budget, voice-first care-plan prototype for a fictional older adult in Hyderabad. Sara speaks Telugu and English, answers only from a fixed sample care plan, keeps doctor instructions, reminders and patient reports separate, and never diagnoses, prescribes or changes treatment.

> **Fictional demo.** All names, prescriptions, lab values, contacts and locations are synthetic. The emergency flow is a drill. It does not call emergency services, send real SMS or read your location.

**Walkthrough (2:29, unlisted):** <https://youtu.be/7fFpy_7ZdRs>  
**Source:** <https://github.com/professor-200629/sara-care-at-home>

## What works

- **Appointment and source line.** Ask “When is my appointment?” in Telugu, English or mixed speech. Sara answers Friday at 9 AM and can read the original plan line.
- **Reminders.** “Remind me Thursday evening to pack my diary” asks one short question (“What time on Thursday evening?”). “Seven” saves Thursday at 7 PM. “Actually, move the reminder to Wednesday at six in the evening” moves only the reminder; the Friday visit stays.
- **Night Guide.** “Did I log my evening tablet?” returns the reported time, or “I have no entry for tonight.” A missing entry stays unknown. Sara never suggests another dose. Log, duplicate, correct and undo are supported, with midnight rollover.
- **Clinician questions are separate.** “Save question: should I bring my tablet?” creates a clinician question, not a note or a dose. “Clear my meal notes” preserves questions.
- **Emergency drill.** A fictional dispatcher is contacted first, then the selected neighbor, then the selected son or daughter. A missed neighbor still falls through to family. A missed family call produces one simulated text. “Request sent” is never presented as “ambulance confirmed.” Cancel, duplicate, already-called and timeout are handled.
- **Voice loop.** Local faster-whisper is preferred. The UI rechecks readiness while the model loads, asks consent before browser speech recognition, retries one noisy or silent turn, releases the microphone before speaking, blocks stale callbacks and TTS self-triggering, and shows a Telugu caption when no Telugu voice is installed.
- **Accessibility.** Large text, night mode, 44 px controls, visible focus, skip link, labelled controls, live regions and a single-column phone layout.
- **Persistence.** The care plan, reminders, dose reports, notes, questions and emergency setup survive reload in `localStorage`. A two-press “Delete my demo data” control clears them.

## Run it

### Docker Compose (recommended)

Requirements: Docker Desktop with Compose. No `.env` file, API key or paid service is needed.

```sh
docker compose up --build
```

Open <http://localhost:3000>. The `sara` service serves the app and proxies short audio clips to the private `speech` service. The speech model is downloaded on first use and cached in the `speech_models` volume. The app remains usable while the model loads.

### Local development

Requirements: Node 22+ (Node 20 also works) and optionally Python 3.11 for local speech.

```sh
node server.mjs
# open http://localhost:3000
```

To enable local speech beside the Node server:

```sh
# Python 3.11 with faster-whisper, av and numpy installed
python speech.py
```

The server checks `http://127.0.0.1:3031` by default. Set `SARA_SPEECH_URL` to change it. Set the same random `SARA_SPEECH_TOKEN` on both services to require a shared token. `SARA_BIND` defaults to `127.0.0.1`; Docker sets it to `0.0.0.0`.

This build was verified with Python 3.11 at `C:\Users\Balu\AppData\Local\Programs\Python\Python311\python.exe`, `faster_whisper 1.0.3`, `av 12.3.0`, `numpy 2.3.5` and the cached `Systran/faster-whisper-base` model. The container pins `faster-whisper==1.2.1`; the app only uses the stable `WhisperModel` API.

## Demo script (about 2 minutes)

1. Open the app. The care plan already shows the fictional Friday 9 AM visit.
2. Choose **తెలుగు**. Press **సంభాషణ ప్రారంభించు** and allow the microphone. Say “నా appointment ఎప్పుడు?” Sara answers in Telugu. If the device has no Telugu voice, the answer is also shown as a caption.
3. Say “Read the original line.” Sara shows the matching plan line.
4. Say “Remind me Thursday evening to pack my diary.” Answer “Seven.” Sara reads back Thursday at 7 PM and confirms the Friday visit is unchanged.
5. Say “Actually, move the reminder to Wednesday at six in the evening.” Only the reminder moves. Reload the page; the Wednesday reminder and Friday visit are still there.
6. Open **Night Guide**. Ask “Did I log my evening tablet?” With no report, Sara says she has no entry and will not suggest another dose. Say “I took my evening tablet,” then ask again. Correct it or say “undo dose.”
7. Open **Help at home**. Choose a neighbor and family member, then start the simulated drill. Answer “neighbor missed” and “family missed.” The event log distinguishes request sent, neighbor missed, text sent and dispatcher confirmed. No real call is made.

## Tests

```sh
node --test
```

25 domain and server tests cover the main acceptance flow, 24-hour and mixed times, interrupted reminders, medicine-word questions, note/question separation, dose log/correct/undo/rollover, stale reminders, all four neighbor/family combinations, migration, malformed data, security headers, proxy behavior and rate limiting.

```sh
node qa/browser.e2e.mjs
```

44 headless-Chrome checks cover the typed flow, reload persistence, Night Guide, clinician questions, emergency drill, Telugu controls and captions, large text, night mode, 390 px phone width, and a fake-audio microphone turn through the real local Whisper service. Screenshots are written to `test/screens/`.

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

- No analytics, accounts, cloud database, paid API or secret is used.
- Audio is decoded in memory by the local speech service and discarded after transcription. It is not written to disk.
- Demo state stays in the browser’s `localStorage`. “Delete my demo data” clears it.
- Browser speech recognition is offered only after consent. It may send audio to the browser vendor’s online service; the consent dialog says so. Local faster-whisper keeps audio on the device.
- The emergency flow is simulation-only. There is no telephony, SMS, geolocation or emergency-service integration in the code.
- Sara does not diagnose, prescribe, adjust a dose or change a doctor’s treatment. Lab explanations are general information and defer treatment decisions to a clinician.

## Limitations

- Reminder alerts fire only while the Sara page is open. There is no background service, push notification or locked-phone alarm.
- There is no wake word. Listening starts from a button press and ends after one utterance.
- The emergency dispatcher, neighbor and family calls are scripted simulations.
- Speech recognition is tuned for short English or Telugu care-plan phrases, not open-ended conversation. The intent engine is deterministic, not an LLM.
- Browser speech recognition depends on the browser and may use the vendor’s cloud service. Telugu playback depends on an installed Telugu voice; the caption remains available.
- Microphone access needs `localhost` or HTTPS. A phone opening a laptop’s plain-HTTP LAN address may be blocked; use `adb reverse tcp:3000 tcp:3000` and open `http://localhost:3000` on the phone.
- Physical Android testing was not possible in this environment because no device was attached. Phone layout was checked with Chrome mobile emulation at 390 × 844.
- Reminders are not push notifications and do not survive a closed tab.

## Verification notes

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

Coding assistant: Codex. No Wispr Flow dictation session was used to produce this verification build; all test input was typed or synthetic recorded audio. The demo and deck describe the actual build, including the simulated emergency flow and the fake-audio microphone test.
