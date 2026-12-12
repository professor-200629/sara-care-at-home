# SARA — Voice-first AI healthcare companion

> Founder's spec, given by Balu on 7 Dec 2026. This is the source of truth for what Sara is.
> Do not shorten or "improve" it; add new decisions to `docs/DECISIONS.md` instead.

**Tagline:** Healthcare that listens, remembers and cares.

Sara is a voice-first healthcare application that helps people manage their health, understand medical information, follow their doctor's treatment plan and request assistance during emergencies.

The main innovation is that users can manage their healthcare by speaking naturally instead of navigating complicated applications.

Sara is not limited to heart patients, elderly people or any particular medical condition.

## 1. The real-world problems we want to solve

| Problem | Sara's solution |
|---|---|
| Patients forget medicines | Voice-based reminders |
| People cannot understand medical reports | Simple-language explanations |
| Elderly people struggle with applications | Natural voice interaction |
| Language barriers in healthcare | Telugu, English and future regional languages |
| Patients forget doctors' instructions | Personalized treatment plans |
| Parents live alone | Family care and check-ins |
| Medical emergencies | Coordinated emergency assistance |
| Poor internet connectivity | Offline essential features |
| People forget medical appointments | Voice-based appointment management |
| Long-term treatment is difficult to manage | Persistent health memory and follow-ups |

## 2. Every feature of Sara

**01 — Human-like voice assistant.** Sara should interact naturally like Siri and Gemini. Users should be able to ask questions, continue conversations, correct misunderstandings and perform healthcare tasks using their voice.

**02 — Regional language intelligence.** Telugu and English are our initial focus. Sara should understand natural sentences, accents and conversations that mix Telugu and English. Eventually, it should support more languages worldwide.

**03 — Health questions and answers.** Users can ask about symptoms, medicines, nutrition, medical conditions and general health concerns. Sara provides understandable health information without replacing a doctor.

**04 — Medical report intelligence.** Users should be able to share blood tests, prescriptions and medical records. Sara explains the information in simple language and helps users prepare questions for their doctors.

**05 — Long-term health memory.** Sara should remember medical history, allergies, medications, previous conversations, appointments, symptoms and doctor instructions, with user permission.

**06 — Doctor-prescribed treatment companion.** After visiting a doctor, users provide Sara with their treatment plan. Sara organizes prescribed medicines, precautions, nutrition instructions, follow-up visits and daily routines.

**07 — Intelligent medicine reminders.** Sara reminds users when to take prescribed medicines, records whether they have taken them and maintains medication history. With permission, family members can receive missed-dose notifications.

**08 — Appointment management.** Sara remembers doctor appointments, answers questions about upcoming visits and allows users to update their personal reminders through voice commands.

**09 — Daily health check-ins.** Sara asks how users are feeling, records symptoms, monitors self-reported changes over time and helps users prepare relevant information for their next doctor visit.

**10 — Nutrition and healthy habits.** Sara supports meal logging, hydration reminders, healthy habits, nutrition instructions and personal wellness goals.

**11 — Family care.** Users can configure trusted family members and neighbours. With consent, Sara can share relevant care updates and request help during emergencies.

**12 — Sara Night Guide.** A special voice-first assistance experience for people who feel unwell, frightened or need help during the night, especially when living alone.

**13 — Emergency response agent.** Sara coordinates a predefined emergency assistance workflow involving emergency services, a trusted neighbour and family members.

**14 — Online and offline functionality.** Essential care information, saved treatment plans, reminders and supported local speech recognition should work without depending entirely on cloud AI services.

## 3. Sara's treatment management experience

For example, a patient consults a doctor and receives medicines, precautions and nutrition instructions for three months. The patient provides those details to Sara.

> **Patient:** "Sara, my doctor gave me these medicines and asked me to follow this treatment for three months."
>
> **Sara:** "I can help you follow your doctor's treatment plan. I'll organize your medicine reminders, precautions and follow-up appointments. Please confirm the instructions before I save them."

From that moment, Sara helps manage the prescribed daily care plan, reminds the patient, records their progress and prepares a summary for their next consultation.

**Sara must never independently change the prescribed dosage or treatment.**

## 4. Our unique emergency response system

This was one of the most important features we discussed and included in the hackathon idea.

Imagine a mother living alone in her house while her children work in another city. During the night, she experiences serious symptoms and asks Sara for help.

> "Sara, help me."

1. **Voice-based emergency request**
2. **Emergency recognition** — prioritize urgent assistance rather than ordinary AI conversation.
3. Then, in this order:
   1. **Emergency services — 112 in India.** Request medical assistance and communicate available relevant information.
   2. **Trusted neighbour.** Request nearby human assistance.
   3. **Son or daughter.** Contact the selected family member.
4. **Call answered:** Sara speaks and explains the situation. **Call missed:** Sara sends an emergency text.

**The emergency order was explicitly decided by the founder: Ambulance first → Neighbour second → Family third.**

For the hackathon, this is demonstrated using fictional contacts and simulated emergency services. No real ambulance is dispatched during testing, and **Sara must never claim an ambulance is coming without actual confirmation.**

## 5. Sara Night Guide

Night Guide is our India-focused use case for people living alone who need assistance at night.

Sara should listen to the user, recognize potential urgent situations, provide appropriate guidance, help the user contact someone and initiate the emergency workflow when necessary.

**For urgent symptoms, Sara must prioritize emergency assistance instead of making the person answer unnecessary questions.**

## 6. Sara's UI/UX design vision

Design references (references only, not screenshots of Sara):
- Helixes — Healthcare Management Dashboard App UI Kit (Tegar Putra for Agensip, Dribbble)
- AI Voice 3D Assistant: Mobile App Design, Spline (Vitali Stsiapanau, Dribbble)
- ReliaCare (Laura Marie)

Sara must look like a professionally designed, million-dollar startup product, not a generic AI-generated hackathon website. The design direction includes:

- Siri- and Gemini-inspired voice interaction.
- Beautiful animated voice visualization.
- Distinct listening, thinking and speaking states.
- Natural conversational experience.
- Smooth animations and transitions.
- Clean healthcare dashboard.
- Today's care and medicine schedule.
- Medical records and health history.
- Family and emergency assistance.
- Large, accessible controls for elderly users.
- Responsive mobile-first layouts.
- Clear offline and online status.
- Minimal typing and unnecessary navigation.
