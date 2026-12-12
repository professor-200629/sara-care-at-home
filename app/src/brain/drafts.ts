// Checks and tidies the JSON the AI returns for a treatment plan or a report, before anyone sees it.
// Nothing is invented: anything missing or unreadable goes to `unclear` (plans) or is marked "unreadable" (reports).
// Medicine names and dose text are copied as written.
import type { DraftPlan, HealthRecord, Lang, Unsure, WithFood } from '../core/types'
import type { ReportReading } from './index'
import { isHm, isLocalIso, parseWhen } from './datetime'
import { safeSpoken } from './safety'
import { pick } from './text'

type Obj = Record<string, unknown>
const obj = (v: unknown): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {})
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const str = (v: unknown, max = 200): string => (typeof v === 'string' || typeof v === 'number' ? String(v).replace(/\s+/g, ' ').trim().slice(0, max) : '')
const UNREADABLE = /^(unreadable|unclear|illegible|not clear|not readable|unknown|not written|none|n\/a|-|\?+)$/i
const readable = (s: string) => !!s && !UNREADABLE.test(s)
// A medicine name the AI describes as unreadable ("Medicine 5 (name cannot be read)") must never become a reminder.
const SAYS_UNREADABLE = /\b(unreadable|illegible|unclear|blurr?ed|smudged|can ?not be read|could not be read|not readable)\b/i
const NOT_WRITTEN = /^(none|not written|n\/a|-)$/i
const UNREAD_VALUE = /^(unreadable|illegible|unclear|not readable|\?+)$/i // "None", "-" and "Not clear" are results on a urine report
const UNSURE: Unsure[] = ['name', 'strength', 'dose', 'times', 'days']
// Sara's medicine reminders ring every day. Better one question too many than a weekly medicine every day.
const NOT_DAILY = new RegExp([
  String.raw`\b(?:sun|mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?)(?:days?)?\b|\b(?:weekly|monthly|fortnight\w*)\b`,
  String.raw`\b(?:every|each|per|(?:once|twice|times|days?) (?:a|in a|every)) (?:week|month)\b|\balt(?:ernate)?\b|\bevery (?:other|second|third|two|three|\d+) (?:days?|weeks?|months?)\b`,
  String.raw`\b(?:sos|prn|stat|qod|eod)\b|\b(?:as|if|when|whenever) (?:needed|required|necessary)\b|\bonly (?:if|when|for)\b|\b(?:if|when|whenever) (?:there is |you have |in )?(?:pain|fever|cough|itch\w*|vomit\w*|headache|acidity)\b`,
  String.raw`\bsingle dose\b|\bone time only\b|\bonce only\b|\bonly once\b(?! (?:a|per|in a|every|each) day| daily)`,
  String.raw`వారానికి|ప్రతి వారం|వారంలో|(?:ఆది|సోమ|మంగళ|బుధ|గురు|లక్ష్మి|శుక్ర|శని)వార|విడిచి|తప్పి రోజు|నెలకు|నెలకి|అవసరమైతే|అవసరమైన|(?:నొప్పి|జ్వరం|దగ్గు|దురద)\s*(?:ఉంటే|వస్తే|ఉన్న)|ఒక్కసారి మాత్రమే`,
  String.raw`\b(?:vaa?raniki|prati vaa?ram|roju vidichi\w*|avasaram\w*)\b`,
].join('|'), 'i')
const texts = (v: unknown, max = 20, len = 200) => [...new Set(arr(v).map((x) => str(x, len)).filter(readable))].slice(0, max)
const pad = (n: number) => String(n).padStart(2, '0')
const dayCount = (v: unknown) => { const n = Number(str(v)); return Number.isInteger(n) && n > 0 && n <= 3650 ? n : undefined }

