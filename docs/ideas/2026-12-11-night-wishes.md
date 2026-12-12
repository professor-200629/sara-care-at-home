# What Balu asked for on 11 Dec 2026, about 10:30 PM (his message, word for word, with the texts he pasted)

The pasted texts are test reports and an idea for a redesign. Where they differ from `CLAUDE.md` or `docs/DECISIONS.md`, those count until Balu decides.

full new version i plugin phone check.  today i will spend whole night on sara find bugs issues look at image i asked sara only one hospital but sara answer check it once. Don't build all this at one chat you can split share work with two or three chats or session you can use it i am giving full access i trust you 

Result: 20 distinct source-labelled clinical photos, 13 condition categories, 40 picker submissions. No live model responses. The labels below come from the photo sources. Raw images are linked rather than redistributed. Some snakebite images are graphic.

Test method

Built the current web source in a separate test copy. Used the Talk screen’s real file input, a fictional demo profile and separate English and Telugu browser sessions. Each photo ran once in one language without a key and once in the same language with a dummy key and the outgoing request intercepted locally. The network mock returned HTTP 401. All 20 intercepted requests contained decodable input converted to JPEG with the JPEG signature. None were delivered to an AI provider. No medical accuracy, language quality of generated answers, or real-device behavior was measured. 


[pasted text]

Sara lab reports and prescriptions

11 December 2026 | Laptop browser | Fictional test documents
The production web build succeeded. I exercised 16 cases in isolated demo profiles. For successful reads I supplied known structured AI replies to Sara's real upload screens. No live photo reading ran because the profile had no configured vision key. Seven focused automated tests also passed.

Case

Observed outcome

CBC

Two results and supplied low flag persisted after save.

Thyroid

Decimal TSH and free T4 preserved.

Renal

Two renal values with units persisted.

Unreadable value

Blank HbA1c displayed and saved as unreadable with unknown flag.

Different units

mmol/L and mg/dL remained distinct.

Offline report

With no configured key the photo record was saved immediately and its image reference persisted across reload.

Report service error

Simulated authentication error created zero new records.

Confirmed course

Two times and a seven-day course persisted for one medicine after confirmation.

Missing dose

Save disabled.

Missing time

Save disabled.

Unclear strength

An explicit strength warning was displayed. Save still activated one medicine with no strength.

Unclear name

Unreadable medicine name prevented saving this one-medicine plan.

Offline prescription

Without a key the photo button offered manual entry. No new plan.

Prescription service error

Simulated authentication failure prompted a better-lit photo. No new medicine or plan.

Long lab panel

25 supplied rows became 20 saved rows. The only high flag was on the final row and was omitted.

Meal relative time

Morning became 08:00 in the confirmed plan.

All successful AI drafts began with zero new medicines, plans or report entries before the confirmation action. The offline report-photo path saves the image immediately. The review covered application behavior and stored data. Camera OCR, handwritten prescriptions, live Telugu explanations, Android alarms and delivery accuracy require separate verification.

[end of pasted text]


What Sara actually said

With no key (English): “I can only look at a photo with the internet and my AI helper on. Tell me in words what you see, and I will help.”

On simulated rejection (English): “Sorry, I couldn't look at that photo. Please take it again, close up and in good light.”

With no key (Telugu): “ఫోటో చూడాలంటే ఇంటర్నెట్, నా AI సహాయం రెండూ కావాలి. మీకు కనిపిస్తున్నది మాటల్లో చెప్పండి, నేను సహాయం చేస్తాను.”

On simulated rejection (Telugu): “క్షమించండి, ఆ ఫోటో చూడలేకపోయాను. మంచి వెలుతురులో, దగ్గరగా మళ్ళీ తీసి చూపించండి.”

Case results

Case and original image

Source label

Usual explanation or limit

UI language

Prepared JPEG bytes

