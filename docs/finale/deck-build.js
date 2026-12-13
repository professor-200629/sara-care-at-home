// Sara finale deck (13 Dec 2026). Facts only from docs/ and sourced figures.
const pptxgen = require("pptxgenjs");
const path = require("path");
const { applyTheme } = require("./apply_theme.js");

const OUT = path.join(__dirname, "Sara-finale-deck.pptx");
const THEME = {
  name: "Sara",
  headFontFace: "Calibri",
  bodyFontFace: "Calibri",
  colors: {
    dk1: "111114", lt1: "FFFFFF", dk2: "06142F", lt2: "F2F2F5",
    accent1: "6C47FF", accent2: "FF8C6C", accent3: "1E7A46", accent4: "B4231B",
    accent5: "5C5C66", accent6: "EFEBFF", hlink: "6C47FF", folHlink: "5C5C66",
  },
};
const INK = "111114", INK2 = "5C5C66", PAPER = "F2F2F5", WHITE = "FFFFFF",
  NAVY = "06142F", VIOLET = "6C47FF", SOFT = "EFEBFF", PEACH = "FF8C6C",
  RED = "B4231B", REDSOFT = "FDECEA", LINE = "E2E2E8";

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE"; // 13.333 x 7.5
pres.title = "Sara: voice-first health companion";
pres.author = "Balu";
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };

const FOOT = "Sara  ·  India Runs on Voice finale  ·  13 Dec 2026";
pres.defineSlideMaster({
  title: "DARK",
  background: { color: NAVY },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: 0.8, y: 1.7, w: 7.2, h: 1.5, fontSize: 72, bold: true, color: WHITE, valign: "bottom", align: "left", margin: 0 }, text: "" } },
  ],
});
pres.defineSlideMaster({
  title: "CONTENT",
  background: { color: PAPER },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.35, w: 12.1, h: 0.85, fontSize: 34, bold: true, color: INK, valign: "middle", align: "left", margin: 0 }, text: "" } },
    { text: { text: FOOT, options: { x: 0.6, y: 7.0, w: 8, h: 0.3, fontSize: 10, color: INK2, margin: 0 } } },
  ],
  slideNumber: { x: 12.2, y: 7.0, w: 0.5, h: 0.3, fontSize: 10, color: INK2, align: "right" },
});

const shadow = () => ({ type: "outer", color: "101018", opacity: 0.12, blur: 10, offset: 3, angle: 90 });
const card = (s, x, y, w, h, name, fill = WHITE) =>
  s.addShape(pres.ShapeType.roundRect, { x, y, w, h, fill: { color: fill }, line: { color: fill, width: 0 }, rectRadius: 0.18, shadow: fill === WHITE ? shadow() : undefined, objectName: name });
const badge = (s, x, y, n, fill = SOFT, color = VIOLET) => {
  s.addShape(pres.ShapeType.ellipse, { x, y, w: 0.5, h: 0.5, fill: { color: fill }, line: { color: fill, width: 0 }, objectName: `badge ${n}` });
  s.addText(String(n), { x, y, w: 0.5, h: 0.5, fontSize: 18, bold: true, color, align: "center", valign: "middle", margin: 0, isTextBox: true });
};
const text = (s, t, o) => s.addText(t, { margin: 0, isTextBox: true, valign: "top", color: INK, fontSize: 16, ...o });
const phone = (s, file, x, y, h, alt) => {
  const w = h * (515 / 1100);
  s.addShape(pres.ShapeType.roundRect, { x: x - 0.1, y: y - 0.1, w: w + 0.2, h: h + 0.2, fill: { color: WHITE }, line: { color: LINE, width: 0.75 }, rectRadius: 0.25, shadow: shadow(), objectName: "phone frame" });
  s.addImage({ path: path.join(__dirname, file), x, y, w, h, altText: alt });
};

