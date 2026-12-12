# Feature list for Sara (10 Dec 2026, evening)

Pasted by Balu from his ChatGPT chat "Sara App Feature Suggestions". The pasted text ends with "build all this for sara."
**Nothing of it is built yet. What to build, and when, is Balu's decision** (finale: Sunday 13 Dec 2026; the same ChatGPT chat advises to add no new features before it).
The column "Sara today" was read in the code on 10 Dec, not tried on the phone.

## A. The 12 features

| # | Feature | Wanted | Sara today |
|---|---|---|---|
| 1 | Lifetime health memory | medical history, allergies, prescriptions, earlier health concerns | Partly: conditions, allergies, medicines, plans, reports, remembered facts (with consent). Missing: past illnesses, surgeries |
| 2 | Family health dashboard | family members follow each other's health, with permission | Missing. Only a text to the family when a dose is missed. Needs accounts and a server, and Sara has neither: **a big decision** |
| 3 | Medicine safety assistant | flag possible conflicts for a pharmacist or doctor | Partly: she asks about a doubled medicine. Missing: conflicts between medicines, or with an allergy. Needs a checked source |
| 4 | Doctor visit assistant | summary of symptoms and questions before a visit | Partly: a summary to share (check-in), writes down the doctor's words. Missing: ready by itself before a visit |
| 5 | Medical report translator | explains reports in simple local words | Yes (needs internet and the AI key) |
| 6 | Emotional companion | talks with lonely older people, encourages contact with others | Partly: she talks, she does not start a talk herself |
| 7 | Nutrition assistant | affordable meals, preferences, limits from the doctor | Partly: food and water log, food advice from the plan. Missing: meal ideas |
| 8 | Pregnancy and baby care | visits, vaccinations, milestones | Missing. Medical content needs a doctor |
| 9 | Recovery assistant | care after surgery or hospital | Partly: the treatment plan can hold it |
| 10 | Affordable healthcare finder | government hospitals, cheap visits, health schemes | Partly: hospitals and medical stores near me. Missing: schemes, prices |
| 11 | Offline health support | records, reminders, emergency contacts without internet | Yes |
| 12 | Emergency health passport | important medical facts and contacts, with privacy controls | Partly: shown on the emergency page. Missing: without opening Sara |

## B. "Sara never forgets" (his favourite)

A mother lives alone in Tirupati, her son works in America.
- 8 AM: "Good morning, Amma. How are you feeling today? Did you sleep well?"
- 1 PM: "Amma, your prescribed medicine is due. Have you taken it?" (the medicine reminder exists)
- 6 PM: "You mentioned knee pain yesterday. Is it better today?"
- 9 PM: "Your doctor's appointment is tomorrow. I have prepared your health summary."
- If she misses check-ins again and again, Sara can tell the family members she has allowed.

Sara today: medicine and visit reminders ring and are read aloud. Missing: questions that Sara starts herself, asking again about yesterday's problem, the missed check-in message.

## C. Before and after a doctor's visit

Health concern → Sara notes the symptoms → summary for the visit → the doctor examines and prescribes → Sara makes the care plan → daily reminders and questions → progress report → next visit.

## D. The profile

1. **Personal:** photo, full name, name to call, date of birth (age by itself), sex at birth, gender (optional), blood group, height, weight, language, country, city, occupation, living situation.
2. **Medical:** conditions, past illnesses, surgeries and hospital stays, medicine allergies, food allergies, medicines now and before, disabilities and access needs, vaccinations, implants, pregnancy or breastfeeding when it matters, family history.
3. **Measurements** (each with date, time and source): blood pressure, blood sugar, heart rate, oxygen, temperature, BMI, cholesterol, sleep, activity, weight history.
4. **Lifestyle:** food type and preferences, smoking, alcohol, water, exercise, sleep and waking times, stress, working hours, goals.
5. **Emergency:** first and second contact, trusted neighbour, family doctor, preferred hospital, home address, permission to share the location, critical allergies, important conditions, how to be contacted.
6. **Family:** name, relation, phone, caregiver, who gets missed-medicine alerts, who may see reports, who gets emergency messages. The person controls what each one may see.
7. **Documents:** prescriptions, blood tests, X-rays and scans, discharge papers, vaccination certificates, insurance, doctor visits.
8. **Sara for me:** name to call, voice, speaking style, language, simple explanations, kind of reminder, daily check-in time, large text and voice control, memory permission.
9. **Privacy and security:** fingerprint or face lock, encrypted records, permissions for the family, download my data, delete everything, who looked at my data, what Sara remembers, own permission for the location, "I said it" or "a doctor confirmed it" on each fact.

Sara today: name, age, sex, blood group, conditions, allergies, address, language; contacts with a role; photos of reports; text size, voice speed, memory consent, delete all. The emergency order stays 112, neighbour, family: "first and second contact" may never change it.

## E. Onboarding

Not 50 questions at the first start. 1 Welcome ("What should I call you?") · 2 About you (name, date of birth, language) · 3 Your health (blood group, height, weight, conditions, allergies, medicines) · 4 Your safety (contacts, family, permissions) · 5 Meet Sara ("You can tell me more whenever you're comfortable").

Sara today: language, name and age, neighbour and family numbers.

## Our suggestion (not decided)

- **Before the finale:** only the fixes from `docs/design/reviews/2026-12-10-chatgpt-review.md`. At most one small feature that is strong on stage: the morning question from part B.
- **First after the finale:** B, D and E, then app lock, then 4 and 12.
- **Needs a decision, money or an expert:** 2 (server and accounts), 3 (a checked medicine source), 8 (a doctor).
- **Found while reading:** the switch "Share care updates with them" in Family is saved but does nothing yet (`Family.tsx:111`, `shareUpdates` is used nowhere else). Balu's bar: nothing on a screen that does not work.
