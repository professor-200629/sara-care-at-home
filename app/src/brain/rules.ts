// Sara's offline rules: the everyday voice tasks, answered from the person's own data with no internet.
// English, Telugu script and romanized Telugu. Each rule returns a reply, or null so the next rule (or the AI) can try.
// Replies are short and spoken. Sara is female: Telugu self-reference uses feminine forms (సహాయకురాలిని).
// Telugu wording is a first draft by the developer's AI assistant and needs a native speaker's review.
import type { Action, Appointment, AppState, BrainInput, BrainReply, ChatTurn, CheckIn, Contact, Lang, MealKind, Medicine, Route } from '../core/types'
import { MY_ALLERGIES, onlyNo, type EmergencyAnalysis } from './emergency'
import { dosesFor } from '../core/doses'
import { addDays } from '../core/time'
import { dayGone, hm, parseWhen, spokenAt, spokenDate, spokenTime, toMinutes, ymd, type DayPart, type When } from './datetime'
import { contactsNamed, doseLine, helperToOffer, isOpen, listJoin, todayDoses, upcomingAppointments, type Dose } from './facts'
import { findTopic } from './health'
import { purposes, type Purpose } from './purpose'
import { READING, parseReadings } from './readings'
import { aboutKeptPhoto, KEEP_Q, photoKept, SHOW_MED, SHOW_PAPER, SHOW_PHOTO } from './photo'
import { getDraftReport } from '../core/draft'
import { reminderSet } from './reminders'
import { nextTime, upcomingReminders } from '../core/reminders'
import { complains, mentions, normalize, pick, sounds, TE_SCRIPT, withoutPlace, wordNumber } from './text'

interface Ctx {
  u: string // as said
  t: string // normalized
  s: AppState
  now: Date
  lang: Lang
  history: ChatTurn[]
  chosen?: Medicine[] // the answer to "Which one was it: Amlodipine or Metformin?"
}

interface Part {
  text: string
  actions: Action[]
  listenAgain?: boolean
  end?: boolean
}

const reply = (lang: Lang, p: Part): BrainReply => ({ text: p.text, lang, actions: p.actions, source: 'rules', listenAgain: !!p.listenAgain, ...(p.end ? { end: true } : {}) })
const say = (text: string, actions: Action[] = [], listenAgain = false): Part => ({ text, actions, listenAgain })

/** A question, not a statement: logs never fire on questions ("did I take my tablet?"). */
const QUESTION =
  /\?|^(?:(?:hey |ok |okay )?sara\W*\s*)?(?:what|when|which|where|who|why|how|do|does|did|is|are|am|can|could|should|shall|will|would|have i|has|tell me)\b|ఏమిటి|ఎప్పుడు|ఎందుకు|ఎలా|ఏది|ఎన్ని|ఉందా|ఉన్నాయా|నానా|\b(enti|emiti|eppudu|enduku|ela|edi|enni|unda|unnaya|vesukunnana)\b/

// ---------------------------------------------------------------- questions Sara asks (matched in the next turn)

// Exact strings: the next turn finds them in Sara's last line. Change them only together with their tests.
export const ASK = {
  apptDoctor: ['Which doctor is the appointment with?', 'అపాయింట్‌మెంట్ ఏ డాక్టర్ దగ్గర?'],
  apptDay: ['Which day is the appointment?', 'అపాయింట్‌మెంట్ ఏ రోజు?'],
  apptTime: ['What time is the appointment?', 'అపాయింట్‌మెంట్ ఎన్ని గంటలకు?'],
  whichVisit: ['Which appointment do you mean', 'మీరు ఏ అపాయింట్‌మెంట్ గురించి అంటున్నారు'],
  thisVisit: ['Do you mean the one', 'మీరు అంటున్నది ఇదేనా'],
  moveWhen: ['Which day and time should I move it to?', 'ఏ రోజు, ఎన్ని గంటలకు మార్చాలి?'],
  moveTime: ['What time should I move it to?', 'ఏ సమయానికి మార్చాలి?'],
  whoToCall: ['Who should I call', 'ఎవరికి ఫోన్ చేయాలి'],
  howFeel: ['How are you feeling today?', 'ఈరోజు ఎలా ఉన్నారు?'],
  water: ['Have you had some water today?', 'ఈరోజు నీళ్ళు తాగారా?'],
  callOffer: ['Shall I call ', 'కి ఫోన్ చేయమంటారా?'],
  whichDose: ['Which one was it', 'ఇంకా ఏమీ గుర్తు పెట్టలేదు.'],
} as const
type AskKey = keyof typeof ASK
const asked = (line: string, key: AskKey) => ASK[key].some((q) => line.includes(q))

