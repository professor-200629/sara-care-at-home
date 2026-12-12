> Review by GPT-6.2 Astra (ChatGPT app, chat "Sara App Feature Suggestions"), asked by Balu on 10 Dec 2026. It saw six sheets with 23 screens (demo family) and a text about what Sara can do. It did not try the app. Its scores are opinions. **Our check against the code is at the end. Nothing from it is built yet.**

# Sara — Strict product and design review

I reviewed all **23 numbered screens across the six pictures**, including the Telugu versions and your description of the working app.

My honest opinion: **Sara already has a recognisable visual identity. However, it still looks like a well-designed startup prototype in several places.** The biggest weaknesses are information hierarchy, readability, inconsistent medicine states and trust-related wording.

The dark liquid glass and living light are worth keeping.

I'm reviewing the screenshots and described functionality. I haven't tested the Android app, voice quality, animation, response speed or actual touch behaviour. The sizes I recommend below are design targets, not measurements taken from your screenshots.

# A. Design scores

| Category | Score | Reason |
|---|---:|---|
| First impression | **8.5/10** | The welcome screen, typography, dark glass and coloured light give Sara a distinctive identity. |
| Easy to read for a 70-year-old | **6/10** | Secondary text, medicine instructions, navigation labels and some controls look too small or faint. |
| Clear next step | **7/10** | Home and Night Guide have clear actions, but medicine states and long health answers create confusion. |
| Consistency | **7.5/10** | The visual language is consistent, but time formats, button wording, headings and status labels vary. |
| Trust as a health app | **5.5/10** | Contradictory medicine information, emergency promises, privacy wording and the lack of clinical review reduce trust. |

### Overall score — 6.9/10

| Area | My assessment |
|---|---|
| Visual identity | Very good |
| Product concept | Strong |
| Premium appearance | Good, needs refinement |
| Stage demonstration potential | High |
| Readiness for real medical use | Unproven |

The biggest opportunity is improving what you already have. I would freeze new feature development for the next three days.

# B. The 10 biggest design problems

Ranked from most important to least important.

## 1. Medicine information contradicts itself

**Screens 2, 3, 5, 6, 9, 21 and 23**

**Severity — Critical**

Screen 2 says:

> 0 of 4 medicines done today.

Screen 3 displays all four medicines as **Taken**.

Screen 6 says:

> 4 still to take.

Screen 9 shows two late medicines and two later medicines.

These may be screenshots captured at different times, or the labels on screen 3 may be buttons. I cannot establish which from the pictures. Either way, the presentation is ambiguous.

A user must immediately understand whether a medicine has been recorded.

### Exact fix

Use the same five states everywhere.

| State | Colour | Display |
|---|---|---|
| Scheduled | `#B8C4D0` | Upcoming · 8:30 PM |
| Due | `#FFD580` | Due now |
| Late | `#FFAD87` | Late · Not confirmed |
| Taken | `#65E2BF` | ✓ Taken at 8:05 AM |
| Skipped | `#CBD0DB` | Skipped |

Use these action labels:

- **I took it**
- **Skip dose**
- **Undo**

Reserve **Taken** exclusively for an already recorded dose.

Change the Home summary to:

> **0 of 4 doses recorded today**

Use the same underlying medicine records for every screen and voice response.

---

## 2. The emergency screen promises more than Sara can deliver

**Screens 8, 16, 18 and 20**

**Severity — Critical**

Screen 20 says:

> Getting help in 4

Screen 8 says:

> I will get help straight away.

Screen 16 says:

> In an emergency Sara calls

Your description explains that Sara opens the dialer and the user must press Call.

This distinction matters enormously.

### Exact fix

Create two clearly different emergency presentations.

**Practice mode**

- Background — dark burgundy `#321719`.
- Permanent amber banner, minimum 56 dp high.
- Banner text — **PRACTICE MODE — No calls or texts will be sent**.
- Countdown heading — **Practice starts in**.
- Button — **End practice**.
- Include a clearly separate option for a real emergency.

**Real mode**

- Heading — **Emergency assistance**.
- Primary button — **Open 112 dialer**.
- Supporting instruction — **Press Call on the next screen.**
- Primary button height — 64 dp.
- Button text — 20 sp, bold.
- Show the actual result of every subsequent action.

On screen 16, replace the heading with:

> **Your emergency contact order**

Never make users wait through a countdown before they can directly reach the emergency dialer.

---

## 3. Health answers are difficult to read

**Screen 7**

**Severity — Critical**

