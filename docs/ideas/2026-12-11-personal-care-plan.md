# Plan: Sara answers each person by their own health

Balu's request of 11 Dec 2026, 2:35 PM: `2026-12-11-personal-care-request.md`. Written by Claude (chat 3). **Steps 1 to 6 are a suggestion, Balu has not decided them yet.**

## Where Sara stands (measured 11 Dec, 2:38 PM, code of 14:06)

- **With internet:** the AI gets age, sex, conditions, allergies, medicines and the last check-ins, with the rule "fit the answer to the person".
- **Without internet:** the health answers look at none of it, except diabetes for low sugar and sugar numbers. Six people (healthy 20, heart 60, chemotherapy 45, diabetes 12, stroke 70, dialysis 75)
  asked six sentences: the same answer for all, word for word. Two of these are dangerous: **fever during chemotherapy gets "rest"**, and **a dialysis patient gets "drink plenty of water"**. A man of 20 and a woman of 68 hear "if you are pregnant".
- **Profile:** name, age, sex, blood group, conditions (free text), allergies, address, language. One phone holds one person.
- **Water goal:** 8 glasses for everybody (`settings.waterGoal`), and nothing in the app changes it.

## Today, before 6 PM (asked of chat 4)

1. No pregnancy for a man, under 12 or over 55, unless the person says so or speaks about somebody else.
2. If it is safe in time: the illness in the profile adds a line or raises the warning: cancer treatment + fever, kidney or heart failure + water, stroke + weakness, diabetes + weakness, heart + swelling or weakness.
3. "<word the phone heard wrong> is 150": "Is that your sugar, or your BP?"

**Rule for all of it: what Sara knows about a person may only raise a warning, never lower one.** A profile can be old or wrong, or somebody else is speaking.

## After the finale, in this order

| Step | What | Why here |
|---|---|---|
| 1 | Health profile: date of birth, height, weight, illnesses from a list (with "since when"), current treatment, devices, restrictions, emergency plan of the doctor. On every fact: "I said it" or "a doctor confirmed it", and the date | Everything else reads from it |
| 2 | Who is speaking about whom: "me", "my father", "my baby of 2 months"; then one phone with several people | A right answer for the wrong person is dangerous |
| 3 | Safety rules for the illnesses where an ordinary answer does harm: cancer treatment, transplant, kidney and dialysis, heart failure, stroke, blood thinners, pregnancy, babies, epilepsy, diabetes | The largest danger first |
| 4 | Water and food by restriction (millilitres, the limit of the doctor, no "drink more") | Small, and wrong today for kidney patients |
| 5 | Daily care for each illness: treatment calendar, check-in questions, diary for fits with a timer, sugar, BP and weight over time | Needs 1 and 3 |
| 6 | Home by person: first what this person needs today | Needs 1 and 5 |

The 40 groups of patients come in through step 3 and 5, ten at a time, each with test people before and after.

## Open for Balu

- **Children:** Indian law (DPDP Act) asks for a parent's verifiable consent under 18. Until a lawyer has read this, a parent uses Sara for the child.
- **Home by age:** the list gives a Home for "20 years", "14 years". Our rule of 10 Dec says: never a guess from age or sex, only what the person told Sara. Suggestion: keep the rule; illnesses, treatment and own goals decide, not the age.
- **A doctor must read the rules of step 3** before real patients use them. The sources named in the request (CDC, NHS, American Heart Association, National Kidney Foundation) have not been checked against the text yet.