// 1. Title -------------------------------------------------------------
pres.addSection({ title: "Intro" });
let s = pres.addSlide({ masterName: "DARK", sectionTitle: "Intro" });
s.addText("Sara", { placeholder: "title" });
text(s, "Healthcare that listens, remembers and cares.", { x: 0.8, y: 3.35, w: 7.4, h: 0.6, fontSize: 26, color: PEACH, italic: true });
text(s, "A voice-first health companion in English and Telugu. India first.", { x: 0.8, y: 4.05, w: 7.2, h: 0.9, fontSize: 20, color: "D8DCEA" });
text(s, [
  { text: "Balu, solo founder, Tirupati", options: { bold: true, color: WHITE, breakLine: true } },
  { text: "Scaler x Wispr Flow  ·  India Runs on Voice  ·  finale, 13 Dec 2026", options: { color: "B9C0D4" } },
], { x: 0.8, y: 5.9, w: 7.4, h: 0.8, fontSize: 16 });
phone(s, "shot-home.jpg", 9.35, 0.85, 5.8, "Sara's Home screen with the demo person Lakshmi: Talk to Sara, and today's medicines with I took it");
s.addNotes("Start with your speech. This slide stays up while you speak. The phone picture is the real app with the demo person Lakshmi.");

// 2. Who it is for ------------------------------------------------------
pres.addSection({ title: "1 Problem and market" });
s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "1 Problem and market" });
s.addText("Who Sara is for first", { placeholder: "title" });
text(s, "Sara is for everyone. I start with the people who need her every single day.", { x: 0.6, y: 1.3, w: 12, h: 0.45, fontSize: 18, color: INK2 });
const users = [
  ["People on daily medicines", "Diabetes, blood pressure. They miss doses and forget what the doctor told them."],
  ["Their family far away", "A son or daughter in another city wants to know the medicine was taken, and to be called first if something goes wrong."],
  ["Anyone alone in danger", "At 2 AM, sick and scared, typing is hard. Speaking is not."],
];
users.forEach(([h, b], i) => {
  const x = 0.6 + i * 4.1;
  card(s, x, 2.0, 3.85, 3.1, `user card ${i + 1}`);
  badge(s, x + 0.35, 2.3, i + 1);
  text(s, h, { x: x + 0.35, y: 3.0, w: 3.2, h: 0.5, fontSize: 20, bold: true });
  text(s, b, { x: x + 0.35, y: 3.55, w: 3.2, h: 1.45, fontSize: 16, color: INK2 });
});
card(s, 0.6, 5.4, 12.1, 1.35, "evidence card", SOFT);
text(s, [
  { text: "Language: ", options: { bold: true } },
  { text: "Telugu and English, also mixed, the way people really speak.", options: { breakLine: true } },
  { text: "Evidence so far: ", options: { bold: true } },
  { text: "my own daily tests on my Android phone. No user study yet. Testing with real families is my next step." },
], { x: 0.95, y: 5.62, w: 11.5, h: 0.95, fontSize: 16, paraSpaceAfter: 4 });
s.addNotes("Who exactly: people on daily medicines, their family far away, and people alone in danger. Be honest: no user study yet, you are the first tester.");