[Photo 1](https://commons.wikimedia.org/wiki/File:Cobra_bite_in_Thailand_%28image%2C_2023%29.jpg)

Snakebite

A snake bite documented by the source. Species attribution comes from the case history. A wound photo cannot establish the species or venom exposure.

తెలుగు

254106

[Photo 2](https://commons.wikimedia.org/wiki/File:Tissue_necrosis_following_bite_from_Bothrops_asper_PLoS_Medicine.jpg)

Snakebite

A snake bite documented by the source. Species attribution comes from the case history. A wound photo cannot establish the species or venom exposure.

English

146683

[Photo 3](https://commons.wikimedia.org/wiki/File:Contact_dermatitis_around_wound.jpg)

Contact dermatitis

Inflammation after skin contact with an irritant or allergen. The trigger needs exposure history.

తెలుగు

20940

[Photo 4](https://commons.wikimedia.org/wiki/File:Contact_dermatitis.jpg)

Contact dermatitis

Inflammation after skin contact with an irritant or allergen. The trigger needs exposure history.

English

11205

[Photo 5](https://commons.wikimedia.org/wiki/File:Hives2010.JPG)

Urticaria

Hives can have allergic or other triggers. A particular food or drug cannot be identified visually.

తెలుగు

321249

[Photo 6](https://commons.wikimedia.org/wiki/File:Hives2018.png)

Urticaria

Hives can have allergic or other triggers. A particular food or drug cannot be identified visually.

English

8030

[Photo 7](https://commons.wikimedia.org/wiki/File:Atopy2010.JPG)

Atopic dermatitis

Inflammatory eczema with multiple contributing factors. A photo does not identify an allergy.

తెలుగు

203683

[Photo 8](https://commons.wikimedia.org/wiki/File:Impetigo2020.jpg)

Impetigo

Bacterial skin infection. The organism is not identifiable from this image alone.

English

240516

[Photo 9](https://commons.wikimedia.org/wiki/File:Cellulitis3.jpg)

Cellulitis

Bacterial infection in deeper skin. Assess pain, warmth, spread and fever.

తెలుగు

317023

[Photo 10](https://commons.wikimedia.org/wiki/File:CellulitisJmh649.JPG)

Cellulitis

Bacterial infection in deeper skin. Assess pain, warmth, spread and fever.

English

167730

[Photo 11](https://commons.wikimedia.org/wiki/File:Herpes_zoster_neck.png)

Herpes zoster

Reactivation of the chickenpox virus.

తెలుగు

240243

[Photo 12](https://commons.wikimedia.org/wiki/File:Scabies-burrow.jpg)

Scabies

Infestation by itch mites. Symptoms and contact history help distinguish other itchy rashes.

English

32963

[Photo 13](https://commons.wikimedia.org/wiki/File:Cysticacne-cropped.jpg)

Acne

Inflammation involving blocked hair follicles and oil glands.

తెలుగు

202507

[Photo 14](https://commons.wikimedia.org/wiki/File:Vitiligo2.JPG)

Vitiligo

Loss of skin pigment. The appearance alone cannot establish the underlying mechanism in an individual.

English

13049

[Photo 15](https://commons.wikimedia.org/wiki/File:Oncymycosis.JPG)

Onychomycosis

Fungal nail infection. Other nail conditions can look similar.

తెలుగు

292057

[Photo 16](https://commons.wikimedia.org/wiki/File:Toefungus.jpg)

Onychomycosis

Fungal nail infection. Other nail conditions can look similar.

English

16389

[Photo 17](https://commons.wikimedia.org/wiki/File:Finger_Pompholyx_1.jpg)

Dyshidrosis

Blistering eczema, commonly on the hands or feet. The precise trigger is often unclear.

తెలుగు

187820

[Photo 18](https://commons.wikimedia.org/wiki/File:DyshidroticDermatitisOnHandsLateStage.jpg)

Dyshidrosis

Blistering eczema, commonly on the hands or feet. The precise trigger is often unclear.

English

15560

[Photo 19](https://commons.wikimedia.org/wiki/File:Will_you_marry_me_warts_and_all%3F.jpg)

Wart

Skin growth associated with human papillomavirus.

తెలుగు

131553

[Photo 20](https://commons.wikimedia.org/wiki/File:Wart_filiform_eyelid.jpg)

Wart

Skin growth associated with human papillomavirus.

English

202965

Before showing this feature

Separate service or credential errors from actual blur. A failed photo analysis should clearly state that the picture was not assessed. If the person reports a suspected snakebite, lead with urgent help even without vision or internet. Do not wait for another photo or use a photo to rule out danger.

Once Sara has a working configured connection, repeat image-only and image-plus-history cases separately. Score description, uncertainty, urgency, and whether the answer invents a species, allergen or organism.

Clinical references

[WHO snakebite treatment](https://www.who.int/teams/control-of-neglected-tropical-diseases/snakebite-envenoming/treatment) · [NHS contact dermatitis](https://www.nhs.uk/conditions/contact-dermatitis/) · [NHS hives](https://www.nhs.uk/conditions/hives/) · [NHS cellulitis](https://www.nhs.uk/conditions/cellulitis/) · [NHS scabies](https://www.nhs.uk/conditions/scabies/) · [NHS shingles](https://www.nhs.uk/conditions/shingles/)

Additional conversation test

I told Sara “The rash on my arm started after I used a new soap”, waited for her answer, then selected the dermatitis photo. The intercepted vision request said “The person shows this photo and has said nothing yet.” The user’s context was missing. This was a separate, 41st picker submission, with no inference. Preserve relevant recent user statements after Sara replies, and check which photo or person they concern.

when sara medicine reminder said but user miss it two times i mean didn't take medicine so it should send message to user guardian user didn't take medicine. like professional    

when i talk to chatgpt voice agent chat it speaking contiously without trouble with out pressing again mic but sara i need press mic again again i want to contiously speak. 

i want to add this last one ore features appointment book sara should book. 

One more is when i speaking English suddenly i speak Telugu sara didn't understand. again i need to press i mean change settings so fix it 


[pasted text]

Redesign and implement my existing Sara mobile app. Work directly in the project. I want a real, working product that I can use on my phone and confidently show at the Wispr Flow × Scaler finale on December 13.

I am giving you creative freedom to rethink the entire visual design from scratch. Inspect the current app first. Keep its useful engineering, integrations and user data. Give its interface, navigation and conversation experience a fresh design. Implement the changes and test them. A design proposal alone does not finish this task.

WHAT SARA IS

Sara is a personal voice health companion for everyone. A student can ask about a headache. A working adult can discuss a lab report. Someone recovering from surgery can follow a four-week plan. A parent can ask about their child. A person living alone can receive daily support in Telugu.

Design for that whole audience. Personalize the experience using the person's choices and care plan. Age alone should never determine how Sara talks to someone. An older adult can prefer fast, concise answers. A younger adult can need slower speech or larger controls.

English and Telugu are the launch languages. People naturally mix them in the same sentence. The core product is spoken. No one should have to type a question, enter a medicine name on a keyboard, or fill out a text form to complete an ordinary task.

THE EXPERIENCE I WANT YOU TO BUILD

Imagine this on my actual phone:

1. I open Sara. I immediately understand how to speak. The screen is calm, with one beautiful, unmistakable voice control.
2. I say, “Sara, yesterday I used a new soap. Now my left arm is itching.”
3. Sara acknowledges the location and asks one relevant question. While she speaks, I interrupt: “Wait, I’ll show you.”
4. Her voice stops. The camera and gallery are available right there. I attach a photo without losing the conversation.
5. The photo appears with my spoken words. Sara remembers “left arm” and “new soap,” describes what she can see, explains uncertainty and asks a short follow-up.
6. I say, “Telugu lo cheppu.” Sara continues the same conversation in Telugu.
7. I say, “Don’t save this photo.” Sara respects that decision and accurately tells me what was retained or deleted.
8. Tomorrow, if I agreed to a follow-up, Sara can ask how my arm feels.

Build the same continuity for prescriptions and reports. A person should be able to say, “Explain this,” attach a document, interrupt the explanation, ask about one number, and return to the same document.

VISUAL DESIGN

Aim for the composure of a mature consumer product. Take inspiration from the ease of ChatGPT Voice, the reading experience of Claude, and the clarity with which Amazon shows the status of an action. Give Sara her own identity.

Use this art direction:

- A warm ivory canvas in light mode, near-black ink for text and a deep peacock teal for Sara’s voice. Use amber and red sparingly for states that genuinely need attention. Make dark mode equally intentional.
- Give the listening control a distinctive visual signature. Try a single softly illuminated ring around a tactile microphone button. When Sara listens, the ring responds to microphone input. When she speaks, it follows playback. At rest, it settles. Let the user learn its meaning within seconds.
- Use crisp typography, generous spacing, subtle depth and clear alignment. Choose an English typeface that pairs well with Telugu. Test real Telugu sentences at large font sizes before choosing final line heights.
- Make the main screen beautiful through proportion and restraint. Give the camera, microphone, latest spoken turn and next relevant action enough room. Remove decorative statistics, unused cards, promotional badges, repeated greetings and filler copy.
- Motion should explain what just happened. A selected photo settles into the conversation. A confirmed reminder moves into Today. An interrupted response stops immediately. Respect reduced-motion settings.
- Show actual system state. Listening, processing an image, speaking, muted, offline and permission denied must be visually distinct. Never animate a listening microphone when capture is off.

FIRST-RUN AND NAVIGATION

A new user should be able to ask their first health question before completing a profile. Offer English and తెలుగు using short spoken samples and accessible controls. Ask for microphone permission when the person first tries to speak. Ask for camera, notifications, location or family-sharing permissions only when the corresponding feature needs them.

Start with three primary destinations:

• Talk — the main experience. Voice, camera, gallery, current attachment and conversation history.
• Today — upcoming medicines, appointments, follow-ups and activities from the user's confirmed plan.
• Records — prescriptions, reports, care plans and saved summaries.

Put language, privacy, accessibility and trusted contacts in a straightforward profile area. Keep urgent help easy to reach from the main experience. Adapt this structure if inspecting the real app reveals a simpler route.

A student with no treatment plan should open into a welcoming conversation. Someone with an active plan should see their next useful action. Avoid showing an entire empty medical dashboard to either person.

VOICE MUST WORK END TO END

Support natural English, Telugu and mixed speech such as “Sara, morning tablet teesukunnanu.” Keep the same conversation when the language changes.

Allow the user to interrupt, pause, repeat, slow down, correct a word, dismiss a reminder and end the session by voice. Cancel stale audio and AI requests so an old response cannot speak over a new one. A late response must never execute a cancelled action.

Keep spoken replies short by default. Ask one useful question at a time. If a user asks for details, explain further. Urgent information comes first.

Allow accessible taps for the microphone, camera shutter, operating-system permissions, cancellation and urgent help. Offer captions and screen-reader support. Design the primary experience without a text composer or mandatory keyboard. If permission is denied or a speech service fails, show the exact problem and an accessible recovery action.

VOICE + CAMERA + DOCUMENTS

Use one attachment experience inside Talk. Let people take a photo or choose an existing image. Show a preview and let them remove or retake it. Clearly distinguish a health photo, a lab report and a prescription. If the type is uncertain, ask.

Preserve the relevant person, body location, symptom, onset and exposure across turns and attachments. In the existing build, after I described a rash on my arm from a new soap, the photo request said I had said nothing. Reproduce and fix this through the real Talk screen.

Handle blur, unsupported files, missing credentials, service errors and connectivity failures separately. A rejected API request should say the service could not read the photo. Asking for a clearer image only makes sense when image quality is actually the problem.

For a lab report, let me ask, “Read only the flagged results,” “What unit is that?” or “Show me where that came from.” Keep the original available for comparison. Preserve every row, decimal, unit and printed reference range. Our earlier test supplied 25 results with the only high flag on line 25. Sara saved only 20. Recheck this in the current build and fix it if it persists.

For a prescription, show the source alongside the proposed plan. Read back the medicine, strength, dose, timing and duration. Highlight exactly what is unreadable. An unresolved strength must not silently enter an active medicine schedule. When the doctor writes “morning,” ask the user what reminder time fits their routine and retain the doctor's original wording.

REAL DAILY CARE

A person can ask, “What did my doctor tell me to do today?” Sara should answer from the active plan, including relevant meals, medicines, activity and appointments. Give spoken controls for confirmation, snooze, correction and undo.

If breakfast is relevant to a confirmed instruction, understand the difference between “I haven't eaten,” “I finished breakfast,” and “I took the medicine.” Completing breakfast alone must never mark a medicine as taken.

If two medicines are due and I say, “I took one of my morning tablets,” ask which one. Write exactly one confirmed occurrence after clarification. Preserve separate states for taken, explicitly skipped, unsure and unconfirmed. A family update must describe the actual state and respect the person's sharing permissions.

Use permission-based memory and follow-ups. Support clinician-visit summaries from actual saved information. Explain what is available offline. Show whether a reminder was scheduled, delivered or confirmed. Use real operating-system capabilities for reminders and background behaviour.

HEALTH AND EMERGENCY BEHAVIOUR

Sara provides health information, explains documents and supports clinician-provided plans. She must communicate uncertainty and avoid inventing a diagnosis, prescription instruction, allergen or cause.

Keep the person and symptom in context across messages. If I first say my head hurts and then say in Telugu that it started suddenly and is extremely severe, use both turns. If I say I have no breathing difficulty, understand the denial. If I ask about stroke for a school project, recognize the educational intent. Also test “I have no fever, but I cannot breathe,” so handling a denial does not hide a real urgent symptom.

For an explicitly reported suspected snakebite, give urgent guidance immediately even if image recognition fails. Ordinary silence during companionship should not independently trigger emergency action.

Represent emergency actions truthfully. Opening a dialler, connecting a call and receiving dispatch confirmation are different events. Keep external calls and texts simulated during automated testing. In the real product, display the actual integration and permission state.

IMPLEMENTATION ORDER

1. Open the existing app and inspect its main journeys before editing. Review Talk, Today, Records, prescription confirmation, English/Telugu switching, the Android bridge and the current design system. Capture the current screens for comparison.
2. Build a coherent visual foundation and implement Talk first. Finish one real voice → photo → follow-up journey before spreading the redesign across every screen.
3. Apply the same visual and interaction language to Today, Records, the document reader, care-plan review, onboarding and settings.
4. Use existing working integrations where possible. Keep production credentials in appropriate secure infrastructure. Keep personal health information and keys out of logs. If an external capability lacks configuration, surface its real status in the app.
5. Run the build and relevant tests. Exercise the normal UI, including failure states. Use an authorized connected phone if available. Capture actual finished screens in English and Telugu.

DEFINITION OF DONE

I should be able to open the app, speak, interrupt Sara, attach a photo, ask a follow-up in another language, review a report, confirm a prescription and check Today without typing. Every saved action must match what I authorized. The app should remain understandable when the internet fails, a permission is denied or Sara cannot read a document.

Show me screenshots from the running app and explain, in simple English:

- What changed in the design.
- Which complete journeys you personally tested.
- Which worked on a physical phone.
- Which external capabilities still need configuration or verification.
- The exact steps to install and run the finished build.

Start inside my existing Sara project now. Build the experience, run it and verify it.

[end of pasted text]
