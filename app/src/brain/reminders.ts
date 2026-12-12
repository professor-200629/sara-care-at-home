// "Remind me to drink water at 5": reminders the person sets, hears, changes and cancels by voice, with no internet.
// English, Telugu script and romanized Telugu. Sara always says the day and time back, so a wrong one is heard at once.
// Safety: she never adds a second reminder for taking a medicine that is in the list. It would be taken twice.
// Telugu wording is a first draft and needs a native speaker's review.
import { DAY_FROM, DAY_TO, isAlarm, upcomingReminders } from '../core/reminders'
import type { Action, AppState, BrainInput, BrainReply, ChatTurn, Lang, Medicine, Reminder } from '../core/types'
import { addDays, EN_DAYS, hm, parseWhen, spokenAt, spokenTime, TE_DAYS, ymd, type DayPart } from './datetime'
import { listJoin } from './facts'
import { lastSaraLine, NO } from './rules'
import { mentions, normalize, pick, toYou, wordNumber } from './text'

type Every = Reminder['every']
type New = Omit<Reminder, 'id'>

// Exact strings: the next turn finds them in Sara's last line.
export const ASK_WHAT = ['What should I remind you about?', 'దేని గురించి గుర్తు చేయాలి?'] as const
export const ASK_WHEN = ['What time should I remind you?', 'ఎన్ని గంటలకు గుర్తు చేయాలి?'] as const
export const ASK_WHICH = ['Which reminder do you mean?', 'ఏ రిమైండర్?'] as const
const has = (line: string | null, ask: readonly string[]) => !!line && ask.some((x) => line.includes(x))

const rep = (lang: Lang, text: string, actions: Action[] = [], listenAgain = false): BrainReply => ({ text, lang, actions, source: 'rules', listenAgain })

// ---------------------------------------------------------------- what is being asked

const TE_END = '(?![ఀ-౿])'
const REMIND = new RegExp(
  String.raw`\bremind me\b|\b(?:set|put|make|create|add|keep|give me|start|need|want)\b(?:\s+[\w'.:]+){0,5}?\s+(?:reminders?|alarms?|timers?)\b|\b(?:alert|notify) me\b|\btell me (?:at|in|after)\b.*\bto\b|^(?:please )?remember to\b|^\d{1,3} ?(?:minutes?|mins?|hours?) (?:timer|alarm)\b|\bwake me\b|\bdon'?t let me forget\b|^(?:reminder|alarm|timer) (?:for|to|at|in)\b|^reminder\b.*\d` +
  String.raw`|\b(?:reminder|alarm|timer) (?:pettu|pettandi|set che\w*)\b|\bgurth?u(?:ku)? ?che(?!su)\w*|\bgurth?u chayy?\w*` +
  String.raw`|గుర్తు\s*(?:చెయ్యి|చేయి|చెయ్${TE_END}|చేయండి|చెయ్యండి|చేయవా|చేయగల|చేస్తావా|చేస్తారా|చేయాలి)|(?:రిమైండర్|అలారం|టైమర్)\s*(?:పెట్ట|సెట్)|(?:నిద్ర\s*)?లేపు|లేపండి`)