This is the weakest content screen in the application.

The entire fever answer appears as one large paragraph. Important information disappears into the faded bottom edge.

A person who feels unwell should not have to search through a paragraph for warning signs.

### Exact fix

Divide each answer into clearly separated sections.

| Section | Design |
|---|---|
| Important warning signs | Red-tinted section, shown first when relevant |
| Possible causes | Short explanation |
| What you can do | Maximum three initial bullet points |
| When to seek medical care | Clearly visible heading |
| Follow-up question | Separate interactive card |

Use:

- Body text — 18 sp.
- Line height — 27 sp.
- Section headings — 20 sp, semibold.
- Card padding — 20 dp.
- Section spacing — 20 dp.
- Maximum initial spoken answer — approximately 15–20 seconds, unless urgent information requires more.

Remove the bottom text fade. Clearly indicate when more information is available.

Add a visible **Read more** or **Show full answer** control.

Have the medical content reviewed before using it with real patients.

---

## 4. Bottom navigation covers important content

**Screens 3, 9, 16, 17 and 23**

**Severity — High**

The floating glass navigation looks attractive, but it visibly overlaps content.

Examples:

- Screen 9 — Atorvastatin is partially behind the navigation.
- Screen 16 — Emergency explanation is covered.
- Screen 17 — The next section heading is obscured.
- Screen 23 — The medicine action is partially covered.

I cannot tell whether scrolling completely reveals these elements.

### Exact fix

- Navigation height — 76–80 dp.
- Horizontal margin — 12 dp.
- Bottom system inset — respect Android's navigation area.
- Scrollable content bottom padding — navigation height plus 32 dp.
- Navigation background — `#101718` at approximately 94% opacity.
- Icons — 26–28 dp.
- Labels — 14–15 sp.

Make sure the last card can scroll completely above the floating navigation.

Keep the current floating design.

---

## 5. Secondary text is too weak for elderly users

**Screens 4, 9, 10, 11, 12, 16, 18 and 19**

**Severity — High**

Your large headings look excellent. The smaller information underneath them often looks considerably weaker.

Particularly:

- Medicine instructions.
- Appointment locations.
- Family relationships.
- Settings descriptions.
- Treatment precautions.
- Privacy explanations.

A premium health app should remain readable even when someone is tired or wearing glasses.

### Exact fix

Create one typography system.

| Element | Recommended size |
|---|---:|
| Home greeting | 32 sp |
| Page title | 28 sp |
| Section heading | 22 sp |
| Medicine name | 20 sp |
| Main body | 18 sp |
| Supporting information | 16 sp |
| Button text | 18 sp |
| Navigation label | 14 sp |

Recommended colours:

| Purpose | Colour |
|---|---|
| Primary text | `#F7FAF9` |
| Secondary text | `#CDD7D5` |
| Supporting text | `#B7C4C2` |
| Positive action | `#72E4CC` |
| Warning | `#FFD18A` |
| Critical information | `#FFAAA5` |

Test contrast against the actual glass background, including when the light moves.

Screen 18 already has text-size controls. Make the middle option the default if the smallest option is currently selected by default.

---

## 6. Sara's voice experience does not communicate its state clearly enough

**Screens 5, 6, 7 and 22**

**Severity — High**

Your voice screens have the potential to become Sara's signature experience.

However, the screenshots show a large empty central area, a microphone and the coloured light. Screens 6 and 7 simply say **Sara** at the top.

I cannot tell from the still images how clearly the animation communicates each state.

### Exact fix

Keep your living light at the lower edge and connect it to clear text.

| State | Living light behaviour | Visible text |
|---|---|---|
| Ready | Slow, subtle movement | Say “Hey Sara” or tap the mic |
| Listening | Gentle movement responding to sound | Listening… |
| Understanding | Smooth travelling light | Thinking… |
| Speaking | Movement matching speech | Speaking · Tap to stop |
| Waiting for reply | Soft breathing movement | I'm listening |
| Offline | Subtle steady light | Offline · Basic help available |
| Error | Brief amber glow | I didn't hear that. Try again. |

Design targets:

- State label — 17 sp.
- Main microphone — 84–92 dp.
- Secondary controls — minimum 48 dp touch area.
- Transition between states — 200–300 ms.
- Keep animation away from important text.

Also add a visible **End conversation** control when continuous listening is active.

The living light should be a functional part of the conversation.

---

## 7. The glass background competes with medical information

**Screens 4, 9, 10, 12, 14, 16 and 19**

**Severity — Medium-high**