/** "8:00", "08:00", "8:30 PM", "20:00", "morning" → "HH:MM". A bare "8" is ambiguous: null. */
export function normTime(raw: string): string | null {
  const t = raw.trim().toLowerCase()
  if (isHm(t)) return t
  // The conventions the prompt gives the AI (same as AuraHealth): morning 08:00, afternoon 14:00, night 20:00.
  const named: Record<string, string> = { morning: '08:00', afternoon: '14:00', evening: '18:00', night: '20:00', bedtime: '21:00' }
  if (named[t]) return named[t]
  const m = /^(\d{1,2})(?:[:.](\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?$/.exec(t)
  if (!m || (!m[2] && !m[3])) return null
  let h = Number(m[1])
  const mi = m[2] ? Number(m[2]) : 0
  if (m[3]) {
    if (h < 1 || h > 12) return null
    h = (h % 12) + (m[3].startsWith('p') ? 12 : 0)
  }
  return h <= 23 && mi <= 59 ? `${pad(h)}:${pad(mi)}` : null
}

/** The doctor's words name these very hours ("8 am", "ఉదయం 8 గంటలకు"). "Morning" or "1-0-1" names none: the hours are then only a suggestion. */
const saysHours = (when: string, times: string[]) =>
  when.split(/,|;|&|\+|\band\b|మరియు/i).map((x) => parseWhen(x, new Date()).time ?? '').sort().join() === times.join()

const HOUR_WORDS = /\d{1,2}([:.]\d{2})?\s*(a\.?m\b\.?|p\.?m\b\.?|o'?clock|hrs?\b|గంటల\S*|గం\S*)?|\b(at|daily|every day|in the (morning|evening|afternoon)|at night)\b|ఉదయం|ఉదయాన్నే|మధ్యాహ్నం|సాయంత్రం|రాత్రి|రోజూ|,|;|&|\+|\band\b|మరియు/gi
/** The words name these hours and say nothing more: beside the hours they need not be shown again. */
export const onlyHours = (when: string, times: string[]) => saysHours(when, times) && !when.replace(HOUR_WORDS, '').trim()

function normFood(v: unknown): WithFood {
  const t = str(v).toLowerCase()
  if (/before|empty stomach|ముందు/.test(t)) return 'before'
  if (/after|తర్వాత/.test(t)) return 'after'
  if (/\bwith\b|తో/.test(t)) return 'with'
  return 'any'
}

/** The AI's plan JSON → a DraftPlan for the confirm screen. */
export function normalizePlan(raw: unknown, lang: Lang): DraftPlan {
  const p = obj(raw)
  const unclear = texts(p.unclear, 20, 240)
  const medicines: DraftPlan['medicines'] = []
  for (const item of arr(p.medicines).slice(0, 30)) {
    const m = obj(item)
    const name = str(m.name, 80)
    if (!readable(name) || SAYS_UNREADABLE.test(name)) {
      unclear.push(pick(lang, 'A medicine name could not be read.', 'ఒక మందు పేరు సరిగా చదవలేకపోయాను.'))
      continue
    }
    const dose = str(m.dose, 80)
    if (!readable(dose)) unclear.push(pick(lang, `${name}: the dose is not clear.`, `${name}: డోస్ స్పష్టంగా లేదు.`))
    const said = arr(m.times).map((x) => str(x, 20)).filter(Boolean)
    const times = [...new Set(said.map(normTime).filter((x): x is string => !!x))].sort()
    for (const bad of said.filter((x) => !normTime(x))) unclear.push(pick(lang, `${name}: the time "${bad}" is not clear.`, `${name}: "${bad}" సమయం స్పష్టంగా లేదు.`))
    if (!said.length) unclear.push(pick(lang, `${name}: when to take it is not written.`, `${name}: ఎప్పుడు వేసుకోవాలో రాసి లేదు.`))
    const strength = str(m.strength, 40)
    const unreadStrength = !!strength && !NOT_WRITTEN.test(strength) && (!readable(strength) || SAYS_UNREADABLE.test(strength))
    const when = readable(str(m.when, 80)) ? str(m.when, 80) : said.some((x) => !isHm(x)) ? said.join(', ') : ''
    const doubts = new Set([...arr(m.unsure).map((x) => str(x)), unreadStrength || /\?/.test(strength) ? 'strength' : '', times.length && !saysHours(when, times) ? 'times' : ''])
    const instructions = str(m.instructions)
    const days = dayCount(m.days)
    const unsure = [...UNSURE.filter((x) => doubts.has(x)), ...(days !== 1 && NOT_DAILY.test(`${when} ${instructions}`) ? ['daily' as const] : [])]
    medicines.push({
      name,
      ...(readable(strength) && !unreadStrength ? { strength } : {}),
      dose: readable(dose) ? dose : '',
      ...(when ? { when } : {}),
      times,
      withFood: normFood(m.withFood),
      ...(readable(instructions) ? { instructions } : {}),
      ...(days ? { days } : {}),
      ...(unsure.length ? { unsure } : {}),
    })
  }
  const durationDays = dayCount(p.durationDays)
  const doctor = str(p.doctor, 80)
  return {
    title: readable(str(p.title, 80)) ? str(p.title, 80) : pick(lang, "Doctor's advice", 'డాక్టర్ సలహా'),
    ...(readable(doctor) ? { doctor } : {}),
    ...(durationDays ? { durationDays } : {}),
    medicines,
    precautions: texts(p.precautions),
    nutrition: texts(p.nutrition),
    routines: texts(p.routines),
    followUps: arr(p.followUps).map(obj).map((f) => ({ text: str(f.text), at: str(f.at, 16) }))
      .filter((f) => readable(f.text)).slice(0, 10)
      .map((f) => (isLocalIso(f.at) ? { text: f.text, at: f.at } : { text: f.text })),
    unclear: [...new Set(unclear)],
  }
}

const KINDS: HealthRecord['kind'][] = ['blood_test', 'prescription', 'scan', 'discharge', 'other']
type Flag = NonNullable<HealthRecord['items']>[number]['flag']
function normFlag(v: unknown): Flag {
  const t = str(v).toLowerCase()
  return /^(high|h|above|raised|elevated)$/.test(t) ? 'high' : /^(low|l|below|reduced)$/.test(t) ? 'low' : /^(normal|n|within|in range)$/.test(t) ? 'normal' : 'unknown'
}

/** The AI's report JSON → what the Reports screen shows. Throws when nothing at all could be read. */
export function normalizeReport(raw: unknown, lang: Lang): ReportReading {
  const r = obj(raw)
  const kind = KINDS.find((k) => k === str(r.kind)) ?? 'other'
  // Every line of the paper, however many: the one that matters can be the last. Only a wholly empty one is left out.
  const items = arr(r.items).map(obj)
    .map((i) => {
      const range = str(i.range, 80)
      return { name: str(i.name, 120), value: str(i.value, 200), ...(readable(range) ? { range } : {}), note: safeSpoken(str(i.note, 160), lang), flag: normFlag(i.flag) }
    })
    .filter((i) => readable(i.name) || (i.value && !UNREAD_VALUE.test(i.value)))
    .map((i) => (readable(i.name) ? i : { ...i, name: pick(lang, 'Name not readable', 'పేరు చదవలేకపోయాను') }))
    .map((i) => (i.value && !UNREAD_VALUE.test(i.value) ? i : { ...i, value: pick(lang, 'unreadable', 'చదవలేకపోయాను'), flag: 'unknown' as Flag }))
  const lines = Number(r.lines)
  const missing = [
    readable(str(r.missing, 300)) ? str(r.missing, 300) : '',
    lines > items.length ? pick(lang, `The paper has ${lines} lines, and Sara read ${items.length}. Please look at the others on the paper itself.`, `పేపర్‌లో ${lines} లైన్లు ఉన్నాయి, సారా ${items.length} చదివింది. మిగతావి పేపర్‌లోనే చూడండి.`) : '',
  ].filter(Boolean).join(' ')
  const summary = safeSpoken(str(r.summary, 900), lang)
  const spoken = safeSpoken(str(r.spoken, 1500), lang)
  if (!summary && !items.length) throw new Error('unreadable')
  return {
    title: readable(str(r.title, 80)) ? str(r.title, 80) : pick(lang, 'Medical report', 'మెడికల్ రిపోర్ట్'),
    kind,
    summary,
    ...(spoken ? { spoken } : {}),
    items,
    ...(missing ? { missing } : {}),
    questions: texts(r.questions, 6, 200).map((q) => safeSpoken(q, lang)).filter(Boolean),
  }
}
