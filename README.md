# Sara

**Healthcare that listens, remembers and cares.** Sara is a voice-first AI healthcare companion in English and Telugu, made in India for everyone: students, parents, working people and older people.

Sara was rebuilt from scratch from 7 December 2026 for the Scaler x Wispr Flow finale. The Round 2 build is kept in this repo's history (tag `round-2`).

## What Sara does

- **Talk by voice** in English or Telugu. Hands-free mode: after an answer she listens again, "bye" ends it.
- **Health questions answered offline:** 234 topics in English and Telugu (usual causes, home care, warning signs, one question at a time). She never diagnoses and never gives a dose.
- **Emergency first:** every sentence is checked for danger signs before anything else, offline. "Sara, help me" opens the 112 dialler (the person presses Call), then alerts a neighbour and family by text and call, with the location. Emergency mode is a simulation until the person switches it to real.
- **Ambulance team prototype (Sara Responder):** in simulation, Sara sends a sealed request to a team screen (`hear/responder`). She says the team accepted only after a real Accept for that request.
- **Medicines and reminders by voice:** "remind me to ... at ...", alarms that ring until Done. She never sets a second reminder for a medicine already in the list.
- **The doctor's words:** "The doctor is giving precautions. Remember it for me." Sara writes them down and makes a care plan to review. Nothing is saved until the person confirms.
- **Reports and prescriptions by photo**, read aloud (needs internet and the person's own Claude API key).
- **Missed medicine:** if a medicine is not confirmed, Sara can text a family member the person chose.

## Safety rules

Emergency order is 112, then neighbour, then family. Sara never says an ambulance is coming without a real confirmation, never changes a prescribed dose and is not a doctor. The health answers have not yet been reviewed by a doctor. API keys stay on the phone, never in this repo.

## Layout

- `app/`: React 19 + Vite + TypeScript web app: all screens, data and Sara's brain (`app/src/brain/`).
- `android/`: thin Java shell (WebView + native bridge for reminders, calls, SMS, speech). Contract: `docs/NATIVE_BRIDGE.md`.
- `hear/`: the "Hear Sara" page for family and the ambulance team screen.
- `tools/`: test scripts for the browser and the phone.
- `docs/`: product spec, decisions, build status, health sources, designs.

## Run

```
cd app
npm install
npm run dev     # web app
npm test        # tests
```

Android (Windows, Android SDK, a phone on USB): `powershell -ExecutionPolicy Bypass -File .\android\build-apk.ps1`

Built by Balu (solo founder) with Claude Code, by voice with Wispr Flow.