The rainbow effect works beautifully on the welcome and voice screens.

On information-heavy pages, the orange, green and purple areas compete with small text and glass borders. Screen 19 is a particularly clear example.

Almost every card also has a visible white outline, which makes the interface feel busier.

### Exact fix

Use three levels of visual intensity.

| Screen type | Light intensity |
|---|---:|
| Welcome and Voice | 100% of your current effect |
| Home | 60–70% |
| Medicines, Reports, Settings and Plans | 20–30% |

Recommended glass system:

- Main background — `#090E0F`.
- Medical information cards — `#1A2323` at 90–94% opacity.
- Glass border — white at 10–14% opacity.
- Border width — 1 dp.
- Card corner radius — 22–24 dp.
- Card spacing — 16 dp.
- Internal padding — 20 dp.

Keep stronger glow for the currently active voice interaction.

This would make Sara feel more expensive and calmer.

---

## 8. Developer settings are visible to ordinary users

**Screens 11, 18 and 19**

**Severity — High for your stage demonstration**

Screen 11 displays:

> AI off · Add an AI key in Settings to read photos.

Screen 19 contains a Google developer website and API key instructions.

The Settings page also shows **Load demo family (Lakshmi)** beside personal data controls.

These details immediately reveal that the app is still a development build.

### Exact fix

Move technical configuration into a separate developer or presenter section.

Replace technical messages with user-friendly descriptions.

| Current wording | Suggested wording |
|---|---|
| AI off · Add an AI key | Photo reading is unavailable right now. |
| Developer URL and API instructions | Nearby place details |
| Load demo family | Move to a separate Demo section |
| Sara 0.1 | About Sara → App version |

Configure the necessary keys before your presentation. If an online feature is unavailable, clearly disable it and offer the existing manual option.

Do not pretend an unavailable feature works.

---

## 9. Privacy information contradicts the actual app behaviour

**Screens 11, 15, 18 and 19**

**Severity — High**

Screen 19 says:

> Everything stays on this phone.

Your description says some information is sent to Claude when online AI is used.

Both statements cannot be completely true at the same time.

For a medical app, this damages trust.

### Exact fix

Replace the privacy paragraph with:

> **Your privacy**
>
> Your saved health records are stored on this phone. When you use online AI features, relevant information is sent to our AI provider for processing.

Before sending a prescription or medical report to an online model, explain what will be shared.

Provide clear controls:

- **Continue with online AI**
- **Go back**

Separate the following sections in Settings:

- Voice and language
- Accessibility
- Emergency settings
- Memory and privacy
- Manage my data
- About Sara

The existing no-account approach is a strong selling point. Explain its limits accurately.

---

## 10. Telugu screens need more finishing work

**Screens 21, 22 and 23**

**Severity — Medium-high**

The Telugu screens are visually promising. They preserve Sara's identity well.

However, I can see:

- English and Telugu mixed within medicine instructions.
- The phrase **1 tablet** remaining in English.
- Some awkward line wrapping.
- Longer Telugu text making medicine cards taller.
- The bottom navigation covering medicine controls.

Keeping medicine names in English may be intentional and useful. Preserve the recognised prescription spelling.

### Exact fix

- Telugu body text — 18–19 sp.
- Line height — 29–31 sp.
- Allow cards to grow naturally with text.
- Minimum button height — 56 dp.
- Translate ordinary instructions consistently.
- Keep medicine names, strengths and units accurate.
- Use a Telugu font with complete character support.
- Avoid breaking a quantity and its unit across lines.

For example, a possible replacement for **1 tablet** is **1 మాత్ర**.

Have a native Telugu speaker review every medical instruction, emergency message and voice response before release. I cannot certify the translation quality from these screenshots.

# C. What is already strong and must stay

## 1. Sara's visual identity — Screen 1

**9/10**

The welcome screen is one of your strongest screens.

Keep:

- Sara's logo.
- Large white typography.
- Dark background.
- Coloured light.
- Two large language buttons.
- Simple introduction.

It already looks like a recognisable product.

## 2. Home screen structure — Screen 2

**8.5/10**

The order makes sense:

1. Personal greeting.
2. Talk to Sara.
3. Next medicine.
4. Today's care.

Keep this hierarchy. Avoid adding more dashboard elements above the medicine card.

## 3. Living light — Screens 5–7

This is potentially your strongest branding decision.

The light can make Sara recognisable even without displaying the name.

Keep it at the lower edge. Make its movement meaningful, smooth and responsive.

## 4. Night Guide — Screen 8

