# Sara: UI and UX review, 12 Dec 2026 (review only, nothing changed)

Pictures are in `C:\Users\Balu\AppData\Local\Temp\claude\s\622203280783\scratchpad\review\`: `en`, `te`, `en360` (Largest text on a 360 px phone), `student`, `en-b`. The laptop draws the Windows font. The A36 draws Roboto, so line breaks on the phone can differ.

## 0. Broken or wrong

1. **The check-in ignores "Chest pain" until a face is chosen.** Save stays grey and gives no reason. I tested it: Save was disabled and the page stayed. Sara's own check rates "Chest pain" red, so this breaks safety rule 1. Picture: `en/checkin.png`.
2. **The Night Guide shows light corners.** `.night` has `border-radius: 0 0 38px 38px`, and the page behind it is now light. Two light slivers show on the dark screen. Pictures: `en/night.png`, `te/night-long.png`.
3. **The example plan says "Stop and rest if you feel chest pain".** Sara's own rule says 112. A doctor on the jury will notice. File: `core/store.ts`, line 385. Picture: `en/plan.png`.
4. **English inside Telugu.** The example data exists only in English: "1 tablet", "Next-door neighbour", the whole plan. Pictures: `te/home.png`, `te/emergency-run.png`.
5. **The test tools, not the app.** `shots.mjs` and `contrast.mjs` import `/src/...` without Vite's `?t=` stamp. After a file edit they photograph only the welcome page (this happened tonight). Fix: restart the dev server, or use my copy in `scratchpad\tools\`. Also, `contrast.mjs` still looks for `.bar` (now `.dock`), so it reports false "1.00" results under the pill.

**Measured in English and Telugu:** no target under 56 px, no letters under 18 px, no text sticking out, no real contrast failure. Every low number was text hidden under the pill, the top bar or the fade.

## 1. Scores

| Screen | Score | Verdict |
|---|---|---|
| Welcome, first steps | 80 | Calm, premium. "Back" slides in from the same side as "Next". |
| Home | 82 | A clear day. But five black shapes compete, there are two microphones, and rows do not react when pressed. |
| Medicines | 82 | Clean cards. Its tab never shows its name (`en/meds.png`). |
| Treatment plan | 78 | Easy lists. The unsafe chest-pain line. |
| Add a plan | 75 | "AI key in Settings" reads like a developer tool. |
| Visits and reminders | 79 | Good date block. Half the page is an empty message. |
| Check-in | 68 | Good faces and chips. The chest-pain bug. The bars do not say what they count. |
| Food and water | 82 | The glass that fills is the nicest small idea. |
| Reports | 74 | An honest empty message, but 60% of the screen is blank. |
| Family | 79 | The 1-2-3 order with 112 in red is very clear. |
| Me (profile) | 83 | A clean list. |
| Settings | 76 | Good groups, but seven screens long, with key fields shown to everyone. |
| Voice, waiting | 85 | Dark and calm, like ChatGPT voice. Good example sentences. |
| Voice, speaking | 83 | Words fade in one by one, but all within 1 second, not with her voice. |
| Voice, long answer | 82 | The red danger box comes first, which is right. With Largest text, the answer starts below the screen. |
| Night Guide | 76 | Calm, with a big red help key. The light corners. Mixed icon colours. |
| Emergency, running | 78 | Clear order and countdown. "Simulation" written six to eight times. |
| Emergency, end | 77 | Honest. Step 3 is cut off with no sign of more. |
| The "taken" lid | 84 | Swings up and offers Undo. Delightful and safe. |

**Average: 79 out of 100.**

**Keep:**
- One shared style.
- 56 px targets everywhere.
- Reduced motion handled in four places.
- A spring sheet that closes with a swipe down.
- A spring tab bar.
- Only one blur.
- `will-change` on moving parts.
- Good Telugu line height.

**Missing by the Apple lens:**
- Five kinds of buttons do not react when pressed.
- The voice screen does not leave the way it came.
- Words are not timed to her voice.
- Nothing reacts to the phone's "less see-through" or "more contrast" settings.

## 2. Top 10, best value for tomorrow first

1. **Night Guide corners. SAFE TONIGHT.** In `styles.css`, line 568, set `.night { border-radius: 0 }`. Picture: `en/night.png`.
2. **React when pressed. SAFE TONIGHT.** Rows, tabs, choice buttons, faces and night tiles do not react to the finger. Add to `styles.css`:
   `button.list-row:active { background: var(--fill); box-shadow: 0 0 0 8px var(--fill); border-radius: 8px; }`
   `.tab:active:not(.on), .seg button:active:not(.on) { background: rgba(17,17,20,.07); }`
   `.face, .night-tile { transition: transform .15s var(--ease); } .face:active, .night-tile:active { transform: scale(.96); }`
   Tabs change colour and do not shrink, because Motion controls their transform. Picture: `en/home2.png`.
3. **The example plan line. SAFE TONIGHT (a word change).** In `store.ts`, line 385, write: "If you have chest pain, call 112 at once. If you feel dizzy, sit down and rest." Then load the example again on the phone. Picture: `en/plan.png`.
4. **The Medicines tab name. SAFE TONIGHT, then check it on the A36.** It is about 1 px too wide at 411 px. Set `.tab.on { padding: 0 12px 0 10px; }` (it was `0 16px 0 14px`). Picture: `en/meds.png`.
5. **Main keys shrink with Largest text. SAFE TONIGHT.** "Talk to Sara" stays at 20 px while other text grows to 23 px. Use `.talk-cta { font-size: max(1rem, min(1.2rem, 5.6vw)); }` and the same `max(1rem, …)` on `.btn.danger.tall`. Picture: `en360/home.png`.
6. **A soft edge under the floating bar. SAFE TONIGHT, check it on the phone.** Words show between the pill and the microphone (`en/family.png`). Add `.dock::before { content: ''; position: absolute; inset: -28px 0 0; z-index: -1; pointer-events: none; background: linear-gradient(rgba(242,242,245,0), var(--paper) 55%); }`. No blur and no movement, so no cost on the A36.
7. **The Telugu example. SAFE TONIGHT, with no code.** If you show Telugu on stage, edit "1 tablet", the relation words and the plan on the phone. In code: AFTER FINALE. Picture: `te/home.png`.
8. **Check-in chest pain. AFTER FINALE (logic).** It breaks a safety rule, so the emergency session should do it tonight if possible. In `CheckIn.tsx`, run the emergency check before `if (!feeling) return`. Use `disabled={!feeling && !symptoms.length && !note.trim()}`. Then run `npm test`. Picture: `en/checkin.png`.
9. **Too many "Simulation:" lines. AFTER FINALE.** Keep the badge and the title, and remove the word from each line in `StepRow` (`Emergency.tsx`). These words were just reviewed, and another session is working there. Picture: `en-b/emergency-end.png`.
10. **The voice screen closes into the wrong microphone. AFTER FINALE.** It opens from "Talk to Sara" but shrinks into the bar microphone, because `grow()` always picks `.speak`. In `grow.ts`, remember the key that was tapped.

**Later:**
- Words in time with her voice.
- A 10 ms buzz on "I took it".
- AI keys under "Advanced".
- A solid pill when the phone asks for less see-through.

## 3. Do not touch before the finale

- **The font.** The code uses `system-ui, Roboto`, and `lexend.woff2` is never loaded, though CLAUDE.md says Lexend. Lexend is wider and would break tab names and lines on a 360 px phone. After the finale, decide and make the rule and the code agree.
- **The grow move** (`grow.ts` and `.vt`). It was tuned on the A36.
- **New blur.** Do not add any.
- **Colours.** Any change needs a new `contrast.mjs` run at `HOUR=7.5`.
- **Page exit moves.** Two pages could show at once, and the A36 could stall.
- **The light's numbers, and the fade on long answers.**
- **The classes in `<template id="warm">`.** `warm.test.ts` depends on them.
- **The emergency flow.** Other sessions are working there now.

## 4. Not checked

Real motion on the A36, how smooth the first opening is, hands-free talk, and real speech.