// "Remind me what the doctor said", "why didn't you remind me": not a new reminder.
const NOT_NEW = /\bremind me (?:again )?(?:of |about )?(?:what|how|who|where|why|when(?! (?:i|we)\b)|which|if)\b|\b(?:why|did|didn'?t|did not|never)\b.{0,20}\bremind|\bremind me\b(?! to\b).*\b(?:doctor|dr)\b.*\b(?:said|told|says|advised?|advice)\b/
const APPT = /\bappointments?\b|అపాయింట్\s?మెం/
const THING = String.raw`(?:reminders?|alarms?|timers?)`
const TE_THING = '(?:రిమైండర్|అలారం|టైమర్)[ఀ-౿]*'
const CANCEL = new RegExp(
  String.raw`\b(?:cancel|delete|remove|stop|turn off|switch off|clear)\b(?:\s+[\w'.:]+){0,8}?\s+${THING}\b|\b(?:stop reminding|don'?t remind|do not remind)\b|\b${THING} (?:vaddu|teese\w*|aapu\w*|aape\w*|cancel\w*)\b|\bgurth?u che(?:yyaku|yaku|yoddu|yyoddu)\b` +
  String.raw`|${TE_THING}\s*(?:తీసేయ|తీసెయ్|రద్దు|ఆపు|ఆపేయ|ఆపండి|వద్దు|క్యాన్సిల్)|గుర్తు\s*(?:చేయకు|చెయ్యకు|చేయొద్దు|చెయ్యొద్దు|చేయవద్దు)`)
const CHANGE = new RegExp(String.raw`\b(?:chang(?:e|ing)|mov(?:e|ing)|shift(?:ing)?|reschedul(?:e|ing)|updat(?:e|ing)|postpon(?:e|ing))\b(?:\s+[\w'.:]+){0,8}?\s+${THING}\b|${TE_THING}\s*(?:మార్చు|మార్చండి)|\b${THING} marchu\w*`)
const LIST = new RegExp(
  String.raw`\b(?:what|which|show|list|tell|read|any|how many|do i have|are there|check|did you set)\b(?:\s+[\w']+){0,5}?\s+${THING}\b(?! (?:to|at|for|in) )|^(?:my )?${THING}\??$|\b${THING} (?:enti|emiti|unnaya|unna|chupinch\w*|cheppu|cheppandi)\b` +
  String.raw`|${TE_THING}\s*(?:ఏమిటి|ఏంటి|ఏమి|ఉన్నాయా|ఉందా|చూపించ|చెప్ప|ఎన్ని)`)
const ALL = /\b(?:all|every|everything|both|anni|antha)\b|అన్నీ|అన్ని|అంతా/

// ---------------------------------------------------------------- how long, how often

const NUMBERS: Record<string, number> = { fifteen: 15, twenty: 20, thirty: 30, 'half an': 0.5, 'half a': 0.5, 'half': 0.5, పదిహేను: 15, ఇరవై: 20, ముప్పై: 30, అర: 0.5, padihenu: 15, iravai: 20, muppai: 30 }
const count = (w = ''): number => NUMBERS[w.toLowerCase()] ?? wordNumber(w) ?? 1
const EN_NUM = String.raw`\d{1,3}(?:\.5)?|half an?|an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty`
const CLOCK_NUM = 'one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve'
const TE_NUM = String.raw`\d{1,3}|ఒకటి|ఒక|రెండు|మూడు|నాలుగు|ఐదు|అయిదు|ఆరు|ఏడు|ఎనిమిది|తొమ్మిది|పదకొండు|పన్నెండు|పదిహేను|పది|ఇరవై|ముప్పై|అర`
const ROMAN_NUM = String.raw`\d{1,3}|oka|rendu|moodu|mudu|naalugu|nalugu|aidu|ayidu|aaru|aru|edu|enimidi|tommidi|padihenu|padi|iravai|muppai|ara`

const IN_EN = new RegExp(String.raw`(?:\b(in|after|within|for)\s+)?(?:about\s+)?\b(${EN_NUM})\s*-?\s*(minutes?|mins?|hours?|hrs?)\b(?:\s+(?:and\s+)?(?:(a half|half)\b|(\d{1,2})\s*(?:minutes?|mins?)\b))?(\s+(?:from now|later))?`, 'gi')
const IN_TE = new RegExp(String.raw`(?<![ఀ-౿])(?:(${TE_NUM})\s*)?(నిమిష[ఀ-౿]*|అరగంట[ఀ-౿]*|గంట[ఀ-౿]*)(\s*(?:తర్వాత|తరువాత|అయ్యాక|ఆగి))?${TE_END}|\b(?:(${ROMAN_NUM})\s+)?(nimish\w*|aragant\w*|gant\w*)(\s+(?:tarvath?a|taruvath?a|aagi))?\b`, 'gi')

/** "in 10 minutes", "అరగంట తర్వాత", "10 nimishallo" → minutes from now, and the rest of the sentence. */
function inAWhile(t: string): { minutes: number; rest: string } | null {
  for (const m of t.matchAll(IN_EN)) {
    const timer = /\btimer\b/i.test(t)
    if (!(m[1] && (timer || !/^for$/i.test(m[1]))) && !m[6] && !timer) continue // "walk for 30 minutes" says how long, not when
    const hour = /^h/i.test(m[3])
    const minutes = count(m[2]) * (hour ? 60 : 1) + (m[4] ? (hour ? 30 : 0) : Number(m[5] ?? 0))
    return { minutes, rest: cut(t, m) }
  }
  for (const m of t.matchAll(IN_TE)) {
    const unit = (m[2] ?? m[5]).toLowerCase()
    if (!m[3] && !m[6] && !/లో$|lo$/.test(unit)) continue // "5 గంటలకు" is a clock time
    const n = count((m[1] ?? m[4] ?? '1'))
    return { minutes: /^(అరగంట|aragant)/.test(unit) ? 30 : n * (/^(గంట|gant)/.test(unit) ? 60 : 1), rest: cut(t, m) }
  }
  return null
}
const cut = (t: string, m: RegExpMatchArray, instead = '') => `${t.slice(0, m.index)} ${instead}${t.slice(m.index! + m[0].length)}`

const WEEKDAY = 'sunday|monday|tuesday|wednesday|thursday|friday|saturday'
const TE_WEEKDAY = '(?:ఆది|సోమ|మంగళ|బుధ|గురు|శుక్ర|శని)వారం'
const PART = 'morning|afternoon|evening|night'
/** More often than an hour. */
const OFTEN = new RegExp(String.raw`\b(?:every|each)\s+(?:${EN_NUM})\s*(?:minutes?|mins?)\b|ప్రతి\s*(?:${TE_NUM})\s*నిమిష[ఀ-౿]*(?:\s*ఒకసారి)?`, 'i')
const EVERY: [RegExp, (m: RegExpMatchArray) => Every, string?][] = [
  [new RegExp(String.raw`\b(?:every|each)\s+(?:(${EN_NUM})\s+)?(?:hours?|hrs?)\b|\bhourly\b`, 'i'), (m) => Math.min(12, Math.max(1, Math.round(count(m[1] ?? '1'))))],
  [OFTEN, () => 1], // shortcut: an hour is the shortest, shorter once someone asks for it
  [new RegExp(String.raw`(?:ప్రతి\s*)?(?:(${TE_NUM})\s*)?(?:గంటలకోసారి|గంటకోసారి|గంటలకు ఒకసారి|గంటకు ఒకసారి|గంట గంటకి|గంట గంటకు)|ప్రతి\s*(?:(${TE_NUM})\s*)?గంట[ఀ-౿]*|\b(?:prati\s+)?(?:(${ROMAN_NUM})\s+)?gant\w*\s*ko ?saari\b|\bprati\s+(?:(${ROMAN_NUM})\s+)?gant\w*`, 'i'), (m) => Math.min(12, count(m[1] ?? m[2] ?? m[3] ?? m[4] ?? '1'))],
  [new RegExp(String.raw`\b(?:every|each)\s+(?=(?:${PART})\b)`, 'i'), () => 'day', 'in the '],
  [/\b(?:every ?(?:single )?day|everyday|each day|daily|prati ?roju|(?<!ee )roju)\b|ప్రతి\s?రోజూ?|(?<![ఀ-౿])రోజూ(?![ఀ-౿])|ప్రతి\s*(?=ఉదయం|సాయంత్రం|రాత్రి|మధ్యాహ్నం)/i, () => 'day'],
  [new RegExp(String.raw`\b(?:every|each)\s+(?=(?:${WEEKDAY})\b)|\b(?:every week|weekly|prati vaaram)\b|ప్రతి\s*(?=${TE_WEEKDAY})|ప్రతి\s?వారం`, 'i'), () => 'week'],
]
/** "Three times a day" without times: spread over the day, and said back. */
const TIMES_A_DAY = /\b(once|twice|thrice|two times|three times|four times|[1-4] times)\s+(?:a|per|every|in a)\s+day\b|రోజుకి?\s*(ఒకసారి|రెండుసార్లు|రెండు సార్లు|మూడుసార్లు|మూడు సార్లు|[1-4] సార్లు)|\broju ?ki (rendu|moodu|mudu|[1-4]) ?saarlu\b/i
const SPREAD: Record<number, string[]> = { 1: ['09:00'], 2: ['09:00', '19:00'], 3: ['09:00', '14:00', '19:00'], 4: ['08:00', '12:00', '16:00', '20:00'] }
const MONTHLY = /\b(?:every|each) (?:month|year)\b|\b(?:monthly|yearly)\b|ప్రతి నెలా?|ప్రతి సంవత్సరం/i

// ---------------------------------------------------------------- what is left is what to remember

const MONTH = 'january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec'
const TE_PART = 'ఉదయాన్నే|ఉదయం|పొద్దున్నే|పొద్దున్న|పొద్దున|మధ్యాహ్నం|సాయంత్రం|రాత్రికి|రాత్రి'
const ROMAN_PART = 'udayam|podd?unn?a|madhyahnam|madhyanam|saayantram|sayantram|raatri|ratri|rathri'
const X = (src: string) => new RegExp(src, 'gi')
const WHEN_WORDS = [
  X(String.raw`(?<![ఀ-౿])(?:(?:${TE_PART})\s*)?(?:[ఀ-౿]+న్నర(?:కి|కు)?|(?:${TE_NUM}|\d{1,2}[:.]\d{2})\s*(?:గంటలకు|గంటలకి|గంటకు|గంటకి|గంటల|కి|కు))${TE_END}`),
  X(String.raw`(?<![ఀ-౿])(?:ఈ\s?రోజు|ఇవాళ|ఇవ్వాళ|రేపు|ఎల్లుండి|(?:వచ్చే\s+)?${TE_WEEKDAY}(?:నాడు|న)?|${TE_PART})${TE_END}`),
  X(String.raw`\b(?:(?:${ROMAN_PART})\s+)?(?:\d{1,2}(?:[:.]\d{2})?|${ROMAN_NUM})\s*(?:gantala\w*|gantaki|gantaku|ki|ku)\b|\b(?:repu|ellundi|ee ?roju|ivv?ala|${ROMAN_PART})\b`),
  X(String.raw`(?:\b(?:at|by|around|on|for|from)\s+)?(?:\b(?:${PART})\s+(?:at\s+)?)?\b(?:\d{1,2}(?:[:.]\d{2})?|${CLOCK_NUM})\s*(?:[ap]\.?\s?m\b\.?|o'?\s?clock\b)(?:\s+(?:in the |at |this )?(?:${PART})\b)?`),
  X(String.raw`\b(?:at|by|around)\s+(?:half|quarter)\s+(?:past|to)\s+(?:${CLOCK_NUM}|\d{1,2})\b`),
  X(String.raw`(?:\b(?:at|by|around)\s+|(?<=\b(?:reminder|alarm|up)\s)for\s+)(?:\d{1,2}(?:[:.]\d{2})?|${CLOCK_NUM})(?:\s+(?:thirty|fifteen|forty[- ]five))?\b(?!\s*(?:days?|weeks?|months?|years?|people|persons?|tablets?|glass(?:es)?|kg|km|%))(?:\s+(?:in the |at )?(?:${PART})\b)?`),
  X(String.raw`\b(?:\d{1,2}(?:[:.]\d{2})?|${CLOCK_NUM})\s+(?:in the|at)\s+(?:${PART})\b|\b(?:(?:at|in|in the)\s+)?(?:${PART})\s+(?:at\s+)?\d{1,2}(?:[:.]\d{2})?\b|(?<![\d:])\d{1,2}:\d{2}(?![\d:])`),
  X(String.raw`\b(?:at\s+)?(?:12\s+)?(?:noon|midday|midnight)\b`),
  X(String.raw`\b(?:on\s+|by\s+|from\s+|for\s+)?(?:the\s+)?(?:day after tomorrow|tomorrow|tmrw|today|tonight)\b(?:\s+(?:${PART})\b)?`),
  X(String.raw`\b(?:on\s+|by\s+)?(?:(?:this|next|coming)\s+)*(?:${WEEKDAY})s?\b(?:\s+(?:${PART})\b)?`),
  X(String.raw`\b(?:on\s+|by\s+)?(?:the\s+)?\d{1,2}(?:st|nd|rd|th)?\s+(?:of\s+)?(?:${MONTH})\b(?:\s+\d{4})?|\b(?:on\s+)?(?:${MONTH})\s+\d{1,2}(?:st|nd|rd|th)?\b|\bon\s+(?:the\s+)?\d{1,2}(?:st|nd|rd|th)\b`),
  X(String.raw`\b(?:in|after)\s+(?:${EN_NUM})\s+(?:days?|weeks?)\b`),
  X(String.raw`\b(?:in the|this|early|late)\s+(?:${PART})\b|\bat night\b`),
]
const ASK_WORDS = [
  /^(?:(?:hey|hi|hello|ok|okay)[\s,]+)?(?:sara+h?|సారా)\b[\s,.!]*|^(?:హే\s+)?సారా[\s,]*/i,
  /\b(?:naaku|naku|nannu)\b|\bgurth?u(?:ku)? ?ch\w+(?: ?andi)?\b|\b(?:reminder|alarm|timer) (?:pettu|pettandi|set che\w*)/gi,
  /\b(?:(?:do not|don'?t) forget to\s+(?=remind))?(?:(?:can|could|will|would) (?:you|u)\s+)?(?:please\s+|kindly\s+|just\s+|also\s+)*(?:i want you to\s+|i need you to\s+)?(?:remind me(?: again)?|don'?t let me forget|(?:alert|notify) me|tell me(?=\s+to\b|\s*$)|remember(?=\s+to\b))\b/gi,
  new RegExp(String.raw`\b(?:(?:can|could|will|would) (?:you|u)\s+)?(?:i (?:want|need)(?: to)?\s+)?(?:please\s+)?(?:set|put|make|create|add|keep|give me|start|need|want|i need|i want)\b(?:\s+(?:up|me|an?|the|my|one|new|daily|another|please))*\s+${THING}\b`, 'gi'),
  /\b(?:(?:can|could|will|would) (?:you|u)\s+)?(?:please\s+)?wake me(?: up)?\b|^\s*(?:reminder|alarm|timer)\b/gi,
  /(?<![ఀ-౿])(?:నాకు|నన్ను|దయచేసి)(?![ఀ-౿])|గుర్తు\s*(?:చె|చే)[ఀ-౿]*|(?:ఒక\s+)?(?:రిమైండర్|అలారం|టైమర్)\s*(?:పెట్ట[ఀ-౿]*|సెట్\s*(?:చె|చే)[ఀ-౿]*)?|(?:నిద్ర\s*)?లేపు|లేపండి/g,
  /\b(?:please|thank you|thanks)\b/gi,
]
const EDGE = /^[\s,.;:!?-]+|[\s,.;:!?-]+$/g
const LEAD = /^(?:to|about|that|for|of|and|saying|so|is)\b\s*/i
const TAIL = /\s+(?:at|on|by|and|for|to|every|from|ani|అని)$/i

/** The words left once the time and the asking are taken out: "remind me at 5 to call my son" → "call my son". */
function whatFor(t: string): string {
  let x = t
  for (const re of [...WHEN_WORDS, ...ASK_WORDS]) x = x.replace(re, ' ')
  x = x.replace(/\s+/g, ' ')
  for (let before = ''; before !== x;) {
    before = x
    x = x.replace(EDGE, '').replace(LEAD, '').replace(TAIL, '')
  }
  return x.slice(0, 120)
}

// ---------------------------------------------------------------- when

const PART_TIME: Record<DayPart, string> = { morning: '08:00', afternoon: '13:00', evening: '18:00', night: '21:00' }
const CLEAR = new RegExp(String.raw`(?:\d|\b(?:${CLOCK_NUM}))\s*[ap]\.?\s?m\b|\b(?:noon|midday|midnight)\b|\b(?:1[3-9]|2[0-3])[:.]\d{2}\b|అర్ధరాత్రి`, 'i')

/** The first time it rings. Nothing said: {}. `wake`: an alarm, so a bare "6" is the morning. */
function moment(t: string, now: Date, every: Every, wake: boolean, bareHour: boolean, day?: string): { at?: string; passed?: boolean; date?: string } {
  const today = ymd(now)
  const clock = hm(now)
  if (typeof every === 'number') return { at: `${today}T${clock}` }
  const w = { date: day, ...parseWhen(t, now, { bareHour }) }
  let time = w.time ?? (w.part && PART_TIME[w.part])
  if (!time) return { date: w.date }
  let date = w.date ?? today
  if (w.time && !w.part && !CLEAR.test(t)) {
    // "At 8" without morning or evening. For today it is the next 8 o'clock; nobody means 3 at night.
    const half = (h: number) => `${String(h).padStart(2, '0')}${time!.slice(2)}`
    const h = Number(time.slice(0, 2)) % 12
    const next = !every && date === today ? [half(h), half(h + 12)].find((x) => x > clock && (wake || x >= '05:00')) : undefined
    time = next ?? (wake && h >= 3 ? half(h) : time)
  }
  if (!w.date && time <= clock) date = addDays(today, 1)
  if (every === 'week' && w.date && `${addDays(date, -7)}T${time}` > `${today}T${clock}`) date = addDays(date, -7) // "every Thursday", said on a Thursday morning
  return `${date}T${time}` > `${today}T${clock}` ? { at: `${date}T${time}` } : { passed: true }
}

const later = (now: Date, minutes: number): string => {
  const d = new Date(now.getTime() + minutes * 60_000)
  return `${ymd(d)}T${hm(d)}:${String(d.getSeconds()).padStart(2, '0')}` // to the second: "in 1 minute" is one minute
}

interface Heard { text: string; date?: string; alarm: boolean; every?: Every; ats: string[]; minutes?: number; passed: boolean; monthly: boolean; several: boolean }

/** One sentence → what and when. `bareHour`: it answers "What time?", so a lone "5" is an hour. */
export function hear(u: string, now: Date, bareHour = false, day?: string): Heard {
  let t = u.normalize('NFC').replace(/[\u200b-\u200d\ufeff]/g, '').replace(/[‘’ʼ]/g, "'").replace(/\s+/g, ' ').trim()
    .replace(/\b(\d{1,2}) ([0-5]\d)(?=\s*[ap]\.?\s?m\b)/gi, '$1:$2').replace(/\b(at|by) (\d{1,2}) ([0-5]\d)\b/gi, '$1 $2:$3').replace(/\bnext week\b(?! (?:on )?(?:mon|tues|wednes|thurs|fri|satur|sun)day)/gi, 'in 7 days')
  const wake = /\b(?:alarm|wake me)\b|అలారం|లేపు|లేపండి/i.test(t)
  const alarm = wake || /\btimer\b|టైమర్/i.test(t)
  const monthly = MONTHLY.test(t)
  t = t.replace(MONTHLY, ' ')
  const spread = TIMES_A_DAY.exec(t)
  if (spread) {
    const n = { once: 1, twice: 2, thrice: 3 }[spread[1]?.toLowerCase() ?? ''] ?? count(/^(ఒక|రెండు|మూడు|\S+)/.exec((spread[1] ?? spread[2] ?? spread[3]).replace(/సార్లు|సారి/, ' '))?.[1].toLowerCase())
    const rest = cut(t, spread)
    if (!parseWhen(rest, now).time) return { text: whatFor(rest), alarm, every: 'day', ats: SPREAD[n].map((x) => `${x > hm(now) ? ymd(now) : addDays(ymd(now), 1)}T${x}`), passed: false, monthly, several: false }
    t = rest
  }
  let every: Every = spread ? 'day' : undefined
  for (const [re, what, instead] of EVERY) {
    const m = re.exec(t)
    if (m) { every = what(m); t = cut(t, m, instead); break }
  }
  const soon = every === undefined ? inAWhile(t) : null
  if (soon) return { text: whatFor(soon.rest), alarm, ats: [later(now, soon.minutes)], minutes: soon.minutes, passed: false, monthly, several: false }
  // "At 8 am and 8 pm check my sugar" is one thing twice. "At 8 to bathe and at 9 to eat" is two things: not for the rules.
  const parts = t.split(/\s+(?:and|మరియు)\s+/i)
  const timed = parts.map((p) => moment(p, now, every, wake, false)).filter((x) => x.at)
  const texts = parts.map(whatFor).filter(Boolean)
  if (typeof every !== 'number' && timed.length > 1) return { text: texts[0] ?? '', alarm, every, ats: timed.map((x) => x.at!), passed: false, monthly, several: texts.length > 1 }
  const m = moment(t, now, every, wake, bareHour, day)
  return { text: whatFor(t), date: m.date, alarm, every, ats: m.at ? [m.at] : [], passed: !!m.passed, monthly, several: false }
}

// ---------------------------------------------------------------- what Sara says

/** "today at 5 in the evening", "every day at 8 in the morning", "every 2 hours, from 8 in the morning to 9 at night". */
export function whenText(r: New, now: Date, lang: Lang): string {
  const time = spokenTime(r.at.slice(11, 16), lang)
  if (r.every === 'day') return pick(lang, `every day at ${time}`, `ప్రతిరోజూ ${time}`)
  if (r.every === 'week') {
    const day = new Date(`${r.at.slice(0, 10)}T12:00`).getDay()
    return pick(lang, `every ${EN_DAYS[day]} at ${time}`, `ప్రతి ${TE_DAYS[day]} ${time}`)
  }
  if (r.every) {
    return pick(lang, `every ${r.every === 1 ? 'hour' : `${r.every} hours`}, from ${DAY_FROM} in the morning to ${DAY_TO - 12} at night`,
      `ప్రతి ${r.every === 1 ? 'గంటకు' : `${r.every} గంటలకు`} ఒకసారి, ఉదయం ${DAY_FROM} నుంచి రాత్రి ${DAY_TO - 12} వరకు`)
  }
  return spokenAt(r.at.slice(0, 16), now, lang)
}
const nameOf = (r: New, lang: Lang) => (r.text ? toYou(r.text) : pick(lang, 'alarm', 'అలారం'))
const oneLine = (r: New, now: Date, lang: Lang) => `${nameOf(r, lang)}, ${whenText(r, now, lang)}`

/** All the times of one reminder: "every day at 9 in the morning and 7 at night". */
function whensText(list: New[], now: Date, lang: Lang): string {
  if (list.length === 1 || !list.every((r) => r.every === 'day')) return listJoin(list.map((r) => whenText(r, now, lang)), lang)
  const times = listJoin(list.map((r) => spokenTime(r.at.slice(11, 16), lang)), lang)
  return pick(lang, `every day at ${times}`, `ప్రతిరోజూ ${times}`)
}

export function reminderSet(list: New[], now: Date, lang: Lang, minutes?: number): string {
  const when = minutes && minutes <= 90
    ? pick(lang, `in ${minutes === 60 ? '1 hour' : `${minutes} minute${minutes === 1 ? '' : 's'}`}`, minutes === 60 ? 'గంట తర్వాత' : `${minutes} నిమిషాల తర్వాత`)
    : whensText(list, now, lang)
  if (isAlarm(list[0])) {
    const what = list[0].text ? `: ${toYou(list[0].text)}` : ''
    return pick(lang, `Okay. The alarm will ring ${when}${what}. It rings until you tap Done.`, `సరే. ${when} అలారం మోగుతుంది${what}. మీరు "ఆపు" నొక్కే వరకు మోగుతుంది.`)
  }
  return pick(lang, `Okay. I'll remind you ${when}: ${toYou(list[0].text)}.`, `సరే. ${when} గుర్తు చేస్తాను: ${list[0].text}.`)
}

// ---------------------------------------------------------------- medicines have their own reminders

const MEDICINE = /\b(?:medicines?|medication|meds|tablets?|pills?|capsules?|insulin|mandu\w*|maatra\w*|matra\w*|goli)\b|మందు|మాత్ర|టాబ్లెట్|గోలీ|ఇన్సులిన్/
// Buying, asking about, or giving someone else a medicine is an ordinary reminder.
const NOT_TAKING = /\b(?:buy|bring|order|get|collect|refill|pick up|carry|pack|purchase|ask|call|check|store|shop|give|mother|father|amma|nanna|mom|dad|wife|husband|son|daughter|baby|dog|kon\w*|tech\w*|adag\w*|ivv\w*)\b|కొన|తెచ్చ|తెమ్మ|తీసుకుర|అడగ|ఇవ్వ|షాపు|అమ్మ|నాన్న/

/** The medicines in the list that this reminder is about taking. Null: it is about something else. */
export function medicinesMeant(text: string, s: AppState, now: Date): Medicine[] | null {
  const t = normalize(text)
  const mine = s.medicines.filter((m) => m.active && (!m.endDate || m.endDate >= ymd(now)))
  if (!mine.length || NOT_TAKING.test(t)) return null
  const named = mine.filter((m) => mentions(t, m.name))
  return named.length ? named : MEDICINE.test(t) ? mine : null
}

export function alreadyReminded(meds: Medicine[], lang: Lang): string {
  const list = listJoin(meds.map((m) => `${m.name} ${pick(lang, 'at ', '')}${listJoin(m.times.map((x) => spokenTime(x, lang)), lang)}`), lang)
  return pick(lang, `I already remind you of ${list}. I won't add a second one, so nothing is taken twice. If your doctor gave you something new, add it in Medicines.`,
    `${list}: వీటిని నేను ఇప్పటికే గుర్తు చేస్తున్నాను. రెండుసార్లు వేసుకోకుండా ఉండటానికి ఇంకొకటి పెట్టను. డాక్టర్ కొత్త మందు ఇస్తే, మందులు తెరిచి జోడించండి.`)
}

// ---------------------------------------------------------------- list, cancel, change

/** Which of the reminders the words point to: by what it is for, or by its time. */
function meant(u: string, mine: Reminder[], time?: string): { found: Reminder[]; named: boolean } {
  const words = normalize(whatFor(u)).split(/[^a-z0-9ఀ-౿]+/).filter((w) => w.length > 2 && !/^(?:the|my|me|for|about|reminders?|alarms?|timers?|cancel|delete|remove|stop|turn|switch|off|clear|reminding|remind|don|not|change|move|shift|reschedule|update|postpone|all|both|one|that|this|please|రిమైండర్.*|తీసేయ.*|రద్దు|ఆపు|ఆపేయ.*|వద్దు|మార్చ.*|చేయకు|గుర్తు|\d+(?:am|pm)?|today|tomorrow|tonight|morning|afternoon|evening|night|noon|midnight|next|week|day|clock|half|past|quarter|instead|actually|(?:mon|tues|wednes|thurs|fri|satur|sun)day|రేపు|ఈరోజు|ఎల్లుండి|ఉదయం|సాయంత్రం|రాత్రి|మధ్యాహ్నం|గంటలకు|గంటకు)$/.test(w))
  const byWord = mine.filter((r) => words.some((w) => mentions(r.text, w)) || (!r.text && /\b(?:alarms?|timers?)\b|అలారం|టైమర్/i.test(u)))
  if (words.length || byWord.length) return { found: byWord, named: true }
  if (!time) return { found: [], named: false }
  const twelve = (x: string) => `${Number(x.slice(0, 2)) % 12}${x.slice(2, 5)}`
  return { found: mine.filter((r) => typeof r.every !== 'number' && twelve(r.at.slice(11, 16)) === twelve(time)), named: true }
}

/** One thing at several times of the day is one reminder to the person. */
const same = (list: Reminder[]) => list.every((r) => r.text.toLowerCase() === list[0].text.toLowerCase())

function which(mine: Reminder[], now: Date, lang: Lang): BrainReply {
  return rep(lang, `${pick(lang, ASK_WHICH[0], ASK_WHICH[1])} ${mine.slice(0, 4).map((r) => oneLine(r, now, lang)).join('; ')}.`, [], true)
}

function cancel(u: string, t: string, mine: Reminder[], input: BrainInput, lang: Lang): BrainReply {
  const meds = medicinesMeant(whatFor(u), input.state, input.now)
  if (meds && !mine.some((r) => medicinesMeant(r.text, input.state, input.now))) {
    return rep(lang, pick(lang, 'I remind you of every medicine in your list. If your doctor stopped one, open it in Medicines and press "My doctor stopped this medicine". Then I stop too.',
      'మీ జాబితాలో ఉన్న ప్రతి మందును నేను గుర్తు చేస్తాను. డాక్టర్ ఏదైనా ఆపేస్తే, మందులు తెరిచి ఆ మందులో "డాక్టర్ ఈ మందు ఆపేశారు" నొక్కండి. అప్పుడు నేనూ ఆపేస్తాను.'))
  }
  if (!mine.length) return rep(lang, pick(lang, 'You have no reminders of your own to cancel.', 'రద్దు చేయడానికి మీరు పెట్టిన రిమైండర్లు ఏవీ లేవు.'))
  const { found, named } = meant(u, mine, parseWhen(u, input.now).time)
  const gone = ALL.test(t) && !named ? mine : found.length ? (same(found) || ALL.test(t) ? found : null) : named ? null : mine.length === 1 ? mine : null
  if (!gone) return which(found.length ? found : mine, input.now, lang)
  const what = `${nameOf(gone[0], lang)}, ${whensText(gone, input.now, lang)}`
  return rep(lang, same(gone)
    ? pick(lang, `Okay, I've cancelled it: ${what}.`, `సరే, రద్దు చేశాను: ${what}.`)
    : pick(lang, `Okay, I've cancelled ${gone.length} reminders. Your medicine reminders stay.`, `సరే, మీరు పెట్టిన ${gone.length} రిమైండర్లు రద్దు చేశాను. మందుల రిమైండర్లు అలాగే ఉంటాయి.`),
  gone.map((r) => ({ type: 'reminder.cancel' as const, id: r.id })))
}

/** The new time of a moved reminder. Only a day: same time that day. Only a time: same day, and the same half of the day
 *  unless said ("11:30" for a 10 AM reminder is 11:30 AM, ChatGPT mentor list 12 Dec). Undefined: hear() decides as for a new one. */
function movedTo(said: string, one: Reminder, now: Date, bareHour: boolean): string | undefined {
  const w = parseWhen(said, now, { bareHour })
  const day = one.at.slice(0, 10)
  const time = one.at.slice(11, 16)
  let at: string | undefined
  if (w.date && !w.time && !w.part) at = `${w.date}T${time}`
  else if (w.time && !w.date) {
    let h = Number(w.time.slice(0, 2)) % 12 || 12
    if (h !== 12 && Number(time.slice(0, 2)) >= 12) h += 12
    if (h < 5) h += 12 // nobody moves a reminder to 3 at night
    at = `${day}T${w.part || CLEAR.test(said) ? w.time : `${String(h).padStart(2, '0')}${w.time.slice(2)}`}`
  }
  return at && at > `${ymd(now)}T${hm(now)}` ? at : undefined
}

function change(u: string, mine: Reminder[], input: BrainInput, lang: Lang, chosen?: Reminder): BrainReply | null {
  if (!mine.length) return rep(lang, pick(lang, 'You have no reminders of your own yet.', 'మీరు పెట్టిన రిమైండర్లు ఇంకా ఏవీ లేవు.'))
  const { found, named } = chosen ? { found: [chosen], named: true } : meant(u, mine)
  const one = found.length === 1 ? found[0] : !named && mine.length === 1 ? mine[0] : null
  if (!one) return null // the AI may know; without it the list below helps
  const said = u.replace(/\bto\b/gi, 'at')
  const moved = movedTo(said, one, input.now, !!chosen)
  const h = hear(said, input.now)
  if (!moved && !h.ats.length) return null
  const changes = { at: moved ?? h.ats[0], every: h.every ?? (h.minutes ? undefined : one.every) }
  return rep(lang, reminderSet([{ ...one, ...changes }], input.now, lang, moved ? undefined : h.minutes), [{ type: 'reminder.update', id: one.id, changes }])
}

/** What the person said that made Sara ask her last question. */
function askedBefore(h: ChatTurn[]): string {
  for (let i = h.length - 1; i > 0; i--) if (h[i].role === 'sara') return h[i - 1].role === 'user' ? h[i - 1].text : ''
  return ''
}

// A new question is no answer to "Which reminder?": "what did my doctor tell me" names the doctor reminder and must not cancel it.
const QUESTION = /\?\s*$|^(?:what|when|where|who|whom|why|how|do|does|did|is|are|was|were|can|could|will|would|should|shall)\b/i
// "Actually, make it 11:30", "no, change it to 6", "sorry, I meant 8 pm", "11:30కి మార్చు": a correction of the reminder just set.
const CORRECT = /^(?:(?:actually|no|sorry|oh|wait|ok|okay|sara)\b[\s,.]*)*(?:make it|change it|move it|shift it|make that|change that|i meant|i mean)\b|మార్చు|మార్చండి/i
const CONFIRMED = /^Okay\. (?:I'll remind you|The alarm will ring) |^సరే\. .*(?:గుర్తు చేస్తాను|అలారం మోగుతుంది)/

// ---------------------------------------------------------------- entry

/** What the person said earlier in this same reminder talk, oldest first, each with what Sara asked after it. */
function earlier(input: BrainInput): { said: string; askedWhat: boolean }[] {
  const h = input.history.slice()
  if (h.length && h[h.length - 1].role === 'user' && h[h.length - 1].text.trim() === input.utterance.trim()) h.pop()
  const out: { said: string; askedWhat: boolean }[] = []
  for (let i = h.length - 1; i >= 1 && out.length < 4; i -= 2) {
    const asked = h[i].role === 'sara' && (has(h[i].text, ASK_WHAT) || has(h[i].text, ASK_WHEN))
    if (!asked || h[i - 1].role !== 'user' || input.now.getTime() - h[i].at > 10 * 60_000) break
    out.unshift({ said: h[i - 1].text, askedWhat: has(h[i].text, ASK_WHAT) })
  }
  return out
}

/** A reminder to set, list, change or cancel. Null: the sentence is about something else. `ai`: Claude can take the hard ones. */
export function reminderReply(input: BrainInput, lang: Lang, ai: boolean): BrainReply | null {
  const { utterance: u, state: s, now } = input
  const t = normalize(u)
  const mine = upcomingReminders(s.reminders, now)
  const last = lastSaraLine(input.history, u, now)
  if (has(last, ASK_WHICH)) {
    if (NO.test(t)) return rep(lang, pick(lang, 'Okay, I left them as they are.', 'సరే, అలాగే ఉంచాను.'))
    const asked = askedBefore(input.history.filter((x, i, h) => !(i === h.length - 1 && x.role === 'user' && x.text.trim() === u.trim())))
    const { found } = meant(u, mine, parseWhen(u, now, { bareHour: true }).time)
    if (!QUESTION.test(u.trim()) && CHANGE.test(normalize(asked))) {
      if (found.length === 1) return change(asked, mine, input, lang, found[0]) ?? which(found, now, lang)
    } else if (!QUESTION.test(u.trim()) && ((found.length && same(found)) || ALL.test(t))) return cancel(u, t, mine, input, lang)
  }
  if (last && CONFIRMED.test(last) && CORRECT.test(u.trim())) {
    const ids = new Set(mine.map((r) => r.id))
    const just = [...s.reminders].reverse().find((r) => ids.has(r.id)) // the one just set is the newest
    const r = just && change(u, mine, input, lang, just)
    if (r) return r
  }
  if (CANCEL.test(t)) return cancel(u, t, mine, input, lang)
  if (CHANGE.test(t)) return change(u, mine, input, lang) ?? (ai ? null : which(mine, now, lang))

  const asks = REMIND.test(t) && !NOT_NEW.test(t) && !(APPT.test(t) && !/\bremind me to (?!go|see|visit|meet|attend)/.test(t))
  if (!asks && LIST.test(t)) {
    if (!mine.length) return rep(lang, pick(lang, 'You have no reminders of your own. I remind you of your medicines and appointments anyway.', 'మీరు పెట్టిన రిమైండర్లు ఏవీ లేవు. మీ మందులు, అపాయింట్‌మెంట్లు నేను ఎలాగూ గుర్తు చేస్తాను.'))
    const items = mine.slice(0, 5).map((r) => oneLine(r, now, lang)).join('; ')
    return rep(lang, pick(lang, `You have ${mine.length} reminder${mine.length === 1 ? '' : 's'}: ${items}.`, `మీకు ${mine.length} రిమైండర్${mine.length === 1 ? '' : 'లు'} ఉన్నాయి: ${items}.`))
  }
  const before = asks ? [] : earlier(input)
  if (!asks && !before.length) return null

  let what = ''
  let alarm = false
  let day: string | undefined
  let when: Pick<Heard, 'ats' | 'every' | 'minutes'> = { ats: [] }
  let h!: Heard
  const turns = [...before.map((b, i) => ({ said: b.said, what: i > 0 && before[i - 1].askedWhat, first: i === 0 })), { said: u, what: !!before.at(-1)?.askedWhat, first: asks }]
  for (const turn of turns) {
    h = hear(turn.said, now, !turn.first && !turn.what, day)
    day = h.date ?? day // "tomorrow", said before the time was asked
    if (h.ats.length) when = { ats: h.ats, every: h.every ?? when.every, minutes: h.minutes }
    else if (h.every) when.every = h.every
    if (turn.first || turn.what) what = h.text || what
    alarm ||= h.alarm
  }
  if (!asks) {
    if (NO.test(t)) return rep(lang, pick(lang, "Okay, I won't set it.", 'సరే, పెట్టను.'))
    const answers = before.at(-1)!.askedWhat ? !!h.text && !/\?|^(?:what|when|where|who|why|how|do|does|did|is|are)\b/.test(t) : h.ats.length > 0 || h.passed
    if (!answers) return null // a new question: the other rules take it
  }
  if (h.several) return ai ? null : rep(lang, pick(lang, `One at a time, please. ${ASK_WHAT[0]}`, `ఒక్కొక్కటిగా చెప్పండి. ${ASK_WHAT[1]}`), [], true)

  const meds = medicinesMeant(what, s, now)
  if (meds) return rep(lang, alreadyReminded(meds, lang))
  if (!what && !alarm) return rep(lang, pick(lang, `Sure. ${ASK_WHAT[0]}`, `సరే. ${ASK_WHAT[1]}`), [], true)
  if (!when.ats.length) {
    const passed = h.passed ? pick(lang, 'That time has already passed. ', 'ఆ సమయం ఇప్పటికే అయిపోయింది. ') : pick(lang, 'Sure. ', 'సరే. ')
    return rep(lang, passed + pick(lang, ASK_WHEN[0], ASK_WHEN[1]), [], true)
  }
  const list: New[] = when.ats.slice(0, 4).map((at) => ({ text: what, at, ...(when.every ? { every: when.every } : {}), ...(alarm ? { alarm } : {}) }))
  const hourly = when.every === 1 && OFTEN.test(u) ? pick(lang, ' Every hour is the most often I can do.', ' గంటకు ఒకసారి కంటే తరచుగా చేయలేను.') : ''
  const once = h.monthly ? pick(lang, " I can't repeat it every month yet, so this is for one time.", ' ప్రతి నెలా మళ్ళీ చేయడం ఇంకా రాదు, ఇది ఒక్కసారికే.') : ''
  return rep(lang, reminderSet(list, now, lang, when.minutes) + hourly + once, list.map((reminder) => ({ type: 'reminder.add' as const, reminder })))
}
