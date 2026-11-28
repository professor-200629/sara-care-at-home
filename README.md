# Sara • Care at home

A mobile-first voice care-plan prototype for Scaler × Wispr Flow, Healthcare access. A patient can ask about a fictional clinic visit, check the source instruction, set or correct a packing reminder, and check a self-reported evening dose. The main interaction is speech after microphone setup.

## Start it
Install Docker with Compose. From the repository root run:

```sh
docker compose up
```

Open http://localhost:3000 in Chrome or Edge. No keys, .env file, external npm packages, database or build step. For local development without Docker, use Node 22+ and run `node server.mjs`. Run the domain tests with `node --test`. The server publishes port 3000. The container fetches its Node base image on first build.

## Try the conversation
1. Choose English (India) or Telugu; select Start conversation and allow microphone access. Say “When is my appointment?” or “నా appointment ఎప్పుడు?”.
2. Say “Remind me Thursday evening.” Answer “seven.” Check the reminder card and the unchanged Friday clinic visit. Say “Remind me Wednesday at 6 PM” to replace it.
3. Say “Read the original line.” Ask “Did I log my tablet?” An empty log is unknown. “I took my evening medicine” records a report, and “undo dose” clears it.
4. Say “Save question should I bring my diary?” and then “my questions.”
5. Say “Call an ambulance” to start a fictional simulation. Say “neighbor answered” or “neighbor missed”, then “family answered” or “family missed”. Family gets a simulated text only on a missed call. No real calls, location access or messages occur. The dispatcher is contacted first. A contact answering does not confirm dispatch.

## Keyless speech engine
Docker Compose also starts a private CPU speech service using faster-whisper. It downloads the multilingual base model on first startup and caches it in a named volume. The UI starts independently. When the model is ready, Start conversation captures a short microphone utterance, detects a pause, transcribes the audio on the Sara server, then reads the result aloud. Clips are discarded after recognition. Without the speech service Sara tries browser recognition. In the text alternative, try “read sample report”, “log meal rice and dal”, “set goal pack my diary”, “remember allergy sample only”, “read my notes” or “clear notes”.

For direct local development, the optional speech service needs Python 3.11, faster-whisper 1.2.1 and a downloadable or locally cached compatible model. Run `python speech.py` beside `node server.mjs`. SARA_MODEL optionally points to a local model folder. SARA_SPEECH_URL optionally sets the server-to-server endpoint; its local default is http://127.0.0.1:3031. No secret is required.

## Browser fallback and privacy
Recognition uses the browser's SpeechRecognition implementation. It may use the browser vendor's online service; use fictional data. Speech output uses installed device voices. Telugu captions work without a Telugu voice. Use localhost or HTTPS for microphone access. A phone connecting to a laptop over plain HTTP may block the microphone. For USB debugging on Android, use `adb reverse tcp:3000 tcp:3000` and open http://localhost:3000 on the phone. Once a session starts Sara listens again after each reply. Say “stop” to finish. Listening begins with a user gesture; there is no background wake word. Sample phrases and text exercise the same conversation logic if a device lacks speech support.

Demo records and reminders live in browser local storage. Reset demo clears the local session. Packing alerts work while the app is open. Dates refer to a fictional weekly Friday visit and the next selected weekday in the device's local time zone. The prototype uses bounded bilingual intents, not a general medical model. Use it with fictional information only. It makes no treatment decisions. Broader report interpretation, live dispatch, arbitrary language coverage and locked-phone access are future work.

## Competition workflow
Coding assistant: Codex. Use Wispr Flow to dictate real requirements and revisions and to review the README and deck. Dictation should be performed by the participant; this package does not claim a Wispr usage session. The demo and deck must describe the actual build.