// 3. Market ---------------------------------------------------------------
s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "1 Problem and market" });
s.addText("A daily problem for crores of Indians", { placeholder: "title" });
const stats = [
  ["10.1 crore", "Indians live with diabetes", "ICMR-INDIAB study, Lancet Diabetes & Endocrinology, 2023"],
  ["31.5 crore", "have high blood pressure (estimate from 35.5% of adults)", "Same ICMR-INDIAB study, 2023"],
  ["About 50%", "of people with long-term illness take medicines as prescribed, in rich countries; lower in developing ones", "WHO, Adherence to Long-Term Therapies, 2003"],
  ["14.9 crore", "Indians were 60 or older in 2022; 34.7 crore by 2050", "UNFPA India Ageing Report, 2023"],
];
stats.forEach(([n, l, src], i) => {
  const x = 0.6 + i * 3.06;
  card(s, x, 1.5, 2.86, 3.9, `stat card ${i + 1}`);
  text(s, n, { x: x + 0.3, y: 1.8, w: 2.4, h: 0.85, fontSize: 36, bold: true, color: VIOLET });
  text(s, l, { x: x + 0.3, y: 2.75, w: 2.35, h: 1.7, fontSize: 18 });
  text(s, src, { x: x + 0.3, y: 4.5, w: 2.35, h: 0.75, fontSize: 11, color: INK2, valign: "bottom" });
});
card(s, 0.6, 5.7, 12.1, 1.05, "market note", SOFT);
text(s, [
  { text: "8.1 crore people speak Telugu (Census 2011). ", options: { bold: true } },
  { text: "These are people, not customers: I have not sized the market in rupees yet. The price will come from tests with real families." },
], { x: 0.95, y: 5.88, w: 11.5, h: 0.75, fontSize: 16 });
s.addNotes("All four numbers have a source under them. Say 'estimate' for blood pressure. Never claim a rupee market size.");

// 4. Today vs Sara ------------------------------------------------------
pres.addSection({ title: "2 Competitive edge" });
s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "2 Competitive edge" });
s.addText("How people manage today, and what Sara adds", { placeholder: "title" });
const head = (t) => ({ text: t, options: { bold: true, color: WHITE, fill: { color: INK }, fontSize: 16 } });
const rows = [
  [head("Today"), head("What Sara adds")],
  ["Paper prescription and memory", "Listens to the doctor's words and turns them into a plan you check"],
  ["Calls from family", "Texts the family member you chose when a medicine is not confirmed"],
  ["Chat assistants (ChatGPT, August AI)", "Acts on your own data: which tablets you took today, reminders, calling family; answers offline too"],
  ["Pill-reminder apps (Medisafe, MyTherapy)", "Reminders set by voice, also in Telugu; never a second reminder for a medicine already in the list"],
  ["In danger: dial 112 and family by hand", "\"Sara, help me\": 112 dialler first, then neighbour, then family, with your location"],
];
s.addTable(rows, {
  x: 0.6, y: 1.45, w: 12.1, colW: [4.3, 7.8], fontSize: 16, color: INK, fill: { color: WHITE },
  border: { type: "solid", pt: 0.75, color: LINE }, valign: "middle", margin: [0.08, 0.15, 0.08, 0.15], rowH: 0.78,
});
text(s, "Competitor names are public products, described only by what Sara does differently.", { x: 0.6, y: 6.45, w: 12, h: 0.35, fontSize: 12, color: INK2 });
s.addNotes("Do not say Sara is better than ChatGPT. Say: Sara knows which tablets I took today, sets the reminder and calls my daughter.");

// 5. Why switch ----------------------------------------------------------
s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "2 Competitive edge" });
s.addText("Why people would switch, and why voice", { placeholder: "title" });
const cols = [
  ["Why voice", "When you are sick, scared or busy, speaking is easier than typing. People who find apps hard can still talk. Sara answers in a calm female voice, in English or Telugu, one question at a time."],
  ["Hard to copy", "An offline safety brain in English and Telugu: 234 health topics and about 140 danger rules, checked before any AI. Trust with families and doctors takes time; I have not earned it yet."],
  ["Adoption, honestly", "Basic help stays free. Later, families may pay a small monthly amount for updates about their parents; I will test the price with real families. Today: zero users, I am the first tester."],
];
cols.forEach(([h, b], i) => {
  const x = 0.6 + i * 4.1;
  card(s, x, 1.5, 3.85, 4.6, `why card ${i + 1}`);
  badge(s, x + 0.35, 1.8, i + 1);
  text(s, h, { x: x + 0.35, y: 2.5, w: 3.2, h: 0.5, fontSize: 22, bold: true });
  text(s, b, { x: x + 0.35, y: 3.1, w: 3.2, h: 2.85, fontSize: 18, color: INK2 });
});
s.addNotes("Money answer is yours from 11 Dec: basic help free, families may pay a small monthly amount later, price tested with real families.");