// "Call", "call her" and "చెయ్యి" are a yes. "Call Ravi" is not (she called Padma), nor is "చెయ్యి నొప్పి" (my hand hurts).
const YES_WORD = /^(yes|yeah|yep|yup|ok|okay|sure|please|please do|do it|go ahead|call(?=\W*$| (?:her|him|them|now|please|fast|quickly)\b)|అవును|సరే|ఆ(?![ఀ-౿])|చేయండి|(?:చెయ్యి|చేయి)(?=[\s.,!?]*$)|\b(avunu|sare|haa|ha|cheyyi(?=\W*$)|cheyandi|cheyyandi)\b)/
/** "Okay bye" is a goodbye: it must not call anyone or open anything. */
export const YES = { test: (t: string) => YES_WORD.test(t) && !BYE.test(t) }
export const NO = /^(no|nope|not now|don'?t|do not|never mind|cancel|stop|leave it|forget it|వద్దు|లేదు|ఆపు|\b(vaddu|ledu|aapu|vadhu)\b)/

/** Sara's last line, if it came just before this utterance (history may already end with this utterance). */
// "Say that again", "repeat that slowly", "మళ్ళీ చెప్పు", "I didn't understand": her last line once more (ChatGPT mentor list, 12 Dec).
const REPEAT = /^(?:(?:hey |ok |okay )?sara |please |sorry |pardon me )*(?:(?:can|could|will|would) you (?:please )?)?(?:say (?:that|it) again|repeat(?: (?:that|it|this|what you said|your answer))?|what did you (?:just )?say|pardon|come again|one more time|say (?:that|it) once more|(?:speak|talk|go|say (?:that|it)) (?:a (?:bit|little) )?(?:more )?(?:slowly|slower)|(?:more )?(?:slowly|slower))(?: (?:please|sara|again|once more|one more time|(?:a (?:bit|little) )?(?:more )?(?:slowly|slower)))*$|^(?:sorry |sara )*i (?:don't|do not|didn't|did not|dont|didnt) (?:understand|get)(?: (?:you|that|it|this|your answer|what you said))?$|^(?:సారా )?(?:(?:మళ్ళీ|మళ్లీ|ఇంకోసారి|ఇంకొకసారి|నెమ్మదిగా|మెల్లగా) ?)+(?:చెప్పు|చెప్పండి|చెప్తావా|చెప్పగలవా|మాట్లాడు|మాట్లాడండి)$|^పార్డన్$|^(?:(?:malli|inkosari|inkokasari|nemmadiga|mellaga) )+(?:cheppu|cheppandi|cheppava|matladu|matladandi)$/
const SLOW = /slow|understand|\bget\b|నెమ్మది|మెల్లగ|nemmadi|mellaga/

export function repeatReply(input: BrainInput, lang: Lang): BrainReply | null {
  const t = input.utterance.toLowerCase().replace(/[‘’]/g, "'").replace(/[^\p{L}\p{M}\p{N}' ]/gu, ' ').replace(/\s+/g, ' ').trim()
  if (!REPEAT.test(t)) return null
  const text = lastSaraLine(input.history, input.utterance, input.now)
  if (!text) return null
  const turn = [...input.history].reverse().find((x) => x.role === 'sara' && x.text === text)
  return { text, lang: turn?.lang ?? lang, actions: [], source: 'rules', listenAgain: /\?\s*$/.test(text), ...(SLOW.test(t) ? { slow: true } : {}) }
}

export function lastSaraLine(h: ChatTurn[], u: string, now: Date): string | null {
  let i = h.length - 1
  if (i >= 0 && h[i].role === 'user' && h[i].text.trim() === u.trim()) i--
  const turn = h[i]
  if (!turn || turn.role !== 'sara' || now.getTime() - turn.at > 10 * 60_000) return null
  return turn.text
}

/** "Both", "all of them": to Sara's "Which one was it: Amlodipine or Metformin?" that is an answer, no overdose. "The whole strip" is one. */
export const picksDoses = (u: string, h: ChatTurn[], now: Date): boolean =>
  /^(?:(?:all|both)(?: of them| three)?|అన్నీ|రెండూ|anni|annee|rendoo|rendu)\W*$/.test(normalize(u)) && asked(lastSaraLine(h, u, now) ?? '', 'whichDose')

// ---------------------------------------------------------------- doses

const MED_WORD = String.raw`(?:medicines?|medication|meds|tablets?|pills?|doses?|capsules?|insulin|మందు|మందులు|మాత్ర|మాత్రలు|టాబ్లెట్|టాబ్లెట్లు|గోలీ|mandu|mandulu|maatra|maatralu|matra|matralu|goli)`
const MED_RE = new RegExp(MED_WORD)
const MED_ALL = new RegExp(`${MED_WORD}s?`, 'g')
// The verb and the few words it acts on: English object after the verb, Telugu object before it.
// "I had a question about my medicine" is not a dose: "had" must be followed closely by the medicine.
const SKIP_EN = /\b(?:skip|skipped|skipping|missed|didn'?t take|did not take|won'?t take|will not take|not going to take|not taking|haven'?t taken|have not taken|haven'?t had)((?:\s+\S+){1,6})/
const TOOK_EN = /\b(?:took|taken|had|swallowed|finished|done with|completed)((?:\s+\S+){1,6})/
// Lazy: "metformin వేసుకోలేదు, స్కిప్ చేశాను" acts on the words before the FIRST verb (ChatGPT's mentor test)
const SKIP_TE = /((?:\S+\s+){1,5}?)(?:వేసుకోలేదు|వేసుకోను|వేసుకోవట్లేదు|తీసుకోలేదు|స్కిప్|\b(?:vesukoledu|veskoledu|vesukonu|teesukoledu|tisukoledu|skip)\b)/
const TOOK_TE = /((?:\S+\s+){1,5})(?:వేసుకున్నా(?:ను|ం)?(?![ఀ-౿])|వేసేసుకున్నా(?:ను|ం)?(?![ఀ-౿])|తీసుకున్నా(?:ను|ం)?(?![ఀ-౿])|మింగాను|\b(?:vesesukunnanu|vesukunna|vesukunnanu|vesukunnam|veskunna|veskunnanu|teesukunna|teesukunnanu|tisukunna|tisukunnanu)\b)/
const OBJ_FILL = /^(my|the|all|of|both|today'?s|this|that|these|those|morning|afternoon|evening|night|bp|sugar|pressure|diabetes|a|an|only|just|one|two|three|four|half|\d+(?::\d\d)?(?:am|pm)?|am|pm|o'?clock|గంటల|gantala|నా|మా|నేను|ఈ|ఈరోజు|ఇవాళ|ఉదయం|పొద్దున|రాత్రి|సాయంత్రం|మధ్యాహ్నం|రెండు|ఒక|yesterday(?:'?s)?|నిన్నటి|నిన్న|మొన్నటి|మొన్న|ninnati|ninna|monnati|monna|nenu|naa|maa|ivvala|udayam|raatri|rendu|oka|xq\d)$/

/** What may follow a second name that belongs to the same verb. "I took Pantop and Telma is left": Telma does not. */
const AFTER_NAMES = /^(?:after|before|with|at|in|around|today|now|already|just|because|so|but|then|also|too|together|please|sara)$/
/** The medicines a verb acts on: filler words, medicine words, names. Null when it acts on something else. */
function medObject(words: string[], meds: Medicine[]): string | null {
  const used: string[] = []
  let generic = false
  let names = 0, firstNames = '' // what was said up to the name before the last one
  for (const raw of words) {
    const w = raw.replace(/[.,!?;:]+/g, '')
    if (!w) continue
    if (/insulin|ఇన్సులిన్/.test(w) && !meds.some((m) => /insulin|ఇన్సులిన్/i.test(m.name))) break // not in the list: never another medicine's dose
    if (MED_RE.test(w)) { generic = true; used.push(w); continue }
    if (OBJ_FILL.test(w)) { used.push(w); continue }
    if (names && /^(?:and|మరియు|mariyu)$/.test(w)) continue
    if (meds.some((m) => mentions(w, m.name))) {
      if (names++) firstNames = used.join(' ')
      used.push(w)
      continue
    }
    if (names > 1 && !AFTER_NAMES.test(w)) return firstNames
    break
  }
  return names || generic ? used.join(' ') : null
}
const NOT_YET = /\b(yet|still)\b|\bhaven'?t taken|have not taken|ఇంకా|\binka\b/
const FORGOT = /\bforg[oe]t\b|మర్చిపోయా|\b(marchipoyanu|marchipoya|marchipoyaa)\b/
const PART_WORDS: [RegExp, DayPart][] = [
  [/\bmorning\b|ఉదయం|పొద్దున|\b(udayam|podduna|poddunna)\b/, 'morning'],
  [/\bafternoon\b|మధ్యాహ్నం|\b(madhyahnam|madhyanam)\b/, 'afternoon'],
  [/\b(evening|night|tonight|bedtime)\b|సాయంత్రం|రాత్రి|\b(saayantram|sayantram|raatri|rathri|ratri)\b/, 'evening'],
]
const inPart = (time: string, p: DayPart) => {
  const m = toMinutes(time)
  return p === 'morning' ? m < 12 * 60 : p === 'afternoon' ? m >= 12 * 60 && m < 16 * 60 : m >= 16 * 60 || m < 4 * 60
}

const PLURAL = /\b(medicines|tablets|pills|capsules|doses|meds)\b|మందులు|మాత్రలు|టాబ్లెట్లు|\b(mandulu|maatralu|matralu)\b/
/** The time said with the dose. "At 8" may be morning or night, "8:30 pm" and "8 in the morning" may not. */
function timeSaid(c: Ctx): { fits: (time: string) => boolean; part?: DayPart } | null {
  const at = parseWhen(c.u, c.now).time
  if (!at) return null
  const min = toMinutes(at), exact = /\d ?(?:am|pm)\b/.test(c.t)
  return {
    fits: (time) => (exact ? time === at : toMinutes(time) % 720 === min % 720),
    part: exact && min > toMinutes(hm(c.now)) + 60 ? (min >= 16 * 60 ? 'evening' : min >= 12 * 60 ? 'afternoon' : 'morning') : undefined,
  }
}
const partSaid = (c: Ctx) => PART_WORDS.find(([re]) => re.test(c.t))?.[1] ?? timeSaid(c)?.part

/** Which of today's open doses the person can mean: the medicines named (by name, or by what they are for), else the nearest due ones. */
function dosesMeant(c: Ctx, doses: Dose[], named: Medicine[]): Dose[] {
  const part = partSaid(c)
  const nowMin = toMinutes(hm(c.now))
  // Doses that can be taken now: open and not more than an hour ahead (tonight's dose is not marked at 9 am).
  // "My night medicine" may be early in the evening itself, never in the morning. "I will skip tonight's" may.
  const ready = (d: Dose) => toMinutes(d.time) <= nowMin + 60
  const early = !!part && ((nowMin >= 4 * 60 && inPart(hm(c.now), part)) || WONT.test(c.t) || /\bskip(?:ping)?\b|స్కిప్/.test(c.t))
  const all = doses.filter((d) => isOpen(d) && (!part || inPart(d.time, part)) && (!named.length || named.includes(d.med)))
  const due = all.some(ready) ? all.filter(ready) : early ? all : []
  // "My morning tablets" at 7: the one at 8 and the one at 8:30, each within an hour of the one before it.
  if (early && PLURAL.test(c.t)) for (const d of all) if (due.length && !due.includes(d) && toMinutes(d.time) - toMinutes(due[due.length - 1].time) <= 60) due.push(d)
  const said = timeSaid(c)
  const onTime = said ? due.filter((d) => said.fits(d.time)) : []
  const can = onTime.length ? onTime : due
  const far = (d: Dose) => Math.abs(toMinutes(d.time) - nowMin)
  if (named.length) return named.flatMap((m) => can.filter((d) => d.med === m).sort((a, b) => far(a) - far(b)).slice(0, 1))
  if (part || !can.length) return can
  const nearest = can.reduce((a, b) => (far(b) < far(a) ? b : a))
  return can.filter((d) => Math.abs(toMinutes(d.time) - toMinutes(nearest.time)) <= 45)
}

const NUMBER = String.raw`(?<n>\d|one|an?|two|three|four|oka|okka|okkate|rendu|moodu|mudu|naalugu|ఒక|ఒక్క|ఒక్కటే|రెండు|మూడు|నాలుగు)`
const COUNTED = [new RegExp(String.raw`(?<![\p{L}\p{M}\d:])${NUMBER}(?: (?!of\b)[\p{L}\p{M}]+){0,2}? ${MED_WORD}`, 'u'), new RegExp(String.raw`\b${NUMBER} of\b`, 'u')]
const ONE_TABLET = /\b(?:tablet|pill|capsule|maatra|matra|goli)\b|(?:మాత్ర|టాబ్లెట్|గోలీ)(?:ని|ను)?(?![ఀ-౿])/
/** How many of these doses the words cover. "My tablet" is one; "my morning medicine" is all of the morning; "my medicine" is one time of the day. */
function howMany(c: Ctx, open: Dose[]): number {
  if (ALL_OF_THEM.test(c.t) || BOTH.test(c.t)) return Infinity
  const n = COUNTED.map((re) => re.exec(c.t)?.groups?.n).filter(Boolean).map((w) => (/^(?:an?|ok\S*|ఒక్?\S*)$/.test(w!) ? 1 : wordNumber(w!) ?? Infinity))
  if (n.length) return Math.min(...n)
  if (PLURAL.test(c.t)) return Infinity
  return ONE_TABLET.test(c.t) || (!partSaid(c) && open.some((d) => d.time !== open[0].time)) ? 1 : Infinity
}

const doseName = (d: Dose, lang: Lang) => (lang === 'te' ? `${spokenTime(d.time, lang)} ${d.med.name}` : `${d.med.name} at ${spokenTime(d.time, lang)}`)

/** "2 tablets" said, "1 tablet" prescribed: a gentle check, never advice to change anything. */
function moreThanPrescribed(c: Ctx, d: Dose): string {
  const said = /\b(\d|two|three|four|rendu|moodu|mudu|naalugu)\s*(tablets|pills|capsules|maatralu|matralu)\b|(రెండు|మూడు|నాలుగు)\s*(మాత్రలు|టాబ్లెట్లు)/.exec(c.t)
  const plan = /(\d+(?:\.\d+)?|one|half|a|an)\s*(tablet|pill|cap)/i.exec(d.med.dose)
  if (!said || !plan) return ''
  const n = wordNumber(said[1] ?? said[3]) ?? 0
  const p = plan[1] === 'half' ? 0.5 : (wordNumber(plan[1]) ?? 0)
  if (!p || n <= p) return ''
  return pick(c.lang, ` Your plan says ${d.med.dose}. If you took more than that, please call your doctor or a pharmacist now.`,
    ` మీ ప్లాన్‌లో ${d.med.dose} అని ఉంది. అంతకంటే ఎక్కువ వేసుకుంటే, వెంటనే మీ డాక్టర్‌కి లేదా ఫార్మసిస్ట్‌కి ఫోన్ చేయండి.`)
}

const plannedLater = (d: Dose, lang: Lang) => pick(lang, `I haven't marked it: your plan has ${doseLine(d, lang)}. If you have already taken it today, please don't take it again then.`,
  `నేను గుర్తు పెట్టలేదు: మీ ప్లాన్‌లో ఇది ఉంది: ${doseLine(d, lang)}. ఈరోజు ఇప్పటికే వేసుకుని ఉంటే, అప్పుడు మళ్ళీ వేసుకోకండి.`)

export function doseText(status: 'taken' | 'skipped', marked: Dose[], left: number, lang: Lang): string {
  const names = listJoin(marked.map((d) => doseName(d, lang)), lang)
  if (status === 'skipped') {
    return pick(lang, `Okay, I've noted that you skipped ${names}. Please don't take a double dose later to make up for it.`,
      `సరే, ${names} వేసుకోలేదని గుర్తు పెట్టాను. తర్వాత రెండు డోసులు కలిపి వేసుకోకండి.`)
  }
  const done = left === 0 ? pick(lang, " That's all of today's medicines. Well done.", ' ఈరోజు మందులు అన్నీ అయిపోయాయి. చాలా బాగుంది.') : ''
  return pick(lang, `Okay, I've marked ${names} as taken.`, `సరే, ${names} వేసుకున్నట్టు గుర్తు పెట్టాను.`) + done
}

/** What is open, told apart by time: one number for all of them ("4 still to take") sounds like "take four now". */
function openText(list: Dose[], lang: Lang): string {
  const n = (status: Dose['status']) => list.filter((d) => d.status === status).length
  const are = (count: number) => (count === 1 ? '1 is' : `${count} are`)
  const [late, due, later] = [n('late'), n('due'), n('upcoming')]
  return (late ? pick(lang, ` ${are(late)} late and not marked yet.`, ` సమయం దాటినా ఇంకా గుర్తు పెట్టనివి ${late}.`) : '')
    + (due ? pick(lang, ` ${are(due)} due now.`, ` ఇప్పుడు వేసుకోవాల్సినవి ${due}.`) : '')
    + (later ? pick(lang, ` ${are(later)} for later today.`, ` ఈరోజు తర్వాత వేసుకోవాల్సినవి ${later}.`) : '')
}

// "I don't remember if I took it", "I think I took it": unsure. This must never mark a dose, nor sound like "take it now".
const LOST = String.raw`(?:(?:do|can|did|could)(?:n'?t|not| not)|can'?t|not able to)(?: \w+)? (?:remember|recall|know)|not(?: \w+)? (?:sure|certain)|unsure|no idea|forgot(?:ten)?`
const MAYBE = String.raw`i (?:think|guess|believe)|maybe|may be|perhaps|probably|(?:might|may) have`
const TOOK = String.raw`(?:(?:had )?(?:took|taken|had|missed|skipped)|(?:did|have) (?:i|we)(?: \w+)? (?:take|taken|had|miss|skip))`
// Each ends with what the verb acts on (as TOOK_EN does): "not sure if I had fever after my medicine" is not about a dose.
const UNSURE_EN = [
  String.raw`\b(?:${LOST})(?:(?: \w+){0,2}?,? (?:if|whether)\b[^.?!]{0,40}?|,? (?:that )?(?:i|we)(?:'ve| have| had)?(?: \w+)?|,?) ${TOOK}((?:\s+\S+){1,6})`,
  String.raw`\b(?:${LOST}) (?:taking|having)((?:\s+\S+){1,6})`,
  String.raw`\b(?:${MAYBE})(?: [\w']+){0,3}? ${TOOK}((?:\s+\S+){1,6})`,
  String.raw`\b${TOOK}((?:\s+\S+){1,6}?)[\s,.?!]+(?:(?:but|i'?m|i am|i) )*(?:${LOST}|${MAYBE})\W*$`,
].map((s) => new RegExp(s))
const IT = /^\s*(?:it|them)(?=\W*$|\s+(?:or|already|today|yesterday|this|last|now)\b)/
const V_TE = '(?:వే|తీ)(?:సు|స్)కున్నా'
const V_RO = String.raw`\b(?:ve|tee|ti)su?kunna+`
const LOST_TE = String.raw`(?:గుర్తు ?(?:లే|రా)|తెలియ|తెలీ|మర్చిపో|\b(?:gurth?u ?(?:le|ra)|teli[ay]|teleed|marchi ?po))`
const UNSURE_TE = new RegExp([
  String.raw`${V_TE}[నమ](?:ో|ేమో)|${V_RO}[nm](?:o|emo)\b`,
  String.raw`(?:${V_TE}[నమ]ా|(?:వే|తీ)(?:సు|స్)కున్నట్|${V_RO}(?:[nm]a|t\w*)\b)[^.?!]{0,20}${LOST_TE}`,
  String.raw`${LOST_TE}[^.?!]{0,30}(?:${V_TE}[నమ]ా|${V_RO}[nm]a\b)`,
  String.raw`${V_TE}(?:ను |నని )?[అన]నుకుంట|${V_RO}nu? ?anukunt`,
].join('|'))
/** "వేసుకున్నానో లేదో గుర్తు లేదు", with nothing before it that could be something else ("shirt"). */
const ONLY_VERB = new RegExp(String.raw`^\W*(?:(?:నేను|అది|nenu|adi)\s+)?(?:${V_TE}|${V_RO})`)

const NOT_MARKED: [string, string] = ["I can't tell if you took what isn't marked.", 'గుర్తు పెట్టనివి మీరు వేసుకున్నారో లేదో నాకు తెలియదు.']
/** "Yesterday, marked as taken: …; not marked: …." `open`: something of that day is not marked. */
function markedLists(c: Ctx, doses: Dose[], date: string): { open: boolean; lists: string } {
  const list = (status: Dose['status'][], en: string, te: string) => {
    const of = doses.filter((d) => status.includes(d.status))
    return of.length ? `${pick(c.lang, en, te)}: ${listJoin(of.map((d) => doseName(d, c.lang)), c.lang)}` : ''
  }
  const open = list(['due', 'late', 'missed'], 'not marked', 'గుర్తు పెట్టనివి')
  const all = [list(['taken'], 'marked as taken', 'వేసుకున్నట్టు గుర్తు పెట్టినవి'), list(['skipped'], 'marked as skipped', 'వేసుకోలేదని గుర్తు పెట్టినవి'), open].filter(Boolean).join('; ')
  return { open: !!open, lists: all && `${spokenDate(date, c.now, c.lang).replace(/^[a-z]/, (x) => x.toUpperCase())}${pick(c.lang, ',', '')} ${all}.` }
}

function unsureDose(c: Ctx, active: Medicine[], meant: Medicine[]): Part | null {
  const byName = active.filter((m) => mentions(c.u, m.name))
  const named = byName.length ? byName : meant
  const en = UNSURE_EN.some((re) => {
    const what = re.exec(c.t)?.[1]
    return !!what && (IT.test(what) || medObject(what.trim().split(/\s+/), active) !== null)
  })
  if (!en && !(UNSURE_TE.test(c.t) && (named.length > 0 || MED_RE.test(c.t) || ONLY_VERB.test(c.t)))) return null

  const part = PART_WORDS.find(([re]) => re.test(c.t))?.[1]
  const gone = dayGone(c.u, c.now)
  const day = gone === 'unclear' ? (/\byesterday|\blast night|\bninna|నిన్న/.test(c.t) ? addDays(ymd(c.now), -1) : null) : gone
  const doses = dosesFor(c.s, day ?? ymd(c.now), c.now)
    .filter((d) => d.status !== 'upcoming' && (named.length ? named.includes(d.med) : !part || inPart(d.time, part)))
  const { open, lists } = markedLists(c, doses, day ?? ymd(c.now))
  const med = named[0]?.name
  return say([
    pick(c.lang, "I haven't marked anything.", 'నేను ఏమీ గుర్తు పెట్టలేదు.'),
    active.length ? '' : pick(c.lang, "You don't have any medicines saved yet, so I can't tell.", 'ఇంకా మందులు ఏవీ సేవ్ కాలేదు, కాబట్టి నేను చెప్పలేను.'),
    lists,
    open && pick(c.lang, ...NOT_MARKED),
    open || !lists ? pick(c.lang, 'Please look at the strip or the box.', 'మాత్రల స్ట్రిప్ లేదా డబ్బా చూడండి.') : '',
    open && !day ? pick(c.lang, `If you did take it, say "I took my ${med ?? 'medicine'}" and I'll mark it.`, `వేసుకుని ఉంటే "${med ?? 'మందు'} వేసుకున్నాను" అనండి, గుర్తు పెడతాను.`) : '',
    pick(c.lang, "If you're still not sure, please don't take it again before you ask your doctor or pharmacist.", 'అప్పటికీ తెలియకపోతే, మీ డాక్టర్‌ని లేదా ఫార్మసిస్ట్‌ని అడగకుండా మళ్ళీ వేసుకోకండి.'),
  ].filter(Boolean).join(' '))
}

/** "yesterday" belongs to the dose only when it stands with it: "I had fever yesterday and I took my tablet" could be either day. */
function doseDay(c: Ctx, aboutDose: (t: string) => boolean): string | null {
  const day = dayGone(c.u, c.now)
  if (!day || day === 'unclear') return day
  const part = c.t.split(/[,;!?]+|\.(?!\d)|\b(?:and|but|because|so|then)\b/).find((p) => dayGone(p, c.now))
  return part && (aboutDose(part) || !/\b(?:i|we|he|she|it|my|had|have|was|were|is|got|felt)\b/.test(part)) ? day : 'unclear'
}

const noDouble = (lang: Lang) => pick(lang, "Please don't take a double dose now to make up for it.", 'దాని కోసం ఇప్పుడు రెండు డోసులు కలిపి వేసుకోకండి.')

export function dayUnclear(s: AppState, lang: Lang, skipped = false): string {
  const name = s.medicines.find((m) => m.active)?.name ?? pick(lang, 'medicine', 'మందు')
  return pick(lang, `I haven't marked anything, because I'm not sure which day or dose you mean. ${skipped ? `${noDouble(lang)} ` : ''}Please say the medicine and one day, for example: "I ${skipped ? "didn't take" : 'took'} my ${name} yesterday".`,
    `నేను ఏమీ గుర్తు పెట్టలేదు, ఏ రోజు మందు గురించో నాకు స్పష్టంగా తెలియలేదు. ${skipped ? `${noDouble(lang)} ` : ''}మందు పేరు, ఒక రోజు చెప్పండి, ఉదాహరణకు: "నిన్న ${name} ${skipped ? 'వేసుకోలేదు' : 'వేసుకున్నాను'}".`)
}

export function pastDoseText(status: 'taken' | 'skipped', marked: Dose[], date: string, now: Date, lang: Lang): string {
  const names = listJoin(marked.map((d) => doseName(d, lang)), lang)
  const when = spokenDate(date, now, lang)
  return status === 'taken'
    ? pick(lang, `Okay, I've marked ${names} as taken, for ${when.replace(/^on /, '')}. Nothing is changed for today.`,
      `సరే, ${when} ${names} వేసుకున్నట్టు గుర్తు పెట్టాను. ఈరోజు మందుల్లో ఏమీ మార్చలేదు.`)
    : pick(lang, `Okay, I've noted that ${names} ${marked.length > 1 ? 'were' : 'was'} not taken ${when}. Nothing is changed for today. ${noDouble(lang)}`,
      `సరే, ${when} ${names} వేసుకోలేదని గుర్తు పెట్టాను. ఈరోజు మందుల్లో ఏమీ మార్చలేదు. ${noDouble(lang)}`)
}

// "I won't take it tomorrow", "... on Friday": a day still to come.
const TO_COME = /\b(?:tomorrow|tmrw|repu|ellundi)\b|రేపు|ఎల్లుండి/
const WONT = /\b(?:won'?t|will not|not going to|not taking|vesukonu)\b|వేసుకోను/
const NOT_ALL = /\b(?:except|not|without|other than|twice|two times|again|tappa)\b|తప్ప|రెండు ?సార్లు|మళ్ళీ|మళ్లీ/
const ALL_OF_THEM = /\ball\b|అన్నీ|అన్ని|\b(?:anni|annee)\b/
const BOTH = /\bboth\b|రెండూ|\brendoo\b/
/** More than one dose fits what was said: nothing is marked before she knows which. */
function askDose(c: Ctx, open: Dose[], skipped: boolean, when = ''): Part {
  const names = listJoin(open.map((d) => doseName(d, c.lang)), c.lang).replace(pick(c.lang, ' and ', ' మరియు '), pick(c.lang, ' or ', ' లేదా '))
  const care = skipped ? ` ${noDouble(c.lang)}` : ''
  const day = when && ` ${when}`
  return say(pick(c.lang, `I haven't marked anything yet.${care} ${ASK.whichDose[0]}${day}: ${names}?`, `${ASK.whichDose[1]}${care}${day} ఏ మందు: ${names}?`), [], true)
}

/** A dose of a day gone by. Marked only when it is clear which one; today's doses are never touched. */
function pastDose(c: Ctx, date: string, status: 'taken' | 'skipped', mixed: boolean, meant: Medicine[]): Part {
  const when = spokenDate(date, c.now, c.lang)
  const byName = c.s.medicines.filter((m) => mentions(c.u, m.name))
  const named = meant.length ? meant : byName
  const part = PART_WORDS.find(([re]) => re.test(c.t))?.[1]
  const doses = dosesFor(c.s, date, c.now).filter((d) => (!named.length || named.includes(d.med)) && (!part || inPart(d.time, part)))
  if (!doses.length) {
    return say(pick(c.lang, `I haven't marked anything: there is no such dose on your plan for ${when.replace(/^on /, '')}.`, `నేను ఏమీ గుర్తు పెట్టలేదు: ${when} మీ ప్లాన్‌లో అలాంటి డోసు లేదు.`))
  }
  const open = doses.filter((d) => d.status === 'missed')
  if (!open.length) {
    const as = (d: Dose) => (d.status === 'taken' ? pick(c.lang, 'as taken', 'వేసుకున్నట్టు') : pick(c.lang, 'as not taken', 'వేసుకోలేదని'))
    const list = listJoin(doses.map((d) => pick(c.lang, `${doseName(d, c.lang)} is already marked ${as(d)}`, `${doseName(d, c.lang)} ${as(d)} ఇప్పటికే గుర్తు పెట్టి ఉంది`)), c.lang)
    return say(pick(c.lang, `${list} for ${when.replace(/^on /, '')}. I haven't changed anything.`, `${when} ${list}. నేను ఏమీ మార్చలేదు.`))
  }
  // Clear: the only dose there was, one for each medicine named, or "all of them".
  const clear = !mixed && (doses.length === 1 || ALL_OF_THEM.test(c.t) || (doses.length === 2 && BOTH.test(c.t)) || (named.length > 0 && named.every((m) => doses.filter((d) => d.med === m).length === 1)))
  if (!clear) {
    return askDose(c, open, status === 'skipped', when)
  }
  const warn = status === 'taken' && open.length === 1 ? moreThanPrescribed(c, open[0]) : ''
  return say(pastDoseText(status, open, date, c.now, c.lang) + warn, open.map((d) => ({ type: 'dose.mark', medId: d.med.id, time: d.time, status, date })))
}

/** "My BP tablet", and more than one can be that, or none is known to be: nothing is marked before she knows. */
function askWhich(c: Ctx, p: Purpose, skipped: boolean): Part {
  const names = listJoin(p.offer.map((m) => m.name), c.lang).replace(pick(c.lang, ' and ', ' మరియు '), pick(c.lang, ' or ', ' లేదా '))
  const of = p.kinds.map((k) => pick(c.lang, k.en, k.te)).join(pick(c.lang, ' and ', ', '))
  if (!p.offer.length) {
    const name = c.s.medicines.find((m) => m.active)!.name
    return say(pick(c.lang, `I haven't marked anything: I know of no medicine for ${of} in your list. If your doctor gave you one, add it in Medicines. If it is in the list, say its name, for example: "I ${skipped ? "didn't take" : 'took'} my ${name}".`,
      `నేను ఏమీ గుర్తు పెట్టలేదు: మీ లిస్ట్‌లో ${of} కోసం మందు ఏదీ నాకు కనిపించలేదు. డాక్టర్ రాసి ఉంటే, మందులలో చేర్చండి. లిస్ట్‌లో ఉంటే దాని పేరు చెప్పండి, ఉదాహరణకు: "${name} ${skipped ? 'వేసుకోలేదు' : 'వేసుకున్నాను'}".`))
  }
  const why = p.fits ? '' : pick(c.lang, ` I don't know which of your medicines is for ${of}.`, ` మీ మందుల్లో ${of} కోసం ఏదో నాకు తెలియదు.`)
  const care = skipped ? ` ${noDouble(c.lang)}` : ''
  return say(pick(c.lang, `I haven't marked anything yet.${why}${care} ${ASK.whichDose[0]}: ${names}?`, `${ASK.whichDose[1]}${why}${care} ఏ మందు: ${names}?`), [], true)
}

/** "I missed the pill and had sex" is not about the medicines in the plan. */
const CONTRACEPTION = /\b(sex|unprotected|condoms?|i-?pill|birth control|contracepti\w*|family planning)\b|సెక్స్|కండోమ్|గర్భనిరోధ/
function doseLog(said: Ctx): Part | null {
  if (CONTRACEPTION.test(said.t)) return null
  const active = said.s.medicines.filter((m) => m.active)
  const { t, found } = purposes(said.t, active)
  const c = { ...said, t }
  const unsure = unsureDose(c, active, found.length === 1 ? found[0].meds ?? [] : [])
  if (unsure) return unsure
  if (QUESTION.test(c.t)) return null
  const objectOf = (m: RegExpExecArray | null, te: boolean) => (m ? medObject(te ? m[1].trim().split(/\s+/).reverse() : m[1].trim().split(/\s+/), active) : null)
  const skEn = SKIP_EN.exec(c.t)
  const skTe = SKIP_TE.exec(c.t)
  const skipObject = objectOf(skEn, false) ?? objectOf(skTe, true)
  const tookObject = skipObject === null ? (objectOf(TOOK_EN.exec(c.t), false) ?? objectOf(TOOK_TE.exec(c.t), true)) : null
  const object = skipObject ?? tookObject
  const forgot = FORGOT.test(c.t) && (MED_RE.test(c.t) || active.some((m) => mentions(c.u, m.name)))
  if (!forgot && object === null) return null
  const skipped = skipObject !== null
  // "My BP tablet": the medicine that is for it. A name in the same breath says it better ("my BP tablet Amlodipine").
  const what = (object ?? '').replace(MED_ALL, ' ')
  const byName = active.filter((m) => mentions(object ?? '', m.name) && (!found.length || mentions(what, m.name)))
  const purpose = byName.length ? undefined : found.find((_, i) => what.includes(`xq${i}`))
  const meant = byName.length ? byName : c.chosen ?? purpose?.meds ?? []
  const ask = !!purpose && !meant.length
  if (ask && !purpose.daily && !purpose.fits) return null // "a gas tablet" that is not in the list
  if (!active.length) return say(pick(c.lang, "You don't have any medicines saved yet.", 'ఇంకా మందులు ఏవీ సేవ్ కాలేదు.'))
  if (ask && !forgot && !purpose.offer.length) return askWhich(c, purpose, skipped)

  // Another day than today never touches today's dose.
  const took = (t: string) => objectOf(TOOK_EN.exec(t), false) ?? objectOf(TOOK_TE.exec(t), true)
  const skip = (t: string) => objectOf(SKIP_EN.exec(t), false) ?? objectOf(SKIP_TE.exec(t), true)
  const day = skipped && (TO_COME.test(c.t) || (WONT.test(c.t) && !!dayGone(c.u, c.now))) ? 'unclear' : doseDay(c, (t) => took(t) !== null || skip(t) !== null || FORGOT.test(t))
  if (day && object === null) { // forgotten on another day: no "when you take it", that could sound like "take it now"
    return say(pick(c.lang, `That's okay. I haven't marked anything. ${noDouble(c.lang)} If you're not sure what to do, ask your doctor or pharmacist.`,
      `పర్వాలేదు. నేను ఏమీ గుర్తు పెట్టలేదు. ${noDouble(c.lang)} ఏం చేయాలో తెలియకపోతే మీ డాక్టర్‌ని లేదా ఫార్మసిస్ట్‌ని అడగండి.`))
  }
  if (day === 'unclear' || (day && forgot)) return say(dayUnclear(c.s, c.lang, skipped), [], true)
  // "all except metformin", "this one but not that one", "twice": she asks instead of guessing.
  if (day) return pastDose(c, day, skipped ? 'skipped' : 'taken', (!skipped && NOT_ALL.test(c.t)) || (took(c.t.replace(/(?:n'?t|not) (?:taken|had)\b/g, '')) !== null && skip(c.t) !== null) || ask, purpose ? meant : [])

  // "I haven't taken it yet": not a skip, tell them what is due.
  if (skipped && NOT_YET.test(c.t)) return medicineAnswer(c, false)
  if (forgot) {
    return say(pick(c.lang, "That's okay. When you take it, tell me and I'll mark it. Please don't take a double dose; if you're not sure what to do, ask your doctor or pharmacist.",
      'పర్వాలేదు. వేసుకున్నాక చెప్పండి, నేను గుర్తు పెడతాను. రెండు డోసులు కలిపి వేసుకోకండి; ఏం చేయాలో తెలియకపోతే మీ డాక్టర్‌ని లేదా ఫార్మసిస్ట్‌ని అడగండి.'))
  }
  if (ask) return askWhich(c, purpose, skipped)
  const doses = todayDoses(c.s, c.now)
  const open = dosesMeant(c, doses, meant)
  if (!meant.length && open.length > howMany(c, open)) return askDose(c, open, skipped)
  if (!open.length) {
    // "I took my night medicine" at 9 in the morning: last night's, or tonight's already? Marked as tonight's, nobody would be reminded tonight.
    const part = partSaid(c)
    const ahead = part ? doses.filter((d) => d.status === 'upcoming' && inPart(d.time, part) && (!meant.length || meant.includes(d.med))) : []
    if (ahead.length) {
      const names = listJoin(ahead.map((d) => doseName(d, c.lang)), c.lang)
      const last = part === 'evening'
      return say(pick(c.lang, `I haven't marked anything: ${names} ${ahead.length > 1 ? 'are' : 'is'} still to come today.${last ? ` If you mean last night, say "I ${skipped ? "didn't take" : 'took'} my medicines last night".` : ''}${skipped ? '' : " If you have already taken today's, please don't take it again later."}`,
        `నేను ఏమీ గుర్తు పెట్టలేదు: ఈరోజు ${names} సమయం ఇంకా కాలేదు.${last ? ` నిన్న రాత్రి గురించి అయితే "నిన్న రాత్రి మందులు ${skipped ? 'వేసుకోలేదు' : 'వేసుకున్నాను'}" అనండి.` : ''}${skipped ? '' : ' ఈరోజువి ఇప్పటికే వేసుకుని ఉంటే, తర్వాత మళ్ళీ వేసుకోకండి.'}`))
    }
    const mine = meant.length ? doses.filter((d) => meant.includes(d.med)) : doses
    if (!mine.length && doses.length) return say(pick(c.lang, "I haven't marked anything: there is no such dose on your plan for today.", 'నేను ఏమీ గుర్తు పెట్టలేదు: ఈరోజు మీ ప్లాన్‌లో అలాంటి డోసు లేదు.'))
    if (meant.length ? mine.some((d) => !isOpen(d)) : !doses.some(isOpen)) {
      return say(pick(c.lang, "That's already marked for today, so I haven't changed anything.", 'ఈరోజుకి అది ఇప్పటికే గుర్తు పెట్టి ఉంది, నేను ఏమీ మార్చలేదు.'))
    }
    const next = mine.find(isOpen)!
    if (meant.length && !skipped) return say(plannedLater(next, c.lang)) // "I took my cholesterol tablet" in the morning, planned for the night
    return say(pick(c.lang, `It's not time yet: your next medicine is ${doseLine(next, c.lang)}. Tell me when you take it.`,
      `ఇంకా సమయం కాలేదు: మీ తర్వాతి మందు ${doseLine(next, c.lang)}. వేసుకున్నాక చెప్పండి.`))
  }
  const status = skipped ? 'skipped' : 'taken'
  const left = doses.filter((d) => isOpen(d) && !open.includes(d)).length
  const warn = status === 'taken' && open.length === 1 ? moreThanPrescribed(c, open[0]) : ''
  // "I took Metformin and Atorvastatin" in the morning, and one of them is for the night.
  const later = skipped ? [] : meant.filter((m) => !open.some((d) => d.med === m)).flatMap((m) => doses.find((d) => d.med === m && isOpen(d)) ?? [])
  return say([doseText(status, open, left, c.lang) + warn, ...later.map((d) => plannedLater(d, c.lang))].join(' '), open.map((d) => ({ type: 'dose.mark', medId: d.med.id, time: d.time, status })))
}

// ---------------------------------------------------------------- medicine questions

const DID_I = String.raw`${V_TE}[నమ]ా(?![ఀ-౿])|${V_RO}[nm]a\b` // "did I take it?"
const MED_ASK = new RegExp(
  String.raw`\b(next|which|what|when|did i|have i|schedule|list)\b[^.?!]{0,30}\b(medicines?|meds|tablets?|pills?|doses?)\b|\b(medicines?|meds|tablets?|pills?|doses?)\b[^.?!]{0,25}\b(today|now|schedule|left|next)\b|what (should|do) i take|${MED_WORD}[^.?!]{0,20}(ఏది|ఏమిటి|ఏవి|ఎప్పుడు|ఎన్ని|\b(enti|edi|evi|eppudu|enni|yedi)\b)|(ఏ|తర్వాత|తర్వాతి|ఈరోజు)\s*${MED_WORD}|\b(e|next|ivvala|ee roju)\s+${MED_WORD}|${MED_WORD}[^.?!]{0,20}(?:${DID_I})`,
)
const TODAY_ALL = new RegExp(String.raw`\b(today|today'?s|schedule|all|list|did i|have i)\b|ఈరోజు|అన్ని|\b(ivvala|ee roju|anni)\b|${DID_I}`)

function medicineAnswer(c: Ctx, all: boolean): Part {
  const doses = todayDoses(c.s, c.now)
  if (!c.s.medicines.some((m) => m.active)) {
    return say(pick(c.lang, "You don't have any medicines saved yet. You can add your doctor's plan in Treatment plan.",
      'ఇంకా మందులు ఏవీ సేవ్ కాలేదు. ట్రీట్‌మెంట్ ప్లాన్‌లో మీ డాక్టర్ ప్లాన్ చేర్చవచ్చు.'))
  }
  if (!doses.length) return say(pick(c.lang, 'No medicines are scheduled for today.', 'ఈరోజు వేసుకోవాల్సిన మందులు ఏవీ లేవు.'))
  // "Which medicines tonight?" lists that part of the day, not only the next dose.
  const part = PART_WORDS.find(([re]) => re.test(c.t))?.[1]
  const inThatPart = part ? doses.filter((d) => inPart(d.time, part)) : []
  if (all || inThatPart.length) {
    const list = inThatPart.length ? inThatPart : doses
    const mark = (d: Dose) => d.status === 'taken' ? pick(c.lang, ', taken', ' (వేసుకున్నారు)') : d.status === 'skipped' ? pick(c.lang, ', skipped', ' (స్కిప్ చేశారు)') : ''
    const items = list.map((d) => `${doseName(d, c.lang)}${mark(d)}`)
    const tail = list.some(isOpen) ? openText(list, c.lang)
      : inThatPart.length ? pick(c.lang, ' All done.', ' అన్నీ అయిపోయాయి.') : pick(c.lang, ' All done for today.', ' ఈరోజువి అన్నీ అయిపోయాయి.')
    const head = !inThatPart.length ? pick(c.lang, "Today's medicines", 'ఈరోజు మందులు')
      : part === 'morning' ? pick(c.lang, "This morning's medicines", 'ఉదయం మందులు')
        : part === 'afternoon' ? pick(c.lang, "This afternoon's medicines", 'మధ్యాహ్నం మందులు') : pick(c.lang, "Tonight's medicines", 'రాత్రి మందులు')
    return say(`${head}: ${items.join('; ')}.` + tail)
  }
  const late = doses.filter((d) => d.status === 'late')
  const next = doses.find((d) => d.status === 'due') ?? doses.find((d) => d.status === 'upcoming')
  const lateLine = late.length
    ? pick(c.lang, ` ${listJoin(late.map((d) => doseName(d, c.lang)), c.lang)} from earlier ${late.length > 1 ? 'are' : 'is'} not marked yet.`,
      ` ముందు ఉన్న ${listJoin(late.map((d) => doseName(d, c.lang)), c.lang)} ఇంకా గుర్తు పెట్టలేదు.`)
    : ''
  if (!next) return say(pick(c.lang, "You've no more medicines left for today.", 'ఈరోజుకి ఇంకా మందులు ఏవీ మిగిలి లేవు.') + lateLine)
  const now = next.status === 'due' ? pick(c.lang, " It's due now.", ' ఇప్పుడే వేసుకునే సమయం.') : ''
  return say(pick(c.lang, `Your next medicine is ${doseLine(next, c.lang)}.`, `మీ తర్వాతి మందు: ${doseLine(next, c.lang)}.`) + now + lateLine)
}

// "What is this medicine, what is it used for" asks what a medicine IS, not when the next dose is (Balu's screenshot, 12 Dec).
const PACK_WORD = String.raw`(?:medicines?|meds|tablets?|pills?|capsules?|syrups?|strips?|drugs?|mandu|mathra|maatra|మందు|మాత్ర|టాబ్లెట్)`
const MED_ABOUT = new RegExp(String.raw`\b(?:use|uses) of\b|\bused for\b|\bwhat (?:is|'s) (?:this|that|the|these|it)\b[^.?!]{0,12}${PACK_WORD}|\b(?:tell me|know) about (?:this|that|the|my|a) ${PACK_WORD}|${PACK_WORD}\W+(?:enduku|deniki|endhuku|upayogam)\b|(?:enduku|deniki) (?:vadatharu|vadataru|vaadutharu)|దేనికి|ఉపయోగం|ఎందుకు వాడ`)
const MED_PHOTO = new RegExp(String.raw`\b(?:share|send|upload|show (?:you|it to you|sara))\b[^.?!]{0,30}${PACK_WORD}|\b(?:image|photo|picture|pic|snap)s? of\b[^.?!]{0,15}${PACK_WORD}|${PACK_WORD} (?:image|photo|picture|pic)|\bshare (?:you|with you)\b[^.?!]{0,20}\b(?:image|photo|picture|pic)`)
const THIS_MED = /\b(?:this|that|these|it|ee|idi|idhi)\b|ఈ |ఇది/
function medicineAbout(c: Ctx): Part | null {
  if (MED_PHOTO.test(c.t)) return say(pick(c.lang, ...SHOW_MED))
  if (!MED_ABOUT.test(c.t) || !new RegExp(PACK_WORD).test(c.t)) return null
  // A named medicine ("what is metformin used for") goes on to Claude; "this tablet" needs to be seen first.
  return c.s.medicines.some((m) => mentions(c.u, m.name)) || !THIS_MED.test(c.t) ? null : say(pick(c.lang, ...SHOW_MED))
}
// "Can I show you a photo of my rash", "help me take a photo of my prescription": the camera button, not a long answer (ChatGPT's mentor test, 12 Dec).
const PHOTO_WORD = String.raw`(?:\b(?:photos?|pictures?|pics?|images?|snaps?|selfie)\b|ఫోటో|ఫొటో)`
const PHOTO_ASK = new RegExp(String.raw`\b(?:show|share|send|take|taking|click|upload|see|look at)\b[^.?!]{0,25}${PHOTO_WORD}|${PHOTO_WORD}[^.?!]{0,25}(?:\b(?:chupi|choopi|teesi|tisi|theesi|pampi)\w*|చూపి|చూపి|తీసి|తీస్త|తీయ|పంపి)|^(?:please |sara,? )?(?:look at|see) (?:this|my)\b`)
const PAPER_WORD = /\b(?:prescriptions?|reports?|papers?|chits?|lab|scans?|blood test|x-?ray|discharge)\b|ప్రిస్క్రిప్షన్|రిపోర్ట్|పేపర్|చీటీ/
function photoAsk(c: Ctx): Part | null {
  if (!PHOTO_ASK.test(c.t) || (/\bto\b/.test(c.t) && contactsNamed(c.s, c.u, c.t).length)) return null // "send a photo to my son" is not for her
  return say(pick(c.lang, ...(PAPER_WORD.test(c.t) ? SHOW_PAPER : SHOW_PHOTO)))
}
// "Who is my daughter": the saved family answers it.
const WHO_IS = /\bwho(?:'s| is| are)\b[^.?!]{0,12}\bmy\b|\b(?:what(?:'s| is)|tell me)\b[^.?!]{0,25}\bnames?\b|ఎవరు|పేరు ఏ|పేరేంటి|\b(?:evaru|peru enti|peremiti)\b/
function whoIs(c: Ctx): Part | null {
  if (!WHO_IS.test(c.t)) return null
  const me = c.s.profile.name
  if (me && /\bmy name\b|నా పేరు|\bnaa peru\b/.test(c.t)) return say(pick(c.lang, `Your name is ${me}.`, `మీ పేరు ${me}.`))
  const who = contactsNamed(c.s, c.u, c.t)
  if (!who.length) return null
  const line = (x: Contact) => {
    const [rel, place] = (x.relation ?? '').split('·').map((s) => s.trim())
    return pick(c.lang, `${x.name}${rel ? `, your ${rel.toLowerCase()}` : ''}${place ? `${x.role === 'doctor' ? ', at' : ', in'} ${place}` : ''}`, `${x.name}${place ? ` (${place})` : ''}`)
  }
  return say(pick(c.lang, `That's ${listJoin(who.map(line), c.lang)}.`, `${listJoin(who.map(line), c.lang)}.`))
}
// "Who gets called first after 112?": the founder's order, with their own people, and whether it is practice.
const ORDER_ASK = /\b(?:who|whom)\b[^.?!]{0,30}\b(?:calls?|called|calling|contact\w*|informed|told)\b[^.?!]{0,30}\b(?:first|after|next|then|order)\b|\bemergency order\b|\bafter 112\b|\bin an emergency\b[^.?!]{0,20}\bwho\b/
function orderAnswer(c: Ctx): Part | null {
  if (!ORDER_ASK.test(c.t)) return null
  const names = (role: Contact['role']) => listJoin(c.s.contacts.filter((x) => x.role === role).map((x) => x.name), c.lang)
  const n = names('neighbour'), f = names('family')
  const practice = c.s.settings.emergencyMode !== 'real'
  return say(pick(c.lang,
    `First 112. Then your neighbour${n ? `, ${n}` : ''}, then your family${f ? `: ${f}` : ''}.${practice ? " Right now it's practice mode, so nobody is really called." : ''}`,
    `మొదట 112. తర్వాత మీ పక్కింటి వారు${n ? `, ${n}` : ''}, ఆ తర్వాత మీ కుటుంబం${f ? `: ${f}` : ''}.${practice ? ' ఇప్పుడు ప్రాక్టీస్ మోడ్, కాబట్టి ఎవరికీ నిజంగా కాల్ వెళ్ళదు.' : ''}`))
}
// "I need help logging my breakfast" and "help me book a dentist": say how, never a long offline speech.
function howTo(c: Ctx): Part | null {
  if (/\b(?:log|logging|note|noting|add|adding|record|track|tracking|write)\b[^.?!]{0,20}\b(?:breakfast|lunch|dinner|meals?|food|snacks?)\b/.test(c.t)) {
    return say(pick(c.lang, 'Tell me what you had, like: I had two idlis for breakfast.', 'ఏం తిన్నారో చెప్పండి, ఉదాహరణకి: టిఫిన్‌కి రెండు ఇడ్లీలు తిన్నాను.'))
  }
  if (/\b(?:book|booking|fix|fixing)\b[^.?!]{0,30}\b(?:appointments?|slots?|consultation|doctor|dentist|clinic)\b|\bappointment book\w*/.test(c.t)) {
    return say(pick(c.lang, "I can't book with the clinic myself. When you have a date and time, tell me, like: dentist on Monday at 11, and I'll save it and remind you.",
      'క్లినిక్‌లో నేనే బుక్ చేయలేను. తేదీ, సమయం దొరికాక చెప్పండి, ఉదాహరణకి: సోమవారం 11 గంటలకు డెంటిస్ట్, నేను సేవ్ చేసి గుర్తు చేస్తాను.'))
  }
  return null
}
const DID_I_EN = /^\W*(?:(?:hey |ok |okay )?sara\W*)?(?:did|have) i (?:already )?(?:take|taken|have|had)\b/
// "I need help taking my medicine on time" (ChatGPT's retest, 12 Dec): the medicine list already rings at every dose,
// so she says so and names the next one. Never a second reminder for a medicine in the list (double dose, rule 34).
const ON_TIME = new RegExp(String.raw`\bhelp\b[^.?!]{0,20}\b(?:take|taking|remember|remembering)\b[^.?!]{0,15}${PACK_WORD}|\b(?:keep forgetting|i (?:always |often )?forget)\b[^.?!]{0,15}${PACK_WORD}|${PACK_WORD}[^.?!]{0,30}(?:టైమ్‌?కి|సమయానికి|\btime ?ki\b|\bsamayaniki\b)[^.?!]{0,30}(?:సహాయం|హెల్ప్|\bhelp\b|మర్చిపో|\bmarchipo)`)
function onTime(c: Ctx): Part | null {
  if (!ON_TIME.test(c.t)) return null
  if (!c.s.medicines.some((m) => m.active)) {
    return say(pick(c.lang, "Add your medicines with their times in Treatment plan, and I'll remind you at each time.",
      'మీ మందులను వాటి సమయాలతో ట్రీట్‌మెంట్ ప్లాన్‌లో చేర్చండి, ప్రతి సమయానికి నేను గుర్తు చేస్తాను.'))
  }
  return say(pick(c.lang, "I'll remind you at every time in your medicine list, and again if it isn't marked.", 'మీ మందుల లిస్ట్‌లోని ప్రతి సమయానికి గుర్తు చేస్తాను, గుర్తు పెట్టకపోతే మళ్ళీ చెప్తాను.')
    + ' ' + medicineAnswer(c, false).text)
}

function medicineQuery(c: Ctx): Part | null {
  const named = c.s.medicines.filter((m) => mentions(c.u, m.name))
  const did = new RegExp(DID_I)
  if (MED_ABOUT.test(c.t) || MED_PHOTO.test(c.t)) return null
  if (!MED_ASK.test(c.t) && !(named.length && (DID_I_EN.test(c.t) || did.test(c.t)))) return null
  const today = ymd(c.now)
  const gone = dayGone(c.u, c.now)
  const to = parseWhen(c.u, c.now).date
  const date = gone ?? (to && to > today ? to : null)
  return date && c.s.medicines.length ? dayAnswer(c, date, named) : medicineAnswer(c, TODAY_ALL.test(c.t))
}

/** "Did I take my medicine yesterday?", "which medicines tomorrow?": that day, not today's list. */
function dayAnswer(c: Ctx, date: string, named: Medicine[]): Part {
  if (date === 'unclear') return say(pick(c.lang, 'I can tell you about one day at a time. Ask me, for example: "Did I take my medicine yesterday?"', 'ఒక్కో రోజు గురించి చెప్పగలను. ఉదాహరణకు "నిన్న మందులు వేసుకున్నానా?" అని అడగండి.'))
  const part = PART_WORDS.find(([re]) => re.test(c.t))?.[1]
  const doses = dosesFor(c.s, date, c.now).filter((d) => (!named.length || named.includes(d.med)) && (!part || inPart(d.time, part)))
  const day = spokenDate(date, c.now, c.lang).replace(/^[a-z]/, (x) => x.toUpperCase())
  if (!doses.length) return say(pick(c.lang, `${day}: I have no medicine in the list for that.`, `${day}: దానికి లిస్ట్‌లో మందు ఏదీ లేదు.`))
  if (date > ymd(c.now)) return say(`${day}: ${doses.map((d) => doseName(d, c.lang)).join('; ')}.`)
  const { open, lists } = markedLists(c, doses, date)
  return say([lists, open && `${pick(c.lang, ...NOT_MARKED)} ${noDouble(c.lang)}`].filter(Boolean).join(' '))
}

// ---------------------------------------------------------------- what is saved about the person, and the whole day

/** Only what was saved. Never "you are not allergic to it": she cannot know that. */
function allergies(c: Ctx): Part | null {
  if (!MY_ALLERGIES.test(c.t)) return null
  const mine = listJoin(c.s.profile.allergies, c.lang)
  return say(mine
    ? pick(c.lang, `Allergies saved for you: ${mine}. If something is not among them, that does not mean it is safe for you. Please tell every doctor and pharmacist about them.`,
      `మీకు సేవ్ చేసిన అలర్జీలు: ${mine}. ఇందులో లేనిది మీకు సురక్షితం అని కాదు. ప్రతి డాక్టర్‌కి, ఫార్మసిస్ట్‌కి వీటి గురించి చెప్పండి.`)
    : pick(c.lang, 'You have no allergy saved. If you have one, please add it in your health details, and tell every doctor.',
      'మీ వివరాల్లో అలర్జీ ఏదీ సేవ్ కాలేదు. ఉంటే మీ ఆరోగ్య వివరాల్లో చేర్చండి, ప్రతి డాక్టర్‌కి చెప్పండి.'))
}

// The whole sentence: "I have fever, what should I do today" is about the fever.
const MY_DAY = new RegExp([
  String.raw`^(?:sara[\s.,!]+)?(?:what(?:'s| is| are) (?:my |the )?(?:plans?|schedule) (?:for )?today|what (?:should|do|must) i (?:do|have)(?: to do)?(?: for)? today|(?:tell me (?:about )?)?(?:my day|today'?s (?:plan|schedule)))[\s.,!?]*$`,
  String.raw`^(?:ఈ ?రోజు|ఇవాళ|ee ?roju|iv+aala|iv+ala)\s+(?:(?:నా|నేను|నాకు|naa?|nenu|naa?ku)\s+)?(?:ప్లాన్|షెడ్యూల్|plan|schedule|ఏం|ఏమి|em|emi)\s+(?:ఏంటి|ఏమిటి|చేయాలి|చెయ్యాలి|ఉంది|ఉన్నాయి|enti|emiti|chey+aa?li|undi|unnayi)[\s.,!?]*$`,
].join('|'))
function myDay(c: Ctx): Part | null {
  if (!MY_DAY.test(c.t)) return null
  const today = ymd(c.now)
  const visits = upcomingAppointments(c.s, c.now).filter((a) => a.at.startsWith(today))
  const rings = upcomingReminders(c.s.reminders, c.now).map((r) => ({ r, at: new Date(nextTime(r, c.now)!) })).filter((x) => ymd(x.at) === today)
  const parts = [
    todayDoses(c.s, c.now).length && medicineAnswer(c, true).text,
    visits.length && `${pick(c.lang, visits.length > 1 ? 'Appointments' : 'Appointment', visits.length > 1 ? 'అపాయింట్‌మెంట్లు' : 'అపాయింట్‌మెంట్')}: ${visits.map((a) => apptLine(a, c)).join('; ')}.`,
    rings.length && `${pick(c.lang, rings.length > 1 ? 'Reminders' : 'Reminder', rings.length > 1 ? 'రిమైండర్లు' : 'రిమైండర్')}: ${rings.map(({ r, at }) => {
      const what = r.text || pick(c.lang, 'alarm', 'అలారం'), when = spokenTime(hm(at), c.lang)
      return pick(c.lang, `${what} at ${when}`, `${when} ${what}`)
    }).join('; ')}.`,
  ].filter(Boolean)
  return say(parts.join(' ') || pick(c.lang, 'You have nothing planned today: no medicines, no appointment and no reminder.', 'ఈరోజు ఏమీ ప్లాన్ లేదు: మందులు, అపాయింట్‌మెంట్, రిమైండర్ ఏవీ లేవు.'))
}

/** "Sorry, I meant chess, I am not in pain." The whole sentence: "I am not in pain but my leg is swollen" is about the leg. */
const NO_PAIN = /^(?:(?:no|sorry|oh|ok|okay|sara|actually|well)[\s.,!]+)*(?:i meant(?: to say)?(?: \w+){1,3}[\s.,!]+)?(?:(?:and|but) )?(?:i'?m|i am) not (?:in|having|feeling) (?:any |a )?pain[\s.,!?]*$|^(?:నాకు\s+)?(?:ఏ\s+)?నొప్పి\s+(?:ఏమీ\s+|ఏం\s+)?లేదు[\s.,!?]*$|^(?:naa?ku\s+)?noppi\s+(?:em\s+|emi\s+)?ledu[\s.,!?]*$/
function allClear(c: Ctx): Part | null {
  if (!NO_PAIN.test(c.t) && !onlyNo(c.t)) return null
  const open = /(?:\bDr\.|[^.?!])+\?\s*$/.exec(lastSaraLine(c.history, c.u, c.now) ?? '')?.[0].trim() // "Where exactly does it hurt?" stays open
  if (open) return say(`${pick(c.lang, 'Good to know.', 'మంచిది.')} ${open}`, [], true)
  return say(pick(c.lang, 'Good to know. If anything hurts or worries you later, tell me. In an emergency, say "help".', 'మంచిది. తర్వాత ఎక్కడైనా నొప్పి వచ్చినా, ఇబ్బంది అనిపించినా చెప్పండి. అత్యవసరమైతే "సహాయం కావాలి" అనండి.'))
}

// ---------------------------------------------------------------- appointments

const APPT = /\bappointments?\b|\bappt\b|\bcheck-?ups?\b|\bconsultation\b|\bfollow-?up visit\b|\bdoctor'?s? visit\b|\bsee (the|my) doctor\b|అపాయింట్\s?మెం|డాక్టర(?:్|ు) దగ్గరికి|doctor daggariki ennintiki|\bappointment/
const APPT_ADD_STRONG = /\b(add|book|set|schedule|fix|make|create|save|note down|put|remind me)\b|పెట్టు|పెట్టండి|బుక్|రాసుకో|రాయండి|గుర్తు పెట్టు|నోట్ చే|యాడ్ చే|\b(pettu|pettandi|book cheyyi|rasuko|add cheyyi|note cheyyi)\b/
const APPT_ADD_SOFT = /\b(i have|i've got|i got|i've an|there is|there's|i need to see|i must see|i'll see|i will see)\b|ఉంది(?!ా)|\bundi\b/
const APPT_ASK = /^(when|what|which|do|does|is|are|any|have i|tell me)\b|\b(next|upcoming|this week|coming up)\b|ఎప్పుడు|ఎన్నింటికి|ennintiki|ఏమిటి|ఉందా|ఉన్నాయా|ఏవి|ఈ వారం|\b(eppudu|enti|unda|unnaya|evi|ee vaaram|ee varam)\b|\?/
const WEEK = /\b(this|next) week\b|\bweek\b|ఈ వారం|\b(ee vaaram|ee varam)\b/
const STOP_WORD = new Set(
  ('tomorrow today tonight on at next this in for the a an day after morning evening afternoon night noon monday tuesday wednesday thursday friday ' +
    'saturday sunday visit visits checkup ni nu ని ను january february march april may june july august september october november december jan feb mar apr jun jul aug sep sept oct nov dec ' +
    'am pm appointment appointments please to and clinic hospital daggara daggariki tho garu gari ki ku lo repu ellundi is at around about by with my ' +
    'రేపు ఎల్లుండి ఈరోజు దగ్గర దగ్గరికి గారి గారు గారితో తో కి కు లో అపాయింట్‌మెంట్ అపాయింట్మెంట్ ఉదయం సాయంత్రం మధ్యాహ్నం రాత్రి పెట్టు పెట్టండి ఉంది').split(' '),
)
/** "శుక్రవారం", "డిసెంబర్", "somavaram": a day or a month, so no part of a name. */
const isDay = (w: string) => !!(parseWhen(w, new Date()).date ?? parseWhen(`1 ${w}`, new Date()).date)
const titleCase = (w: string) => (TE_SCRIPT.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())

/** The doctor's name in what was said: a saved doctor, "Dr Rao", "eye doctor", "డాక్టర్ రావు". */
function doctorIn(text: string, s: AppState, answer: boolean): string | undefined {
  const known = [...s.contacts.filter((x) => x.role === 'doctor').map((x) => x.name), ...s.appointments.map((a) => a.doctor)]
  for (const n of known) if (mentions(text, n.replace(/^(dr\.?|doctor|డాక్టర్)\s*/i, ''))) return n
  const spec = /\b(eye|heart|skin|bone|sugar|diabetes|child|children'?s|kidney|lung|chest|ent|dental|teeth|women'?s|family|bp)\s+(doctor|specialist)\b|\b(dentist|cardiologist|dermatologist|orthopaedic|orthopedic|ortho|gynaecologist|gynecologist|paediatrician|pediatrician|physician|diabetologist|neurologist|ophthalmologist|physiotherapist|physio)\b|(కంటి|పళ్ళ|పంటి|గుండె|చర్మ|ఎముకల|షుగర్|పిల్లల)\s*డాక్టర్/i.exec(text)
  if (spec) return spec[3] ? titleCase(spec[3]) : spec[1] ? `${titleCase(spec[1])} doctor` : spec[0]
  const words = (from: string) => {
    const out: string[] = []
    for (const raw of from.split(/\s+/)) {
      // "రావుని" is Rao as the object; "అశ్విని" and "ముని" are names.
      const w = raw.replace(/[.,!?]+$/, '').replace(/(గారికి|గారితో|గారిని|గారి|గారు|దగ్గర|తో|కి|కు|(?<=[ఀ-౿]{3}[ు్]\u200c?)ని)$/, '')
      if (!w || /\d/.test(w) || STOP_WORD.has(w.toLowerCase()) || out.length === 3 || isDay(w)) break
      out.push(titleCase(w))
    }
    return out
  }
  const titled = /\b(?:dr\.?|doctor)\s+(.+)|(?:డాక్టర్|డా\.)\s*(.+)/i.exec(text)
  if (titled) {
    const name = words(titled[1] ?? titled[2])
    if (name.length) return `${titled[2] !== undefined ? 'డాక్టర్' : 'Dr.'} ${name.join(' ')}`
  }
  if (answer) {
    // The answer to "Which doctor?": take the words as the name.
    const rest = text.replace(/\b(it'?s|it is|with|the|my|doctor|dr\.?|appointment|is|called|named)\b|డాక్టర్|నా/gi, ' ').trim()
    const name = words(rest)
    if (name.length) return /hospital|clinic|ఆసుపత్రి|హాస్పిటల్/i.test(rest) ? name.join(' ') : `${TE_SCRIPT.test(name[0]) ? 'డాక్టర్' : 'Dr.'} ${name.join(' ')}`
  }
  const withName = /\bwith\s+(?!my\b|the\b|a\b|an\b|your\b|our\b|his\b|her\b)([a-z]+)/i.exec(text)
  if (withName && !STOP_WORD.has(withName[1].toLowerCase())) return titleCase(withName[1])
  return undefined
}

// Said when the phone opens with the number of a hospital the person wants an appointment at. The next turn finds the name in it.
const BOOK_THERE = /^Opening the phone with the number of (.+)\. Press Call there\. When they give|^(.+) నంబర్‌తో ఫోన్ తెరుస్తున్నాను\. అక్కడ కాల్ నొక్కండి\. వాళ్ళు/
export const phoneOpened = (name: string, book: boolean, lang: Lang) =>
  pick(lang, `Opening the phone with the number of ${name}. Press Call there.${book ? " When they give you a day and time, tell me. I'll save it and remind you." : ''}`,
    `${name} నంబర్‌తో ఫోన్ తెరుస్తున్నాను. అక్కడ కాల్ నొక్కండి.${book ? ' వాళ్ళు రోజు, సమయం చెప్పాక నాకు చెప్పండి. సేవ్ చేసి గుర్తు చేస్తాను.' : ''}`)

/** User turns of an add-appointment talk still in progress, oldest first, with what Sara asked after each. */
type Turn = { text: string; askedAfter: AskKey | null; who?: string }
function apptDialogue(c: Ctx): Turn[] | null {
  const h = c.history.slice()
  if (h.length && h[h.length - 1].role === 'user' && h[h.length - 1].text.trim() === c.u.trim()) h.pop()
  const out: Turn[] = []
  for (let i = h.length - 1; i >= 0 && out.length < 4; i -= 2) {
    const sara = h[i]
    const user = h[i - 1]
    const there = sara.role === 'sara' ? BOOK_THERE.exec(sara.text) : null
    if (there) { // they called a hospital she found
      out.unshift({ text: 'appointment', askedAfter: 'apptDay', who: there[1] ?? there[2] })
      break
    }
    const key = (['apptDoctor', 'apptDay', 'apptTime'] as const).find((k) => sara.role === 'sara' && asked(sara.text, k))
    if (!key || user?.role !== 'user' || c.now.getTime() - sara.at > 10 * 60_000) break
    out.unshift({ text: user.text, askedAfter: key })
  }
  return out.length ? out : null
}

function addAppointment(c: Ctx, earlier: Turn[]): Part {
  const turns: { text: string; who?: string; answerTo: AskKey | null }[] = [...earlier.map((e, i) => ({ text: e.text, who: e.who, answerTo: i > 0 ? earlier[i - 1].askedAfter : null })), { text: c.u, answerTo: earlier.length ? earlier[earlier.length - 1].askedAfter : null }]
  let doctor: string | undefined
  let when: When = {}
  for (const turn of turns) {
    doctor = turn.who ?? doctorIn(turn.text, c.s, turn.answerTo === 'apptDoctor') ?? doctor
    const w = parseWhen(turn.text, c.now, { bareHour: turn.answerTo === 'apptTime', part: when.part })
    when = { date: w.date ?? when.date, time: w.time ?? when.time, part: w.part ?? when.part }
  }
  const nowIso = `${ymd(c.now)}T${hm(c.now)}`
  let passed = false
  if (when.date && when.time && `${when.date}T${when.time}` < nowIso) {
    passed = true
    when = { part: when.part }
  }
  const known = [
    doctor ? pick(c.lang, `with ${doctor}`, `${doctor} దగ్గర`) : '',
    when.date ? spokenDate(when.date, c.now, c.lang) : '',
    when.time ? (c.lang === 'te' ? spokenTime(when.time, c.lang) : `at ${spokenTime(when.time, c.lang)}`) : '',
  ].filter(Boolean).join(' ')
  const lead = passed
    ? pick(c.lang, 'That time has already passed. ', 'ఆ సమయం ఇప్పటికే అయిపోయింది. ')
    : known ? pick(c.lang, `Okay, ${known}. `, `సరే, ${known}. `) : pick(c.lang, 'Sure. ', 'సరే. ')
  const L = c.lang === 'te' ? 1 : 0
  if (!doctor) return say(lead + ASK.apptDoctor[L], [], true)
  if (!when.date) return say(lead + ASK.apptDay[L], [], true)
  if (!when.time) return say(lead + ASK.apptTime[L], [], true)
  const at = `${when.date}T${when.time}`
  const booking = turns.some((x) => /\b(?:book|schedule)\b|బుక్/i.test(x.text))
  const own = booking ? c.s.contacts.find((x) => x.role === 'doctor' && x.phone && x.name === doctor) : undefined
  const clinic = own ? pick(c.lang, ` The clinic does not know yet. ${ASK.callOffer[0]}${own.name}?`, ` క్లినిక్‌కి ఈ విషయం ఇంకా తెలియదు. ${own.name}${ASK.callOffer[1]}`) : booking ? tellClinic(c.lang) : ''
  return say(appointmentSaved(doctor, at, c.now, c.lang) + clinic, [{ type: 'appointment.add', appointment: { doctor, at } }], !!own)
}

/** Sara changes the person's own list only: the clinic has heard nothing. */
const tellClinic = (lang: Lang) => pick(lang, " I can't tell the clinic for you, so please call them too.", ' ఈ విషయం క్లినిక్‌కి నేను చెప్పలేను, దయచేసి వాళ్ళకి కూడా ఫోన్ చేసి చెప్పండి.')

export const appointmentSaved = (doctor: string, at: string, now: Date, lang: Lang) =>
  pick(lang, `Done. Your appointment with ${doctor} is saved for ${spokenAt(at, now, lang).replace(/^on /, '')}. I'll remind you the day before and 2 hours before.`,
    `సరే, ${doctor} దగ్గర అపాయింట్‌మెంట్ ${spokenAt(at, now, lang)} అని సేవ్ చేశాను. ఒక రోజు ముందు, 2 గంటల ముందు గుర్తు చేస్తాను.`)

function apptLine(a: AppState['appointments'][number], c: Ctx): string {
  return c.lang === 'te'
    ? `${spokenAt(a.at, c.now, c.lang)} ${a.doctor} దగ్గర${a.place ? `, ${a.place}లో` : ''}`
    : `with ${a.doctor} ${spokenAt(a.at, c.now, c.lang)}${a.place ? `, at ${a.place}` : ''}`
}

function appointmentQuery(c: Ctx): Part {
  const all = upcomingAppointments(c.s, c.now)
  if (!all.length) return say(pick(c.lang, 'You have no appointments coming up.', 'రాబోయే అపాయింట్‌మెంట్లు ఏవీ లేవు.'))
  if (WEEK.test(c.t)) {
    const week = all.filter((a) => a.at.slice(0, 10) <= ymd(new Date(c.now.getFullYear(), c.now.getMonth(), c.now.getDate() + 7)))
    if (!week.length) {
      return say(pick(c.lang, `No appointments in the next 7 days. Your next one is ${apptLine(all[0], c)}.`,
        `వచ్చే 7 రోజుల్లో అపాయింట్‌మెంట్లు లేవు. తర్వాతిది ${apptLine(all[0], c)}.`))
    }
    const items = listJoin(week.slice(0, 3).map((a) => apptLine(a, c)), c.lang)
    return say(week.length === 1
      ? pick(c.lang, `This week you have one appointment: ${items}.`, `ఈ వారం ఒక అపాయింట్‌మెంట్ ఉంది: ${items}.`)
      : pick(c.lang, `This week you have ${week.length} appointments: ${items}.`, `ఈ వారం ${week.length} అపాయింట్‌మెంట్లు ఉన్నాయి: ${items}.`))
  }
  const a = all[0]
  const note = a.notes ? pick(c.lang, ` Remember: ${a.notes}.`, ` గుర్తుంచుకోండి: ${a.notes}.`) : ''
  return say(pick(c.lang, `Your next appointment is ${apptLine(a, c)}.`, `మీ తర్వాతి అపాయింట్‌మెంట్ ${apptLine(a, c)}.`) + note)
}

// ---------------------------------------------------------------- cancel or move a visit

// Only an order counts: "cancel my appointment", "can you move ...". "Should I cancel", "the doctor may cancel" and "don't cancel" change nothing.
const ORDER = String.raw`(?:^|[,.;!]\s*|\b(?:so|please|kindly|just|sara|ok|okay|yes|(?:can|could|will|would) you|i(?:'d| would) like to|i (?:want|need) (?:you )?to|let'?s)\s+)`
const CANCEL_OR_MOVE = '(?:(cancel|delete|remove|call off)|(?:change|move|shift|reschedule|postpone|prepone|push))'
const VISIT = String.raw`(?:appointments?|appt|check-?ups?|consultation|follow-?up visit|doctor'?s? visit|visits?\b(?! (?:to|with|from) (?!(?:the |my )?(?:\w+ )?(?:dr|doctor|dentist|specialist)\b)))`
const ORDER_EN = new RegExp(String.raw`${ORDER}${CANCEL_OR_MOVE}(?:\s+(?!and\b|then\b)[\w'.:-]+){0,6}?\s+${VISIT}`)
const ORDER_IT = new RegExp(String.raw`\b${VISIT}.*${ORDER}${CANCEL_OR_MOVE} (?:it|that|this)\b`)
const VISIT_TE = String.raw`(?:అపాయింట్\s?మెం[ఀ-౿]*|చెకప్[ఀ-౿]*|\bappointments?\b|\bcheck-?up\b)`
const DO_TE = String.raw`(?:చేయి|చెయ్యి|చేయండి|చెయ్యండి|చేసేయి|చేసెయ్యి|చేసేయండి|cheyyi|cheyi|cheyyandi|cheyandi|chesey\w*|chey)`
const ORDER_TE = new RegExp(
  String.raw`(${VISIT_TE})(.*?)(?:((?:రద్దు|క్యాన్సిల్|కాన్సిల్|డిలీట్|\bcancel|\braddu|\bdelete)\s*${DO_TE}|తీసేయి|తీసెయ్యి|తీసేయండి|\bteesey+i|\bteeseyandi)` +
  String.raw`|(?:మార్చు|మార్చండి|మార్చేయి|మార్చేయండి|\bmaa?rchu|\bmaa?rchandi|(?:వాయిదా|\bvaa?yida)\s*(?:వేయి|వెయ్యి|వేయండి|veyy?i|veyandi)|(?:చేంజ్|షిఫ్ట్|\bchange|\bshift|\bmove|\bpostpone)\s*${DO_TE}))(?![ఀ-౿a-z])`)

interface VisitOrder {
  cancel: boolean
  which: string // all that may say which visit it is
  clause: string // the order itself: each word in it must be understood
  to: string // the new day and time
}

/** "రేపటి", "సోమవారానికి" → "రేపు", "సోమవారం"; "dr." → "dr", so a full stop ends a sentence. */
const plainDay = (u: string) => normalize(u).replace(/\b(dr|mr|mrs)\./g, '$1').replace(/రేపటి(?:కి)?/g, 'రేపు').replace(/(?<=[ఀ-౿])వారానికి|(?<=[ఀ-౿])వారపు/g, 'వారం')

function visitOrder(u: string): VisitOrder | null {
  const t = plainDay(u)
  const te = ORDER_TE.exec(t)
  if (te) {
    const from = /^(.*?(?:నుంచి|నుండి|\bnunchi|\bnundi))(.*)$/.exec(te[2])
    const which = `${t.slice(0, te.index)} ${te[1]} ${te[3] ? te[2] : from?.[1] ?? ''}`
    return { cancel: !!te[3], which, clause: which.split(/[,.;!?](?=\s)/).at(-1)!, to: te[3] ? '' : from?.[2] ?? te[2] }
  }
  const it = ORDER_IT.exec(t)
  const en = it ?? ORDER_EN.exec(t)
  if (!en) return null
  const clause = it ? t : t.slice(en.index).replace(/^[,.;!\s]+/, '').split(/[,;!?](?=\s|$)|\.(?=\s|$)|\b(?:because|since)\b/)[0]
  if (en[1]) return { cancel: true, which: t, clause, to: '' }
  // "to Monday at 11", "for tomorrow", "make it 5 pm"; not "my visit to Dr. Rao" nor the "to" of "quarter to 5".
  for (const m of t.matchAll(/(?<!\bquarter )\b(?:to|for|till|until|make it)\s+(?:the |on |at )?/g)) {
    const to = t.slice(m.index + m[0].length)
    if (m.index < en.index || !(/^(?:another|some other|a different|next|later|earlier)\b/.test(to) || Object.keys(parseWhen(to.split(' ').slice(0, 3).join(' '), new Date(), { bareHour: true })).length)) continue
    const before = t.slice(0, m.index)
    return { cancel: false, which: before, clause: clause.length > before.length - en.index ? before.slice(en.index) : clause, to }
  }
  const by = /\bby (?:\S+ ){1,3}?(?:minutes?|mins?|hours?|hrs?|days?|weeks?|months?)\b.*/
  return { cancel: false, which: t.replace(by, ''), clause: clause.replace(by, ''), to: '' }
}

/** The new day and time. "By 2 hours" is no clock time and "Monday or Tuesday" is no day: then she asks. */
function newWhen(said: string, now: Date, part?: DayPart): When {
  if (/\b(?:hours?|hrs?|minutes?|mins?|or)\b|గంటల\s*(?:తర్వాత|తరువాత|ముందు)|నిమిష|లేదా/.test(said)) return {}
  return parseWhen(said, now, { bareHour: !/\b(?:1[3-9]|2\d|3[01])\b|\b(?:days?|weeks?|months?)\b|రోజు|వారాల|నెల/.test(said), part })
}

const UNDERSTOOD = new Set(
  ('i i\'d i\'ll it it\'s is that this one me you can could will would want need like have got cancel delete remove call off change move shift reschedule postpone prepone push make ' +
    'visit visits checkup checkups check-up check-ups check up follow follow-up consultation appt dr doctor doctors doctor\'s kindly just so sara hey time timing day date from upcoming coming let let\'s of o\'clock yes yeah yep ok okay sure ' +
    'naa na nenu nunchi nundi undi unna cheyyi cheyi cheyyandi cheyandi chey marchu maarchu marchandi raddu avunu sare va ' +
    'నా నాకు నాది డాక్టర్ డా వైద్యుడు రద్దు చేయి చెయ్యి చేయండి చెయ్యండి మార్చు మార్చండి ఉన్న ఉంది అది ఇది దయచేసి నుంచి నుండి తేదీ తేదీన చెకప్ అవును సరే ఆ సారా').split(' '),
)
const wordsOf = (t: string) => t.split(/[^a-z0-9ఀ-౿':-]+/).map((w) => w.replace(/'s$|^[':-]+|[':-]+$/g, '')).filter(Boolean)

// Common names whose two spellings do not sound the same letter by letter.
const SPELT: Record<string, string> = { రావు: 'rao', నాయుడు: 'naidu', చౌదరి: 'chowdary', కృష్ణ: 'krishna', వెంకటేష్: 'venkatesh', ఆనంద్: 'anand' }
const spoken = (w: string) => sounds(SPELT[w] ?? w)

/** The same name in either script. "Rajesh" is not "Ramesh", "Raju" is not "Raja": a near miss is asked about, never cancelled. */
const sameName = (said: string, name: string) =>
  [said, said.replace(/(gariki|garu|ki|ku|ni|nu|tho|గారి|గారు|ను|ని|కి|కు|తో)$/, '')].some((w) => w.length > 2 && spoken(w) === spoken(name))

/** Which saved visit is meant. `sure`: every word of the order was understood and nothing speaks against it. `named`: something pointed to a visit. */
function visitMeant(o: Pick<VisitOrder, 'which' | 'clause'>, mine: Appointment[], c: Ctx, offered: Appointment[] = mine) {
  const about = (a: Appointment) => wordsOf(normalize([a.doctor, a.specialty, a.place].join(' '))).filter((w) => w.length > 2 && !UNDERSTOOD.has(w) && !STOP_WORD.has(w))
  const heard = wordsOf(o.which)
  const hits = mine.map((a) => about(a).filter((n) => heard.some((w) => sameName(w, n))).length)
  const top = Math.max(...hits)
  const pool = mine.filter((_, i) => hits[i] === top)
  const when = parseWhen(o.which, c.now)
  let found = pool.filter((a) => (!when.date || a.at.startsWith(when.date)) && (!when.time || a.at.endsWith(when.time)) && (!when.part || !!when.time || inPart(a.at.slice(11), when.part)))
  const place = /\bnext (?:appointment|appt|visit|check)|\bfirst (?:one|appointment|visit)\b|^(?:the )?first$|మొదటి|తర్వాతి అపా/.test(o.which) ? 0 : /\bsecond (?:one|appointment|visit)\b|^(?:the )?second$|రెండో|రెండవ/.test(o.which) ? 1 : -1
  if (place >= 0 && found.length > 1 && offered[place]) found = [offered[place]]

  const isWhen = (w: string) => /\d/.test(w) || wordNumber(w) !== null || Object.keys(parseWhen(w, c.now)).length > 0 || Object.keys(parseWhen(`1 ${w}`, c.now)).length > 0
  const names = pool.flatMap(about)
  const strange = wordsOf(o.clause).filter((w) => !STOP_WORD.has(w) && !UNDERSTOOD.has(w) && !isWhen(w) && !(top && names.some((n) => sameName(w, n))) && !(place >= 0 && /^(?:first|second|మొదటి|రెండో|రెండవ|తర్వాతి)/.test(w)))
  const doctor = doctorIn(o.which, c.s, false)
  const other = !top && !!doctor && !mine.some((a) => a.doctor === doctor) // a doctor she has no visit with
  const none = other || !found.length
  const named = top ? (pool.length === 1 ? pool[0].doctor : undefined) : other ? doctor : undefined
  const day = when.date ? spokenDate(when.date, c.now, c.lang) : ''
  const lead = none && (named || day)
    ? pick(c.lang, `I find no appointment${named ? ` with ${named}` : ''}${day ? ` ${day}` : ''}. `, `${[day, named && `${named} దగ్గర`].filter(Boolean).join(' ')} అపాయింట్‌మెంట్ ఏదీ కనిపించలేదు. `)
    : none || (strange.length && pool.length === 1) ? pick(c.lang, "I'm not sure which one you mean. ", 'మీరు దేని గురించి అంటున్నారో సరిగ్గా అర్థం కాలేదు. ') : ''
  return { found, pool: found.length ? found : pool, sure: !none && !strange.length, named: top > 0 || place >= 0 || Object.keys(when).length > 0, strange, lead }
}

/** "Cancel my appointment with Dr. Ramesh", "move it to Monday at 11", and the answers to what she asks on the way. Null: the last words were no answer. */
function changeVisit(c: Ctx, earlier: { text: string; sara: string }[]): Part | null {
  const mine = upcomingAppointments(c.s, c.now)
  if (!mine.length) return appointmentQuery(c)
  const order = visitOrder(earlier[0]?.text ?? c.u)
  if (!order) return null
  const nowIso = `${ymd(c.now)}T${hm(c.now)}`
  let meant = visitMeant(order, mine, c)
  let visit = meant.sure && meant.found.length === 1 ? meant.found[0] : undefined
  let when = newWhen(order.to, c.now)
  let passed = false
  const tooLate = () => {
    passed = !!visit && !!(when.date || when.time) && `${when.date ?? visit.at.slice(0, 10)}T${when.time ?? visit.at.slice(11)}` < nowIso
    if (passed) when = {}
  }
  tooLate()
  for (const [i, { sara }] of earlier.entries()) {
    const said = plainDay(earlier[i + 1]?.text ?? c.u)
    let heard: boolean
    if (visit) {
      const w = newWhen(said, c.now, when.part)
      heard = Object.keys(w).length > 0 && !visitMeant({ which: '', clause: said }, [visit], c).strange.length
      if (heard) when = { ...when, ...w }
    } else {
      const offered = mine.filter((a) => (['en', 'te'] as const).some((lang) => sara.includes(apptLine(a, { ...c, lang }))))
      const answer = visitMeant({ which: said, clause: said }, mine, c, offered)
      const yes = asked(sara, 'thisVisit') && !answer.named && !answer.strange.length && (YES.test(said) || (order.cancel && /^cancel (?:it|that)\b/.test(said)))
      const all = !yes && !answer.named && /^(?:both|all)\b|రెండూ|అన్నీ|\b(?:rendoo|rendu|anni|annee)\b/.test(said)
      heard = yes || answer.named || all
      if (yes) visit = offered[0]
      else if (all) meant = { ...meant, pool: offered, lead: pick(c.lang, 'One at a time, please. ', 'ఒక్కొక్కటిగా చెప్పండి. ') }
      else if (heard) {
        meant = answer
        if (answer.sure && answer.found.length === 1) visit = answer.found[0]
      }
    }
    if (!heard && i === earlier.length - 1) return null
    tooLate()
  }
  const L = c.lang === 'te' ? 1 : 0
  if (!visit) {
    const lines = meant.pool.slice(0, 3).map((a) => apptLine(a, c))
    return say(meant.lead + (lines.length === 1
      ? pick(c.lang, `${ASK.thisVisit[0]} ${lines[0]}?`, `${ASK.thisVisit[1]}: ${lines[0]}?`)
      : `${ASK.whichVisit[L]}: ${lines.slice(0, -1).join(', ')}, ${pick(c.lang, 'or', 'లేదా')} ${lines.at(-1)}?`), [], true)
  }
  if (order.cancel) {
    return say(pick(c.lang, `Done. I've removed your appointment with ${visit.doctor} ${spokenAt(visit.at, c.now, c.lang)}.`,
      `సరే, ${spokenAt(visit.at, c.now, c.lang)} ${visit.doctor} దగ్గర ఉన్న అపాయింట్‌మెంట్ తీసేశాను.`) + tellClinic(c.lang), [{ type: 'appointment.cancel', id: visit.id }])
  }
  if (!when.date && !when.time && !when.part) {
    return say((passed ? pick(c.lang, 'That time has already passed. ', 'ఆ సమయం ఇప్పటికే అయిపోయింది. ')
      : pick(c.lang, `Your appointment is ${apptLine(visit, c)}. `, `మీ అపాయింట్‌మెంట్ ${apptLine(visit, c)}. `)) + ASK.moveWhen[L], [], true)
  }
  if (!when.time && when.part) return say(pick(c.lang, 'Okay. ', 'సరే. ') + ASK.moveTime[L], [], true)
  const at = `${when.date ?? visit.at.slice(0, 10)}T${when.time ?? visit.at.slice(11)}`
  return say(pick(c.lang, `Done. Your appointment with ${visit.doctor} is now ${spokenAt(at, c.now, c.lang)}.`,
    `సరే, ${visit.doctor} దగ్గర అపాయింట్‌మెంట్ ఇప్పుడు ${spokenAt(at, c.now, c.lang)}.`) + tellClinic(c.lang), [{ type: 'appointment.update', id: visit.id, changes: { at } }])
}

/** The answer to a question she asked while cancelling or moving a visit. */
function visitAnswer(c: Ctx): Part | null {
  const h = c.history.slice()
  if (h.length && h[h.length - 1].role === 'user' && h[h.length - 1].text.trim() === c.u.trim()) h.pop()
  const earlier: { text: string; sara: string }[] = []
  for (let i = h.length - 1; i >= 1 && earlier.length < 6; i -= 2) {
    const ours = h[i].role === 'sara' && (['whichVisit', 'thisVisit', 'moveWhen', 'moveTime'] as const).some((k) => asked(h[i].text, k))
    if (!ours || h[i - 1].role !== 'user' || c.now.getTime() - h[i].at > 10 * 60_000) break
    earlier.unshift({ text: h[i - 1].text, sara: h[i].text })
    if (visitOrder(h[i - 1].text)) break // the order itself: an older one is another matter
  }
  const cancelThat = /^cancel (?:it|that|the)\b/.test(c.t) && !!visitOrder(earlier[0]?.text ?? '')?.cancel
  if ((NO.test(c.t) && !cancelThat) || /\b(?:no|not|don'?t|never)\b|కాదు|వద్దు|\b(?:kaa?du|vadd?hu|vaddu)\b/.test(c.t)) return say(pick(c.lang, "Okay, I've left your appointments as they are.", 'సరే, మీ అపాయింట్‌మెంట్లు అలాగే ఉంచాను.'))
  return earlier.length && !requests(c.t) ? changeVisit(c, earlier) : null
}

// "Book Dr. Rao on Friday", with no word for the visit itself.
const BOOK_DOCTOR = new RegExp(String.raw`${ORDER}(?:book|schedule)\s+(?:me\s+)?(?:with\s+|for\s+)?(?:an?\s+|the\s+|my\s+)?(?:\w+\s+)?(?:dr|doctor|dentist|specialist|physio\w*|\w+ologist)\b` +
  String.raw`|(?:డాక్టర్|\bdoctor\b|\bdr\b).*(?:బుక్|\bbook)\s*${DO_TE}(?![ఀ-౿a-z])`)

function appointment(c: Ctx): Part | null {
  if (visitOrder(c.u)) return changeVisit(c, [])
  if (BOOK_DOCTOR.test(c.t)) return addAppointment(c, [])
  if (!APPT.test(c.t)) return null
  if (APPT_ADD_STRONG.test(c.t)) return addAppointment(c, [])
  if (APPT_ASK.test(c.t)) return appointmentQuery(c)
  if (APPT_ADD_SOFT.test(c.t)) return addAppointment(c, [])
  return null
}

// ---------------------------------------------------------------- water, meals, check-ins

const WATER = /\bwater\b|నీళ్ళు|నీళ్లు|నీరు|మంచినీళ్ళు|\b(neellu|neelu|neeru|manchineellu)\b/
const DRANK = /\b(drank|drunk|had|finished|have had)\b|తాగాను|తాగా(?![ఀ-౿])|తాగేశాను|తాగేసా|\bth?aa?g(aanu|anu|aa|enu|esaanu|esanu|esa)\b/
const COUNT = /\b(\d{1,2}|a|an|one|two|three|four|five|six|seven|eight|nine|ten|couple of|oka|okka|rendu|moodu|mudu|naalugu|nalugu|aidu)\s+(glass|glasses|cups?|tumblers?|bottles?|glasulu)\b|(ఒక|ఒక్క|రెండు|మూడు|నాలుగు|ఐదు|\d{1,2})\s*(గ్లాసు|గ్లాసుల|గ్లాసులు|గ్లాస్|బాటిల్)/
/** "Half a glass". "One and a half glasses" is not it. */
const HALF = /(?<!\band a? ?)\bhalf (?:of )?(?:an? )?(?:glass|cup|tumbler|(bottle))|\b(?:ara|sagam) (?:glass|cup|(bottle))|(?:అర|సగం) ?(?:గ్లాసు|గ్లాస్|కప్పు|(బాటిల్))/
const TE_N: Record<string, number> = { ఒక: 1, ఒక్క: 1, రెండు: 2, మూడు: 3, నాలుగు: 4, ఐదు: 5 }

function waterLog(c: Ctx): Part | null {
  const t = c.t.replace(/\bwith (a glass of |some )?water\b|నీళ్ళతో|నీళ్లతో|\bneellatho\b/g, ' ') // "tablet with water" is not a drink log
  if (!WATER.test(t) || !DRANK.test(t) || QUESTION.test(t)) return null
  const m = COUNT.exec(t)
  const raw = m ? (m[1] ?? m[3]) : 'one'
  let n = raw === 'couple of' ? 2 : (TE_N[raw] ?? wordNumber(raw) ?? 1)
  const bottle = m && /bottle|బాటిల్/.test(m[2] ?? m[4])
  if (bottle) n *= 4
  n = Math.max(1, Math.min(10, Math.round(n)))
  const half = HALF.exec(t)
  if (half) n = half[1] || half[2] || half[3] ? 2 : 0.5
  const total = (c.s.water[ymd(c.now)] ?? 0) + n
  const goal = c.s.settings.waterGoal
  const glasses = (k: number) => (k === 0.5 ? pick(c.lang, 'half a glass', 'అర గ్లాసు') : pick(c.lang, `${k} glass${k === 1 ? '' : 'es'}`, `${k} గ్లాసు${k === 1 ? '' : 'లు'}`))
  const b = bottle && !half ? pick(c.lang, ' (I count a bottle as 4 glasses)', ' (ఒక బాటిల్‌ను 4 గ్లాసులుగా లెక్కించాను)') : ''
  const goalLine = total >= goal ? pick(c.lang, " You've reached today's goal. Well done.", ' ఈరోజు లక్ష్యం పూర్తయింది. చాలా బాగుంది.') : ''
  return say(pick(c.lang, `Done, ${glasses(n)} of water added${b}. That's ${total} of ${goal} today.`,
    `${glasses(n)} నీళ్ళు చేర్చాను${b}. ఈరోజు ${goal}లో ${total} అయ్యాయి.`) + goalLine, [{ type: 'water.add', glasses: n }])
}

function waterQuery(c: Ctx): Part | null {
  if (!WATER.test(c.t) || !/\bhow (much|many)\b|ఎన్ని|ఎంత|\b(enni|entha)\b|\b(?:check|checking|track|tracking)\b|\bintake\b/.test(c.t)) return null
  if (/\b(thirst\w*|dappika|daaham|daham)\b|దాహం|దప్పిక/.test(c.t)) return null // "however much I drink I am thirsty": a complaint
  if (/\b(should|must|need to|have to|supposed to|good to|taagali|tagali|thagali|thaagali)\b|తాగాలి/.test(c.t)) return null // advice, not today's count
  const total = c.s.water[ymd(c.now)] ?? 0
  return say(pick(c.lang, `You've had ${total} of ${c.s.settings.waterGoal} glasses of water today.`,
    `ఈరోజు ${c.s.settings.waterGoal}లో ${total} గ్లాసుల నీళ్ళు తాగారు.`))
}

const MEAL_KINDS: [RegExp, MealKind][] = [
  [/\bsnacks?\b|స్నాక్/, 'snack'],
  [/\b(breakfast|tiffin|morning)\b|టిఫిన్|అల్పాహారం|ఉదయం|పొద్దున|\b(udayam|podduna|poddunna)\b/, 'breakfast'],
  [/\b(lunch|afternoon)\b|మధ్యాహ్న భోజనం|మధ్యాహ్నం|\b(madhyahnam|madhyanam)\b/, 'lunch'],
  [/\b(dinner|supper|tonight|night)\b|రాత్రి భోజనం|రాత్రి|\b(raatri|rathri|ratri)\b/, 'dinner'],
]
const ATE = /\b(?:finished|completed) (?:(?:eating|having) )?(?:my )?(?:breakfast|lunch|dinner|supper)\b|\b(?:breakfast|lunch|dinner|supper) (?:is )?(?:done|over|finished|completed)\b|\b(lunch|dinner|breakfast|tiffin|annam|bhojanam)\s+(chesa+nu?|chesina|ayy?indi|ayipoyindi)\b|(లంచ్|డిన్నర్|అన్నం|భోజనం|టిఫిన్)\s*(చేశాన|చేసిన(?![ఀ-౿]))|\b(ate|eaten|have eaten|i've eaten)\b|తిన్నాను|తిన్నా(?![ఀ-౿])|తిన్నాం|తినేశాను|(భోజనం|టిఫిన్)\s*(చేశాను|చేసాను|అయింది|అయ్యింది)|\b(tinnanu|tinnaanu|tinna|tinesanu|tinnam)\b|\b(bhojanam|tiffin)\s+(chesanu|chesa|ayindi)\b/
/** "Whatever I eat burns", "I ate papaya by mistake, will anything happen": about eating, not a meal to note. */
const ANY_FOOD = /\b(em|emi|edi|entha|enta) tinna\b|ఏం తిన్నా|ఏమి తిన్నా|ఏది తిన్నా|ఎంత తిన్నా|\b(whatever|anything|everything) (i|he|she) (eat|ate|eats)\b|\b(mistake|since i ate|ever since)\b|(చేసిన|తిన్న) (దగ్గర|కాడ|కాన్నుంచి|నుంచి|నుండి|తర్వాత|తరువాత)|తిన్నాక|చేశాక|పైకి కిందకి|\b(avtunda|avuthunda|avutunda|aitada|ayiddha)\b|అవుతుందా|పొరపాటున/
const NOT_ATE = /\b(didn'?t|did not|haven'?t|have not|not)\s+(eat|eaten|had|finish(?:ed)?|complete[d]?)\b|\bskipped (my )?(breakfast|lunch|dinner)\b|తినలేదు|\b(tinaledu|tinledu)\b/
const MEAL_FILLER = /\b(i|i've|i have|just|already|had|have|ate|eaten|(?:is )?(?:finished|completed|done|over)|eating|having|my|for|some|a|an|the|today|this|in|morning|afternoon|evening|night|tonight|breakfast|lunch|dinner|supper|snacks?|tiffin|also|sara|okay|ok|now|chesa+nu?|ayy?indi|ippude|ippudu)\b|(చేశా|చేసా)(న|ను|నమ్మా|నండి|నురా)?(?![ఀ-౿])|ఇప్పుడే|తిన్నాను|తిన్నా|తిన్నాం|తినేశాను|చేశాను|చేసాను|ఈరోజు|ఉదయం|పొద్దున|మధ్యాహ్నం|రాత్రి|సాయంత్రం|టిఫిన్|భోజనం|అల్పాహారం|నేను|(?<![ఀ-౿])(లో|కి)(?![ఀ-౿])|\b(tinnanu|tinnaanu|tinna|tinesanu|lo|ki|ga|udayam|raatri|madhyahnam|bhojanam|chesanu|nenu)\b|[.,!]/g

function mealLog(c: Ctx): Part | null {
  // "my tablet after breakfast" names a meal but is not a meal log
  const t = c.t.replace(/\b(after|before|with)\s+(my\s+)?(breakfast|lunch|dinner|food|meals?)\b|(భోజనం|టిఫిన్)\s*(తర్వాత|ముందు)/g, ' ')
    .replace(READING, ' ') // "I had dosa and my sugar is 160": the number, and when it was measured, are no food
  const kindSaid = MEAL_KINDS.find(([re]) => re.test(t))?.[1]
  const ate = ATE.test(t) || (kindSaid && /\bhad\b/.test(t))
  if (!ate || NOT_ATE.test(t) || QUESTION.test(t) || ANY_FOOD.test(t)) return null
  const h = c.now.getHours()
  const kind: MealKind = kindSaid ?? (h >= 5 && h < 11 ? 'breakfast' : h < 16 && h >= 11 ? 'lunch' : h >= 16 && h < 19 ? 'snack' : 'dinner')
  const food = t
    .replace(new RegExp(COUNT.source, 'g'), ' ')
    .replace(/\b(of )?water\b|నీళ్ళు|నీళ్లు|\b(drank|drunk)\b/g, ' ')
    .replace(new RegExp(String.raw`\b(took|taken)\s+(my\s+)?${MED_WORD}`, 'g'), ' ')
    .replace(MEAL_FILLER, ' ')
    .replace(/\b(?:please )?(?:log|note|save|record|add|write)(?: (?:it|that|this))?(?: down)?\b|\bplease\b/g, ' ') // "two idlis. Please log that"
    .replace(/\s+/g, ' ')
    .replace(/^\s*(and|with|మరియు)\s+|\s+(and|with|మరియు)$/g, '')
    .trim()
  if (new RegExp(MED_WORD).test(food)) return null // "gas tablet tinnanu" is no meal
  const kindName = pick(c.lang, kind, { breakfast: 'టిఫిన్', lunch: 'మధ్యాహ్న భోజనం', dinner: 'రాత్రి భోజనం', snack: 'స్నాక్' }[kind])
  const text = food || kindName
  return say(food ? pick(c.lang, `Noted: ${food} for ${kind}.`, `${kindName}కి ${food}, నోట్ చేశాను.`) : pick(c.lang, `Noted your ${kind}.`, `మీ ${kindName} నోట్ చేశాను.`),
    [{ type: 'meal.add', kind, text }])
}

// Said → saved label (the Check-in screen's own English labels) → Telugu.
const SYMPTOMS: [RegExp, string, string][] = [
  [/\b(tired|tiredness|exhausted|fatigue|fatigued|worn out)\b|అలసట|అలసిపోయ|\b(alasata|alasataga|alasipoyanu)\b/, 'Tired', 'అలసట'],
  [/\bheadache\b|\bhead (is )?(aching|hurts|paining)\b|తలనొప్పి|తల నొప్పి|\b(talanoppi|tala noppi)\b/, 'Headache', 'తలనొప్పి'],
  [/\bcough(ing)?\b|దగ్గు|\bdaggu\b/, 'Cough', 'దగ్గు'],
  [/\b(a cold|runny nose|blocked nose|sneezing)\b|జలుబు|\bjalubu\b/, 'Cold', 'జలుబు'],
  [/\bfever(ish)?\b|జ్వరం|\b(jwaram|jvaram)\b/, 'Fever', 'జ్వరం'],
  [/\bbody (pain|ache)s?\b|\baches\b|ఒళ్ళు నొప్పులు|ఒంటి నొప్పులు|\bollu noppulu\b/, 'Body pain', 'ఒళ్ళు నొప్పులు'],
  [/\b(nausea|nauseous|queasy)\b|వికారం|\bvikaram\b/, 'Nausea', 'వికారం'],
  [/\b(couldn'?t sleep|poor sleep|no sleep|sleepless|insomnia|didn'?t sleep)\b|నిద్ర (పట్టలేదు|రాలేదు)|\bnidra (pattaledu|raledu)\b/, 'Poor sleep', 'నిద్ర లేదు'],
  [/\b(weak|weakness)\b|నీరసం|నీరసంగా|బలహీనం|\b(neerasam|nirasam|neerasamga)\b/, 'Weakness', 'నీరసం'],
  [/\b(sad|depressed|lonely|upset|low mood)\b|\bfeel(ing)? (low|down)\b|బాధగా|ఒంటరిగా|మనసు బాగోలేదు|\b(badhaga|ontariga)\b/, 'Low mood', 'మనసు బాగోలేదు'],
  [/\b(stomach|tummy) (pain|ache|upset)\b|\bstomach ?ache\b|కడుపు నొప్పి|\bkadupu noppi\b/, 'Stomach pain', 'కడుపు నొప్పి'],
  [/\b(joint|knee|back) (pain|ache)s?\b|మోకాళ్ళ నొప్పి|నడుము నొప్పి|కీళ్ళ నొప్పి|\b(mokalla noppi|nadumu noppi)\b/, 'Joint pain', 'కీళ్ళ నొప్పులు'],
]
// Checked in this order: "not good" before "good".
const FEEL: [RegExp, CheckIn['feeling']][] = [
  [/\b(very|really|so) (sick|bad|unwell|weak|ill)\b|\b(terrible|awful|horrible|worst)\b|చాలా (బాగోలేదు|బాగాలేదు)|\bchala (bagaledu|bagoledu)\b/, 1],
  [/\b(great|wonderful|excellent|fantastic|amazing|very good|very well|really good)\b|చాలా బాగుంది|చాలా బాగున్నాను|\bchala (bagundi|bagunnanu|baagundi)\b/, 5],
  [/\bnot (?:so |very |that |too |feeling |really )*(good|well|great|fine|okay|ok)\b|\bnothing (?:\w+ )?(good|well|fine|better|happy|nice)\b|\b(unwell|sick|ill|bad|low|down|weak|tired|exhausted)\b|బాగోలేదు|బాగాలేదు|\b(bagaledu|bagoledu|baagaledu)\b/, 2],
  [/\b(okay|ok|alright|all right|so-so|not bad|average)\b|పర్వాలేదు|\b(parvaledu|paravaledu|parledu)\b/, 3],
  [/\b(good|well|fine|better|happy|nice)\b|బాగున్నాను|బాగుంది|\b(bagunnanu|bagundi|baagunnanu|baagundi)\b/, 4],
]
const FEEL_FRAME = /\b(i\s*(?:'m|am)|feel|feeling|i\s+have(?:\s+got)?|i've\s+got|i\s+got|i'?ve\s+been|i\s+woke\s+up\s+with)\b(?!\s+like\b)|\bi\s+(couldn'?t|didn'?t|did not|could not)\s+sleep\b|\bmy\s+\w+(\s+is)?\s+(hurts?|aching|paining)\b|నాకు|నేను|ఉంది|ఉన్నాను|గా ఉంది|అనిపిస్తోంది|బాగున్నాను|బాగోలేదు|బాగాలేదు|\b(naaku|naku|nenu|undi|unnanu|anipistondi|bagunnanu|bagaledu|bagoledu)\b/

/** "170 by 105, but I feel fine": the reading is the news, not the mood. */
const highBp = (t: string) => { const bp = parseReadings(t).bp; return !!bp && (bp.sys >= 140 || bp.dia >= 90) }

function checkIn(c: Ctx, answering: boolean): Part | null {
  if (QUESTION.test(c.t) && !answering) return null
  if (!answering && !FEEL_FRAME.test(c.t)) return null
  if (!answering && REPORT.test(c.t)) return null // "Help me understand my prescription, I feel fine": the paper is the request (ChatGPT's retest, 12 Dec)
  // "జ్వరం వచ్చింది, ఒంటరిగా ఉన్నాను": the fever goes into the check-in a doctor may read, and no low mood. "ఒంటరిగా ఉన్నాను" by itself is one.
  const found = SYMPTOMS.filter(([re, en]) => re.test(c.t) && (en !== 'Low mood' || re.test(withoutPlace(c.t)) || findTopic(c.u)?.id === 'low-mood'))
  const score = FEEL.find(([re]) => re.test(c.t))?.[1]
  if (!found.length && (!score || (score > 2 && (complains(c.t) || highBp(c.t))))) return null // "my eye hurts and I cannot see well": the eye, not a good mood
  const feeling = score ?? 2
  const symptoms = found.map(([, en]) => en)
  const what = listJoin(found.map(([, en, te]) => (c.lang === 'te' ? te : en.toLowerCase())), c.lang)
  const action: Action = { type: 'checkin.add', feeling, symptoms, note: c.u.trim().slice(0, 200) }
  if (found.length || feeling <= 2) {
    return say(found.length
      ? pick(c.lang, `I'm sorry about the ${what}. I've added it to today's check-in, so your doctor can see it. If it gets worse, tell me.`,
        `అయ్యో, ${what}. ఈరోజు చెక్-ఇన్‌లో నోట్ చేశాను, మీ డాక్టర్ చూడవచ్చు. ఎక్కువైతే నాకు చెప్పండి.`)
      : pick(c.lang, "I'm sorry you're not feeling well. I've noted it in today's check-in. What is troubling you the most?",
        'మీకు బాగోలేదని విని బాధగా ఉంది. ఈరోజు చెక్-ఇన్‌లో నోట్ చేశాను. ఎక్కువగా ఏం ఇబ్బందిగా ఉంది?'), [action], !found.length)
  }
  // Answering her own "How are you?": she stays with the person and asks about water if the day has had little so far.
  const water = answering && waterBehind(c.s, c.now)
  return say(pick(c.lang, "That's lovely to hear. I've noted it in today's check-in.", 'విని సంతోషంగా ఉంది. ఈరోజు చెక్-ఇన్‌లో నోట్ చేశాను.')
    + (water ? ` ${pick(c.lang, ASK.water[0], ASK.water[1])}` : ''), [action], water)
}

/** Fewer glasses than an even day from 7 AM to 9 PM would have had by now. */
function waterBehind(s: AppState, now: Date): boolean {
  const due = Math.floor(s.settings.waterGoal * Math.min(1, Math.max(0, (now.getHours() + now.getMinutes() / 60 - 7) / 14)))
  return (s.water[ymd(now)] ?? 0) < due
}

/** The first time the voice screen opens each day Sara speaks first (Balu, 12 Dec): a greeting, and how the person is.
 *  Not once today's check-in is there or she has asked today, and not at night (the Night Guide is there then). */
export function dailyHello(s: AppState, now: Date, lang: Lang): string | null {
  const h = now.getHours(), today = ymd(now)
  if (h < 5 || h >= 22) return null
  if (s.checkIns.some((x) => ymd(new Date(x.at)) === today)) return null
  if (s.chat.some((x) => x.role === 'sara' && ymd(new Date(x.at)) === today && asked(x.text, 'howFeel'))) return null
  const name = s.profile.name
  const [en, te] = h < 12 ? ['Good morning', 'శుభోదయం'] : h < 17 ? ['Good afternoon', 'నమస్కారం'] : ['Good evening', 'శుభ సాయంత్రం']
  return pick(lang, `${en}${name ? `, ${name}` : ''}. ${ASK.howFeel[0]}`, `${te}${name ? `, ${name} గారు` : ''}. ${ASK.howFeel[1]}`)
}

const DRANK_YES = /^(yes|yeah|yep|yup|i did|i have|అవును|తాగాను|\b(avunu|haa|ha|taagaanu|tagaanu|thagaanu)\b)/
/** The answer to "Have you had some water today?": glasses counted, a yes (one glass), or a no (she asks for a glass now). */
function waterAnswer(c: Ctx): Part | null {
  if (NO.test(c.t) || /^not yet\b|ఇంకా లేదు|\binka ledu\b/.test(c.t))
    return say(pick(c.lang, "Please have a glass of water now, slowly. Tell me when you have, and I'll note it.", 'ఇప్పుడే ఒక గ్లాసు నీళ్ళు నెమ్మదిగా తాగండి. తాగాక చెప్పండి, నోట్ చేస్తాను.'))
  const counted = COUNT.test(c.t) || HALF.test(c.t)
  if (!counted && !DRANK_YES.test(c.t)) return null
  return waterLog({ ...c, t: `${counted ? c.t : 'one glass'} water drank` })
}

/** Things the person reports in one breath ("I took my tablets and drank two glasses of water"): every log that fits. */
function logs(c: Ctx): Part | null {
  const parts = [doseLog(c), waterLog(c), mealLog(c), checkIn(c, false)].filter((p): p is Part => !!p)
  if (!parts.length) return null
  return say(parts.map((p) => p.text).join(' '), parts.flatMap((p) => p.actions), parts.some((p) => p.listenAgain))
}

// ---------------------------------------------------------------- calls, screens, Night Guide, language, small talk

// "call" as a request: first word, or after please / you / sara / to ("can you call Ravi", "I want to call my son").
// "my phone is not working" and "I got a call from Ravi" are not requests.
const CALL = /(?:^|[,.!]\s*|\b(?:please|you|sara|and|then|to|now|just)\s+)(?:call|phone|ring|dial|video call)\b(?!\s+(?:from|me|it|back later)\b)|ఫోన్\s*(చెయ్యి|చేయి|చేయండి|చెయ్యండి|కొట్టు|కలుపు)|కాల్\s*(చెయ్యి|చేయి|చేయండి|చెయ్యండి|కలుపు)|పిలువు|పిలవండి|\b(phone|call)\s*(cheyyi|cheyi|cheyandi|cheyyandi|chey|kalupu|kottu)\b|\b(piluvu|pilavandi)\b/
const NOT_CALL = /\b(got|missed|had|received|get|gets|getting)\s+(a\s+)?(video\s+)?calls?\b|\bcalls? from\b|\bcalled me\b|\bcalled\b|\bcall it\b|\bwhat (do|does) .{0,20}\bcall\b/

export function callText(contact: Contact, s: AppState, lang: Lang): string {
  if (!contact.phone) return pick(lang, `I don't have a phone number for ${contact.name}. You can add it in Family.`, `${contact.name} ఫోన్ నంబర్ నా దగ్గర లేదు. ఫ్యామిలీలో చేర్చవచ్చు.`)
  return s.settings.emergencyMode === 'real'
    ? pick(lang, `Calling ${contact.name} now.`, `${contact.name}కి ఇప్పుడే ఫోన్ చేస్తున్నాను.`)
    : pick(lang, `Practice mode is on, so I'll only show the call to ${contact.name}. No real call is made.`,
      `ఇది ప్రాక్టీస్ మోడ్, కాబట్టి ${contact.name}కి నిజమైన కాల్ వెళ్ళదు. ఎలా ఉంటుందో మాత్రమే చూపిస్తాను.`)
}

function callPart(c: Ctx, who: Contact[]): Part {
  if (!who.length) return say(pick(c.lang, "I couldn't find that person in your contacts. You can add them in Family.", 'ఆ వ్యక్తి మీ కాంటాక్ట్స్‌లో కనిపించలేదు. ఫ్యామిలీలో చేర్చవచ్చు.'))
  if (who.length > 1) {
    const names = listJoin(who.map((x) => x.name), c.lang).replace(pick(c.lang, ' and ', ' మరియు '), pick(c.lang, ' or ', ' లేదా '))
    return say(pick(c.lang, `${ASK.whoToCall[0]}: ${names}?`, `${ASK.whoToCall[1]}: ${names}?`), [], true)
  }
  const one = who[0]
  return say(callText(one, c.s, c.lang), one.phone ? [{ type: 'contact.call', contactId: one.id }] : [])
}

const HELPLINE = /^help ?line\b|\b1\s?4\s?4\s?1\s?6(?!\d)|\btele[- ]?manas\b|\b(the|that|this|call|mental health) help ?line\b|టెలి[- ]?మానస్|^హెల్ప్\s?లైన్/
// Asked to call, not only spoken of: "is it free to call 14416" and "I don't want to call the helpline" never open the phone.
const CALL_IT = /(?:^|[,.!]\s*|\b(?:please|sara|and|then|now|yes|yeah|no|ok|okay|(?:can|could|will|would) you|i (?:want|need|would like|have) to|i'?d like to|help me(?: to)?|let me|let'?s)\s+)(?:just |please )?(?:call|phone|ring|dial)\b|(?:ఫోన్|కాల్|డయల్)\s*(?:చెయ్యి|చేయి|చేయండి|చెయ్యండి|కలుపు)|\b(?:phone|call|dial)\s*(?:cheyyi|cheyi|cheyandi|cheyyandi|chey)\b/
/** The free helpline. She opens the phone with the number; the person presses Call. */
function helpline(c: Ctx): Part | null {
  if (!HELPLINE.test(c.t) || NOT_CALL.test(c.t) || contactsNamed(c.s, c.u, c.t).length) return null
  if (CALL_IT.test(c.t)) {
    return { ...say(pick(c.lang, "I'm opening your phone with 14416, the free Tele-MANAS helpline. Please press the call button yourself. If you are in danger, call 112 instead.",
      'ఉచిత టెలి-మానస్ హెల్ప్‌లైన్ 14416 నంబర్‌తో మీ ఫోన్ తెరుస్తున్నాను. కాల్ బటన్ మీరే నొక్కండి. ప్రమాదంలో ఉంటే దానికి బదులు 112కి ఫోన్ చేయండి.'), [{ type: 'helpline.call' }]), end: true } // end: no open microphone during the call
  }
  if (!CALL.test(c.t)) return null
  return say(pick(c.lang, `The Tele-MANAS helpline is 14416: it is free, any time. Say "call 14416" and I'll open your phone with the number. If you are in danger, call 112, or say "help" and I'll start the emergency steps.`,
    'టెలి-మానస్ హెల్ప్‌లైన్ 14416: ఉచితం, ఎప్పుడైనా. "14416కి ఫోన్ చెయ్యి" అనండి, ఆ నంబర్‌తో మీ ఫోన్ తెరుస్తాను. ప్రమాదంలో ఉంటే 112కి ఫోన్ చేయండి, లేదా "సహాయం కావాలి" అనండి, నేను వెంటనే అత్యవసర సహాయం మొదలుపెడతాను.'))
}
function call(c: Ctx): Part | null {
  if (!CALL.test(c.t) || NOT_CALL.test(c.t)) return null
  const who = contactsNamed(c.s, c.u, c.t)
  if (!who.length && !c.s.contacts.length) return callPart(c, [])
  if (!who.length && c.t.split(' ').length > 8) return null // "my girl cries over food, give her the phone and she eats": not a call
  if (!who.length && /^(please\s+)?(call|phone|ring)(\s+((someone|somebody)( else)?|(another|the other) (person|one)))?\W*$|^(ఫోన్|కాల్)\s*(చెయ్యి|చేయండి)$/.test(c.t)) {
    return say(pick(c.lang, `${ASK.whoToCall[0]}?`, `${ASK.whoToCall[1]}?`), [], true)
  }
  return callPart(c, who)
}

const ROUTES: [RegExp, Route, string, string][] = [
  [/\b(medicines?|tablets?|pills|meds)\b|మందుల|\bmandula\b|\bmandulu\b/, 'meds', 'your medicines', 'మీ మందులు'],
  [/\b(treatment )?plan\b|\bprescription\b|ప్లాన్|ట్రీట్‌మెంట్|ట్రీట్మెంట్/, 'plan', 'your treatment plan', 'మీ ట్రీట్‌మెంట్ ప్లాన్'],
  [/\bappointments?\b|అపాయింట్\s?మెం/, 'appointments', 'your appointments', 'మీ అపాయింట్‌మెంట్లు'],
  [/\bcheck-?in\b|చెక్\s?-?\s?ఇన్/, 'checkin', 'the check-in', 'చెక్-ఇన్'],
  [/\b(food|water|nutrition|meals?|diet)\b|ఆహారం|నీళ్ళు|భోజనం/, 'nutrition', 'food and water', 'ఆహారం, నీళ్ళు'],
  [/\b(reports?|records?|documents?)\b|రిపోర్ట్|రికార్డ్/, 'records', 'your reports', 'మీ రిపోర్ట్‌లు'],
  [/\b(family|contacts)\b|కుటుంబం|ఫ్యామిలీ/, 'family', 'your family', 'మీ కుటుంబం'],
  [/\b(my health|profile)\b|ప్రొఫైల్|నా ఆరోగ్యం/, 'profile', 'your health details', 'మీ ఆరోగ్య వివరాలు'],
  [/\bsettings?\b|సెట్టింగ్/, 'settings', 'settings', 'సెట్టింగ్స్'],
  [/\b(home|main screen)\b|హోమ్/, 'home', 'the home screen', 'హోమ్ స్క్రీన్'],
]
const OPEN = /\b(open|show|go to|go back( to)?|go home|take me (to|back|home)|display|view|see)\b|చూపించు|చూపించండి|తెరువు|తెరవండి|ఓపెన్|వెళ్ళు|\b(chupinchu|chupinchandi|chupi|teruvu|open cheyyi|vellu)\b/

/** "My chest x-ray report came", "explain my report". With a trouble named in it ("my report says fatty liver") it is a health question. */
const REPORT = /\breports?\b[^.?!]{0,25}\b(came|come|arrived|ready|here|explain|understand|mean\w*|vach+in?di|vach+ayi|artham)\b|\b(got|received|collected|explain|understand|read|reading|translat\w*)\b[^.?!]{0,25}\breports?\b|రిపోర్ట్[^.?!]{0,20}(వచ్చ|అర్థం|వివరించ|చదువు)|\b(?:read|reading|explain|understand|translat\w*)\b[^.?!]{0,25}\b(?:prescriptions?|papers?|chits?|lab results?)\b|\bprescription\b[^.?!]{0,20}\b(?:chadiv\w*|chaduv\w*|artham)\b|ప్రిస్క్రిప్షన్[^.?!]{0,20}(?:చదువు|చదివి|అర్థం|వివరించ)/

/** "Shall I keep what I read in your reports?" A paper read on the voice screen waits in memory for this answer. */
function paperAnswer(c: Ctx): Part | null {
  const d = getDraftReport()
  const last = d && !d.photo ? lastSaraLine(c.history, c.u, c.now) : null
  if (!d || !last || !KEEP_Q.some((q) => last.trim().endsWith(q))) return null
  if (NO.test(c.t) || /\b(?:don'?t|do not|vaddu)\b|వద్దు/.test(c.t)) return say(pick(c.lang, "Okay, I haven't kept it.", 'సరే, ఉంచలేదు.'), [{ type: 'report.keep', keep: false }])
  if (!YES.test(c.t) && !/^(?:please )?(?:save|keep)\b|\b(?:unchu|unchandi)\b|ఉంచు|ఉంచండి/.test(c.t)) return null
  const { title } = d.reading
  return say(pick(c.lang, `Saved in your reports: ${title}.`, `మీ రిపోర్టుల్లో ఉంచాను: ${title}.`), [{ type: 'report.keep', keep: true }])
}

function navigate(c: Ctx): Part | null {
  // On the voice screen she reads it out herself (Balu, 12 Dec: "fully voice"); the Reports screen still shows every saved paper.
  if (REPORT.test(c.t) && !/\d/.test(c.t) && !findTopic(c.u)) return say(pick(c.lang, ...SHOW_PAPER))
  if (!OPEN.test(c.t)) return null
  if (/\bcamera\b|కెమెరా/.test(c.t)) { // the phone opens it only after a tap
    return say(pick(c.lang, "I can't open the camera by voice. Please tap the camera button on this screen, and show me the photo.", 'మాటతో కెమెరా తెరవలేను. ఈ స్క్రీన్‌లో ఉన్న కెమెరా బటన్ నొక్కి, ఫోటో చూపించండి.'))
  }
  const r = ROUTES.find(([re]) => re.test(c.t))
  if (!r) return null
  return say(pick(c.lang, `Opening ${r[2]}.`, `${r[3]} తెరుస్తున్నాను.`), [{ type: 'navigate', to: r[1] }])
}

const NIGHT = /\b(can'?t|cannot|unable to|not able to) sleep\b|\b(scared|afraid|frightened|fear|panicking|anxious|nervous)\b|night guide|భయం|భయంగా|నిద్ర (పట్టడం|రావడం) లేదు|నైట్ గైడ్|\b(bhayam|bhayamga|bayam|bayamga|nidra pattadam ledu|nidra ravadam ledu|nidra pattatledu)\b/
const FEAR = /\b(scared|afraid|frightened|fear|panicking|anxious|nervous)\b|night guide|భయం|నైట్ గైడ్|\b(bhayam|bhayamga|bayam|bayamga)\b/
const HABIT = /\b(every|each|most) (night|day)s?\b|\b(daily|always|nowadays|lately|since|roju|rojuu|rojulu|rojula|vaaram|varam|vaaralu|nela|nelalu)\b|\bthese days\b|\bfor (the )?(last |past )?(\w+ )?(days|nights|weeks|months|years)\b|రోజూ|రోజుల|వారం|వారాల|నెల/
/** A worry with a name ("my exams") wants an answer, not a page to breathe with. Tension without a name does too, unless there is fear in it. */
const CAUSE = /\b(exams?|results?|interview|stud(y|ies)|college|office|job|work|boss|money|loans?|debts?|marriage|par[ie]+ksh\w*|udyogam\w*|appulu|dabbu\w*|pelli)\b|పరీక్ష|ఎగ్జామ్|ఇంటర్వ్యూ|ఉద్యోగ|ఆఫీస్|చదువు|డబ్బు|అప్పు|పెళ్ళి|పెళ్లి|రిజల్ట్/
const TENSE = /\b(stress\w*|tensed?|tensions?|worr(y|ied|ying|ies))\b|టెన్షన్|ఒత్తిడి|ఆందోళన/
export const nightText = (lang: Lang) =>
  pick(lang, "I'm here. Let's open Night Guide: we'll breathe slowly together, and help is one tap away.",
    'నేను ఇక్కడే ఉన్నాను. నైట్ గైడ్ తెరుస్తున్నాను: కలిసి నెమ్మదిగా ఊపిరి తీసుకుందాం, సహాయం ఒక్క టచ్ దూరంలో ఉంది.')

function nightGuide(c: Ctx): Part | null {
  // "I'm afraid I forgot" is a turn of phrase, not fear.
  if (!NIGHT.test(c.t) || /\b(not|never|no longer)\s+(scared|afraid)\b|\bi'?m afraid (that|i|it|we|so|not|you)\b|భయం లేదు|\bbhayam ledu\b/.test(c.t)) return null
  if (/^(what|why|how|is|are|can)\b/.test(c.t) && !/\b(i|i'm|me)\b/.test(c.t)) return null // "what is night guide?"
  if ((CAUSE.test(c.t) || (TENSE.test(c.t) && !FEAR.test(c.t))) && !/night guide|నైట్ గైడ్/.test(c.t) && findTopic(c.u)) return null
  // "I can't sleep" in the daytime, or "every night", is a health problem to explain, not a night to sit through together.
  const h = c.now.getHours()
  if (!FEAR.test(c.t) && (h >= 6 && h < 20 || HABIT.test(c.t))) return null
  return say(nightText(c.lang), [{ type: 'nightguide.start' }])
}

/** "Speak in Telugu": from here on she answers in that language. The language of the screens is another thing, that one is in Settings. */
function language(c: Ctx): { part: Part; lang: Lang } | null {
  if (/\b(can ?not|can'?t|don'?t|doesn'?t|didn'?t|never) (\w+ )?(speak|talk|reply|answer)\b|(ఇంగ్లీష్|తెలుగు) ?(రాదు|రావడం|రాని)/.test(c.t)) return null // "my son cannot speak Telugu"
  const te = /\b(talk|speak|reply|answer|switch|change)\b[^.?!]{0,25}\btelugu\b|\btelugu ?(lo)?\s+(m[ae]+tl[ae]+d|ch?[ae]pp)\w*|తెలుగు ?లో\s*(మాట్లాడ|చెప్ప)|(స్పీక్|టాక్) (ఇన్ )?తెలుగు/.test(c.t)
  const en = /\b(talk|speak|reply|answer|switch|change)\b[^.?!]{0,25}\benglish\b|\benglish ?(lo)?\s+(m[ae]+tl[ae]+d|ch?[ae]pp)\w*|ఇంగ్లీష్\u200c? ?లో\s*(మాట్లాడ|చెప్ప)|(స్పీక్|టాక్) (ఇన్ )?ఇంగ్లీష్/.test(c.t)
  if (!te && !en) return null
  const lang: Lang = te ? 'te' : 'en'
  if (/\b(app|settings?|screens?|buttons?)\b|యాప్|సెట్టింగ్/.test(c.t)) {
    return {
      lang,
      part: say(pick(lang, "Sure. I've opened Settings: tap English under Language, and the whole app is in English.",
        'సరే. సెట్టింగ్స్ తెరిచాను: భాషలో "తెలుగు" నొక్కండి, యాప్ మొత్తం తెలుగులో ఉంటుంది.'), [{ type: 'navigate', to: 'settings' }]),
    }
  }
  return { lang, part: say(pick(lang, "Okay, let's speak English. Go ahead.", 'సరే, తెలుగులో మాట్లాడదాం. చెప్పండి.'), [], true) }
}

// Whom the person may greet: Sara by name, or as a friend ("hey buddy").
const WHO = String.raw`(?:[\s,]+(?:sara|buddy|dear|friend))?`
const HELLO = new RegExp(String.raw`^(?:(?:hi|hello|hey|hai|namaste|namaskaram|good (?:morning|afternoon|evening))\b${WHO}[\s,!.]*)+$|^(?:నమస్కారం|నమస్తే|హలో|హాయ్)(?:\s+సారా)?\W*$`)
// "What's up?" The phone's recognizer often writes it as "WhatsApp".
const HOW_ARE_YOU = new RegExp(
  String.raw`^(?:(?:hi|hello|hey|hai|namaste|good (?:morning|afternoon|evening))\b${WHO}[\s,]+)?(?:what'?s ?up|whats ?app|wass?up|how are you(?: doing)?|how r u|how do you do|how(?:'?s| is) it going)\b${WHO}\W*$` +
  String.raw`|^(?:(?:హలో|హాయ్|హే)\s+)?(?:సారా[\s,]+)?(?:నువ్వు |మీరు )?(?:ఎలా ఉన్నావు|ఎలా ఉన్నారు|బాగున్నావా|బాగున్నారా)\W*$` +
  String.raw`|^(?:(?:hi|hello|hey)\s+)?(?:sara[\s,]+)?(?:nuvvu |meeru )?(?:ela unnavu?|ela unnav|ela unnaru|bagunnava|bagunnara|tinnava|tinnara|bhojanam chesava)(?:[\s,]+(?:tinnava|tinnara|bhojanam chesava))?\W*$`)
// Goodbye ends the conversation: Sara stops listening until she is called again.
const BYE = new RegExp(
  String.raw`^(?:(?:ok|okay|alright|fine|sare|సరే)[\s,]+)*(?:(?:thank you|thanks)[\s,]+)?(?:sara[\s,]+)?(?:(?:bye(?:[\s-]?bye)?|good ?bye|see you(?: later| soon| tomorrow)?|good ?night|that'?s all|that is all|i'?m done|i am done|stop listening|go to sleep|talk (?:to you )?later|nothing else|no more questions|(?:that'?s |this is )?enough|stop (?:talking|it)|be quiet|stop)\b(?:[\s,]+(?:that'?s enough|it'?s enough|enough|for now|now|sara|buddy|dear|thank you|thanks))*[\s,.!]*)+$` +
  String.raw`|^(?:(?:సరే|ఓకే)[\s,]+)?(?:సారా[\s,]+)?(?:బై(?:\s?బై)?(?![ఀ-౿])|బాయ్|ఇక చాలు|చాలు|ఉంటాను|సెలవు|శుభరాత్రి|గుడ్ ?నైట్|మళ్ళీ మాట్లాడదాం|ఆపు)(?:\s+సారా)?\W*$` +
  String.raw`|^(?:(?:sare|ok|okay)[\s,]+)?(?:(?:in?ka )?cha+lu|untanu|selavu|malli matladadam|a+p(?:u|ey|eyi|andi|eyandi))(?:[\s,]+(?:aa?p(?:u|ey|eyi|andi|eyandi)|sara|(?:tarvata|taruvata|malli) ma+tlad\w*))*\W*$`)

/** What people ask about her. Only what is true: `Settings → Your data` says the same about the phone. */
const ABOUT: [RegExp, string, string][] = [
  [/\breplace (?:\w+ ){0,3}?doctors?\b|\b(?:better than|instead of) (?:a |my |the |our )?doctors?\b(?! ?'?s\b| (?:tablets?|medicines?|advice))|డాక్టర్\S* (?:బదులు|బదులుగా|కంటే)|\bdoctor\w* (?:ki |ku )?badulu\w*/,
    "No. A doctor can examine you, I can't, and I never change what your doctor prescribed. I'm here in between: I explain, I remind you, and I tell you when a doctor should look at something.",
    'లేదు. డాక్టర్ మిమ్మల్ని పరీక్షించగలరు, నేను పరీక్షించలేను, డాక్టర్ రాసిన మందులను నేను ఎప్పుడూ మార్చను. మధ్యలో మీకు తోడుంటాను: అర్థమయ్యేలా చెబుతాను, గుర్తు చేస్తాను, డాక్టర్‌ని ఎప్పుడు కలవాలో చెబుతాను.'],
  [/\b(?:if|suppose|when) (?:you|sara) (?:\w+ ){0,3}?(?:wrong|mistakes?)\b|\b(?:can|do|are) you (?:\w+ )?(?:make mistakes|wrong|always right|accurate|reliable)\b|\b(?:can|should|why should) (?:i|we|people) (?:\w+ )?(?:trust|believe) (?:you|sara)\b|\bdoctors? (?:\w+ )?check(?:ed)? (?:you|your|sara|these|this)\b|\bdid (?:a |any )?doctors? (?:\w+ )?(?:check|read|approve|verify)|(?:నువ్వు|మీరు) (?:\S+ )?తప్పు చెప్|(?:నిన్ను|మిమ్మల్ని) నమ్మ|(?:నువ్వు|మీరు) చెప్పే\S* (?:\S+ )?(?:నిజ|కరెక్ట్|సరైన)|\b(?:nuvvu|meeru) (?:\w+ )?(?:tappu|thappu) chep\w*|\b(?:nuvvu|meeru) cheppe\w* .*\b(?:correct|nijam|check)\b/,
    'I can be wrong. That is why I say what it can be, never that it surely is, and I always name the warning signs. When it sounds dangerous, I choose the safer way: hospital or 112. Doctors have not checked my answers yet, so please let a doctor decide.',
    'నేను పొరబడవచ్చు. అందుకే ఇది కావచ్చు అంటాను, కచ్చితంగా ఇదే అని చెప్పను, డాక్టర్ అవసరమైన సూచనలు ఎప్పుడూ చెబుతాను. ప్రమాదంలా అనిపిస్తే సురక్షితమైన దారే చెబుతాను: ఆసుపత్రి లేదా 112. నా జవాబులను డాక్టర్లు ఇంకా పరిశీలించలేదు, అందుకే చివరి మాట డాక్టర్‌దే.'],
  [/\b(?:chat ?gpt|gemini|google|siri|alexa|other apps?)\b.*\b(?:different|difference|better|special|why|use you|need you|enti|enduku)\b|\b(?:different|difference|better|special|why)\b.*\b(?:chat ?gpt|gemini|google|siri|alexa|other apps?)\b|(?:చాట్ ?జీపీటీ|గూగుల్).*(?:తేడా|ప్రత్యేక|ఎందుకు)|\bhow are you different\b/,
    "They know a lot about everything. I'm made for one thing, your health: I look for danger signs first, I talk with you in English or Telugu, I also work without internet, I remind you of your medicines, and I'm there in an emergency.",
    'వాటికి అన్ని విషయాలూ తెలుసు. నేను ఒక్క దానికోసమే ఉన్నాను, మీ ఆరోగ్యం: ముందుగా ప్రమాద సూచనలు చూస్తాను, తెలుగులో, ఇంగ్లీష్‌లో మాట్లాడతాను, ఇంటర్నెట్ లేకపోయినా పని చేస్తాను, మందులు గుర్తు చేస్తాను, అత్యవసరంలో తోడుంటాను.'],
  [/\bwho (?:made|created|built|developed|owns|invented) (?:you|sara)\b|\bwho is your (?:maker|creator|owner|founder|developer)\b|నిన్ను ఎవరు (?:తయారు|చేసి|సృష్టి)|మిమ్మల్ని ఎవరు (?:తయారు|సృష్టి)|\bninnu evaru (?:\w+ )?(?:chesa\w*|tayaru\w*|create\w*|srust\w*)/,
    'I was made in India, by the founder of Sara, so that everyone has someone to ask about their health, in their own language, also without internet.',
    'నన్ను భారతదేశంలో సారా వ్యవస్థాపకులు తయారు చేశారు, ప్రతి ఒక్కరూ తమ భాషలో, ఇంటర్నెట్ లేకపోయినా, ఆరోగ్యం గురించి అడగగలగాలని.'],
  [/\b(?:business model|make money|earn money|revenue|investors?|subscription)\b.*|\b(?:is|are) (?:this app|sara|you|it) (?:\w+ )?(?:free|paid)\b|\b(?:app|sara) (?:\w+ )?(?:cost|price|free aa|free ga)\b|(?:యాప్|సారా) (?:\S+ )?(?:ఫ్రీ|ఉచిత|ధర)/,
    "The founder of Sara can answer that best. Ask me about your health, that's what I'm made for.",
    'దీనికి సారా వ్యవస్థాపకులే బాగా చెప్పగలరు. ఆరోగ్యం గురించి నన్ను అడగండి, నేను ఉన్నది దానికే.'],
  [/\b(?:are|do|will) you (?:\w+ )?(?:record|recording|store|save|keep)\w*\b(?=.*\b(?:voice|everything|saying|said|talk|conversation|audio|us|me|we|this)\b)|(?:రికార్డ్|దాచి)\S* (?:\S+ )?(?:చేస్తావా|చేస్తున్నావా|పెడతావా|పెట్టుకుంటావా|చేసి)|\brecord (?:chest\w*|chesi)\b|\bdata (?:\w+ )?(?:ammest\w*|ammutar\w*|sell)\b/,
    "I keep no recording of your voice, and I sell nothing. The phone's speech service, usually Google, turns your voice into text. What I remember stays on this phone, and you can delete it in Settings. With AI answers on, your question also goes to the AI.",
    'మీ గొంతు రికార్డింగ్ నేను దాచుకోను, మీ సమాచారం ఎవరికీ అమ్మను. ఫోన్‌లోని స్పీచ్ సర్వీస్, సాధారణంగా Google, మీ మాటను అక్షరాలుగా మారుస్తుంది. నేను గుర్తుంచుకునేది ఈ ఫోన్‌లోనే ఉంటుంది, సెట్టింగ్స్‌లో తొలగించవచ్చు. AI జవాబులు ఆన్‌లో ఉంటే మీ ప్రశ్న AIకి కూడా వెళ్తుంది.'],
  [/\b(?:louder|speak up|raise your (?:voice|volume)|(?:can'?t|cannot) hear you\b(?!.*\b(?:ears?|left|right)\b)|increase (?:the |your )?(?:volume|sound))\b|గట్టిగా (?:మాట్లాడు|చెప్పు|మాట్లాడండి|చెప్పండి)(?![ఀ-౿])|\bgattiga (?:matladu|maatladu|cheppu|matladandi|cheppandi)\b/,
    'Please press the upper volume button on the side of the phone while I speak. Then I get louder.',
    'నేను మాట్లాడుతున్నప్పుడు ఫోన్ పక్కన ఉన్న పై వాల్యూమ్ బటన్ నొక్కండి. అప్పుడు గట్టిగా వినిపిస్తుంది.'],
  [/\bare you (?:an? )?(?:real |human |qualified )?(?:doctor|human|person|robot|machine|computer|ai)\b|(?:నువ్వు|మీరు|సారా) (?:\S+ )?(?:డాక్టర్|రోబో|మనిషి)|\bnuvvu (?:doctor|robot|manishi)\w*$/,
    "I'm not a doctor and not a person: I'm Sara, a voice health companion. I explain what a trouble most often is, what helps at home, and which signs are serious. A doctor has to examine you.",
    'నేను డాక్టర్‌ని కాదు, మనిషిని కాదు: నేను సారా, మాటలతో సహాయం చేసే ఆరోగ్య సహాయకురాలిని. సమస్య సాధారణంగా ఏమై ఉంటుందో, ఇంట్లో ఏం చేయవచ్చో, డాక్టర్‌ని ఎప్పుడు కలవాలో చెబుతాను. పరీక్ష మాత్రం డాక్టరే చేయాలి.'],
  [/\b(?:do|can) you (?:\w+ )?(?:understand|know|speak|talk in) (?:telugu|english|hindi|tamil|kannada)\b|\bwhich languages?\b|\b(?:hindi|tamil|kannada|malayalam) (?:\w+ )?(?:vacha|vachha|vastunda|telusa)\b|తెలుగు (?:వచ్చా|అర్థమవుతుందా|తెలుసా)|\btelugu (?:vacha|vachha|telusa|ardham avutunda)\b/,
    'I understand and speak English and Telugu, also mixed in one sentence. Other languages are not ready yet.',
    'నాకు తెలుగు, ఇంగ్లీష్ వచ్చు, రెండూ కలిపి మాట్లాడినా అర్థమవుతుంది. మిగతా భాషలు ఇంకా రావు.'],
  [/యాస\S* (?:\S+ ){0,4}?(?:అర్థ|తెలుసా|వచ్చా)|\byaasa\w* (?:\w+ ){0,4}?(?:ardham|artham|telusa|vacha)\w*|\b(?:dialects?|accents?)\b.*\b(?:understand|know)\b|\bunderstand\b.*\b(?:dialects?|accents?)\b/,
    'Mostly, yes: I learned words from Telangana, Andhra and Rayalaseema. If I miss one, please say it again in other words.',
    'చాలా వరకు అర్థమవుతాయి: తెలంగాణ, ఆంధ్ర, రాయలసీమ మాటలు నేర్చుకున్నాను. ఏదైనా అర్థం కాకపోతే, వేరే మాటల్లో మళ్ళీ చెప్పండి.'],
  [/\b(?:without|no) (?:internet|network|data)\b|\b(?:work|answer|help)\w* offline\b|(?:ఇంటర్నెట్|నెట్) (?:లేకుండా|లేని)|\b(?:internet|net) leni\b|\b(?:internet|net) lekunda\b/,
    'Yes, I work without internet. Warnings, health answers, reminders and your medicines are all on this phone. With internet and my AI helper I can answer more.',
    'అవును, ఇంటర్నెట్ లేకపోయినా పని చేస్తాను. హెచ్చరికలు, ఆరోగ్య జవాబులు, రిమైండర్లు, మీ మందులు అన్నీ ఈ ఫోన్‌లోనే ఉన్నాయి. ఇంటర్నెట్, AI సహాయం ఉంటే ఇంకా ఎక్కువ చెప్పగలను.'],
  [/\b(?:my|our) (?:data|information|details|secrets?|privacy)\b.*\b(?:safe|private|secure|secret|go|stored?|saved?)\b|\bwho (?:can|will) (?:see|hear|read|listen)\b|\b(?:do you|will you) (?:share|sell|tell) (?:my|this|it|anyone)\b|(?:డేటా|వివరాలు|సమాచారం) .*(?:భద్రం|సేఫ్|ఎవరికి)|\bdata safe\w*\b/,
    'Your medicines, people, reports and history are saved only on this phone. With AI answers on, your question and what is needed to answer it go to the AI. Settings, under Your data, shows everything that leaves the phone.',
    'మీ మందులు, మీవాళ్ళ వివరాలు, రిపోర్టులు, చరిత్ర ఈ ఫోన్‌లోనే సేవ్ అవుతాయి. AI జవాబులు ఆన్‌లో ఉంటే, మీ ప్రశ్న, దానికి జవాబు చెప్పడానికి కావాల్సిన వివరాలు AIకి వెళ్తాయి. ఫోన్ బయటకు వెళ్ళేవన్నీ సెట్టింగ్స్‌లో ఉన్నాయి.'],
  [/\bwho are you\b|\bwhat(?:'s| is) your name\b|\bintroduce yourself\b|\btell (?:me|us) about yourself\b|\bsay (?:hello|hi|namaste) to\b|\bwhat (?:all )?(?:can|do) you do\b(?! (?:for|about|with|if|when) (?!me\b|us\b))|\bhow can you help\b|\bwhat (?:is|makes you) special\b|నువ్వు ఎవరు|మీరు ఎవరు|[మన]ీ పేరు ఏ(?:మిటి|ంటి)|ఏం చేయగల|ఏం చేస్తావ|(?:నమస్కారం|హాయ్|హలో) చెప్పు|నీ గురించి|\b(?:nuvvu evaru|nee peru enti|mee peru enti|em cheyagala\w*|(?:namaskaram|hi|hello) cheppu|nee gurinchi)\b/,
    "Hello, I'm Sara, your voice health companion. Tell me what troubles you, in English or Telugu, also without internet. I also remember your reminders and medicines, and I'm there in an emergency. I'm not a doctor.",
    'నమస్కారం, నేను సారా, మీ ఆరోగ్య సహాయకురాలిని. మీకున్న ఇబ్బంది తెలుగులో గానీ, ఇంగ్లీష్‌లో గానీ చెప్పండి, ఇంటర్నెట్ లేకపోయినా పర్వాలేదు. రిమైండర్లు, మందులు కూడా గుర్తు పెడతాను, అత్యవసరంలో తోడుంటాను. నేను డాక్టర్‌ని కాదు.'],
]

function smallTalk(c: Ctx): Part | null {
  const name = c.s.profile.name
  if (BYE.test(c.t)) {
    const night = /night|రాత్రి|నైట్/.test(c.t)
    const again = c.s.settings.handsFree
      ? pick(c.lang, 'Say "Hey Sara" when you need me.', 'అవసరమైతే "హే సారా" అనండి.')
      : pick(c.lang, "I'm here whenever you need me.", 'మీకు ఎప్పుడు కావాలన్నా నేను ఇక్కడే ఉన్నాను.')
    return { ...say(pick(c.lang, `${night ? 'Good night' : 'Bye for now'}${name ? `, ${name}` : ''}. ${again}`, `${night ? 'శుభరాత్రి' : 'సరే'}${name ? `, ${name} గారు` : ''}${night ? '.' : ', ఉంటాను.'} ${again}`)), end: true }
  }
  if (HELLO.test(c.t)) {
    return say(pick(c.lang, `Hello${name ? ` ${name}` : ''}! ${ASK.howFeel[0]}`, `నమస్కారం${name ? ` ${name} గారు` : ''}! ${ASK.howFeel[1]}`), [], true)
  }
  if (HOW_ARE_YOU.test(c.t)) {
    return say(pick(c.lang, `I'm doing well${name ? `, ${name}` : ''}, and I'm right here with you. ${ASK.howFeel[0]}`, `నేను బాగున్నాను${name ? `, ${name} గారు` : ''}. ${ASK.howFeel[1]}`), [], true)
  }
  // Her name alone: she is being called.
  if (/^(sara|సారా)\W*$/.test(c.t)) {
    return say(pick(c.lang, `Yes${name ? `, ${name}` : ''}, I'm listening.`, `చెప్పండి${name ? `, ${name} గారు` : ''}, వింటున్నాను.`), [], true)
  }
  if (/^(?:ok|okay|okey|k|fine|alright|all right|hmm+|got it|sare|sari|సరే|ఓకే)\W*$/.test(c.t)) { // a bare "ok" is not a question: no offline speech
    return say(pick(c.lang, "Okay. I'm here if you need me.", 'సరే. అవసరమైతే నేను ఇక్కడే ఉన్నాను.'))
  }
  if (/^(thank you|thanks|thank u|thx)\b|^(ధన్యవాదాలు|థాంక్స్|థ్యాంక్స్)|\bthanks sara\b/.test(c.t)) {
    return say(pick(c.lang, "You're welcome. I'm here whenever you need me.", 'పర్వాలేదు. మీకు ఎప్పుడు కావాలన్నా నేను ఇక్కడే ఉన్నాను.'))
  }
  if (/\b(?:speak|talk|go|say it) (?:\w+ )?slow(?:ly|er)?\b|\btoo fast\b.*\b(?:you|speak\w*|talk\w*)\b|\byou(?:'re| are)? (?:\w+ )?(?:speak\w*|talk\w*) (?:too |so )?fast\b|(?:మెల్లగా|నెమ్మదిగా) (?:మాట్లాడు|చెప్పు|మాట్లాడండి|చెప్పండి)(?![ఀ-౿])|\b(?:mellaga|nemmadiga) (?:matladu|maatladu|cheppu|matladandi|cheppandi)\b/.test(c.t)) {
    return say(pick(c.lang, "Sure. I've opened Settings: under Sara's voice, tap Slow.", 'సరే. సెట్టింగ్స్ తెరిచాను: సారా గొంతు దగ్గర "నెమ్మది" నొక్కండి.'), [{ type: 'navigate', to: 'settings' }])
  }
  const about = ABOUT.find(([re]) => re.test(c.t))
  return about ? say(pick(c.lang, about[1], about[2])) : null
}

// ---------------------------------------------------------------- follow-ups to Sara's own questions

/** Normalized text: a question or a wish of their own, so no answer to what Sara asked. */
export const requests = (t: string): boolean => aboutKeptPhoto(t) || QUESTION.test(t) || CALL.test(t) || MED_RE.test(t) || WATER.test(t) || OPEN.test(t) || REPORT.test(t) || ABOUT.some(([re]) => re.test(t))

function followUp(c: Ctx): Part | null {
  const last = lastSaraLine(c.history, c.u, c.now)
  if (!last) return null
  if (asked(last, 'apptDoctor') || asked(last, 'apptDay') || asked(last, 'apptTime') || BOOK_THERE.test(last)) {
    if (NO.test(c.t)) return say(pick(c.lang, "Okay, I won't add it.", 'సరే, అపాయింట్‌మెంట్ చేర్చను.'))
    const earlier = apptDialogue(c)
    // A new request ("what's my next medicine?", "call my son") is not an answer: let the other rules take it.
    const otherRequest = requests(c.t) || NIGHT.test(c.t)
    const w = parseWhen(c.u, c.now, { bareHour: asked(last, 'apptTime') })
    const answers = asked(last, 'apptDoctor') ? !otherRequest && c.t.split(' ').length <= 6 && !!doctorIn(c.u, c.s, true) : !!(w.date || w.time || w.part)
    if (earlier && (answers || APPT.test(c.t))) return addAppointment(c, earlier)
    return null
  }
  if (visitOrder(c.u)) return null // "cancel my appointment" is no "no" to what she asked
  if ((['whichVisit', 'thisVisit', 'moveWhen', 'moveTime'] as const).some((k) => asked(last, k))) return visitAnswer(c)
  if (asked(last, 'callOffer')) {
    const who = c.s.contacts.find((x) => last.includes(x.name))
    // "Call Ravi", "no, my son": somebody else than she offered. "Don't call Padma, call Ravi" loses its first half before it is read.
    const said = c.t.replace(/\b(?:don'?t|do not|never|no need to|not)\s+(?:call|phone|ring)\s+(?:my\s+)?\S+/g, ' ').trim()
    const named = CALL.test(said) || (said.split(' ').length <= 3 && !/వద్దు|\b(?:vaddu|vadhu|not)\b/.test(said)) ? contactsNamed(c.s, said, said) : []
    if (named.length) return callPart(c, named)
    if (who && YES.test(c.t)) return callPart(c, [who])
    if (NO.test(c.t)) return say(pick(c.lang, "Okay. I'm here if you need me.", 'సరే. మీకు అవసరమైతే నేను ఇక్కడే ఉన్నాను.'))
    return null
  }
  if (asked(last, 'whichDose')) {
    if (NO.test(c.t)) return say(pick(c.lang, "Okay, I haven't marked anything.", 'సరే, నేను ఏమీ గుర్తు పెట్టలేదు.'))
    if (new RegExp(`^(?:i )?(?:${LOST})\\b|${LOST_TE}`).test(c.t) && c.t.split(' ').length <= 6) {
      return say(pick(c.lang, 'That is all right. I have not marked anything. Please look at the strip or the box, and tell me the name that is on it.', 'పర్వాలేదు, నేను ఏమీ గుర్తు పెట్టలేదు. మాత్రల స్ట్రిప్ లేదా డబ్బా చూసి, దాని మీద ఉన్న పేరు చెప్పండి.'))
    }
    // "The morning one", "all of them", or yes to the only one: read together with the sentence she asked about. A whole new sentence stands for itself.
    const one = YES.test(c.t) && !CALL.test(c.t) && !/ or | లేదా /.test(last)
    const nth = /^(?:the )?first(?: one)?$|^మొదటిది$|^modatidi$/.test(c.t.replace(/[.!]+$/, '')) ? 0 : /^(?:the )?second(?: one)?$|^రెండోది$|^rendodi$/.test(c.t.replace(/[.!]+$/, '')) ? 1 : -1
    const fits = one || nth >= 0 || ALL_OF_THEM.test(c.t) || BOTH.test(c.t) || PART_WORDS.some(([re]) => re.test(c.t)) || c.s.medicines.some((m) => mentions(c.u, m.name))
    const before = c.history.filter((x) => x.role === 'user' && x.text.trim() !== c.u.trim()).at(-1)
    if (!fits || !before || TOOK_EN.test(c.t) || TOOK_TE.test(c.t) || SKIP_EN.test(c.t) || SKIP_TE.test(c.t)) return null
    const u = `${before.text}. ${c.u}${one ? '. all' : ''}`
    const offered = c.s.medicines.filter((m) => m.active && last.includes(m.name))
    const inOrder = [...offered].sort((a, b) => last.indexOf(a.name) - last.indexOf(b.name))
    const named = nth >= 0 ? inOrder.slice(nth, nth + 1) : offered.filter((m) => mentions(c.u, m.name))
    const part = PART_WORDS.find(([re]) => re.test(c.t))?.[1]
    const chosen = named.length ? named : one || ALL_OF_THEM.test(c.t) || (BOTH.test(c.t) && offered.length === 2) ? offered : offered.filter((m) => part && m.times.some((x) => inPart(x, part)))
    return doseLog({ ...c, u, t: normalize(u), chosen: named.length || !part || chosen.length === 1 ? chosen : [] })
  }
  if (asked(last, 'whoToCall')) {
    const offered = c.s.contacts.filter((x) => last.includes(x.name))
    const pool = { ...c.s, contacts: offered.length ? offered : c.s.contacts }
    const who = contactsNamed(pool, c.u, c.t)
    if (who.length === 1) return callPart(c, who)
    if (NO.test(c.t)) return say(pick(c.lang, 'Okay.', 'సరే.'))
    return null
  }
  if (asked(last, 'water')) return waterAnswer(c)
  if (asked(last, 'howFeel')) return checkIn(c, true)
  return null
}

// ---------------------------------------------------------------- entry

/** The offline answer, or null when no rule fits (then the AI, or the offline fallback, answers). */
export function offlineReply(input: BrainInput, lang: Lang): BrainReply | null {
  const c: Ctx = { u: input.utterance, t: normalize(input.utterance), s: input.state, now: input.now, lang, history: input.history }
  if (!c.t) return null
  const switched = language(c)
  if (switched) return { ...reply(switched.lang, switched.part), talkIn: switched.lang }
  const p = paperAnswer(c) ?? photoKept(c.t, c.s, c.history, c.now, lang) ?? helpline(c) ?? followUp(c) ?? call(c) ?? nightGuide(c) ?? appointment(c) ?? allClear(c) ?? logs(c) ?? onTime(c) ?? allergies(c) ?? medicineAbout(c) ?? photoAsk(c) ?? whoIs(c) ?? orderAnswer(c) ?? howTo(c) ?? myDay(c) ?? medicineQuery(c) ?? waterQuery(c) ?? navigate(c) ?? smallTalk(c)
  return p ? reply(lang, p) : null
}

// ---------------------------------------------------------------- fixed replies: emergency, needs-a-doctor, offline

/** RED: one short calm line, then the emergency flow takes over. Never says an ambulance is coming. */
export function redReply(a: EmergencyAnalysis, lang: Lang): BrainReply {
  const text = a.kind === 'suicide'
    ? pick(lang, "You're not alone. I'm starting the emergency steps for you now. You can also call Tele-MANAS on 14416, free, any time.",
      'మీరు ఒంటరి కాదు. ఇప్పుడే మీ కోసం అత్యవసర సహాయ చర్యలు మొదలుపెడుతున్నాను. టెలి-మానస్ 14416కి కూడా ఉచితంగా ఎప్పుడైనా ఫోన్ చేయవచ్చు.')
    : pick(lang, "I'm starting the emergency steps for you now.", 'ఇప్పుడే మీ కోసం అత్యవసర సహాయ చర్యలు మొదలుపెడుతున్నాను.')
  return { text, lang, actions: [{ type: 'emergency.start', reason: a.check.reason }], source: 'emergency', listenAgain: false }
}

/** The one thing to do or not to do until then, for the warnings of 11 Dec 2026. Danger signs bring their own (signs.ts). */
const UNTIL_THEN: Record<string, [string, string]> = {
  sugar_low: ['If you can swallow safely, have something sugary now, like fruit juice or a sweet, and check again in 15 minutes.', 'సురక్షితంగా మింగగలిగితే, ఇప్పుడే పండ్ల రసం లేదా స్వీటు లాంటి తీపి ఏదైనా తీసుకోండి, 15 నిమిషాల తర్వాత మళ్ళీ చూసుకోండి.'],
  extra_dose: ["Don't take any more of it now. Call your doctor or a pharmacist straight away.", 'ఇప్పుడు ఇంకేమీ వేసుకోకండి. వెంటనే మీ డాక్టర్‌కి లేదా ఫార్మసిస్ట్‌కి ఫోన్ చేయండి.'],
  urine_stopped: ["Please don't wait until tomorrow, even if it is night.", 'రాత్రి అయినా సరే, రేపటి వరకు ఆగకండి.'],
  eye_danger: ['An eye hospital is best. Do not rub the eye, and use no eye drops from a shop.', 'కంటి ఆసుపత్రి అయితే ఇంకా మంచిది. కన్ను రుద్దకండి, షాపులో దొరికే చుక్కల మందు వేయకండి.'],
  eye_chemical: ['First wash the eye under clean running water for at least twenty minutes, keeping it open. Do not rub it.', 'ముందు కన్ను తెరిచి ఉంచి, శుభ్రమైన నీటి ధార కింద కనీసం 20 నిమిషాలు కడగండి. కన్ను రుద్దకండి.'],
  leg_clot: ['Rest, and do not rub or massage that leg. If you get breathless or your chest hurts, call 112 at once.', 'విశ్రాంతి తీసుకోండి, ఆ కాలిని రుద్దకండి, మసాజ్ చేయకండి. ఆయాసం లేదా ఛాతీ నొప్పి వస్తే వెంటనే 112కి ఫోన్ చేయండి.'],
  medicine_rash: ['Speak to your doctor before the next dose. If blisters come, the face or lips swell, or breathing gets hard, call 112 at once.', 'తర్వాతి డోస్‌కి ముందే మీ డాక్టర్‌తో మాట్లాడండి. బొబ్బలు వచ్చినా, ముఖం, పెదవులు వాచినా, ఊపిరి కష్టమైనా వెంటనే 112కి ఫోన్ చేయండి.'],
  alcohol_stopped: ['Please do not stay alone, and do not stop drinking all at once without a doctor: it can bring on fits.', 'ఒంటరిగా ఉండకండి. డాక్టర్ లేకుండా మద్యం ఒక్కసారిగా మానేయడం ప్రమాదం, ఫిట్స్ రావచ్చు.'],
  swelling: ['If the lips, tongue or throat swell, or breathing gets hard, call 112 at once.', 'పెదవులు, నాలుక లేదా గొంతు వాచినా, ఊపిరి కష్టమైనా వెంటనే 112కి ఫోన్ చేయండి.'],
  spreading_infection: ['If there is confusion, very fast breathing, or cold and sweaty skin, call 112 at once.', 'అయోమయం, చాలా వేగంగా ఊపిరి, లేదా చల్లని చెమట ఉంటే వెంటనే 112కి ఫోన్ చేయండి.'],
  appendix: ['Until a doctor has looked, eat nothing, and take no medicine to pass motion.', 'డాక్టర్ చూసే వరకు ఏమీ తినకండి, విరేచనం మందు వేసుకోకండి.'],
  belly_hard: ['Until a doctor has looked, eat nothing, and take no medicine to pass motion.', 'డాక్టర్ చూసే వరకు ఏమీ తినకండి, విరేచనం మందు వేసుకోకండి.'],
}

/** AMBER: needs a doctor today, 112 if it gets worse. `middle` is an optional AI explanation; the offer to call comes last. */
export function amberReply(a: EmergencyAnalysis, s: AppState, lang: Lang, middle = ''): BrainReply {
  if (a.sign?.alone && a.sign.first) return { text: pick(lang, ...a.sign.first), lang, actions: [], source: 'emergency', listenAgain: true }
  const reason = a.check.reason && TE_SCRIPT.test(a.check.reason) === (lang === 'te') ? a.check.reason : ''
  // Both numbers in the first sentence: it may be the mind or the body, and the answer may be cut short.
  const numbers = a.dying ? pick(lang,
    `You're not alone. Please call now: 112 if you are in danger or might hurt yourself, or Tele-MANAS on 14416 to talk to someone, free, any time. Or say "help" and I'll start the emergency steps.`,
    'మీరు ఒంటరి కాదు. ఇప్పుడే ఫోన్ చేయండి: ప్రమాదంలో ఉంటే, లేదా మిమ్మల్ని మీరు గాయపరచుకుంటారేమో అనిపిస్తే 112కి; ఎవరితోనైనా మాట్లాడాలంటే టెలి-మానస్ 14416కి, ఉచితంగా, ఎప్పుడైనా. లేదా "సహాయం కావాలి" అనండి, నేను వెంటనే అత్యవసర సహాయం మొదలుపెడతాను.') : ''
  const head = a.kind === 'dying' ? pick(lang,
    'If it is pain or illness that feels this bad, please talk to a doctor today, and if it gets worse, call 112 straight away.',
    'నొప్పి లేదా జబ్బు వల్ల ఇలా అనిపిస్తుంటే, ఈరోజే డాక్టర్‌తో మాట్లాడండి. ఎక్కువైతే వెంటనే 112కి ఫోన్ చేయండి.') : pick(lang,
    `${reason ? `This needs attention: ${reason}. ` : 'This needs attention. '}${a.hospital ? 'Please go to a hospital now' : 'Please talk to a doctor today'}, and if it gets worse, call 112 straight away.`,
    `${reason ? `ఇది జాగ్రత్తగా చూడాల్సిన విషయం: ${reason}. ` : 'ఇది జాగ్రత్తగా చూడాల్సిన విషయం. '}${a.hospital ? 'దయచేసి ఇప్పుడే ఆసుపత్రికి వెళ్ళండి' : 'ఈరోజే డాక్టర్‌తో మాట్లాడండి'}. ఎక్కువైతే వెంటనే 112కి ఫోన్ చేయండి.`)
  const until = a.sign?.until ?? UNTIL_THEN[a.kind]
  const extra = until ? ` ${pick(lang, ...until)}` : ''
  const first = a.sign?.first
  const helper = helperToOffer(s)
  const offer = helper ? (lang === 'te' ? ` ${helper.name}${ASK.callOffer[1]}` : ` ${ASK.callOffer[0]}${helper.name}?`) : ''
  return { text: [numbers, first ? pick(lang, ...first) : head + extra, middle, offer.trim()].filter(Boolean).join(' '), lang, actions: [], source: 'emergency', listenAgain: !!helper }
}

export type FallbackWhy = 'offline' | 'no_key' | 'ai_off' | 'ai_error'

/** No rule fits and no AI: say why, and what still works offline. */
export function fallbackReply(why: FallbackWhy, lang: Lang): BrainReply {
  const head = {
    offline: pick(lang, "I'm offline right now, so I can't answer that.", 'ఇప్పుడు ఇంటర్నెట్ లేదు, అందుకే దీనికి జవాబు చెప్పలేను.'),
    no_key: pick(lang, "I can't answer that without my AI helper. You can add a Claude API key in Settings.", 'AI సహాయం లేకుండా దీనికి జవాబు చెప్పలేను. సెట్టింగ్స్‌లో Claude API కీ చేర్చవచ్చు.'),
    ai_off: pick(lang, "AI answers are switched off in Settings, so I can't answer that.", 'సెట్టింగ్స్‌లో AI జవాబులు ఆఫ్‌లో ఉన్నాయి, అందుకే దీనికి జవాబు చెప్పలేను.'),
    ai_error: pick(lang, "I couldn't reach my AI helper just now.", 'ఇప్పుడు నా AI సహాయానికి కనెక్ట్ కాలేకపోయాను.'),
  }[why]
  const still = pick(lang,
    ' If someone is in danger, call 112 or say "help". I can still mark your medicines, tell you your schedule and appointments, add, move or cancel an appointment, set a reminder, note water, meals and how you feel, call your family, and start Night Guide or emergency help.',
    ' ఎవరైనా ప్రమాదంలో ఉంటే 112కి ఫోన్ చేయండి, లేదా "సహాయం కావాలి" అనండి. అయినా మందులు గుర్తు పెట్టడం, మీ షెడ్యూల్, అపాయింట్‌మెంట్లు చెప్పడం, అపాయింట్‌మెంట్ చేర్చడం, మార్చడం, రద్దు చేయడం, రిమైండర్ పెట్టడం, నీళ్ళు, భోజనం, మీ ఆరోగ్యం నోట్ చేయడం, మీ కుటుంబానికి ఫోన్ చేయడం, నైట్ గైడ్ లేదా అత్యవసర సహాయం మొదలుపెట్టడం చేయగలను.')
  return { text: head + still, lang, actions: [], source: 'rules', listenAgain: false }
}

/** What Sara says for an action the AI chose without saying anything itself. */
export function confirmText(a: Action, s: AppState, now: Date, lang: Lang): string {
  switch (a.type) {
    case 'appointment.add': return appointmentSaved(a.appointment.doctor, a.appointment.at, now, lang)
    case 'appointment.update': return pick(lang, "Done, I've updated your appointment.", 'సరే, అపాయింట్‌మెంట్ మార్చాను.')
    case 'appointment.cancel': return pick(lang, "Done, I've removed that appointment.", 'సరే, ఆ అపాయింట్‌మెంట్ తీసేశాను.')
    case 'reminder.add': return reminderSet([a.reminder], now, lang)
    case 'reminder.update': return pick(lang, "Done, I've changed that reminder.", 'సరే, ఆ రిమైండర్ మార్చాను.')
    case 'reminder.cancel': return pick(lang, "Done, I've cancelled that reminder.", 'సరే, ఆ రిమైండర్ రద్దు చేశాను.')
    case 'dose.mark': {
      const med = a.date && s.medicines.find((x) => x.id === a.medId)
      if (a.date && med) return pastDoseText(a.status, [{ med, time: a.time, date: a.date, status: a.status }], a.date, now, lang)
      const all = todayDoses(s, now)
      const d = all.find((x) => x.med.id === a.medId && x.time === a.time)
      return d ? doseText(a.status, [d], all.filter((x) => isOpen(x) && x !== d).length, lang) : pick(lang, 'Noted.', 'నోట్ చేశాను.')
    }
    case 'checkin.add': return pick(lang, "I've noted it in today's check-in.", 'ఈరోజు చెక్-ఇన్‌లో నోట్ చేశాను.')
    case 'water.add': return pick(lang, `Done, ${a.glasses} glass${a.glasses === 1 ? '' : 'es'} of water added.`, `${a.glasses} గ్లాసుల నీళ్ళు చేర్చాను.`)
    case 'meal.add': return pick(lang, `Noted: ${a.text} for ${a.kind}.`, `${a.text}, నోట్ చేశాను.`)
    case 'photo.forget': return '' // photo.ts speaks for it itself
    case 'report.keep': return '' // paperAnswer speaks for it itself
    case 'memory.add': return pick(lang, "I'll remember that.", 'గుర్తు పెట్టుకుంటాను.')
    case 'helpline.call': return '' // only the rules open the phone, and they speak for themselves
    case 'contact.call': {
      const who = s.contacts.find((x) => x.id === a.contactId)
      return who ? callText(who, s, lang) : ''
    }
    case 'plan.propose': return pick(lang, "I've put your doctor's instructions on screen. Please check them carefully before saving.", 'మీ డాక్టర్ సూచనలను స్క్రీన్‌పై చూపిస్తున్నాను. సేవ్ చేసే ముందు జాగ్రత్తగా చూసుకోండి.')
    case 'navigate': {
      const r = ROUTES.find(([, to]) => to === a.to)
      return r ? pick(lang, `Opening ${r[2]}.`, `${r[3]} తెరుస్తున్నాను.`) : ''
    }
    case 'nightguide.start': return nightText(lang)
    case 'emergency.start': return pick(lang, "I'm starting the emergency steps for you now.", 'ఇప్పుడే మీ కోసం అత్యవసర సహాయ చర్యలు మొదలుపెడుతున్నాను.')
    case 'maps.open': case 'share': case 'dial': return '' // places.ts speaks for these itself
  }
}