This is a particularly strong product idea.

The personal greeting, large microphone, emergency action and family options create a focused experience.

Keep the layout and correct the emergency promise.

## 5. Prescription confirmation — Screen 11

The message that nothing is saved until the user confirms it is excellent.

Preserve this behaviour throughout the application.

## 6. Visual check-in — Screen 13

The five facial expressions and symptom buttons are easy to understand visually.

This is more approachable than asking elderly users to complete a long form.

## 7. Personal health profile — Screen 17

Your profile already includes useful information:

- Age.
- Blood group.
- Conditions.
- Allergies.
- Address.
- Medicine history.
- Wellbeing history.

Keep the profile focused on information that helps care.

## 8. Offline functionality and bilingual support

These are important product advantages, particularly for your intended Indian audience.

Keep:

- Offline health topics.
- Local emergency checking.
- English and Telugu.
- Voice and text input.
- User-controlled memory.
- No mandatory account.

# D. What is missing between Sara and a million-dollar app?

These are the five biggest gaps I would prioritise. They concern product maturity and quality, rather than additional features.

| Priority | Missing element | What Sara needs |
|---|---|---|
| **1** | Clinical validation | A qualified clinician must review health answers, warning signs, emergency responses and medicine-related wording. |
| **2** | Real-user testing | Observe elderly people and Telugu-speaking users completing important tasks without assistance. |
| **3** | Proven reliability | Test conflicting medicine records, failed calls, poor internet, unavailable location, incorrect voice recognition and interrupted conversations. |
| **4** | Professional design system | Standardise typography, spacing, glass opacity, actions, status colours, animation and accessibility across every screen. |
| **5** | Production-level trust | Accurate privacy explanations, clear AI limitations, verified translations, transparent action results and a finished consumer-facing setup. |

### The biggest difference

An impressive prototype demonstrates what happens when everything works.

A premium healthcare product also handles what happens when something goes wrong.

For Sara, that is where you should invest most of your effort after the presentation.

# E. The three changes to make before the stage

You have three days. I would follow this exact order.

## Day 1 — Fix safety and trust

**Screens 2, 3, 6, 7, 8, 9, 16, 19 and 20**

- Synchronise all medicine states.
- Correct emergency wording.
- Make practice mode unmistakable.
- Correct the privacy statement.
- Separate health answers into readable sections.
- Remove developer instructions from the normal presentation flow.
- Verify that your AI configuration works before the demonstration.

This is your highest priority.

## Day 2 — Make Sara look premium

**Focus on screens 1, 2, 5, 6, 7, 8 and 9.**

- Increase supporting text size.
- Reduce background glow on information-heavy screens.
- Fix bottom navigation overlap.
- Standardise button heights and card spacing.
- Add clear listening, thinking and speaking labels.
- Polish the living light transitions.
- Test Telugu text wrapping.

These are the screens judges are most likely to remember.

## Day 3 — Rehearse the complete experience

Freeze development early on the third day unless you find an important bug.

Test using the actual phone and projected display.

### My recommended live demonstration

| Time | Demonstration |
|---|---|
| 0–20 seconds | Introduce Lakshmi, a fictional 68-year-old woman living away from her children. |
| 20–40 seconds | Open Home and show today's medicines. |
| 40–65 seconds | Say “Hey Sara, what medicines do I have today?” |
| 65–90 seconds | Show a fictional prescription becoming a treatment plan and demonstrate confirmation. |
| 90–115 seconds | Explain a fictional medical report. |
| 115–140 seconds | Switch to Telugu and demonstrate a conversation. |
| 140–160 seconds | Turn off internet and demonstrate a tested offline health topic. |
| 160–180 seconds | Show emergency practice mode and the contact order. |

**Finish with the emergency demonstration in practice mode.** Never place a real emergency call for a stage demonstration.

Additional stage preparation:

- Use the middle or largest readable text setting.
- Disable personal notifications.
- Use fictional records throughout.
- Check how dark glass looks on the projector.
- Check microphone performance with background noise.
- Prepare a recorded backup demonstration.
- Rehearse the complete sequence at least five times.

# F. Unsafe or confusing areas

These are the specific issues I would raise as a strict healthcare product reviewer.