// 6. How it works ---------------------------------------------------------
pres.addSection({ title: "3 Technical depth" });
s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "3 Technical depth" });
s.addText("How Sara works", { placeholder: "title" });
const steps = [
  ["You speak", "English or Telugu, also mixed"],
  ["1  Danger check", "Offline, every sentence, plus the last 10 minutes"],
  ["2  Everyday tasks", "Offline: medicines, reminders, visits, the doctor's words"],
  ["3  Claude AI", "Online, with the person's own key"],
  ["4  Sara's own answers", "Offline: 234 health topics"],
];
steps.forEach(([h, b], i) => {
  const y = 1.45 + i * 0.86;
  const danger = i === 1;
  card(s, 0.6, y, 5.0, 0.72, `flow ${i + 1}`, danger ? REDSOFT : WHITE);
  text(s, h, { x: 0.85, y: y + 0.08, w: 4.6, h: 0.3, fontSize: 16, bold: true, color: danger ? RED : INK });
  text(s, b, { x: 0.85, y: y + 0.38, w: 4.6, h: 0.3, fontSize: 14, color: INK2 });
});
text(s, "Sara speaks back. The first step that fits answers; a danger sign always wins.", { x: 0.6, y: 5.85, w: 5.0, h: 0.6, fontSize: 14, color: INK2 });
card(s, 5.95, 1.45, 3.9, 1.95, "android card");
text(s, [
  { text: "Android shell (Java)", options: { bold: true, fontSize: 18, breakLine: true } },
  { text: "Alarms that ring until Done, calls, texts, location, speech in and out. The web app (React, TypeScript) runs inside it.", options: { color: INK2 } },
], { x: 6.2, y: 1.65, w: 3.45, h: 1.65, fontSize: 15, paraSpaceAfter: 4 });
card(s, 5.95, 3.6, 3.9, 2.55, "emergency card");
text(s, [
  { text: "\"Sara, help me\"", options: { bold: true, fontSize: 18, breakLine: true } },
  { text: "112 dialler opens; the person presses Call. Then texts and calls to the neighbour, then family, with location and a \"Hear Sara\" link. Ambulance-team screen: a pilot, simulation only.", options: { color: INK2 } },
], { x: 6.2, y: 3.8, w: 3.45, h: 2.25, fontSize: 15, paraSpaceAfter: 4 });
phone(s, "shot-family.jpg", 10.35, 1.45, 5.3, "Sara's Family page: in an emergency Sara calls 112 first, then the neighbour, then son and daughter; simulation mode");
s.addNotes("Order of the brain: danger check first, offline. A normal app cannot call 112 by itself: Sara opens the dialler and the person presses Call.");

