# Sara — decisions log

Newest last. Each entry: what, why, who decided.

## 7 Dec 2026 — rebuild from scratch
- **Sara is the rename of AuraHealth** (Balu). The old code stays read-only in `C:\Users\Balu\Documents\aurahealth*`; lessons are carried over, the code is not.
- **Stack (Claude, to be revisited if Balu wants):** React 19 + Vite + TypeScript web app inside a plain-Java Android WebView shell. Why: the same toolchain already builds offline on this laptop and was proven on Balu's Galaxy A36; one UI codebase also runs as a web demo; native Java gives reliable alarms, calls, SMS and speech. Native Kotlin/Compose would need large downloads over a hotspot.
- **No backend server for v0.1.** All health data stays on the phone (privacy, offline). AI calls go from the phone straight to the AI provider with Balu's own key stored on the device (Claude since 8 Dec, see below). A server (accounts, family app, sync) comes later.
- **AI: Gemini** (works in Telugu, reads photos, free tier fits a no-budget founder). Provider kept behind `app/src/brain` so it can change. *Replaced by Claude on 8 Dec (Balu).*
- **Emergency mode ships as simulation**, with fictional responses, until the person enables real calls in Settings (spec: hackathon demo is simulated; never claim an ambulance is coming).
- **112 cannot be auto-called** by an app on Android; Sara opens the dialer with 112 filled in and says so plainly, then moves on to the neighbour and family.
- **Design:** warm light dashboard + dark immersive voice screen with a WebGL orb; Figtree + Noto Sans Telugu bundled (offline); large targets for elderly users; no emoji icons, no purple AI gradients.

## 7 Dec 2026 — choices made while building the screens (Claude; Balu can overrule any)
- **Simulation covers every outgoing call and text** (one exception since 12 Dec: the missed-medicine text, see below), not only emergencies: in simulation, "Call Ravi" shows what Sara would do and dials nothing. Real mode is one switch in Settings with a warning sheet.
- **SOS button and Night Guide "I need help now" skip the countdown** (the person asked for help directly). Danger words detected in speech or check-ins get a **5-second "I'm OK — cancel" countdown**, then help starts on its own — no questions asked.
- **In simulation the neighbour "misses" and family "answers"**, so a demo shows both branches (text with location, and Sara explaining on the call).
- **Night Guide opens by itself between 10 PM and 6 AM** when the app is opened (Settings → Night Guide at night). "Stay with me" checks every 5 minutes; no answer within 1 minute starts the emergency flow (5 s cancel still applies).
- **Conversations are stored only with memory consent.** Without it, chat lives only until the app closes. Turning memory off deletes remembered facts and chat.
- **Report photos are kept on the phone (IndexedDB)**; an AI explanation is shown first and saved only when the person taps Save. Without an AI key the photo is still saved.
- **Medicines are never edited by Sara.** The person can mark "My doctor stopped this medicine"; the dose text is stored exactly as written.
- ~~Missed-dose texts to family only in real mode~~ Replaced 12 Dec: the missed-medicine text has its own switch (see "Missed medicine", 12 Dec).