| Screen | Concern | Priority |
|---|---|---|
| 2, 3, 6, 9 | Medicine states appear inconsistent or ambiguous. A user could misunderstand whether a dose was already taken. | 🔴 Critical |
| 2, 5, 9 | Late medicine is displayed without clearly distinguishing an unconfirmed dose from a confirmed missed dose. | 🔴 Critical |
| 6 | “4 still to take” could sound like an instruction to take all four, including late and future doses. | 🔴 Critical |
| 7 | Warning signs are buried inside a long, partially faded answer. | 🔴 Critical |
| 7 | The fever answer includes medicine advice and specific recovery expectations without visible clinical validation. | 🔴 Critical |
| 8, 16, 20 | Wording may make users believe Sara has already contacted emergency services. | 🔴 Critical |
| 13 | Chest pain and shortness of breath appear alongside ordinary symptom choices. I cannot verify what happens when they are selected. | 🔴 Verify immediately |
| 16 | Contact reordering arrows may allow users to change the stated emergency order. Actual behaviour is unknown. | 🟠 High |
| 18, 20 | Practice mode is the default. Users may forget it is enabled during a real emergency. | 🔴 Critical |
| 19 | The privacy statement conflicts with online AI processing. | 🟠 High |
| 21–23 | Medical wording has not been verified by a native Telugu speaker. | 🟠 High |

### Three important wording corrections

**Medicine**

Current:

> 4 still to take.

Better:

> Four scheduled doses have not been confirmed today. Two are late and two are scheduled for later.

Only say this when the records support it.

**Emergency**

Current:

> Getting help in 4.

Better in practice:

> Emergency practice starts in 4 seconds. No calls or texts will be sent.

**Health answer**

Replace the single-paragraph format with visible sections for urgent warning signs, possible causes, home care, medical review and one follow-up question. Have the content clinically reviewed.

---

# My final verdict

| Category | Current assessment | Realistic three-day target |
|---|---:|---:|
| Visual design | 8.5/10 | 9.2/10 |
| Readability | 6/10 | 8/10 |
| Interaction clarity | 7/10 | 8.5/10 |
| Consistency | 7.5/10 | 9/10 |
| Healthcare trust | 5.5/10 | 7/10 |
| Stage presentation potential | 8/10 | 9/10 |

These targets are my subjective design estimates. Clinical trust will remain limited until professional review and real-user testing are completed.

**Would I redesign Sara completely?** No.

**Would I keep the dark liquid glass?** Absolutely.

**Would I keep the living light?** Yes. Make it Sara's signature.

**Would I present Sara on stage in three days?** Yes, after fixing the critical issues and clearly presenting it as a working prototype.

**Would I release it to elderly people for unsupervised medical and emergency use today?** No.

You have already built enough functionality to give a compelling demonstration. Your next three days should be dedicated to **clarity, reliability, safety and polish**. Those four things will make a bigger difference than another twenty features.

---

# Our check against the code (10 Dec 2026, evening; read in the code, not tried on the phone)

**True, worth fixing before the stage**
1. "Taken" is the name of the button *and* of the finished state in English (`Home.tsx:136`, `Meds.tsx:63`, there even with a check mark). The button should say "I took it". Telugu already says it.
2. Emergency words promise too much: "Getting help in" (`Emergency.tsx:47`, the Telugu too), "I will get help straight away" (`NightGuide.tsx:32`). **Found by us, not by ChatGPT:** at the end the title is always "Help has been contacted", also when nobody was reached and in simulation (`Emergency.tsx`, phase `done`). Against founder rule 3 in spirit.
3. "Everything stays on this phone" (`Settings.tsx:114`) is not true while "Use AI when online" is on: the question or photo goes to Claude.
4. A long health answer is one paragraph (`Talk.tsx:102`); the warning signs come late and can lie under the fade.
5. "4 still to take." (`rules.ts:207`) counts late and later doses together; it can sound like "take four now".

**True, smaller**
- Small text: `.subtle` is about 16 px, the names in the bottom bar about 14 px; our own rule says 18 px.
- The countdown (5 s) has no "now" button, only cancel.
- "1 tablet" stays English on Telugu pages (the dose is kept exactly as the doctor wrote it: show a translation, never change the stored text).
- Settings shows a developer link (Google Maps key). "AI off · Add an AI key" shows only on a phone without a key.

**Not a problem in the real app**
- The bottom bar covering text: pages scroll on until the last card is free (screen 4).
- Voice states without words: "Listening…" and "Thinking…" are there; only while she speaks it says "Sara".
- Chest pain in the check-in starts the emergency (`CheckIn.tsx:36`).
- The arrows in Family cannot break 112, neighbour, family (`Family.tsx:18`).

**Balu's taste, his decision:** less light behind pages with much text (ChatGPT: 20 to 30 %).