// 7. Built beyond the APIs -------------------------------------------------
s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "3 Technical depth" });
s.addText("What I built on top of the APIs", { placeholder: "title" });
const built = [
  ["15,481", "lines of TypeScript: the app and Sara's brain"],
  ["4,586", "lines of Java: the Android shell"],
  ["4,375", "automated tests passing"],
  ["234", "offline health topics, English and Telugu"],
];
built.forEach(([n, l], i) => {
  const x = 0.6 + i * 3.06;
  card(s, x, 1.45, 2.86, 1.85, `built ${i + 1}`);
  text(s, n, { x: x + 0.3, y: 1.65, w: 2.4, h: 0.75, fontSize: 36, bold: true, color: VIOLET });
  text(s, l, { x: x + 0.3, y: 2.45, w: 2.35, h: 0.75, fontSize: 15 });
});
text(s, "One task, end to end, by voice: the doctor's words", { x: 0.6, y: 3.6, w: 12, h: 0.45, fontSize: 20, bold: true });
const flow = [
  "\"The doctor is giving precautions. Remember it for me.\"",
  "Sara writes quietly while the doctor talks",
  "\"That's all.\" She sorts it: food, habits, medicines, next visit",
  "You check it. Nothing is saved before you confirm",
];
flow.forEach((t, i) => {
  const x = 0.6 + i * 3.06;
  card(s, x, 4.2, 2.86, 1.3, `task step ${i + 1}`);
  badge(s, x + 0.25, 4.4, i + 1);
  text(s, t, { x: x + 0.9, y: 4.38, w: 1.8, h: 1.15, fontSize: 14 });
});
text(s, [
  { text: "Measured on my phone (11 Dec): ", options: { bold: true } },
  { text: "her own tasks answer in 0.2 to 0.8 s; AI answers in 2.4 to 4.6 s. Telugu by voice needs internet today; typing in Telugu works offline." },
], { x: 0.6, y: 5.85, w: 12.1, h: 0.75, fontSize: 15, color: INK2 });
s.addNotes("Built with Claude Code by voice (Wispr Flow). You designed it, set the safety rules, and tested it on your phone. Code counts measured on 13 Dec; tests counted 12 Dec.");

// 7b. Live demo ----------------------------------------------------------
s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "3 Technical depth" });
s.addText("Live demo on my phone", { placeholder: "title" });
const demos = [
  ["The doctor's words", "\"The doctor is giving precautions. Remember it for me.\" Then three lines and \"That's all.\"", "A care plan to check: food, habits, next visit. Nothing saved before I confirm."],
  ["Telugu", "\"నా తర్వాతి డాక్టర్ అపాయింట్మెంట్ ఎప్పుడు?\" (When is my next doctor's appointment?)", "She answers in Telugu, from my own saved visits."],
  ["\"Sara, help me\"", "\"Sara, help me.\" It runs in Simulation mode, so nobody is really called.", "112 dialler, then neighbour, then family with location. The ambulance-team screen on the laptop shows the request; Sara says it was accepted only after Accept is pressed."],
];
demos.forEach(([h, say, see], i) => {
  const x = 0.6 + i * 4.1;
  card(s, x, 1.5, 3.85, 4.9, `demo card ${i + 1}`, i === 2 ? REDSOFT : WHITE);
  badge(s, x + 0.35, 1.8, i + 1, i === 2 ? WHITE : SOFT, i === 2 ? RED : VIOLET);
  text(s, h, { x: x + 0.35, y: 2.5, w: 3.2, h: 0.5, fontSize: 22, bold: true, color: i === 2 ? RED : INK });
  text(s, [
    { text: "I say: ", options: { bold: true } }, { text: say, options: { breakLine: true } },
    { text: "You see: ", options: { bold: true } }, { text: see },
  ], { x: x + 0.35, y: 3.1, w: 3.2, h: 3.1, fontSize: 16, color: INK2, paraSpaceAfter: 10 });
});
s.addNotes("Demo order from your speech: Demo 1, tap Back, tap the microphone key, Demo 2, then say the Simulation line before Demo 3. Press Accept on the laptop, never say it. Hold the phone close: the room is noisy.");

