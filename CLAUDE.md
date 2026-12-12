# Sara — project rules

Sara is Balu's startup: a voice-first AI healthcare companion (English + Telugu, India first).
**She is for everyone, not only older people** (Balu, 10 Dec): students, men and women, parents, children with a parent, older people. Eight people to check every page with: `docs/DECISIONS.md` (10 Dec, 11 PM).
**Sara is the rename of AuraHealth** (old code: `C:\Users\Balu\Documents\aurahealth`, newest branch in
`C:\Users\Balu\Documents\aurahealth-gemini`). This folder is the from-scratch rebuild started 7 Dec 2026.
The full founder spec is `docs/PRODUCT_SPEC.md` — read it before changing behaviour. Decisions go in `docs/DECISIONS.md`.

## Layout
- `app/` — React 19 + Vite + TypeScript web app (all UI, data, Sara's brain). `npm run dev`, `npm test`, `npm run build`.
- `app/src/core/types.ts` — data model and the brain's Action contract. `app/src/brain/` — the only place that decides what Sara says.
- `android/` — thin Java shell (WebView + `window.SaraNative` bridge, reminders, calls, SMS, speech). Contract: `docs/NATIVE_BRIDGE.md`.
- Build + install on the phone: `powershell -ExecutionPolicy Bypass -File .\android\build-apk.ps1`.
- `tools/` — test scripts for the phone and the browser (`tools/README.md`). Saved states hold health data: they stay in `%TEMP%\sara-phone`, never here.
- `handoff-sara.md` — everything from the earlier chats (rules, corrections, finale facts, next steps). Read it at the start of a new Sara chat.

## Non-negotiable safety rules
1. Emergency detection runs first, offline, on every utterance. Urgent symptoms go straight to the emergency flow; never make the person answer extra questions first.
2. Emergency order is fixed by the founder: **112 first → trusted neighbour → family.**
3. Sara never says an ambulance is coming unless a real confirmation exists. Apps cannot place 112 calls on Android: Sara opens the dialer with 112 and asks the person to press Call.
4. Emergency mode is **simulation** until the person switches it to real in Settings. Tests never place real calls or send real texts unless Balu says "go" right before.
5. Sara never changes a prescribed dose, timing or treatment, never diagnoses, and says she is not a doctor when it matters.
6. Unresponsive but breathing → on their side (recovery position), never "flat on the back" (an AuraHealth bug).
7. Nothing from a photo or AI reading is saved as a plan until the person confirms it; unclear items are shown, never guessed.
8. Memory of conversations only with the person's consent (Settings → memory).
9. API keys live only on the device (`files/ai_key.txt`) or in env vars: never in the repo, the APK, logs or chat.

## Phone testing (Balu's Samsung Galaxy A36, Android 16)
- adb: `C:\Users\Balu\AppData\Local\Android\Sdk\platform-tools\adb.exe`. If `adb devices` says `unauthorized`, Balu must tap Allow on the phone.
- Drive the WebView with CDP: `adb forward tcp:9333 localabstract:webview_devtools_remote_<pid>`. Use `adb exec-out screencap -p` for screenshots.
- Servers started from the sandbox are not reachable from the phone; use the Terminal panel for LAN servers.
- His internet is often a Jio phone hotspot that drops: prefer offline-capable builds and cached dependencies.

## Design
**Final look (Balu, 12 Dec, 1 AM: "this is final no more changes"):** light clean pages, a floating pill tab bar that shrinks on scroll with a round microphone beside it, and a dark voice screen like ChatGPT voice (words appear one by one, coloured light from the bottom edge, microphone and X). Details: last entry of `docs/DECISIONS.md`. Where the older lines below disagree, this wins; the rules on sizes, contrast, motion and the A36 still hold.
For everyone: never the look of an app for old people or of a hospital; Home must be useful to someone who takes no medicines.
Million-dollar product feel, not a hackathon page: **"Light of the day"** (Balu chose design 2 of three on 10 Dec, 11:17 PM): dark liquid glass on deep blue, living light from the lower edge
(listening / thinking / speaking clearly different) whose colours follow the hour, Home = the person's day from top to bottom, logo = an S of day and night. Picture: `docs/design/2026-12-10-new-design/design-2.png`.
Large controls (min 56 px targets, 18 px+ text, also on a 360 px phone), Lexend + Telugu font bundled, no emoji icons, respect reduced motion. Peach is for keys, red only for danger. Use the installed design skills (taste, unslop, ui-ux-pro-max).

**A voice health companion, not a chat** (Balu, 11 Dec: "it should be very professional, and this is not a chat"): answers are made to be heard, short, one question at a time, no lists and no chat look.
His health list and the plan for it: `docs/ideas/2026-12-11-health-plan.md`.

Balu's bar (8 Dec 2026): a real premium product, never a demo. Nothing on a screen that does not work, no made-up data.
One glass recipe for all pages: `--card`, `--edge`, `--glow`, `--go` at the top of `app/src/styles.css`. Text on it keeps a contrast of 4.5 or more
(measured over the light, not over plain black). Only the bottom bar blurs what is behind it, to keep scrolling cheap (A36: about 57 pictures a second).
Rules: `docs/DECISIONS.md` (11 Dec, after midnight); what is unchecked: `docs/BUILD_STATUS.md` (last part). Before it: `backup/2026-12-10-before-light-of-the-day/`.
After a change of colours run `tools/browser/contrast.mjs` at `HOUR=7.5` (the brightest light).

**Hands-free talk** (Balu asked for it, 9 Dec night): after a spoken answer Sara listens again; "bye" or silence ends it; while the
app is open she waits for her name ("Hey Sara"). What she hears while waiting is searched for her name and dropped, never stored.
Switch: Settings → Hands-free. Code: `app/src/voice/conversation.ts`; rules and open points: `docs/DECISIONS.md` (9 Dec, night).
**Waiting must stay silent** (Balu, 11 Dec: "tik tik … disturbing"): one long session with Sara's own microphone (`startWaiting`, class `Mic` in `Stt.java`), never short sessions one after the other: Google plays a tone at each.

**Sara answers health questions like a doctor, offline too** (Balu, 9 Dec night: "my sara should like that"; built 10 Dec): usual causes,
home care, warning signs, one question; never a diagnosis as fact, never a dose. 234 topics (Balu's whole health list, 11 Dec) in `app/src/brain/health/data/*.json`
(our own words, EN + TE, **not yet read by a doctor**); code and the rules for what may follow a warning: `app/src/brain/health/index.ts`.
Warning signs: `emergency.ts` and `signs.ts`, checked first at every sentence together with what was said in the last 10 minutes; then one question at a time, like a doctor: `health/ask.ts`.
When no key fits she compares with sentences people said (`guess.ts`) and asks back if unsure; an unsure answer always starts with the 112 line.
After any change there run `npm test` (`users.test.ts`, `list.test.ts`, `danger.test.ts`): no emergency may be missed. Their scores are on learned lines; the honest number comes
only from newly written people (last, 11 Dec: 152 of 175 emergencies warned, 154 of 190 calm sentences left calm). Rules and numbers: `docs/DECISIONS.md` (10 and 11 Dec), `docs/BUILD_STATUS.md`.

**Where am I, places near me, the doctor's words** (Balu asked for them, 10 Dec; free tools only): code in `app/src/brain/places.ts` and
`app/src/brain/doctor.ts`. She always says how exact the position is and never claims "exact" beyond it; star numbers come only from a Google Maps
key (optional, Settings), without one she says so and offers Google Maps. While she writes down a doctor's words the microphone stays open
(`startListening(lang, true)`): opening it again after each line loses sentences. **A medicine that is already in the list is never saved a second
time without asking** (two reminders, double dose). Rules and what is unchecked: `docs/DECISIONS.md` (10 Dec, noon).

**Sara Responder, the ambulance team's screen** (pilot, Balu 12 Dec, chat 7): in an emergency in **Simulation only**, Sara sends a request sealed with a pairing code (Settings → Safety → Ambulance team) through the free relay ntfy.sh to `https://sara-hear.vercel.app/responder` (file `hear/responder/index.html`, a new deploy after each change). She says the team accepted **only after a sealed Accept for that very request**; never in Real mode, never "an ambulance is coming". Code: `app/src/emergency/responder.ts`; the same seal code sits twice (TS and page, `// relay:start`), `responder.test.ts` checks they match. `flow.ts` is not part of it. Rules: `docs/DECISIONS.md` (12 Dec, about 1:40 PM).

**Reminders by voice** (Balu: "Yes, build reminders", 10 Dec afternoon): "remind me to … at …", once, daily, weekly, every few hours, alarms; list, change, cancel;
offline in EN + TE. Code: `app/src/brain/reminders.ts` (understanding), `app/src/core/reminders.ts` (when it rings), screen: Visits & reminders. **She never
sets a second reminder for taking a medicine that is in the list** (double dose); this check stands in the rules, in Claude's tool and on the screen:
keep all three. An alarm ("wake me up", `isAlarm`) rings until Done is tapped: `RingService.java`, `RingActivity.java`; it must always give way to an
emergency (`native.ringing(false)` in `flow.ts`). Rules: `docs/DECISIONS.md` (10 Dec, afternoon).

**Living light in place of the orb** (Balu, 10 Dec: "i don't like orb"; never bring the orb, the muggu or neumorphism back): `Light` in `app/src/voice/Light.tsx`; `Logo` (the S) and
all icons in `app/src/ui/icons.tsx`; the app icon is the same S. The voice screen opens as a dark disc with a rim of light out of the button that was tapped and closes back into it (`app/src/core/grow.ts`).
The look before it: `backup/2026-12-10-before-new-look/`. **On the phone a move may use transform and opacity only:** anything else (clip-path,
width, height) stood still on the A36 while the page was busy. Rules and numbers: `docs/DECISIONS.md` (8 Dec, late night).
**A part that changes size from script during a move** (motion `scale`) **needs `will-change: transform`,** or the A36 draws
it from scratch for every picture. **Nothing slow on Android's screen thread** (`runOnUiThread`) **while the page moves:** it
holds every picture back (found 9 Dec with the answer card and Sara's speak call; `docs/DECISIONS.md`, 9 Dec afternoon).
**A dark screen's glass must be in the warm-up** (`<template id="warm">` in `app/index.html`, drawn unseen once after start,
found 9 Dec): the A36 builds its drawing programs for shadows and frosted glass on first sight and forgets them at every start;
without the warm-up the first opening of that screen halts. Always film the first opening after a fresh start too.