## 8 Dec 2026 — founder decision and audit fixes
- **Sara is female (Balu, 8 Dec).** Female voice on the phone and in the browser, and "she" / Telugu feminine forms (సహాయకురాలు) in everything Sara says about herself. Voices carry no gender on Android, only names: the shell pins voices measured female on the Galaxy A36 (Google TTS en-in-x-enc / ena, te-in-x-tee; end, ene and teg are male), else a voice named female, else the engine default.
- **Real emergency mode texts every contact the location after the call, answered or not** (the call log counts voicemail as answered, and a call can't carry the location). While the person is still on the 112 call, Sara texts instead of calling, so the 112 call is never cut into.
- **Reminders are booked 14 days ahead**, and an unmarked dose stays booked 2 hours after its time, so the phone keeps its 10-minute repeat and the family text.
- **Missed doses are decided by the app only** (late until midnight, missed after); the phone's "missed" signal is used only for the family text.
- **No camera permission:** the camera app needs none. Camera photos are deleted from the Gallery once Sara has read them.
- **Sara's brain order:** emergency check first (offline; RED never waits for AI) → offline rules (English, Telugu, romanized Telugu) → the AI (now Claude, below) when online with a key and AI on → an offline line saying what still works. The key goes only in a request header. Every AI sentence passes a safety filter (no "ambulance coming", no "on their back", no dose changes).
- **The AI may turn an AMBER case into emergency help** (it calls `start_emergency`); the 5-second "I'm OK — cancel" countdown still applies. **Confirmed by Balu (8 Dec):** urgent symptoms go straight to help.
- **One dose rule for the screens, reminders and the brain:** `app/src/core/doses.ts` (due from 30 min before to 2 h after, late until midnight, missed after).
- **Permissions are asked when needed (first phone test, 8 Dec):** the microphone on the first tap to talk (listening starts once allowed); notifications once reminders exist. Calls, SMS, location and call log only when real emergency mode is switched on.
- **AI is Claude, not Gemini (Balu, 8 Dec: "let's use claude api key", he pays for Anthropic API credit).** `app/src/brain/claude.ts` calls the Anthropic Messages API through the official `@anthropic-ai/sdk`, straight from the phone with the key in Settings → Claude API key (`files/ai_key.txt`). Model `claude-opus-5-5` (the current default model; Balu did not name one). Chat at effort `low` with the tools and rules prompt-cached; prescription/report reading at effort `high` with a JSON schema. Refusals re-run on Anthropic's recommended fallback model (`fallbacks: "default"`). Everything else (emergency first, offline rules, the safety filter, nothing saved from a photo until confirmed) is unchanged. Balu enters the key on the phone himself.

## 8 Dec 2026 (evening) — hackathon, design direction, the "20 details" pass
- **Hackathon (Balu, 8 Dec):** he wants to showcase Sara at "India Runs on Voice" (Scaler x Wispr Flow). Facts checked on the official page that day: registrations closed 29 Nov; build round submitted 1 Dec, shortlist 2 Dec; finale on campus 13 Dec 2026, built and demoed in person. Tracks include Healthcare ("symptom intake in regional languages") and Everyday access ("hands-free apps for older users"). Corrected 9 Dec (Balu): he is a finalist with a confirmed seat, and he shows the Sara of this project there, not the older `sara-care-at-home` build.
- **Design direction: open, Balu decides.** He likes the current look and wants to try a more futuristic one (he sent reels listing Flat, Glassmorphism, Neumorphism, Skeuomorphism, Minimalism, Brutalist, Hand-drawn, Liquid Glass, Bento Grid, Spatial UI, Claymorphism, Maximalism). Suggested to him: **Spatial UI on the voice screen** (dark frosted panels floating in depth around the orb, answers as large glass cards), bento tiles on Home, everything else calm. Until he says yes, the rule in CLAUDE.md (calm warm-light dashboard, dark voice screen) stands.
- **A double tap presses once, everywhere** (`main.tsx`): the second tap of a double tap is dropped, because it can land on a different control that slid under the finger (the next medicine's "Taken", "Delete" where "Save" was). Text fields are left alone. It is timed by the app (a second tap within 0.3 s and 32 px of the first), not read from the browser's click count, which not every phone reports for touch. Cost: tapping the same button twice within 0.3 s counts once.
- **Deletes are undone, not confirmed:** report, appointment, contact, meal and a remembered fact each show "Undo" for 7 seconds. A deleted report's photo leaves storage at once and is kept in memory only while Undo is possible. "Delete everything" and "forget conversations" in Settings keep their confirm sheet (too big to undo).
- **Back:** the app opts in to Android's predictive back. Sara takes the Back gesture only while she has something to go back to (a screen or an open sheet); on Home the phone shows its own back-to-home preview. **Back never closes Sara:** from Home she goes to the background and stays alive. Found on the A36 on 8 Dec: opened from a reminder or adb (not from her icon), Android would have closed her on Back and cut off an emergency in progress, so the shell turns that close into "go to the background". While an emergency runs Sara keeps the Back key herself.
- **Small controls answer a 56 px touch** through an invisible hit area; their drawn size is unchanged. Sheets close by swiping their handle down. A closing sheet takes no taps.
- **While Sara reads a photo** the page shows the grey shape of the answer (skeleton) instead of a spinner.
- **Corners:** cards, inputs, the voice card and report photos use smooth "squircle" corners where the WebView supports them (Chrome 139+), with a radius 1.5x larger so they look as round as before. Pills and circles stay round.
- **Reduced motion:** the app follows the phone's "remove animations" setting for its motion library too, and endless CSS animations stop instead of looping.
- **Sara's own earlier replies are a true record** (prompt rule): what she said was noted or saved, the app did; she never takes it back. **A message older than 10 minutes is sent to the AI with the time it was said**, so an old BP reading is not treated as happening now. **The voice follows the language the reply is written in**, so "say it in Telugu" is read by the Telugu voice.
- **A message never covers the button under the finger:** the "marked as taken · Undo" message shows in the top half when the tap was in the bottom half, and the other way round. Found on a 360×732 screen: it sat on Taken and Skip for 7 seconds, and a tap on Skip pressed Undo.
- **A report photo is stored only when the person presses Save.** Until then it waits in memory with the reading, so Discard, the back arrow, the phone's Back key or closing the app leave no copy behind (rule 7). Before, the photo was written first and the Back key left it stored.
- **No button inside a button:** the "+1" glass on Home's Food & water tile now sits beside the tile, so screen readers can reach it.

## 8 Dec 2026 (night) — Spatial UI on the voice screen, and Balu's bar for the whole app
- **Spatial UI on the voice screen: approved by Balu (8 Dec, "yes build it") and built the same night** (`app/src/screens/Talk.tsx`, the talk block in `app/src/styles.css`). The screen is a small room with three depths. Far: two glass cards that show what is true right now (the next medicine with "Due now" / "Late", water today); they show, they are not buttons. Middle: the orb, with two rings that swell with the voice. Near: Sara's answer as one glass card. When Sara answers, the far cards leave and the orb steps back, so the answer is the one thing to read.
- **Balu's bar (8 Dec): "real prototype not like demo", a premium app.** Applied as a rule for every screen: nothing on a screen that does not work, no made-up data. So two things from the mockup were left out: the "Remind me" / "Call Ravi" buttons under the answer and the "తె" language switch. Those features do not exist yet, and a button that does nothing is what a demo has.
- **One line above the orb:** a problem (microphone permission, voice not available), else what the person said, else "Tap the circle to talk". **"Online" needs no badge:** the status row shows only when the phone is offline or AI is off.
- **Three signs that cannot be mixed up, each with its word:** a red dot records, a ring turns while Sara thinks, bars move while she speaks.
- **A long answer never looks complete when it is cut:** it scrolls inside its card and fades at the bottom until it is read to the end (and at the top once scrolled). Health text cut without a sign could be taken for the whole answer.
- **The orb keeps its place.** It is drawn once and then fitted to the room it has (a new size would restart its WebGL picture). The far cards wait when there is no room beside the orb (short screens such as 360×640, or 360×732 with the offline row). On a short screen the answer card gives way and scrolls, so the orb and its rings stay clear of the person's words.
- **Far cards dim with brightness, never with opacity,** while the person speaks: a see-through card shows the ring behind it as a line through its words.
- **Glass:** one recipe for every glass piece, dark enough for light text (about 7:1). Only the answer card blurs strongly (22 px), the far cards lightly (8 px), the buttons not at all: the A36 holds 60 frames a second with it. With the phone's "reduce transparency" setting the glass becomes a plain dark surface.
- **Chips on the voice screen are 56 px high with 18 px text** (the design rule), and every chip now answers a press. The same chips on Check-in, Plan and Profile are still 48 px / 17 px: open.
- Suggested that night as the next design step: one living orb everywhere. Balu said yes: see the next section.

## 8 Dec 2026 (late night) — one living orb, and how the voice screen opens out of it
- **One living orb everywhere: decided by Balu (8 Dec, "Yes, build it") and built the same night.** The Home card, the bottom bar and the welcome screen show the same living orb as the voice screen (`MiniOrb` in `app/src/voice/Orb.tsx`), no longer a flat picture of it. Inside a button the orb is a picture, never a second button.
- **Light cannot glow on paper.** On the light page a halo is a grey smear, so there the orb casts a soft shadow instead (`paper`). On dark ground it glows.
- **The voice screen opens out of the orb that was tapped and closes back into the same one** (`app/src/core/grow.ts`; the "orb's move" block in `app/src/styles.css`). A dark disc grows out of the small orb, the big orb rises out of it, then the room lights up. Opening takes 0.5 s, closing 0.36 s: leaving is quicker than arriving. The Back button and the phone's Back key close it the same way.
- **Only transform and opacity may move.** The first version cut a growing circle into the screen (clip-path). On the A36 that ran at about 37 frames a second, and it stood still for 0.2 to 0.45 s while the page built the voice screen: opened cold, the circle was not seen at all. Now three layers lie over the two screens (the disc, the big orb, and on the way back the small orb), and they only move, scale and fade. The phone draws those by itself, so the move goes on while the page is busy.
- **The disc waits hidden behind the small orb, with a soft edge.** Its picture is tiny and gets stretched about thirty times: a hard edge turns into steps, a soft one stays round. It grows past the farthest corner, because the move slows down at its end and a sliver of the old screen would sit in that corner.
- **The next screen takes the place of the last one while the disc hides both,** so the change itself is never seen.
- **The phone's own bars (clock row, navigation row) turn dark when the dark reaches them,** not when the move starts: timed by the disc's own clock (on the phone it starts a frame or more after the move is ready) and by where its soft edge is half dark. Outside a move they change at once.
- **An orb that leaves the screen gives its picture back a second later** (its WebGL context). Giving it back at once cost the A36 30 to 40 ms in the very moment the next screen is built. A picture that is still on screen is never given back.
- **A screen that arrives this way has no entrance of its own:** the Home page uncovered by the closing does not fade in again, and the far cards of the voice screen wait until the orb has landed.
- **Back looks again at what is on top when it runs.** The closing starts a frame later; a screen that opened in that frame (an emergency) must stay.
- **With "remove animations", or in a browser without view transitions, the screen simply changes.**
- **The voice screen's glass is drawn once, unseen, just after the first screen stands** (9 Dec; the template in `app/index.html`, put on screen for a second by `app/src/main.tsx`). The A36 builds its drawing programs for soft shadows and frosted glass the first time they are on screen (0.6 s in all) and keeps nothing between starts: after every start the first opening halted twice, 0.3 s each. Three rules found on the phone: not while the app loads (the first screen came 0.4 s later); fainter than 1 part in 100 (at that its shapes showed on film; it is 1 in 200); never the class `talk-orb` in it (the move looks for that one, and two of them stop the move). **A new dark screen with glass of its own belongs in that template,** or its first opening halts. **The answer card is left out on purpose** (measured 9 Dec, `docs/BUILD_STATUS.md`): its first drawing waits 0.10 s, and with the card in the warm-up still 0.07 to 0.08 s, so it would make the standstill at start longer for a gain nobody sees.
- **The bar orb answers a press** (it gives a little), like every other control.
- **Suggested as the next design steps, not decided:** real one-tap actions under Sara's answers; then a soft sound with a light vibration when listening starts and stops.

## 9 Dec 2026 (afternoon) — what made every answer rough, as rules (numbers: `docs/BUILD_STATUS.md`)
- **A part that grows or shrinks from script during a move gets `will-change: transform`.** Motion sets a new size for every picture; without a layer of its own the A36 drew the answer card from scratch each time and lost every other picture. Only where measured: the far cards, the orb and the state pill do not need it.
- **Nothing slow runs on Android's screen thread while the page moves.** A bridge call made with `runOnUiThread` holds back every picture of the page until it returns. Speech: language and voice are set once per language (`Tts.tune`), and the page has that done at start (`prepareVoice`), in the standstill of the warm-up.
- **The emergency check never uses `String.matchAll` on its patterns** (`matchesOf` instead). The copy that matchAll makes loses its prepared form whenever the engine cleans memory: 40 ms on every utterance instead of 5.
- **Record the phone's timeline before guessing.** The guess here was the far cards' frosting; it was not. The timeline (`Tracing` over the debug connection) and Android's method trace (`am profile`) named all three causes in one answer each.
- **The answer card's first drawing stays as it is** (about 0.12 s once per start): the morning's decision stands.

## 9 Dec 2026 (night) — hands-free talk with "Hey Sara", and a muggu in place of the orb
- **Hands-free talk (Balu, 9 Dec: "i don't want like … again i want to press orb … when ever i say hey sara or sara it speak with me", like Gemini).** Built the same night in `app/src/voice/conversation.ts`. After Sara answers a *spoken* turn she listens again by herself. Silence, or a goodbye ("bye", "that's all", "stop", "good night", బై, ఇక చాలు), ends the conversation. While the app is open and Sara is idle, the microphone then waits for her name ("Hey Sara", "Sara", "Sarah", సారా). Her name with a sentence ("Hey Sara, call my son") is answered in one go; her name alone makes her listen.
- **What the microphone hears while she waits is searched for her name and dropped:** not shown, not stored, not sent to the AI. The sound itself goes to the phone's own speech service, as with every tap to talk (on the A36 that is Google's `com.google.android.tts`; offline only when the language pack is installed).
- **Only while Sara is open on the screen.** Behind another app the phone closes the microphone (`MainActivity.onPause`), and the wait stops. "Hey Sara" with the screen off would need a background microphone service and a real wake-word engine: not built.
- **She never asks for the microphone by herself.** The wait starts only when the microphone was already allowed by a tap to talk. One switch: Settings → Hands-free: "Hey Sara" (`settings.handsFree`, on by default because the founder asked for it).
- **A typed or tapped question does not open the microphone afterwards;** only a spoken one does. Sara cannot be interrupted by voice while she speaks (she would hear herself): tap to interrupt, as before.
- **No waiting during an emergency or on the welcome screens** (`canWait` in `app/src/App.tsx`). "Hey Sara" opens the voice screen from any screen, except on Night Guide, where she listens in place.
- **Open, for Balu to decide:** while she waits, a cry for help *without* her name ("help!", "I can't breathe") is not acted on, because the television or a visitor would set off the emergency flow. "Sara, help me" starts it at once (tested). The other choice is to act on danger words without her name and rely on the 5-second "I'm OK — cancel".
- **Goodbye is decided in the brain** (`BYE` in `app/src/brain/rules.ts`, reply field `end`), like everything Sara says. "Thank you" alone does not end the conversation.
- **"What's up?" (Balu, 9 Dec: "it taking wrongly").** There was no rule for it, and the phone's recognizer often writes it as "WhatsApp". Now "hey buddy what's up", "WhatsApp", "how are you", ఎలా ఉన్నారు get a warm line and "How are you feeling today?". "Hey buddy" and "hi dear" are greetings. What Sara actually heard on his phone that time was not read (his chat text is never printed).
- **Silence is not an error:** the phone's "speech timeout" no longer shows "Voice is not available right now".
- **REJECTED by Balu the same night ("i don't like it i mean design"): the orb is back everywhere, and design waits until he brings it up.** What had been built: **a muggu of light in place of the orb** (his words before it: "everyone use orb … build newly futuristically new design"). Sara's face is the pattern drawn each morning at a Telugu doorstep: unbroken lines of light looping around dots (`app/src/voice/Orb.tsx`, same component and names, a new shader). Idle: it breathes and one light travels the line. Listening: the loops swell with the voice. Thinking: the weave sways and the light races. Speaking: it turns warm and rings run outward. On the light page it is drawn in ink with a warm centre dot (light cannot glow on paper). Drawn small (Home card, bottom bar) it has thicker lines and no border dots. Everything around it (the move out of the tapped figure, the rings, the warm-up) is unchanged. **To go back to the orb:** copy `backup/2026-12-09-before-hands-free/app/src/voice/Orb.tsx` over it and restore the hint text "Tap the circle to talk" in `app/src/core/i18n.ts`.
- **Checked:** 520 tests pass (45 new, `app/src/brain/handsfree.test.ts`); the whole loop was driven in the browser preview with a pretend microphone (tap, answer, listen again, overheard talk ignored, wake by name on the voice screen and on Home, goodbye, emergency words, the Settings switch). **Not checked yet on the A36:** real speech, how often the recognizer hears "Sara" right, whether each new listening session makes a sound, the cost of restarting the recognizer every few seconds (screen thread, battery), and the muggu's look and smoothness on the phone.

## 10 Dec 2026 — Sara answers health questions like a doctor, also without internet
- **Why (Balu, 9 Dec night):** "when i say i am losing hair fall or headache it is like noted but when i ask August ai it behaving like doctor my sara should it like that … hair fall body pains pregnant women's problems and safety periods men's health everything … in offline also sara should answer". Noting a symptom is not an answer any more: the check-in is still filled, and the health answer follows.
- **What an answer is:** what it usually is → what helps at home → when to see a doctor → when to go to a hospital at once → one question ("How long have you had this?"). The reply to that question is weighed against each topic's own limit (`days`). She says she is not a doctor once per conversation, not in every answer.
- **What an answer never is:** a diagnosis as a fact ("you have typhoid"), a dose, or a change to a prescribed medicine. A medicine from the shop is named only "as the pack says", and people who take regular medicines are told to ask first. Tests check every text for this.
- **Offline first:** 112 topics in 7 files (`app/src/brain/health/data/`), English and Telugu, inside the app. With internet, a key and AI on, Claude answers and gets the topic's text as its safety base.
- **Our own words, not copied.** Balu suggested copying from August, ChatGPT or Google. The answers are written new by Claude, following the general advice of public health bodies (NHS, WHO, India's health ministry and ICMR, FOGSI, IAP) **from its own knowledge: the lines were not looked up one by one.** Copied text belongs to others, and nobody could say where a wrong line came from. **No doctor has read them yet: that must happen before real patients use Sara.**
- **Order in the brain:** emergency check → everyday rules → Claude (when on) → Sara's own health answer → "I'm offline". Nothing about health comes before the emergency check.
- **After a "see a doctor today" warning only two kinds of text may follow:** first aid (bites, burns, cuts, low sugar …) or the same trouble in more detail (`FIRST_AID`, `SAME_TROUBLE` in `health/index.ts`). "Chest discomfort: see a doctor today" must never be followed by a calm text about acidity.
- **"Less" is not always better:** "the baby moves less" was answered "I'm glad it is better" in a test. Now only a *complaint* that is gone counts as better, and less movement of an unborn baby is a warning of its own in `emergency.ts`.
- **Who is ill matters:** a child gets the child's answer and a pregnant woman the pregnancy answer, whichever word was strongest. Somebody else's illness ("Amma has fever") is answered, but never written into the speaker's own check-in, which a doctor may read (an old bug, found here).
- **Photos (camera button on the voice screen):** Sara looks at a rash, a wound or swelling and says what it could be. Needs the internet and the key; the photo is sent once for the answer and not stored. Offline she says so and asks for words instead.
- **"I can't sleep" by day, or every night, is a health question;** at night it still opens Night Guide.
- **How it is tested:** pretend people from all over India (`health/users/*.json`) ask in English, Telugu and Telugu in English letters. `VITE_MISSES=1 npx vitest run src/brain/health/users.test.ts` lists every miss. The bar: more than 90 % answered with the right topic, and **no emergency missed, ever**.
- **Words no key knows (10 Dec, morning):** offline Sara also compares the sentence with about 1,750 sentences people said (`health/guess.ts`, `say.json`). Sure → she answers, starting "I think you mean …. If not, tell me in other words." Not sure → **she asks back instead of guessing:** "Is it about a fever, or …?". She learns this in small steps while the phone is idle, so no screen waits for it.
- **Three nets for an emergency, because no list of words is complete:** (1) the fixed rules in `emergency.ts` start the emergency screen; (2) `soundsUrgent` (nearest known sentence, `urgent.json`) never starts anything, it only puts one line about 112 and "help" before the answer; (3) whenever Sara is not sure or does not understand, the first thing she says is "If someone is in danger, call 112 or say help".
- **The net adds words only, it never starts the emergency screen:** about 1 calm sentence in 15 gets the extra line; a false alarm on the full screen would cost trust.
- **"From yesterday / from this morning" means it is still going on** (Indian English). It was read as "over" and lowered the alarm.
- **Labour pains every 1 to 3 minutes = emergency screen; every 5 minutes = see a doctor today plus the labour answer**, which says when to go.
- **A missed contraceptive pill is never marked as a missed medicine,** and a complaint after a meal is not a meal log.
- **Sara does not promise reminders she cannot give:** asked for a free reminder she says she reminds only of saved medicines and appointments. (Replaced the same afternoon: she can set them now, see "10 Dec, afternoon".)
- **Numbers that may be quoted (offline, at first sight, before learning from the lines):** 100 new people, 200 sentences: 149 right, 8 asked the right question back, 43 missed; 19 of 20 emergencies got an urgent answer. Four harder emergency batches written to break her: the rules started help for 33 of 48, 30 of 48, 25 of 48 and 15 of 40; in the last one 14 more got "doctor today" or a 112 line and **11 of 40 got neither**. All are fixed, but new wordings will slip through again. "904 of 910" is the score on sentences she has learned from: never quote it as her real score.

### Finale posts (10 Dec 2026)

- **Only the ticket is shown, never a picture of Sara or the app** (Balu: "just share ticket tell about sara that's it"). Sara is told in words. The barcode is covered in every picture that leaves this folder.
- **Instagram means a story, not a post or reel** (Balu). Stories can only be made on the phone.
- Live since 10 Dec: LinkedIn post (ticket + text) and Instagram story (11:18, mentions @scaler_official, gone after 24 hours). Pictures: `docs/finale/ticket-no-barcode.jpg`, `docs/finale/instagram-story.png`.
- **Finale speech (10 Dec):** `docs/finale/speech.pdf` (source `speech.html`) and `listen-and-repeat.mp3`. One speech in five parts, so one minute, two minutes and three minutes with the demo use the same lines. Demo: the doctor's visit, then "Sara, help me" in simulation. On stage Hands-free is off, because Sara would hear her name in the speech. Only true things are claimed; the money answer is a suggestion, Balu has not decided it.

## 10 Dec 2026 (noon) — location, places near me, and writing down what the doctor says

Balu asked for all three on 10 Dec, with free tools only ("i have no money use free tools location where important").

### Where am I
- Sara says the address **and how exact it is**. "100 percent exact" is not possible with any phone; she never claims it. On the A36 indoors: 5 to 14 m, after 3 to 15 s. While she looks she says "One moment", after 1.5 s.
- **Android 12+ must be asked for `QUALITY_HIGH_ACCURACY`** (`Locator.java`). Without it the combined source runs at "balanced" and stayed at 200 m in the same room.
- Less sure than 50 m: "You are near …", without a house number. A position older than 2 minutes is never passed off as this one.
- Location is used only when the person asks (or in an emergency text), never in the background. Her line with the address does not go to Claude with the next question; a search near here sends the position rounded to about 100 m.

### Hospital or medical store near me
- **Booking an appointment (Balu, 11 Dec, 10:30 PM: "appointment book sara should book"): Sara cannot book, and says so.** There is no service in India that lets an app book at any hospital. What she does: finds the best rated place (one), opens the phone with its number from Google (the person presses Call, like 112), and when they tell her the day and time she saves the visit and reminds. She never says "booked". A named doctor with a day and time stays a visit in the own list; is the doctor in Family with a number, she offers to call. "Which doctor?" answered with "any good one": she looks for one.
- **"One" means one; a town that is named counts** ("one hospital only in Tirupati" is searched there, not around here). Advertising in a shop's name ("… - Multispeciality Hospital in Tirupati") is not read aloud.
- **The free Google demo key works, with stars** (Balu entered it himself, seen on his pictures of 11 Dec, 10:30 PM). It is for testing only: 100 questions a day, not for real users. A real launch needs a key with billing.
- **Star numbers come only from Google.** No free source without a key has them. With a Google Maps key (Settings, optional) Sara names the best three by stars and number of reviews, open ones first. Few reviews count less: 5.0 from 3 people does not beat 4.6 from 900.
- **Without a key** (now): the nearest three from OpenStreetMap (Photon), then she offers the Google Maps list, which shows the stars. She says that she doesn't know every place: in a real try Google had a hospital at 650 m where the open map's nearest was 2.4 km. So a place more than 1 km away is never offered as simply "the nearest".
- "Yes", "the second one" or the name opens the way in Google Maps; the person presses Start there.
- **11 Dec, 10 PM (Balu's two pictures):** "show me", "open it" are a yes to what she offered. "Suggest one" gets one place, its distance, and the way; she says that Google Maps may know a nearer one. Asked for a *good* one without stars, she says that she can't see them.
- **A goodbye is never a yes** ("okay bye" opened Google Maps, and after "Shall I call …?" it would have called). One place decides it: `YES` in `rules.ts`.
- The free map knows one medical shop name in all of Tirupati (asked 11 Dec, 25 km around the centre). So without a key the answer there is always Apollo Pharmacy.
- Google's free Maps Demo Key (developers.google.com/maps/demo-key): no card, 100 searches a day, **for trying out only, not allowed in a product with real users.** Not tried yet. Google's page (read 11 Dec) lists the Places API, but says "user-submitted photos and reviews" are left out; whether star numbers come, it does not say: try it. He creates and enters it himself. A real launch needs a paid-plan key behind a server.

### The doctor is speaking, remember it for me
- Sara writes silently and sorts it at "that's all" into food, habits, precautions, medicines and next visit. Nothing is saved before the person confirms. What she is not sure of is listed, never guessed. The doctor's own words stay readable in the plan.
- **The microphone must stay open the whole time** (`startListening(lang, true)`, Android's segmented session). Opening it again after each line lost a whole sentence in a real try with voices from a loudspeaker; nonstop kept 5 of 5 with 0.9 s between them.
- A doctor's warning ("if you get chest pain, come at once") is not an alarm while she writes. "I have chest pain" always is.
- Her lines are in memory only until the confirm screen; if Android closes Sara in the middle of a visit they are gone.
- Afterwards: "what did the doctor say about food?", "can I eat …?", a gentle reminder when a noted meal goes against the advice, and one quiet note a day at 9:00.

### Two medicine faults found while trying it as a new user (both fixed)
- **The same medicine twice.** The doctor repeats a medicine that is already in the list: it was saved a second time, with two sets of reminders. Now the confirm screen asks (use the new one, keep the old one, my doctor wants both) and does not save without an answer. A brand and its generic name (Glycomet, Metformin) are not recognised as the same.
- **"Late" for a dose from before the plan.** A plan saved at noon showed the 8:00 tablet as late. A dose that had passed when the medicine was saved no longer counts.

### And one old fault in the voice
- Tapping the microphone while Sara waited for her name gave "Voice is not available". Android's speech service needs a moment after a session is closed; a start that fails at once is now tried again (up to 6 times, 80 ms apart). Every tap in the tries after that opened the microphone in 0.3 to 0.6 s.

## 10 Dec 2026 (afternoon) — reminders by voice

Balu: "Yes, build reminders". "Remind me to drink water at 5" was the one everyday sentence Sara had to refuse.

- **She says back the day, the time and the words** ("Okay. I'll remind you today at 5 in the evening: drink water."), so a wrong one is heard at once. No time said: she asks for it. Nothing said to do: she asks what. "No" ends it.
- **Works without internet** (`app/src/brain/reminders.ts`): English, Telugu and Telugu in English letters. Claude has the same two tools (`set_reminder`, `cancel_reminder`) for the hard sentences, behind the same checks.
- **Once, every day, every week, every few hours, three times a day, in 10 minutes, alarm, wake me up.** Every few hours rings only from 8 in the morning to 9 at night. Not possible, and she says so: every month; more often than every hour. A place ("when I reach home") is not understood offline: she asks for a time.
- **"At 8" without morning or evening** is the next 8 o'clock. An alarm or "wake me" for tomorrow is the morning.
- **Never a second reminder for taking a medicine that is in the list**, by voice, by Claude or on the screen: the dose could be taken twice. She says when she already reminds of it. Buying a medicine, asking about it or giving one to somebody else is an ordinary reminder. And "stop the metformin reminder" is refused: only a doctor stops a medicine.
- **It rings like a medicine** (alarm volume, also when the ringer is silent, then her voice reads it), with **Done** and **Snooze 10 min**. Unlike a medicine it is not repeated by itself, never counts as missed, and no family member gets a text. Its own channel in Android's settings: "Your reminders".
- **Emergency words always go first:** "I have chest pain, remind me at 5 to call the doctor" starts help and sets nothing.
- **On the screen:** Home → "Visits & reminders" (was "Appointments"): list, add, change, remove with Undo. Home's tile shows whichever comes next.
- Medicines are handed to the phone before own reminders, so a full list (500) can never push a medicine out.
- **While a reminder is read aloud the microphone is closed** (also for medicines; an old gap found here). Otherwise Sara hears herself: the reminder would be answered, or written into the doctor's words. She goes on listening afterwards by herself. Android reports the end with `reminderSpoken`; if that never comes, the microphone opens again after 40 s. An emergency never waits for a reminder to end.
- **An alarm rings until it is stopped** (Balu: "Yes, make it ring", same day). One short sound does not wake anybody. "Wake me up", "set an alarm", a timer, and a reminder whose words are "wake up" are alarms; every other reminder rings once. A switch in the form ("Ring until I tap Done") decides otherwise, and the person's choice wins.
  - The phone's own alarm tune, vibration, and every 25 s Sara says what it is for. After 10 minutes with nobody there it goes quiet and the notification stays. On a locked phone the screen wakes and shows the time, the words, **Done** and **Snooze 10 min**; Back does not close it (it would ring on without buttons), and swiping the notification away counts as Done.
  - **An alarm never covers an emergency:** help that starts stops the alarm, and an alarm that comes due during help stays silent. During a phone call, and while a medicine is read aloud, it is only a quiet tune.
  - Her words name the set time ("this is your alarm for 7 in the morning"), never "it is 7": after a snooze that was wrong.
  - Alarms are handed to Android as real alarm clocks (`setAlarmClock`): a sleeping phone does not hold them back.
- Not built, because nobody asked: reminders for a place, every month, or for another person's phone.

## 10 Dec 2026 (evening) — Balu does not like the orb; he wants living light from the lower edge
- **Balu, in his words:** "i don't like orb in that add this i want exactly like this" with an Instagram post (ux.amish, "UI That Feels Alive",
  slide 2: the "Voice" panel by Jakub Antalik). He also asks for motion, a logo and icons in that look, and which style fits Sara: neumorphism, minimalism or liquid glass.
- **This wins over two older rules:** the orb everywhere (8 Dec), and "no purple gradients" for this light only: its colours follow the post.
- **The code is our own.** "Voice" is not among the libraries the maker's site calls free, so nothing was copied. Ours: one WebGL shader, `app/preview/Light.tsx`.
- **Suggested (Claude), not yet decided by Balu:** minimalism for every page that is read; liquid glass for the voice screen and the buttons; no neumorphism
  (the button has the colour of the card, old eyes do not find it). Logo: a soft dot over the rising light, so a person made of light.
- **State: a preview only.** `app/preview/` (dev server, `/preview/`), not in the build and not in the app. Pictures and video: `docs/design/new-look.mp4`, `three-styles.png`.
  Not measured on the A36 yet.

## 10 Dec 2026 (night) — liquid glass is the look of the whole app
- **Balu chose it:** shown three styles, he sent back the picture of the liquid glass card and wrote "i like this". Built into the app the same evening.
- **What it is:** a dark stage (`#0C0F10`), a coloured light behind every page, cards of dark glass with a bright upper edge, one lit teal button per card.
  The voice screen is one dark pane: big words, Sara's light rising from the lower edge, higher and livelier while she listens, thinks or speaks.
- **Gone:** the orb (`Orb.tsx`), the far cards and the state pill of the old voice screen. Way back: `backup/2026-12-10-before-new-look/` (code and the app file).
  The preview pages he chose from: `backup/2026-12-10-look-preview/`.
- **"I took it" is a lid:** it swings up and shows "Taken / Undo" for 5 seconds before the next medicine comes. A medicine marked by mistake is put back with one tap.
- **Rules found while building:**
  - Contrast is measured on the finished picture, over the light. Small grey text needed a lighter grey and the light behind pages a lower strength (.7) to stay above 4.5.
  - `body` has no background of its own: it would cover the light, which stands behind the page.
  - One `backdrop-filter` only (the bottom bar). The cards are not blurred, they only look it.
  - The stage colour stands in three places that must agree: `--paper` in `styles.css`, `PAGE` in `bridge.ts`, `STAGE` in `MainActivity.java` (and `stage` in `styles.xml`).
  - The lid button has words only: in Telugu a tick beside them was squeezed to a dot.
- **For tests in a browser:** switch speech recognition off or put a pretend one in. It listens to the laptop's real microphone, also in a hidden window
  (found 10 Dec: a test page had written down two words nobody had typed, and a test sentence pushed in while the microphone was open started the emergency page twice, in simulation).
- **The first page after a start does not fade in.** The phone halts over a second while it draws it; a fade froze half pale (A36, 10 Dec). Later pages fade as before.

## 10 Dec 2026 (late night) — five points from the design review, and larger small text
Balu, about the review's points: "yes fix them in new chat not in this chat". Words, order of the parts and letter sizes only; no new feature.
- **A button says what the person does, a state says what is true.** Button: "I took it" / "వేసుకున్నాను". "Taken" / "వేసుకున్నారు" stands only on a dose that
  is recorded. The same on the notification (`Reminders.java`).
- **Emergency words say only what really happened.** In simulation every line, the spoken start and the end say "Simulation" and that nobody was called.
  In real mode she says what she did ("I opened the call to 112"), never that 112 was reached. The end (`outcome()` in `flow.ts`) names who answered and who did not,
  and says "Please call 112 yourself" when the call could not be started. Order 112 → neighbour → family, countdown and steps are unchanged.
- **"Everything stays on this phone" is gone, it was not true.** Settings → Your data now lists what leaves the phone, when and to whom: AI answers (Claude by Anthropic),
  voice (the phone's speech service), location (map service), your people (only in Real mode). **Whoever adds a new service or sends more must change this list too.**
- **Long health answers come in short parts** (`app/src/brain/answer.ts`, `app/src/ui/Answer.tsx`): "When it is urgent" on red glass first, then the rest in its own order:
  parts of at most two sentences, "When to see a doctor" under its own heading, her question last. Screen only: every sentence stays word for word, what she speaks is unchanged, no buttons under answers.
  A test checks all 112 topics in both languages: no sentence lost, every sentence with 112 stands in the urgent part.
- **"4 still to take" is now "2 are late and not marked yet. 1 is due now. 2 are for later today."** "Not marked", because Sara does not know whether a late dose was taken.
- **1rem (18 px) is the smallest text.** Smaller only where a word has a fixed narrow place (bar names, faces, week days, date chip): these grow with the screen width up to 1rem.
  On narrow phones or with the largest letters a button goes under the words instead of over them (`.list-row.fit`, `.order-card`).
- **On a low screen (under 700 px) Night Guide** has smaller buttons without icons, so Sara's words keep room. "Simulation · no real calls" stands above
  "I need help now": at the lower edge the light shone through it. What "Stay with me" does stands with Sara's words,
  not at the lower edge, and steps aside while a long answer is shown. Words that do not fit scroll; before, they ran under the microphone.

## 10 Dec 2026 (late night, 11 PM) — Sara is for everyone
Balu: "one thing i need it is not only olders it is for every youngsters, men's, women's, child, children's, for everyone. in the world family's examples
a girl living sparte for studies men working in office with family another another examples in real world keep it mind do design"
- **Decided:** every design fits everyone, from a student to a grandfather. It was in the spec from the start ("not limited to ... elderly people"). "Easy for a 70 year old"
  was Claude's wording in the design request of this evening and is replaced.
- **People to check every page with** (1 and 2 are Balu's, the others are Claude's examples):

| # | Who | What matters |
|---|---|---|
| 1 | Girl, 19, studies in another city, hostel | no medicines; periods, stress, food, fever alone at night; others can see her screen |
| 2 | Man, 35, office, wife and children | little time, one hand, often cannot speak aloud; also cares for his parents |
| 3 | Mother, 30, small child | fever at 2 at night, the child on her arm |
| 4 | Pregnant woman, 27 | visits, food, warning signs |
| 5 | Boy, 15 | skin, exams, sleep; shy to ask |
| 6 | Child, 8, with a parent | simple words; never alone with medicines |
| 7 | Father, 62, alone in a village, Telugu only | sugar, BP, medicines; his son is far away |
| 8 | Driver, 40 | bright sun, cheap phone, weak network |

- **What follows for the design (Claude):** not the look of an app for old people or of a hospital. Large text, large buttons and contrast stay: they help everyone.
  Home is useful without a medicine list. It uses only what the person told Sara, never a guess from age or sex. Private topics (periods, sexual health, mood) do not stand large
  on Home or in a notification unless the person asked for it.
- **Unchanged:** 112 → neighbour → family. In a hostel the person nearby is a room-mate or the warden: today entered as neighbour with that relation. Other words there: not decided.
- **Not there today:** one phone holds one person (`AppState.profile`). Profiles for children or more family members are new work, not decided; using Sara under 18
  also needs rules about a parent's consent (check the law before a launch).

## 10 Dec 2026 (night, after the review fixes) — three new designs, Balu chooses
Balu: "Make Sara look and feel like a premium, world class app: colours, logo, icons, every page and how it feels to use. … Keep the dark glass and the living light.
Show me 3 pictures of the new design first. Build only after I choose one." Then: "Sara is for everyone, not only for older people. … Show each design for three people:
a student girl in a hostel, an office man with a family, and an older father."
- **Pictures:** `docs/design/2026-12-10-new-design/design-1.png` (Lamp light), `design-2.png` (Light of the day), `design-3.png` (Clear glass). Their source: `app/preview/` until
  11 Dec, then `backup/2026-12-10-before-light-of-the-day/`. **His choice (10 Dec, 11:17 PM): "Design 2", Light of the day.** Built on every page the same night, see the next part.
- One family, each with an own phone: Anu, 19, hostel; Kiran, 35, office; their father Rama Rao, 62, village, Telugu. Examples made up by Claude, not real people.
- **The same in all three designs (Claude's proposals, they come with his choice):**
  - The top of Home is the next thing the person told Sara: a medicine, an own reminder or "How are you today?". Without medicines no pill is seen anywhere.
  - The second name in the bar is "Medicines" for a person with medicines and "Reminders" for a person without (both pages exist today).
  - Typing stands on Home beside talking: in an office or a hostel room people often cannot speak aloud. Whoever types gets the answer without sound.
    Built with the design (`quietly` in `handleUtterance`); emergency words are still spoken.
  - Periods, mood and other private things are never on Home. Letters of 18 px or more, contrast 4.5 or more, tap areas of 56 px high or more (measured on the pictures).
- After the choice: build it on every page, then remove what looks made by AI (unslop), check letters and tapping; the phone comes when the design is finished (his words).
- The drawn tablet in design 1 is a sign, not the real medicine: it must never look as if Sara knew its colour.
- **Two wrong offline answers, found on the way and fixed the same night** (in the code, not on the phone yet; way back: `backup/2026-12-10-before-offline-answer-fixes/`):
  - "I have fever and I am alone in my hostel room" got the advice about sadness. Where the person is (alone, hostel, room, room-mate, "ఇంట్లో ఎవరూ లేరు") comes with any trouble and is not the trouble:
    these words are set aside (`withoutPlace` in `text.ts`) when a body complaint is named. They count as before when the rest still sounds like a low mood ("I feel alone", crying, talk of dying):
    that answer carries the helpline number. The emergency check and the 112 line still read the whole sentence. "ఒంటరిగా ఉన్నాను" beside a fever no longer puts "Low mood" into the check-in a doctor may read.
  - "ఉదయం మందు వేసుకున్నానా?" gets the same list as the English question. All 14 sentences Home suggests are now a test (`rules.test.ts`): change both together.
  - Checked: 2,490 known sentences with the old and the new code; only the meant ones changed, emergencies 730 before and after.
- **Whoever is unsure gets no mark (Balu: "Yes, fix it").** "I don't remember if I took my medicine", "I think I took it", "maybe", "not sure" marked the dose as TAKEN, also with internet and also for "yesterday";
  in Telugu ("వేసుకున్నానో లేదో గుర్తు లేదు") she talked about a pregnancy test. Now Sara marks nothing, says what is marked and what is not (today, or yesterday when asked), sends the person to the strip or the box,
  and says: still not sure → do not take it again before asking the doctor or pharmacist. She never says "due now" or "when you take it" there. Code: `unsureDose` in `rules.ts`; Claude's tool `log_dose` has the same rule.
  Checked: about 1,900 made-up sentences and 2,526 known ones, old against new. Way back: `backup/2026-12-10-before-unsure-dose-fix/`.
- **"I feel like dying": helpline numbers first, not the emergency screen (Balu, 11 Dec: "Helpline numbers first").** Both numbers stand in the first sentence (112 in danger, Tele-MANAS 14416 to talk), then 'say "help"',
  then a doctor today if it is pain or illness, then the offer to call. The same with and without internet: the AI is not asked. Said beside another warning ("my sugar is 55 and ..."), the numbers come first and the help for that warning follows.
  Also for "I am dying", "చచ్చిపోయేలా ఉంది", "ప్రాణం పోతున్నట్టు ఉంది". "I want to die", "చచ్చిపోవాలనిపిస్తోంది" and chest pain stay RED. Not meant: "dying to see", "of laughter", "my hair", "ప్రాణం పోతోంది" (it hurts a lot). Code: rule `dying` in `emergency.ts`, `amberReply` in `rules.ts`.
- **"I forgot and took it again" is a double dose** (also "took another one", "మర్చిపోయి మళ్ళీ వేసుకున్నాను", and for a parent): do not take more, doctor or pharmacist now; nothing is marked. "Forgot yesterday, took it again today" and morning + night are the plan and no warning.
- **"Call 14416" opens the phone's dialler with the number; the person presses Call (Balu, 11 Dec: "Yes, fix both").** Action `helpline.call`, `helpline()` in `rules.ts`, `App.tsx`, the bridge's `dialEmergency('14416')`: no Java change.
  Only when they ask for it: "I feel like dying", "is it free to call 14416" and "I don't want to call the helpline" never open it. Also in practice mode, because opening the dialler calls nobody. The microphone stays closed afterwards.
  It is looked at before her own open question: "call 14416" after "Shall I call Padma?" rang Padma before. The emergency flow and its order are unchanged.
- Checked: 2,625 known sentences, old against new: emergencies 748 before and after, no warning lost. Way back: `backup/2026-12-11-before-dying-and-again-fix/`. The Telugu wording is not checked by a person yet.
- **Another day never marks today's dose (Balu, 11 Dec: "Yes, fix both").** "I took my medicine yesterday" marked TODAY's dose. Now `dayGone` in `datetime.ts` reads yesterday, last night, the day before, "before 2 days", a week day, a date (EN + TE):
  - **Clear which dose** (the only one that day, a named medicine with one dose, "all"): marked for that day, and she says the day and "Nothing is changed for today". `dose.mark` has an optional `date`; without it, it means today.
  - **Not clear which dose:** nothing is marked, she asks "Which one was it yesterday: …?" and understands "the night one", "both", "all", yes or no.
  - **Not clear which day** (two days, "since Monday", "last week", "yesterday's tablet", a day to come, a day that belongs to something else: "I went to the doctor yesterday and I took my tablet"): nothing is marked, she says so and gives an example sentence.
  - Forgotten or missed on another day: always "don't take a double dose", never "when you take it".
  - **Through Claude the same:** `log_dose` must name the date; no date, a date to come, or another day than the person said: refused, and Sara says that nothing is marked. What was marked for another day she says in her own words, not Claude's.
  - Checked: about 9,000 made-up sentences, none marks today; 2,625 known ones old against new: emergencies 748 = 748, no warning lost, 6 answers changed, all meant. Way back: `backup/2026-12-11-before-yesterday-and-dial-fix/`. Not checked with the real Claude or on the phone.
- **Found, not fixed:** "Did I take my medicine yesterday?" lists today's medicines. "Call Ravi" right after "Shall I call Padma?" calls Padma.

## 11 Dec 2026 (after midnight) — "Light of the day" is the look of the whole app
Balu chose design 2 out of three. The dark glass and the living light stay (his words: "Keep the dark glass and the living light"); what is new:
- **The light follows the hour:** gold in the morning, teal and blue after noon, coral in the evening, blue at night (`data-day` on `<html>`, set in `main.tsx`; colours in `Light.tsx` and
  `--lit`, `--now`, `--sky` in `styles.css`). Stage: deep blue `#06142F`. Keys: peach with dark letters. **Two things do not follow the hour:** red is only for danger ("When it is urgent" stands on
  red glass at every hour), and listening, thinking and speaking stay clearly different: one arch, a drop that runs, a row of hills; red dot, ring, bars. Also as a still picture (reduced motion).
- **Home is the person's day from top to bottom:** "Now" with one thing to do, below it what comes later, then six doors. Without medicines no pill is seen and the second name in the bar is "Reminders".
- **Logo:** an S, day half peach, night half blue (`Logo` in `icons.tsx`; the app icon, the themed icon and the status-bar sign are the same drawing). Never bring back: orb, muggu, neumorphism, the soft dot.
- **Letters:** Lexend (made for easy reading) with Noto Sans Telugu. Nothing under 18 px, also on a 360 px wide phone.
- **Talk and Type stand side by side in the bar.** A typed question is answered without sound. An emergency is spoken in any case.
- **Words:** no middle dots, no "word — word", no exclamation marks. "Visit" instead of "appointment" on the pages. The example family is called "example", not "demo".
- **Contrast rule:** 4.5 or more measured over the light, at all four times of the day: morning is the brightest. After a change of `--sky`, `--lit` or `--glass` run `contrast.mjs` with `HOUR=7.5`.
- **The app's own colours, not the person's:** age and sex change nothing. (Rule of "Sara is for everyone".)
- **Found by a second checker who tapped through the app as the eight people, fixed the same night:**
  - **Two doses of one medicine open at the same time** (the morning one was forgotten): each card says which dose it is, warns not to take both together and sends the person to the doctor or pharmacist.
    After one of them is taken, the other card says when. Sara does not decide which one to take.
  - **Nothing is filled in that the doctor did not write:** a new medicine starts without a dose and with "Any time" (before: "1 tablet", "After food"). A time chosen but not added counts too.
  - **A phone number without a name is kept** as "Neighbour" or "Family" (before: lost without a word). Emergency order unchanged.
  - The bar of a running simulation says "Simulation: nobody is really called" on every page.
  - The first start always shows Home, also at night; Night Guide opens from the next start on. The first steps have a way back.
  - A message goes with the next tap, so its Undo never belongs to an older step. Back returns to the place where a page was left.
  - Without an AI key "Add medicines myself" stands first. Sara's example sentences stand in `brain/examples.ts`; a test asks each of them without internet.
  - A saved medicine says "This is what you saved" (before: "exactly what your doctor wrote", also for a typed one). **Not built:** correcting a saved medicine; today: stop it and add it again.
- **The page reaches the edges of the screen (phone check, 11 Dec morning):** it lies under the status bar and the gesture line; Android tells how high they are (`safeArea`, `docs/NATIVE_BRIDGE.md`) and the page leaves the room
  (`--sat`, `--sab`). Every new page or sheet must use both. Only the keyboard and a bar with three buttons push the page up.
- **Two lines in the Talk button: the light starts below the second one** (`.speak:has(small) .light`). `contrast.mjs` now has a pretend microphone, so this line is measured too. It also says if Sara was not speaking while it
  measured: then a file was changed while the dev server ran; start the server again.

## 11 Dec 2026 (morning) — The whole health list, and "this is not a chat"
- Balu: "build all this step by step it should all this in offline as well as online", "sara should answer everything". List, test questions and plan: `docs/ideas/2026-12-11-health-*`.
- Balu: "Sara is a voice health companion, so it should be very professional, and this is not a chat." Answers are made to be heard: short, calm, one question at a time, no lists.
- Order (set by the plan, not by him): first the answers that can hurt someone, then every line of the list offline, then one question at a time, then the same online. Body map, skin photo questions, My Health and more topics come after the finale.
- He allows asking August AI, ChatGPT and Wikipedia. Facts come from WHO, NHS, MedlinePlus and the Indian health ministry, in our own words; the others only show how people ask. No doctor has read the answers yet.
- **How she decides what to say** (chat 4, 11 Dec, all in `app/src/brain/`):
  1. `emergency.ts` (rules for one part of a sentence) and `signs.ts` (new: about 140 rules for 110 kinds of danger; they look over the whole sentence, words in any order, English, Telugu and Telugu in English letters) run first, at every sentence.
     Three levels: red = emergency steps; amber with "hospital" = "go to a hospital now"; amber = "see a doctor today". Each has its own sentence of first aid and never an open question after it.
  2. **She remembers danger for 10 minutes:** "I have pain", then "in my chest" is read together. Two complaints that have nothing to do with each other can raise a warning too many (about 2 in 100 random talks). We accept that.
  3. `health/ask.ts` (new): after a complaint **one question at a time** (where exactly, which side, since when, how strong, does it stop you walking or sleeping), then what it can be, what to do, when to see a doctor. Every answer passes the
     warning check first; a new topic or "bye" ends the questions.
  4. `health/guess.ts`: she names a topic she only guessed ("I think you mean ...") and asks back when unsure; far-off guesses are not said at all any more.
- **Two people are two patients** (found by chat 3, 11 Dec noon): the speaker's belly pain is never read together with a son's fever. What was said before counts only if it is about the same person
  (`samePerson` in `health/index.ts`: "he", "she" and sentences without a person belong to the person named last). One exception, on the safe side: when the new sentence names nobody, or says of somebody else no complaint
  ("my wife is not at home", "don't tell my mother"), an **emergency** still counts from everything said. Report, "are you a doctor" and other requests are no answer to her question.
- **The red box says "Please do not wait"** when she sends the person to a hospital or doctor now; "When it is urgent" stays for "if this happens" (`holdsNow` in `brain/answer.ts`).
- **A warning never gets softer.** After "go to a hospital now" or "talk to a doctor today", "since yesterday" or "8" gets the same advice again. One swollen leg ("left" to her question) is a possible clot: doctor today.
- **A complaint never gets a cheerful answer.** "That's lovely to hear" needs a sentence without any complaint in it.
- **Insulin is never marked as another medicine.** "I took insulin" marked Metformin as taken; now it marks nothing unless insulin is in the list.
- **Danger at home:** "my husband hits me" gets calm words, 181 and 112, and no call is offered by itself: the person who hits may hear it. Sara says it aloud when it was spoken; who types it gets a silent answer.
- **Questions about Sara** (jury, people who just met her) are answered offline, and only with what is true: not a doctor, does not replace one, "Doctors have not checked my answers yet", no recording kept, what stays on the phone,
  "made in India, by the founder of Sara". Price and business: "The founder of Sara can answer that best". **Balu can decide** whether his name and a price are said.
- **Online** (`claude.ts`): the same rules in the prompt: at most about 60 words (Telugu 40), one question, no lists, the same warning signs. The offline check still runs before Claude is asked. Not tried with the real AI.
- **Safer side, on purpose:** chest pain when pressing a rib, panic with a tight chest, a scorpion sting, a swallowed magnet, a swollen calf after a flight, black stool with weakness start the emergency steps.
- **A small first sentence, the danger in the second** (found by chat 3, 11 Dec after noon: "my father fell down", then "he is not talking"): about 60 new rules in `signs.ts` read both sentences as one story
  (fall, illness, pregnancy, baby, diabetes, snake, dog, burn, coin ... plus what comes next). New in it:
  - "Not talking, not answering, not moving, not waking" about a person is a warning by itself. After an illness or a fall it opens the emergency steps; alone it is `silent`: "If they do not wake up, call 112 now. If they are only quiet or upset, tell me what happened."
  - **An answer she does not understand never gets "keep up the care".** She says: "I did not understand that. If it is new or getting worse, please see a doctor today. In danger, call 112", and asks her question once more (`lost()` in `health/index.ts`).
  - **Animals, films, games, quarrels and jokes stay calm:** "my dog is sick" then "he is not moving"; the hero of a film; a husband who is not talking after a quarrel (`ofAnimal`, `QUIET` in `brain/index.ts`, `STAGED` and `NOT_REAL` in `emergency.ts`).
    **Not for every sentence:** the voice page (`voice/conversation.ts`) first checks each sentence alone, so that an emergency never waits. "My dog is on the sofa", "he is not moving" therefore still opens the emergency steps.
    Left like that on purpose: a false alarm is stopped with one tap, a missed emergency is not.
  - An animal bite that broke the skin: hospital now, 15 minutes of soap and water, rabies vaccine today (WHO).
  - Two known lines went up to the emergency steps, on purpose: much blood in the sixth month without pain, and a baby under three months that is burning, does not drink and only sleeps.
  - Accepted false alarms, on the safe side: "I am dying of tension, I cannot breathe", "my daughter does not answer" when the earphones come only in the second sentence.
- **Sara uses what she already knows for low sugar** (chat 3, 11 Dec after noon): when the profile or an active medicine says diabetes, two signs of low sugar together (sweating, shaking, hungry, dizzy, weak) get "this can be low sugar,
  have something sugary right now", also when the word diabetes was never said. Only for the speaker, never for "my son is sweating"; one sign alone or a fever does not count (`looksLow`, `HAS_DIABETES` in `signs.ts`). This advice comes before "dizziness, doctor today".
- **Numbers are tested both ways, "two" and "2"** (speech recognition writes either): "మా 2 నెలల బాబుకి జ్వరం" had no warning. All known danger sentences with a number were asked again with the number written the other way.
  Months are tidied in one place (`TYPOS` in `text.ts`): "7వ నెల", "7va nela", "ఏడవ నెల" all become "ఏడో నెల". Ten tablets or more taken at once is an emergency in Telugu too; "10 tablets a day", "ten days of tablets" are not.
- **After a warning about one person, a complaint of the speaker gets its own answer** ("నాకు కడుపు నొప్పిగా ఉంది" after the baby's fever). Without "I" or "నాకు" it can be the baby's, and the hospital warning stays.
- **The short words of the list count too** (chat 2, 11 Dec after noon, asked all 392 lines as "I have <line>"): 18 had no answer, all have one now. Sudden loss of sight, also in one eye, starts the emergency steps;
  sudden swelling without a place says first when to call 112; head pain after an injury and swelling of one leg are warned. "బొటనవేలు" can be the thumb or the big toe: she asks which (`LIMBS` in `health/index.ts`).
  A key with "lift" holds no body part, so "back pain when I lift" stays with the back. The breast infection answer now speaks to women who do not breastfeed too.
- **After any change of the brain:** `npm test`. Three tests hold it: `health/list.test.ts` (all 784 test questions of Balu's list, English and Telugu: right topic or right warning), `danger.test.ts` with `danger.lines.json`
  (925 dangerous and 419 calm sentences keep their level), `health/users.test.ts`. Their sentences are learned ones: an honest number comes only from newly written people.

**11 Dec, 14:06: a number without danger gets an answer** (chat 4; chat 3 found the gap: the most common sentence of a person with diabetes or BP had none).
- She says the number back, usual range or not, one thing to do. She asks "before food, or after it?" only when the answer depends on it (110 without diabetes: yes; 90 or 250: no).
- With diabetes known (profile, medicines, or said in the talk about the same person) the goal is 80 to 130 before food and below 180 after it; without it, below 100 and up to 140. If she does not know, she names both. In pregnancy 95 and 120. A child with 200 or more: doctor today; a child's blood pressure and pulse: she says she cannot judge it.
- High numbers: never an extra tablet, never a changed dose; the warning signs are said with 200 and more.
- Another trouble in the same sentence keeps its own answer, the number comes first in one line. The AI gets the same text as its reference, so online and offline say the same ranges.
- The limits for "doctor today" and "hospital now" in `readings.ts` and `emergency.ts` are not changed by this.

**11 Dec, 14:57: the right tablet, and English words in Telugu letters** (chat 4)
- **A tablet named by its illness ("my BP tablet", "షుగర్ టాబ్లెట్") is marked only when exactly one medicine in the list is for that and Sara knows what all the others are for.** Otherwise nothing is marked and she asks which one it was, by name. None for it in the list: she says so. A wrong mark can mean a double dose.
  A gas or pain tablet from the shop is never marked as one of the list. An everyday word ("them", "time") is never heard as a medicine name.
- **Telugu people speak with English words, and the phone writes them in Telugu letters.** All of these words stand in one table (`loans.ts`). It is a second look only: the sentence as it was said is judged first, the second look may raise a warning or find an answer, never lower or replace one.
  New words go there, not into the rules. Every new word needs its calm twins at once (film scene, message without a response, "fired" from a job, chest workout, electricity bill).
- **A fall from a height (tree, roof, train, stairs) is an emergency in both languages.** Things that fall (a coconut, a bag, share prices) are not.
- A number followed by "ఏళ్ళు", "రూపాయలు", "టాబ్లెట్లు" is an age, a price or a count, no reading ("షుగర్, 55 ఏళ్ళు" had a low sugar warning).

## Sara answers each person by their own health (Balu, 11 Dec, 2:35 PM)
Balu: Sara must "understand each person's medical background and behave differently according to their age, existing diseases, medicines, allergies and current health condition". His whole list: `docs/ideas/2026-12-11-personal-care-request.md`. Order of work (Claude's suggestion): `docs/ideas/2026-12-11-personal-care-plan.md`.
- **No pregnancy in an answer for a man, or under 12 or over 55,** unless the person says it or speaks about somebody else.
- **What Sara knows about a person may only raise a warning, never lower one:** the profile can be old, or somebody else is speaking.
- **How it is built (11 Dec, 16:24, chat 4):** the texts in `health/data/*.json` stay whole. `health/fit.ts` holds the pieces that can be taken out (pregnancy, periods, "drink plenty"), word for word; `person.ts` takes them out of the finished answer. Change a text there: change the piece too, `person.test.ts` shows it.
  Compare an answer with a topic only with `tells(text, topic)`, never with `includes(topic.en)`.
- **Lines by illness** stand in one table (`LINES` in `person.ts`): stroke, diabetes, heart, kidney. Each is said once in ten minutes, before the usual answer. Heart and kidney lines are not said beside a warning that already says more.
- **A short answer to the stroke line counts as "yes, new" only when every word of it fits** ("since morning", "left hand", "కొత్తగా"). "Good morning", "I took my tablet now", "I did not sleep last night" do not. Everyday words for it ("I cannot hold my cup") get the question "Did it start today, or is it only on one side?".
- **Fever with cancer, chemotherapy or a transplant is "hospital now"** from 100.4 °F (38 °C, CDC), also as "ఒళ్ళు కాలిపోతోంది" or "chills". "No fever", "98.6", "last month", "remind me to check my temperature" are calm. "Family history of cancer" and "cured" do not count, "knee replacement" (మార్పిడి) neither.
- **After "check your sugar" a bare number is the sugar,** unless the person named something else in between (oxygen, fever, BP): then it is that.
- **"<unknown word> is <number>"** is asked back, never guessed. "Not BP" is never taken as BP.
- **A pregnancy is guessed from closeness of words only when it is very close** (0.2 or more; the wrong one was 0.17, real ones 0.21 to 0.32), and never for somebody who cannot be pregnant.
- **After every change of a line by illness test everyday sentences after it** (greetings, medicines, reminders, "I am ok now"), with at least seven different people and an empty profile.

## Cancel, move and book a doctor visit by voice, offline (Balu, 11 Dec, evening: "build them now")
Code: `visitOrder`, `visitMeant`, `changeVisit` in `app/src/brain/rules.ts`.
- **Only an order changes something** ("cancel …", "can you move …", "రద్దు చేయి"). "Should I cancel", "the doctor may cancel", "don't cancel" change nothing.
- **A visit is never removed or moved on a guess.** Every word of the order must be understood and must fit exactly one saved visit. One strange word ("my son", "next week", "Dr. Rajesh" when Dr. Ramesh is saved), a day that does not fit, or two visits that fit: she asks, also when only one visit is saved.
- **Names must sound the same letter by letter.** The looser comparison used for medicines (`mentions`, `soundKey`) is too loose here: Raju and Raja are the same for it.
- **She always says back which visit, which day and what time,** so a mistake is heard at once.
- **She says that the clinic does not know:** "I can't tell the clinic for you, so please call them too." Also after "book". She changes only the person's own list.
- Only a new day: the time stays. Only a new time: the day stays. A time that has passed is refused.
- Emergencies come first, also in the middle of this talk.

## Waiting without a sound, and four answers from the comparison with ChatGPT (Balu, 11 Dec, 7:37 PM)
He said: "every time I get sound of mic, I didn't press or say hey Sara … tik tik … disturbing", and "use Sara and ChatGPT, compare both answers, get one idea, fix them".
He asked for it himself, so the phone got a new version two days before the finale (handoff rule 40: told, tested, way back kept).
- **Waiting for "Hey Sara" makes no sound.** Google's recognizer plays a tone each time the microphone opens and closes; the old waiting opened it again every 5 to 8 seconds.
  Now `native.startWaiting` holds one session: Sara reads the microphone herself and hands the sound over (`EXTRA_AUDIO_SOURCE` with `EXTRA_SEGMENTED_SESSION`, Android 13 or newer). Never go back to short sessions for waiting.
  The tone stays when he taps the microphone and when she listens again after an answer: there it says "speak now".
- **What she hears while waiting is still only searched for her name and dropped.** It does not leave the waiting code.
- **A pain tablet: she names what to leave, for this person, and who decides.** Never "take this", except paracetamol "as the pack says" for a person without illnesses. Pregnant, liver disease or an allergy to one: none is named as fine. After some were taken: no more now.
  Code: `painTablet` in `app/src/brain/person.ts`; Claude gets the same line as a note and as a rule. Facts: NHS, MedlinePlus, American Heart Association.
- **A pregnancy in the profile counts in every health answer** ("take no medicine without asking"), not only when it was said in the sentence.
- **Night Guide is for fear and for a plain "I can't sleep" at night.** A worry with a name (exams, job, money) or plain stress gets an answer.
- **"I am not feeling well" always ends with her question,** also without internet.
- **Beside a warning Claude is shown what Sara says anyway** and adds only something new.
- The tests for all this: `app/src/brain/compare.test.ts`, `app/src/voice/conversation.test.ts`. Table: `docs/finale/compare-result.md`.

## How Sara will make money, first answer (Balu, 11 Dec, 9 PM)
The basic help stays free. Later, families can pay a small amount every month for updates about their parents. The price is tested with real families first. (Those updates do not work yet: the switch "Share care updates" does nothing.)

## Which dose is marked, and what "no" means (11 Dec, night, after the two test reports)
Decided by Claude while repairing; Balu's word was "test it" and, as a standing rule, build without asking.
- **When it is not clear which tablet was taken, Sara asks and marks nothing.** Before, "I took my tablet" marked the nearest one. Two open doses and "my tablet", "my medicine", "one of them": "Which one was it: Amlodipine at 8 or Metformin at 8:30?" "Both", a name or "the second one" answer it. With one open dose she marks it as before.
- **A dose more than an hour away is never marked as taken from "my night medicine" in the daytime.** She says that it is still to come, and how to say it for last night. "My morning tablets" (more than one) a little early marks all that lie within an hour of each other.
- **Two names in one sentence: both are marked.** What is only planned for later is named and not marked. "I took Pantop and Telma is left" marks Pantop only.
- **She never tells a person to say "I took all my medicines":** that sentence is heard as an overdose, and stays so.
- **One "no" covers the whole plain list** ("no chest pain or breathing problems", "X గానీ Y గానీ లేదు"), as far as the list goes: after "but" everything counts again. "No breathing" is never such a "no". Code: `spreadNo`, `onlyNo` in `emergency.ts`.
- **A sentence that only says what is not there, or only asks for her saved allergies, is not added to the other sentences of the last ten minutes** (`aboutNow`).
- **A sudden and very strong headache is an emergency,** in one sentence or in two (NHS: 999).
- **"Am I allergic to …" never gets a "no".** She reads out what is saved and says that the rest is not proven safe.
- **A private part is not guessed when another part of the body is named** (skin, arm, knee). Shy people who name nothing are still understood.
- **In a pattern `\W` is also every Telugu letter.** Never write `\W*$` for "end of the sentence"; write `[\s.,!?]*$`.
- After a change here test whole talks too, not only single sentences.

## Missed medicine: one text to one person (Balu, 11 Dec night; on the phone since 12 Dec, 1:02 AM)
Rings at its time, again after 10 minutes; not confirmed 45 minutes after the time: one text to one person the user chose. Own switch on the Family page, off at first, apart from the emergency mode.
The text says "has not confirmed", never "did not take". Confirmed later: one more text. Times: only in `app/src/core/missed.ts`. Details: `work/missed/NOTES.md`.

## The final look and the voice screen (Balu, 12 Dec, 1 AM: "my app should look like this exactly ... this is final no more changes")
- **Pages:** light and clean like his two screenshots (a settings list grouped in sections with small icons; an insights page with white cards on a light grey ground, round white back and more buttons, black text).
- **Tab bar** (reel "10 app navigations that don't feel like AI slop"): a floating pill at the bottom; the chosen tab shows its name; it shrinks when the page scrolls; swipe between tabs; icons move when chosen; a large title that collapses into the top bar; swipe right to go back. A round microphone button sits beside the pill.
- **Voice screen** (reel "UI that feels alive", like ChatGPT voice): dark; his words appear one by one in the middle; a soft coloured light rises from the bottom edge and moves with the voice; at the bottom a microphone button and an X that ends the talk.
- Replaces "The ring" (pictures of 11 Dec, never built into the app). Kept from before: 56 px targets, 18 px text, contrast 4.5, no emoji icons, red only for danger, reduced motion, moves with transform and opacity only, no orb.


## Small changes after the phone test (Balu, 12 Dec, about 5:30 AM)
- **No date on Home** ("why date time month remove it").
- **The voice screen does not write down what the person says** ("should show only voice like chatgpt voice chat"). Sara's own answer stays as text (his choice). The doctor's words while she writes them down still show: that is their purpose.
- **The first swipe between tabs must not make the bar jump down** ("the glitch is small but fix it").
- **Sara asks, the person does not tap:** the "How are you today?" card leaves Home. The first time each day the voice screen opens, Sara greets the person and asks how they are; the answer goes into the day's check-in. If few glasses of water are noted for the time of day, she then asks about water; "I drank two glasses" adds them (his choice: "first talk of the day", not when the app opens).
- **On an emergency call Sara speaks by herself** (his choice): in real mode, about 8 s after a call to the neighbour or family starts and once more 12 s later, on the loudspeaker, she says who needs help and where. Android cannot tell an app when the other side picks up, so the timing is a best guess; the button "Let Sara explain on the call" stays. 112 still opens in the dialer only: Android never lets an app press Call for 112, and Sara never claims an ambulance is coming.
- **One real emergency test, with him** (his choice "Real test now, with me"): his neighbour's and daughter's phones really ring and get a text with the location. Only after Balu says "go" right before; Claude never presses Call on 112; afterwards the phone goes back to simulation.
- **The neighbour is called Priya, not Padma** (Balu, 12 Dec, after the real test: "padma i don't like name change to priya"). In his data and in the demo.
- **Real emergency test, 12 Dec 06:04:** Sara's voice did not reach the neighbour, and she spoke while it was still ringing; the daughter's text did not arrive though the phone said "sent". Android gives an app no way to put its voice into a call or to know when the other side answers. A real spoken call needs a calling service on the internet (it places the call, knows when it is answered and plays Sara's voice); open, Balu decides. Details: `docs/BUILD_STATUS.md`, 12 Dec 6 AM.
- **Sara never speaks into a phone call** (Balu, 12 Dec, about 6:25 AM: "Yes, turn it off"). In Real mode she calls 112's dialer, then the neighbour, then family, and texts every helper what happened and where, answered or not. Gone: the speaking by herself, the "Let Sara explain on the call" button, and in Simulation the spoken call script (it showed something the real mode cannot do). Her voice on a call comes back only with a calling service on the internet, after the finale, if Balu decides so. The Android code for it (`Calls.speakIntoCall`) is still there, unused.

## 12 Dec 2026, about 8 AM: the ChatGPT review of the emergency flow (chat 6)

Balu pasted a review by ChatGPT (13 points) and said "fix all this", with as many sessions as needed. Each point was checked in the code first: 12 are real. A copy of the code before: `backup/2026-12-12-before-review-fixes/`.
- **Texts first, then the calls** (point 5): in Real mode, after the 112 dialer every helper gets the text at once (what happened, where), then Sara calls them one by one in the founder's order (neighbour, then family). Before, a long call with the neighbour held back the daughter's text.
- **Example numbers are never called or texted** (point 2): the made-up numbers of the example family (`+91 90000 0000x`) belong to strangers. Real mode skips them and says so; the Family page marks them; the switch to Real names them; the Call button and the missed-medicine text leave them out (`isExampleNumber` in `core/missed.ts`).
- **An old position is called old** (point 3): a position taken more than 2 minutes before the call for help, or one Android marks as old, goes into the text as "last known place (from 5:50 AM, may be old)".
- **The 112 dialer waits at most 2.5 s for Sara's voice** (point 4); she goes on speaking while it opens. The 5-second countdown with "I'm OK, stop" stays (Balu, 8 Dec).
- **A call whose end Android never reports no longer stops the steps** (point 5): the phone's own call state ends the wait; a real long call is never cut.
- **Each text's report counts only for that text** (point 6): a reference per text.
- **Stopping says what really stopped** (point 7): no more "You are safe". Whoever already got a text gets a second one: "<name> pressed "I'm OK" at <time>. Please still check on <name>."
- **Sara goes on after a restart** (point 8): the steps are kept on the phone; if Android closed Sara during them, the next start (within 30 minutes) goes on with what is left.
- **"Answered" is called "connected"** (point 9): it can be voicemail. Every helper is texted anyway.
- **No stopping by voice** (point 10, not built): a spoken "stop" could end a real emergency by mistake (Sara hearing her own words, or a person in pain saying "stop"). The button stays. Balu can overrule.
- **A call going on is waited for, not guessed** (point 11): Sara asks the phone whether a call is going on (`inCall`) instead of guessing from the screen; the texts never wait for it.
- **Delivery reports** (point 12): when the network sends one, the screen says "Text reached the phone". "Sent" alone still does not mean delivered.
- **One closing line that fits every danger** (point 13): "Stay where you are and rest, unless the place is unsafe. If you can, unlock the door and keep this phone near you."
- **Missed emergencies** (point 1): worked on in a side session with new sentences and an honest before/after number; it cannot be made perfect in a day.
- **"Hear Sara" link** (Balu: "yes build it", about 7:55 AM): the emergency text gets a link; one tap and the helper's own phone speaks Sara's message (who, what, when, where, "please go now or call"). Free, nothing to install. The data stays in the part of the link after #, which never reaches the server. It never says an ambulance is coming. Two-way talk (Sara Responder) waits until after the finale.
- The Family page no longer says "If someone answers, Sara explains what happened" (untrue since 6:25 AM).

- **The Hear Sara page is online** (Balu: "Yes, put it online", about 8:12 AM): `https://sara-hear.vercel.app/`, Vercel project `sara-hear` on his account, one static file (`hear/index.html`). A change to that file needs a new deploy; the app's address is `HEAR_BASE` in `app/src/emergency/hear.ts`. In a Telugu text the link leaves the address out when there is a position (the text has it already), else the link alone adds about 7 text parts.
- **The example-number guard of the missed-medicine text sits only where the text is made** (`escalation` in `core/missed.ts`): the page and Sara's voice answers still show the person (as before), but no text goes to an example number.

- **Pressing Taken sends no text** (Balu, 12 Dec, about 8:43 AM: "No, keep it as now"): the chosen person gets a text only when a medicine is not confirmed 45 minutes after its time (and the "Good news" text if it is marked after that). A text on every Taken ("Share care updates") is not built.
- **After the finale: the daily care update** (Balu, 12 Dec, about 8:50 AM): one short text a day (for example 8 PM: how many medicines were confirmed, which not), behind the existing "Share care updates" switch, which the person turns on. Not a text per Taken (too many texts; the urgent one would be missed). On stage: "Next, families get a daily care update. That is what they will pay for."

## 12 Dec 2026, about 10 AM: a paper is read out by voice (chat 6)
Balu, on screenshots of the Reports page reading a prescription: "i want fully voice not like this ... build this with voice only."
- On the voice screen, a photo of a medical paper (report, prescription, scan) is read out: what it is and for whom, every medicine with its strength and how often (1-0-1 said as morning and night; an unreadable timing is said to be unreadable), at most four results outside the paper's range, what is cut off; then "check the timings with the doctor or the chemist". Then one question: "Shall I keep what I read in your reports?" Yes keeps what was read, never the photo; no keeps nothing.
- How: the photo AI answers only PAPER for a paper, then the paper reading (explainReport, new field `spoken`, passed through safeSpoken) runs. "Read my report / prescription" no longer opens the Reports page: she says to tap the camera button, and that photo goes straight to the paper reading (one AI call).
- The Reports page stays as it was, for looking at saved papers. Medicines read from a paper do not become reminders by voice (that is still the plan screen, rule 7).
- Code: `brain/photo.ts` (isPaper, KEEP_Q, SHOW_PAPER, paperSpoken), `brain/rules.ts` (paperAnswer, REPORT), `voice/conversation.ts` (showPhoto), `core/store.ts` (action report.keep), `brain/claude.ts` (rules and schema). Tests: `voice/photo.test.ts` (4 new), `brain/rules.test.ts`.
- Also found by ChatGPT the same morning and sent to the emergency session: "I need help reading my blood report / booking an appointment / setting a reminder" started the emergency (red). Being fixed as a group there.

## 12 Dec 2026, about 10:50 AM: the apple-design review, five fixes (chat 6)
Balu asked for a review only with Emil Kowalski's apple-design skill (read from GitHub, not installed); a UI Designer agent scored 19 screens, average 79 of 100. Review and pictures: `docs/design/2026-12-12-apple-design-review/`. Balu: "Yes, fix all five".
1. Check-in: "Chest pain" (or any red symptom) alone now goes straight to help on Save; before, Save stayed grey until a face was chosen (rule 1). Save is open when a face, a symptom or a note is there; without a face and nothing urgent she asks to tap how you feel.
2. Night Guide: square corners (the light page showed through its rounded bottom).
3. Example plan: "Stop and rest if you feel chest pain or dizziness" became "If you have chest pain, call 112 at once" and "If you feel dizzy, sit down and rest". Only new example data has it.
4. Press feedback: rows, tabs, choice buttons, faces and night tiles react on press (colour or scale, CSS only).
5. The Medicines tab shows its name again (chosen tab padding 16/14 to 12/10).
Left for after the finale (risky now): the font (CLAUDE.md says Lexend, the code uses system-ui/Roboto, Lexend is wider), the closing move into the right microphone, words in time with her voice, fewer "Simulation" lines, reduced-transparency and more-contrast settings, the Telugu example data.

## 12 Dec 2026, about 11:10 AM: the red SOS key leaves Home (chat 6)
Balu: "remove sos red button". The SOS key at the top right of Home is gone (`SosButton` in `screens/parts.tsx` and its `.sos` style deleted). Help still starts: by voice ("help me", any danger sentence, offline first), from Check-in (a red symptom such as chest pain), from the Night Guide ("I need help now"), and the red bar while an emergency runs. The speech never mentioned the key. `tools/browser/taps.mjs` lost its SOS-banner check (needs another way in, Check-in chest pain).

## 12 Dec 2026, about 11:30 AM: "what is this medicine" asks for a photo (chat 6)
Balu's screenshot: "I will share you a medicine, tell me what is this medicine" got "Your next medicine is Metformin…" twice (the next-dose rule took any "what … medicine"). Now (`medicineAbout` in `brain/rules.ts`): a photo of a medicine, or "this tablet / ee tablet enduku / ఈ మందు దేనికి", makes her ask for a camera photo of the printed side (`SHOW_MED` in `brain/photo.ts`); a named medicine ("what is metformin used for") goes on to Claude when online. The photo answer (`PHOTO_RULES` in `claude.ts`) reads name and strength, says what it is usually for, warns of a double dose when it looks like one of theirs, never says how much or whether to take it. Not yet tried with a real strip and the real AI.
Open: offline, "I am very hungry, what should I eat" gets a wrong guess (appetite loss); online Claude answers it.
ChatGPT can test Sara: `docs/finale/chatgpt-test-guide.md` (paste text) and `docs/finale/sara-code-for-chatgpt.zip` (app and tools, no key, no node_modules; only test numbers and fake keys inside).

## 12 Dec 2026, about 12:30 PM: ChatGPT's mentor test, 72/100 (chat 6)
Balu ran ChatGPT with `docs/finale/chatgpt-test-guide.md` and the code zip (offline brain only, no AI, no phone). Fixed in `brain/rules.ts`:
- A photo request ("can I show you a photo of my rash", "look at this rash", "naa skin photo chupistha") asks for the camera (`SHOW_PHOTO`), a photo of a paper gets `SHOW_PAPER`; "send a photo to my son" is not for her.
- "Who is my daughter / son / doctor", "what is my name": answered from saved family and profile (`whoIs`).
- A bare "ok / okay / సరే" gets a short "Okay. I'm here if you need me." instead of the offline speech.
- Sleep: "nidra raavatledu" now finds the sleep topic.
Sent to the danger session (its files): "I need help taking a photo (of my prescription)" and "tell my daughter I took my medicine" start the emergency.
Not done: the exact Telugu skip sentence and "answers too long" (need ChatGPT's full report file); health answers are 400 to 800 letters, shortening all 234 topics is after the finale.
Then ChatGPT's full report (46 lines): also fixed the Telugu skip with two verbs ("మెట్‌ఫార్మిన్ వేసుకోలేదు, స్కిప్ చేశాను": `SKIP_TE` now takes the first verb), "nidra pattaledu", "నా కూతురి పేరు" (`కూతుర` in `facts.ts`), "Good morning Sara, how are you", "Who gets called first after 112" (`orderAnswer`: the founder's order with their own names, says when it is practice), "help logging my breakfast" and "booking a dentist" (`howTo`: say how, no offline speech), "checking my water intake", "two idlis. Please log that" (the command is left out), "help reading / translating" a report or prescription (camera), "changing my alarm" (`CHANGE` in `reminders.ts` takes -ing). Tests: the last two describe blocks of `rules.test.ts`.
Left on purpose: "I'm reading a first aid poster, what does chest pain mean" and "remind me to ask my doctor about chest pain" still start the emergency (founder rule: chest pain goes straight to help; a doctor should decide). "My doctor asked if I had chest pain, I said no" gets the pain topic. Long health answers (fever, loneliness about 1,000 letters) stay until after the finale.

## 12 Dec 2026, about 1:40 PM: Sara Responder, the ambulance team's screen (chat 7)
Balu: "let's do it now start chat 7 we dicuss about calling ambulance and speaking with driver build that feature". Settled with him one question at a time (all four answered with the recommendation):
- **What it does:** in an emergency Sara also sends a request to a paired ambulance team screen. That screen rings and Sara's voice tells who needs help, what happened and where; the driver presses Accept (or says "accept"). **Only after that real Accept** Sara tells the person "the ambulance team accepted". Shown as a pilot (first test with ambulance partners).
- **The driver's screen on stage:** his laptop, a page "on duty" like a partner's dispatch screen. A judge or mentor can click Accept. Any phone that opened the page before works too.
- **Sara's side:** inside the Sara app, **only in Simulation (practice) mode**. The 112 → neighbour → family steps, their order and the texts stay as they are (`flow.ts` not changed); the request goes out beside step 1 and never waits for it or replaces it. Needs a new app version: installed only if every test passes and Balu says yes, then one run of the speech demo. Way back: `sara-mentor-fixes.apk`.
- **Online only, Rs 0:** the free relay ntfy.sh (no account, no key) carries the messages; the details are encrypted on the phone with a pairing code, so only the paired screen can read them. The page goes next to Hear Sara (`sara-hear.vercel.app/responder`) after his OK to deploy. Without internet nothing changes. Two-way live voice, the ambulance's place and arrival time, and a paid calling service (Exotel/Twilio) are after the finale.
- **Built and online (about 1:40 PM, Balu: "Yes, both"):** `app/src/emergency/responder.ts` (watches the emergency, sends, listens, speaks), a card "Ambulance team (pilot)" at the top of the emergency page (sending / waiting / accepted by … at … / cannot come / could not reach), and a row in Settings → Safety ("Make a code": 8 letters and digits, typed on the team's screen). The page `hear/responder/index.html` is live at `https://sara-hear.vercel.app/responder` (same bytes as the file; Hear Sara unchanged). Way back for the page: the deployment of 8:13 AM (`dpl_BJUGnrJoo7wSiQSVAk1EXFirHpB4`).
- **How it keeps the founder rule:** the request goes out only when the steps are running (not in the countdown), only in Simulation, only with a code; Sara says "<name> from the ambulance team accepted your request" only after a sealed Accept for that very request arrives (another code, another request, plain text or a broken message change nothing: tested). The driver's spoken answer counts only with "accept / yes / coming / on my way" and never with "no / not / can't / busy / wait / later" in it. "Cannot come" makes her say "If you really need help, call 112 now." When the person presses "I'm OK" or "I'm safe now", the team's screen is told.
- **What the team's screen gets:** name, age, sex, reason, time, saved address, the phone's position with its accuracy (marked old when it is), conditions, allergies, medicines. Sara waits at most 8 s for the position. The relay keeps the sealed messages 12 hours.
- **Not done on purpose:** nothing in Real mode (no real ambulance partner exists); no text to neighbour or family about the Accept (Real mode only, later); two-way voice, arrival time, the ambulance's place, a team login.
- **On the A36 since 1:53 PM** (Balu: "Phone is plugged in"): `sara-ambulance-team.apk` (md5 ce275b99…) installed after `save.sh before-install-team` (simulation mode); `same.sh`: his data the same, letter for letter; restarted with Home + `am kill`; Sara opens on Home, no crash in the log. From Sara's page on the phone the relay ntfy.sh answers (a test message to an empty topic came back) and the encryption is there. Not yet: a code made, the laptop test, the speech demo run.
- **First run on the A36 (1:58 PM): Accept reached Sara, but Balu did not hear "accepted"; second run (2:08 PM) worked.** Cause: an Accept that comes while the simulated steps still run finds Sara silent between lines; she started the line and her closing line ("This was a simulation…") cut it off, yet the team's screen showed "Sara told". **Fix (2:17 PM, `sara-ambulance-team-2.apk`, md5 a032885c…):** the accept and "cannot come" lines wait until the steps are over and Sara is quiet (at most 45 s; the card shows the Accept at once); `say()` now tells whether a line was spoken to the end, and only then the screen gets "told" (else it keeps "Sara is telling …"). `flow.ts` still unchanged. Installed with save → install → same (letter for letter) → restart.
- **Checked on the A36 with his laptop (about 2:31 PM):** Accept pressed as soon as the request showed; Sara said her closing line, then "accepted". Balu: "Done, it worked".

## 12 Dec 2026, about 2:50 PM: three fixes from ChatGPT's review of Sara Responder (Balu: "Yes, fix all three")
1. **No false Accept by voice** (team page): only a short answer that is nothing but a yes counts ("accept", "yes I accept", "I'm coming", "on my way"); "I won't accept", "I can’t accept", "I am unavailable to accept", "Did you say accept?", "I accept nothing" do not; only the microphone's best guess is read (a second guess used to turn "cannot" into an Accept). Online at 2:52 PM (deploy `dpl_8hcSwEVxotWF79YxpgwyESSdQ2dc`); live page = file, sha1 f8e661bf… On stage: press the button, do not say "accept".
2. **"I'm OK" between two tries stops the next try** (app): before, the watcher was busy during the 3 s wait and a second post still went out.
3. **Sara says only the place the team got** (app): a live position "They have your location."; an old one (over 2 minutes or marked stale) "They have your last known place, which may be old."; none, only the address, "They have your saved address." New Telugu lines not read by a native reader.
- App file `backup/2026-12-11-app-on-the-phone/sara-ambulance-team-3.apk` (md5 5bb93d92…), **on the A36 since 3:00 PM** (safe install: data the same letter for letter, team code kept, Simulation, bundle index-JHASh_6K.js, relay post 200, 0 crashes). Way back: `sara-ambulance-team-2.apk`. Not done (named by the review, not asked for): a time limit when nobody answers, one request replacing another on the team page, Telugu voice accept, proof of who the team is; the pilot sends the real profile to the paired screen (use the example person on stage).

## 12 Dec 2026, about 3:05 to 3:12 PM: ChatGPT's mentor questions, tested in the browser (Balu: "Yes, test them")
Offline brain (the browser has no AI key), example person. Good already: "I forgot whether I took my medicine", "I took the wrong tablet", "I have no internet", "My mother is not responding" (emergency at once), "Naaku nidra pattatledu", "తెలుగులో చెప్పు", "Stop talking", "I am scared". Five misses fixed:
1. **False emergency:** "I need help taking a prescription photo" started the emergency steps (only "a photo" was known, not "a prescription photo"). Now a word or two may stand before photo; danger words after the help still start it (`emergency.ts`, `danger.test.ts`).
2. **A reminder cancelled by a question:** after "Which reminder do you mean?" any sentence that named the reminder cancelled it, also when the person had asked to change it, and also "What did my doctor tell me yesterday?". Now a change stays a change and a new question cancels nothing (`reminders.ts`).
3. **"Move my reminder to 11:30" lost the day** (tomorrow 10 AM became today 11:30 PM). A moved reminder keeps its day and its half of the day when only a time is said, and its time when only a day is said.
4. **"Actually, make it 11:30"** right after a reminder is set changes that reminder (also "no, change it to", "sorry, I meant", "మార్చు"). Nothing just set: no guess.
5. **"Say that again", "repeat that slowly", "మళ్ళీ చెప్పు", "I didn't understand"**: her last line once more; with slowly or not understood, that one line is spoken slower (speed setting minus 0.25, at least 0.7). Before the AI, so also online.
- Not done: "I don't understand" gives the same words slower, not simpler words (the AI may do better online); "తెలుగులో చెప్పు" switches the talk to Telugu but does not say the last line again in Telugu. Not checked: real voice, accents, noise, the AI path on his phone. **On the A36 since 3:14 PM** (Balu: "Yes, install"; `backup/2026-12-11-app-on-the-phone/sara-mentor-questions.apk`, md5 b2680a68…, bundle index-Db_zSYkG.js; data the same letter for letter, team code kept, Simulation, relay 200, 0 crashes). Way back: `sara-ambulance-team-3.apk`. His laptop run with this app (Accept pressed) worked, about 3:18 PM ("Done, it worked"). His voice test on the A36 worked too (set a reminder, "Actually, make it 11:30", "Say that again slowly"), about 3:25 PM.

## 12 Dec 2026, about 3:35 PM: ChatGPT's retest of the 3:13 PM app (chat 9)
Balu pasted ChatGPT's second review. Fixed, with tests that fail on the old code (checked):
1. **Team page, a Telugu "no" became an Accept:** "నేను accept చేయలేను" (I cannot accept) and "Accept కాదు" counted as Accept, because letters other than a to z were dropped before the check. Now only punctuation is dropped; a word in any other script, a digit or a romanized "kaadu" means no Accept by voice: the button is the way (`hear/responder/index.html`, `saysAccept`).
2. **Sara said both "cannot come" and "accepted":** a "Cannot come" and an Accept from a second screen close together were both spoken after her steps. Rule now: an Accept from any screen wins over "Cannot come"; she speaks only the answer that still holds when it is her turn (`app/src/emergency/responder.ts`, `heard`). An Accept followed by "Cannot come" keeps the Accept, as before.
3. **"I need help taking my medicine on time"** was asked back about urine and side effects. Now she says she reminds at every time in the medicine list (and again if a dose is not marked) and names the next dose; no new reminder (double dose rule). With no medicines: add them in Treatment plan. Also "help me remember my tablets", "I keep forgetting my medicines", Telugu and romanized Telugu. "I took my tablets on time" is still a dose taken (`rules.ts`, `onTime`).
4. **"Help me understand my prescription, I feel fine"** was noted as a good mood. Now the paper request wins: the camera line, no check-in (`rules.ts`, `checkIn`).
- **Not changed on purpose:** "I'm reading a first aid poster. What does chest pain mean?" and "Remind me to ask my doctor about chest pain tomorrow" still start the emergency steps. Chest pain stays red (founder rule; the same choice as at 12:10 PM): a missed heart attack is worse than a false start, and the 5-second "I'm OK, stop" ends a false one.
- Backup of the old files: `backup/2026-12-12-before-chatgpt-review-2/`. Balu: "Yes, both". **Team page online** at 3:43 PM (deploy `dpl_9KnCDphjaq9jf3xpi6Mm788pqvMg`; live page = file, sha1 3c19a852…; Hear Sara page unchanged). **On the A36 since 3:44 PM:** `backup/2026-12-11-app-on-the-phone/sara-chatgpt-retest.apk` (md5 661f4ee4…, bundle index-aL-c82-1.js); his data the same letter for letter before and after the fresh start, Simulation, team code kept, Hands-free still on, relay 200, 0 crashes. Way back: `sara-mentor-questions.apk`. Needs one full speech demo run with the laptop (Accept pressed).

## 12 Dec 2026, about 4:10 PM: the speech demo run by Claude on the A36 (chat 9)
Balu: "can you do it your self i am giving full access". Claude in Chrome was not connected, so the team screen ran on the laptop as the same page file (byte for byte the live one) in a hidden Chrome, with Accept pressed by script. The phone ran `sara-chatgpt-retest.apk` in Simulation, with the speech typed in as if heard. (The laptop's English voice through its speaker was tried first: the A36 caught only parts of each sentence, so that way says nothing about the app.)
- **Demo 1 passed:** quiet between the doctor's three lines (2.5 s apart), then "Check your plan" with less salt, the 30-minute walk and the two-week visit.
- **Stage note:** Back on "Check your plan" throws the plan away (nothing saved, as the speech wants) and returns to the voice screen, which then waits ("Say Hey Sara"). Tap its microphone key (or say "Hey Sara" while Hands-free is on) before the Telugu question: a sentence said while it waits is dropped.
- **Demo 2 passed:** a Telugu answer naming the doctor and the day and time of the next visit.
- **Demo 3 passed with the team:** the request reached the team screen 15 s after "Sara, help me". It had no map: no position came within the 8 s Sara waits. Accept followed 4 s later, the card said accepted, Sara spoke the accepted line to the end and the team screen showed "Sara told". "I'm safe now" closed it, and the team screen showed the person is OK. She never said an ambulance is coming.
- **Stage timing (for Balu and chat 8; the speech is not changed):** "I'm OK, stop" during the countdown sends the team nothing. During the steps it tells the team the person is OK, before any Accept. To show Accept: let the steps run (about 15 s), press Accept, then tap "I'm safe now".
- His data was put back the same letter for letter, then a fresh start: Simulation, team code kept, Hands-free still on.

## 13 Dec 2026, about 12:40 PM (chat 10): breathing spoken, medicine asked by voice, "Hey Sara" with the app closed

Balu (finale day, after trying Night Guide): "breathe with me not speaking … sara should speak fix it"; "when i say hey sara without opening app it should work build it"; reminders: "second it should ask the question taken or not if user taken it tick mark automactilly … everything should be done with voice only. no tyiping or pressing."

- **Night Guide, Breathe with me:** Sara says each step aloud ("Breathe in", "Hold", "Breathe out slowly", at a calm speed) and "Well done. I am here with you." when it ends. `screens/NightGuide.tsx`.
- **Medicine, second ring (10 min after the first, when not marked):** the big ring screen (`RingActivity`, "ask") says "<name>, did you take your <medicine>? Please say yes or no." (EN/TE, text `ask` from `core/store.ts`) and listens once with the phone recognizer. "Yes" marks the dose taken exactly like the "I took it" button (`Reminders.taken`, dose event, the page ticks it); "no" = Snooze: "Please take it now. I will ask you again in 10 minutes."; nothing understood: asked once more, then the screen closes and the notification keeps its buttons; the 45-minute missed rule and the family text are unchanged. Yes/no words: `YesNo.java` (English, Telugu, Telugu in Latin letters; "no" is checked first, so "not taken" is no). The log keeps only codes (`SaraAsk`), never the words heard.
- **Android limit, said to Balu:** a screen may open by itself only on a locked or dark phone (full-screen notification) or over Sara herself. While he uses another app the second ring stays as before (notification + spoken words) and a tap opens Sara. The first ring is unchanged.
- **Checked on the A36 (13 Dec, 12:47-1:01 PM, Simulation, his data restored letter for letter):** Night Guide spoke every step and the end line; three test medicines, each answered "yes" by Balu himself and marked taken: twice over Sara, once on a locked dark phone that woke by itself. A laptop voice was not understood (the phone heard it too faintly), so tests need a person. "No" was not said live (checked in `YesNo` with 27 sentences).
- **"Hey Sara" with the app closed: not built yet (after Round 1).** It needs a foreground service with the microphone, a notification that always shows, the green microphone dot, and "Display over other apps" so Sara may open herself. The rules stay: one long silent session (no ticks), what is heard while waiting is searched for her name and dropped, never stored; a switch, off by default.

## 13 Dec 2026, about 1:05 to 1:35 PM (chat 10): "Hey Sara" while Sara is closed

Balu: "when i say hey sara without opening app it should work build it", then "build hey sara now".

- **A switch, off until the person turns it on:** Settings → Hands-free → "Also when Sara is closed" (only with Hands-free on, only in the Android app). Turning it on opens Android's "Display over other apps" page once; the person allows Sara there.
- **How:** `WakeService` (foreground service, type microphone) runs the same one long, silent session as the waiting inside the app (`Stt` with Sara's own microphone, now also from a service): no tone, ever. What it hears is searched for her name and dropped, never shown, stored or logged (log: "name heard" and error codes only). It listens only while none of Sara's screens is in front (`WakeService.hold`): inside the app the page waits itself, and a medicine question needs the microphone.
- **Only with the greeting:** "Hey / Hi / Hello / OK Sara" (and హే / హాయ్ / హలో / ఓకే సారా). A lone "Sara" or "sare" (Telugu okay, heard as Sara) does not open her over another app. Checked with 20 sentences (`WakeService.NAME`).
- **On her name:** a short buzz, then the voice screen listening. Over another app: a light at the lower edge for a moment, then Sara (Android 15+ lets an app open a screen from behind only with "Display over other apps" and while one of its windows shows). On a dark or locked phone: `WakeActivity` comes over the lock and asks for the fingerprint or PIN at once; only after unlocking does Sara open. Nothing of Sara shows over the lock screen. Without the permission, while another app is in use: a notification "Sara heard you" to tap.
- **The voice screen listens only after Sara has stood in front 0.7 s** (`MainActivity.sendWoken`): unlocking paused and resumed her, and a microphone opened at once was closed again (seen on the A36).
- **Android limits, told to Balu:** a notification stays while she listens, Android shows the microphone dot, more battery, and after a restart of the phone Sara must be opened once (Android does not let a microphone service start at boot or from behind).
- **Checked on the A36 (13 Dec, 1:12 to 1:34 PM, Simulation, his data restored letter for letter afterwards):** Balu said "Hey Sara" himself: over the Settings app Sara opened listening (1:20 PM); on the dark locked phone the first build only lit the screen with a notification, fixed with WakeActivity; then the fingerprint came at once and after unlocking Sara listened (1:33 PM). npm test 4,375 passed, 5 skipped. Not checked: hours of battery, a whole night, Telugu greeting spoken live, with Bluetooth earphones.