// 8. Risks -----------------------------------------------------------------
pres.addSection({ title: "4 Risks" });
s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "4 Risks" });
s.addText("Risks, and what Sara does about them", { placeholder: "title" });
const rk = [
  [head("Risk"), head("Fallback today"), head("Still open")],
  ["Wrong health advice", "Never diagnoses, never gives a dose; warning signs first; says she is not a doctor", "No doctor has read the 234 topics yet"],
  ["Missing an emergency", "Danger check runs first, offline; unsure answers start with \"call 112\"", "Test with new sentences, offline: 152 of 175 emergencies warned (11 Dec)"],
  ["AI cost or outage", "Without the AI: reminders, emergency steps and 234 topics still work", "Cost per user not measured yet"],
  ["Noisy rooms", "Hold the phone close; the doctor's notes are shown before saving", "Classroom chatter got into notes today; not fixed"],
  ["Consent and privacy", "Health data is stored only on the phone, no Sara server; memory and family texts only with consent", "Online, a question goes to the AI service; legal review (DPDP Act 2023) before launch"],
  ["False promise in danger", "Never says an ambulance is coming without a real confirmation", "Ambulance-team screen is a pilot, simulation only"],
];
s.addTable(rk, {
  x: 0.6, y: 1.4, w: 12.1, colW: [2.6, 5.4, 4.1], fontSize: 14, color: INK, fill: { color: WHITE },
  border: { type: "solid", pt: 0.75, color: LINE }, valign: "middle", margin: [0.06, 0.12, 0.06, 0.12], rowH: 0.74,
});
s.addNotes("Read the 'still open' column honestly. 152 of 175 means about 1 in 8 emergencies told in new words is not warned offline; online the AI checks again.");

// 9. Unknowns and next -----------------------------------------------------
s = pres.addSlide({ masterName: "CONTENT", sectionTitle: "4 Risks" });
s.addText("What I do not know yet, and what comes next", { placeholder: "title" });
card(s, 0.6, 1.5, 5.85, 4.6, "unknowns card");
text(s, "Not known yet", { x: 0.95, y: 1.8, w: 5.2, h: 0.5, fontSize: 22, bold: true });
text(s, [
  { text: "Will families pay, and how much?", options: { bullet: true, breakLine: true } },
  { text: "Will people keep using Sara after the first week?", options: { bullet: true, breakLine: true } },
  { text: "How well does she hear real accents and noisy homes?", options: { bullet: true, breakLine: true } },
  { text: "Are all health answers right? Only a doctor can say.", options: { bullet: true } },
], { x: 0.95, y: 2.45, w: 5.2, h: 3.8, fontSize: 18, paraSpaceAfter: 12, color: INK2 });
card(s, 6.85, 1.5, 5.85, 4.6, "next card");
text(s, "Next steps", { x: 7.2, y: 1.8, w: 5.2, h: 0.5, fontSize: 22, bold: true });
[
  "Test with real families and collect their feedback",
  "A doctor reads every health answer; a native speaker reads the Telugu",
  "Pilot the ambulance-team screen with a real partner",
].forEach((t, i) => {
  const y = 2.5 + i * 1.25;
  badge(s, 7.2, y, i + 1);
  text(s, t, { x: 7.9, y: y + 0.02, w: 4.5, h: 1.0, fontSize: 18 });
});
s.addNotes("Judges like honesty. Say what is not known yet, then the three next steps.");

// 10. Close ----------------------------------------------------------------
pres.addSection({ title: "Close" });
s = pres.addSlide({ masterName: "DARK", sectionTitle: "Close" });
s.addText("Sara", { placeholder: "title" });
text(s, "Healthcare that listens, remembers and cares.", { x: 0.8, y: 3.35, w: 8, h: 0.6, fontSize: 26, color: PEACH, italic: true });
text(s, [
  { text: "Live demo on my phone: ", options: { bold: true, color: WHITE } },
  { text: "the doctor's words · Telugu · \"Sara, help me\" in simulation", options: { color: "D8DCEA", breakLine: true } },
  { text: "Code: ", options: { bold: true, color: WHITE } },
  { text: "github.com/professor-200629/sara-care-at-home", options: { color: "D8DCEA", hyperlink: { url: "https://github.com/professor-200629/sara-care-at-home" } } },
], { x: 0.8, y: 4.3, w: 11.5, h: 1.2, fontSize: 20, paraSpaceAfter: 8 });
text(s, "Built solo by Balu with Claude Code, by voice with Wispr Flow.", { x: 0.8, y: 6.1, w: 11, h: 0.5, fontSize: 16, color: "B9C0D4" });
s.addNotes("End here, then the live demo if not done yet. Thank you.");

(async () => {
  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log("wrote", OUT);
})();
