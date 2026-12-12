// Small date-time parser for spoken appointments, and natural spoken times for Sara's replies.
// English, Telugu script and romanized Telugu: "tomorrow at 10", "next Tuesday 4 pm", "on 12th December at 11 am",
// "రేపు ఉదయం 10 గంటలకు", "repu saayantram 5 ki". Dates use the phone's local clock (India for Sara's users).
import type { Lang } from '../core/types'
import { normalize, wordNumber } from './text'

export type DayPart = 'morning' | 'afternoon' | 'evening' | 'night'

export interface When {
  date?: string // YYYY-MM-DD
  time?: string // HH:MM
  part?: DayPart // "tomorrow morning" with no clock time
}

const pad = (n: number) => String(n).padStart(2, '0')

export function ymd(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function hm(d: Date): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number)
  return ymd(new Date(y, m - 1, d + n))
}

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

/** Days from `from` to `to` (both YYYY-MM-DD). */
export function daysBetween(from: string, to: string): number {
  const [y1, m1, d1] = from.split('-').map(Number)
  const [y2, m2, d2] = to.split('-').map(Number)
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000)
}

export const isYmd = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && validDate(s)
export const isHm = (s: unknown): s is string => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s)
export const isLocalIso = (s: unknown): s is string =>
  typeof s === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s) && isYmd(s.slice(0, 10)) && isHm(s.slice(11))

function validDate(s: string): boolean {
  const [y, m, d] = s.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d
}

// ---------------------------------------------------------------- words

const WEEKDAYS: [RegExp, number][] = [
  [/\bsunday\b|ఆదివారం|\b(aadivaram|adivaram|aadivaaram)\b/, 0],
  [/\bmonday\b|సోమవారం|\b(somavaram|somavaaram)\b/, 1],
  [/\btuesday\b|మంగళవారం|\b(mangalavaram|mangalavaaram)\b/, 2],
  [/\bwednesday\b|బుధవారం|\b(budhavaram|budavaram|budhavaaram)\b/, 3],
  [/\bthursday\b|గురువారం|\b(guruvaram|guruvaaram)\b/, 4],
  [/\bfriday\b|శుక్రవారం|\b(sukravaram|shukravaram|sukravaaram)\b/, 5],
  [/\bsaturday\b|శనివారం|\b(sanivaram|shanivaram|sanivaaram)\b/, 6],
]
const WEEKDAY_ANY = new RegExp(
  String.raw`(?:\b(?:next|this|coming|on|vacche|vache|vachhe|ee)\s+)*(?:${WEEKDAYS.map(([r]) => r.source).join('|')})(?:నాడు|న)?`,
)
const NEXT_WORD = /\b(next|coming|vacche|vache|vachhe)\b|వచ్చే/

const MONTHS: [string, number][] = [
  ['january|jan|జనవరి', 1], ['february|feb|ఫిబ్రవరి', 2], ['march|mar|మార్చి|మార్చ్', 3], ['april|apr|ఏప్రిల్', 4],
  ['may|మే', 5], ['june|jun|జూన్', 6], ['july|jul|జూలై|జులై', 7], ['august|aug|ఆగస్టు|ఆగస్ట్', 8],
  ['september|sept|sep|సెప్టెంబర్|సెప్టెంబరు', 9], ['october|oct|అక్టోబర్|అక్టోబరు', 10],
  ['november|nov|నవంబర్|నవంబరు', 11], ['december|dec|డిసెంబర్|డిసెంబరు', 12],
]
const MONTH_ALT = MONTHS.map(([w]) => w).join('|')
function monthNumber(word: string): number {
  for (const [w, n] of MONTHS) if (new RegExp(`^(?:${w})$`).test(word)) return n
  return 0
}

/** Not inside another number or word. */
const NB = String.raw`(?<![a-z0-9/.:ఀ-౿])`
const NUM_WORD = String.raw`\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|oka|okati|rendu|moodu|mudu|naalugu|nalugu|aidu|ayidu|aaru|aru|edu|enimidi|tommidi|padakondu|pannendu|padi|ఒకటి|ఒక|రెండు|మూడు|నాలుగు|ఐదు|అయిదు|ఆరు|ఏడు|ఎనిమిది|తొమ్మిది|పది|పదకొండు|పన్నెండు`
const EXTRA_NUM: Record<string, number> = { padakondu: 11, pannendu: 12 }
const num = (w: string): number | null => wordNumber(w) ?? EXTRA_NUM[w] ?? null

// ---------------------------------------------------------------- dates

interface DateHit {
  date: string
  start: number
  end: number
}

function nextWeekday(today: string, wd: number, allowToday: boolean): string {
  const [y, m, d] = today.split('-').map(Number)
  const cur = new Date(y, m - 1, d).getDay()
  let diff = (wd - cur + 7) % 7
  if (diff === 0 && !allowToday) diff = 7
  return addDays(today, diff)
}

/** A day and month with no year: this year, or next year once the day has passed. */
function dayMonth(today: string, day: number, month: number, year?: number): string | null {
  const y0 = Number(today.slice(0, 4))
  const make = (y: number) => `${y}-${pad(month)}-${pad(day)}`
  if (month < 1 || month > 12 || day < 1 || day > 31) return null
  if (year) return validDate(make(year)) ? make(year) : null
  let s = make(y0)
  if (validDate(s) && s < today) s = make(y0 + 1)
  return validDate(s) ? s : null
}

// "12th December", "12 dec 2026", "12వ డిసెంబర్"; "డిసెంబర్ 12న"; "12/12", "12-12-2026" (day first, as in India)
const DAY_MONTH = new RegExp(String.raw`(?<![\d/])(\d{1,2})(?:st|nd|rd|th|వ|వ\s*తేదీ|\s*తేదీ)?\s+(?:of\s+)?(${MONTH_ALT})(?![a-z])(?:\s*,?\s*(\d{4}))?`)
const MONTH_DAY = new RegExp(String.raw`(?<![a-z])(${MONTH_ALT})\s+(\d{1,2})(?:st|nd|rd|th|న|వ)?(?![\d:]|\.\d)(?:\s*,?\s*(\d{4}))?`)
const SLASHED = /(?<![\d:.])(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?(?![\d:])(?!\s*(?:days?|weeks?|months?|hours?|hrs?|mins?|minutes?|times|tablets?|glasses?|years?)\b)/ // "2-3 days" is a range

function findDate(t: string, today: string): DateHit | null {
  const hits: DateHit[] = []
  const add = (m: RegExpExecArray | null, date: string | null) => {
    if (m && date) hits.push({ date, start: m.index, end: m.index + m[0].length })
  }
  let m: RegExpExecArray | null

  m = /\b(the\s+)?day\s+after\s+(tomorrow|tmrw)\b|ఎల్లుండి|\bellundi\b/.exec(t)
  add(m, addDays(today, 2))
  if (!m) {
    m = /\b(tomorrow|tmrw|tommorow|tomorow|tommorrow)\b|(?<![ఀ-౿])రేపు|\b(repu|repo)\b/.exec(t)
    add(m, addDays(today, 1))
  }
  m = /\b(today|tonight)\b|ఈ\s?రోజు|ఇవాళ|ఇవ్వాళ|ఈ\s?రాత్రి|\b(ivvala|ivala|eeroju|eroju|ee roju|ee raatri)\b/.exec(t)
  add(m, today)

  // "in 3 days", "after a week", "రెండు రోజుల్లో", "rendu rojula tarvata"
  m = new RegExp(
    String.raw`\b(?:in|after)\s+(${NUM_WORD}|a|an)\s+(days?|weeks?)\b|${NB}(${NUM_WORD})\s*(రోజుల్లో|రోజుల తర్వాత|రోజుల తరువాత|వారాల్లో|\brojullo\b|\brojula tarvata\b)`,
  ).exec(t)
  if (m) {
    const w = m[1] ?? m[3]
    const n = /^an?$/.test(w) ? 1 : num(w)
    if (n) add(m, addDays(today, n * (/^(week|వారా)/.test(m[2] ?? m[4]) ? 7 : 1)))
  }

  m = WEEKDAY_ANY.exec(t)
  if (m) {
    const wd = WEEKDAYS.find(([r]) => r.test(m![0]))?.[1]
    if (wd !== undefined) {
      const explicitThis = /\b(this|ee)\b/.test(m[0])
      add(m, nextWeekday(today, wd, explicitThis && !NEXT_WORD.test(m[0])))
    }
  }

  m = DAY_MONTH.exec(t)
  if (m) add(m, dayMonth(today, Number(m[1]), monthNumber(m[2]), m[3] ? Number(m[3]) : undefined))
  else {
    m = MONTH_DAY.exec(t)
    if (m) add(m, dayMonth(today, Number(m[2]), monthNumber(m[1]), m[3] ? Number(m[3]) : undefined))
  }

  m = SLASHED.exec(t)
  if (m) {
    const y = m[3] ? Number(m[3].length === 2 ? `20${m[3]}` : m[3]) : undefined
    add(m, dayMonth(today, Number(m[1]), Number(m[2]), y))
  }

  // "on the 12th", "12వ తేదీ", "12 tariku": a day of this month (next month once it has passed)
  m = /(?:\bon\s+)?(?:\bthe\s+)?(?<![\d:.])(\d{1,2})(?:st|nd|rd|th)\b|(\d{1,2})\s*(?:వ\s*తేదీ|తేదీన|తేదీ)|\b(\d{1,2})\s*(?:tariku|tareeku|thedi|tedi|va tariku)\b/.exec(t)
  if (m) {
    const day = Number(m[1] ?? m[2] ?? m[3])
    const [y, mo] = today.split('-').map(Number)
    let s = dayMonth(today, day, mo, y)
    if (!s || s < today) s = dayMonth(today, day, mo === 12 ? 1 : mo + 1, mo === 12 ? y + 1 : y)
    add(m, s)
  }

  if (!hits.length) return null
  // The longest match wins ("12th december" over "12th"); then the earliest.
  hits.sort((a, b) => b.end - b.start - (a.end - a.start) || a.start - b.start)
  return hits[0]
}

// ---------------------------------------------------------------- a day gone by

const DAYS_AGO = new RegExp(String.raw`${NB}(?:(${NUM_WORD}|an?|couple of|few|some|many|several)\s*)?(days?|weeks?|రోజుల?|వారాల|వారం|\brojula?|\bvaa?rala|\bvaa?ram)\s*(?:ago|back|before|క్రితం|కిందట|కింద|ముందు|kritam|kritham|kindata|kinda|mundu)`)
const BEFORE_DAYS = new RegExp(String.raw`\bbefore\s+(${NUM_WORD}|an?|few|some)\s+(days?|weeks?)\b`) // Indian English for "2 days ago"
const ON_THE_NTH = /\bon\s+(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)\b(?!\s+(?:day|week|month|dose|tablet|time|floor)\b)|(\d{1,2})\s*(?:వ\s*తేదీ|తేదీ)|\b(\d{1,2})\s*(?:tariku|tareeku|thedi|tedi|va tariku)\b/
const LAST = String.raw`\blast\s+|(?:పోయిన|గత|కిందటి)\s*|\b(?:poyina|gata|kindati)\s+`
// No single day: "last week", "the other day"; and "yesterday's tablet", which may have been taken today.
const VAGUE = /\blast (?:week|month|year)\b|\bweekend\b|\bthe other day\b|\b(?:yesterday|night)'?s\b|(?:పోయిన|గత|కిందటి) (?:వారం|నెల)|(?:నిన్న|మొన్న)టి|\b(?:poyina|gata|kindati) (?:vaa?ram|nela)\b|\b(?:ninnati|monnati)\b/
// A date in words, that no rule above could read: "on the seventh", "fifth of December", "ఏడవ తేదీన".
const WORDS_DATE = /\bon (?:the )?(?:first|second|third|(?:four|fif|six|seven|eigh|nin|ten|eleven|twelf|\w+teen|twentie|thirtie)th|twenty|thirty)\b(?! (?:day|week|month|dose|tablet|time|floor)\b)|\b(?:january|february|april|june|july|august|september|october|november|december|tedi|thedi|tariku|tareeku)\b|తేదీ|జనవరి|ఫిబ్రవరి|ఏప్రిల్|ఆగస్ట|సెప్టెంబ|అక్టోబ|నవంబ|డిసెంబ/
// Beside a day these make it two days, or more: "yesterday and again today", "since Monday", "every Monday".
const MORE_DAYS = /\b(?:today|tonight|now|this (?:morning|afternoon|evening|night)|since|until|till|every|each|next|coming|ivvala|ivala|ee ?roju|eroju|ippudu|nunchi|nundi|prati|vacche|vachhe)\b|\bjust (?:took|had)\b|ఈ ?రోజు|ఇవాళ|ఇవ్వాళ|ఈ ?(?:ఉదయం|పొద్దున|రాత్రి)|ఇప్పుడ|నుంచి|నుండి|ప్రతి|వచ్చే/

/** The day gone by that a sentence names (YYYY-MM-DD), 'unclear' (two days, "since Monday", a day still to come), or null: no day named, or only today. */
export function dayGone(u: string, now: Date): string | null {
  const today = ymd(now)
  const days = new Set<string>()
  let t = normalize(u).replace(/\b(?:yesterdy|yest[aeu]r?day|ystrday|yest)\b/g, 'yesterday')
  const look = (re: RegExp, date: (m: RegExpExecArray) => string | null) => {
    const m = re.exec(t)
    const d = m && date(m)
    if (d) { days.add(d); t = t.replace(m[0], ' ') }
  }
  // With no year: the last time that date was, up to half a year back. Later than today: not a day gone by.
  const past = (day: string, month: string | number, year?: string) => {
    const y = Number(today.slice(0, 4))
    const on = (n: number) => `${n}-${pad(Number(month))}-${pad(Number(day))}`
    const all = (year ? [Number(year.length === 2 ? `20${year}` : year)] : [y, y - 1]).map(on).filter(validDate)
    return all.length ? all.find((d) => d <= today && (year || daysBetween(d, today) < 183)) ?? 'unclear' : null
  }
  look(/\bday before yesterday\b|మొన్న(?![ా-్]|టి)|\bmonna\b/, () => addDays(today, -2))
  look(/\byesterday\b(?!'?s\b)|\blast (?:night|evening)\b(?!'?s\b)|నిన్న(?![ా-్]|టి)|\bninna\b/, () => addDays(today, -1)) // నిన్ను is "you"
  const ago = (m: RegExpExecArray) => {
    const n = m[1] ? (m[1] === 'couple of' ? 2 : num(m[1])) : /^(వారం|vaa?ram)$/.test(m[2]) ? 1 : null
    return n ? addDays(today, -n * (/^(week|వార|vaa?r)/.test(m[2]) ? 7 : 1)) : 'unclear'
  }
  look(DAYS_AGO, ago)
  look(BEFORE_DAYS, ago)
  for (const [re, wd] of WEEKDAYS) {
    look(new RegExp(`(${LAST})?(?:${re.source})`), (m) => {
      const n = (now.getDay() - wd + 7) % 7
      return n || m[1] ? addDays(today, -(n || 7)) : MORE_DAYS.test(t) ? null : 'unclear' // "on Tuesday", said on a Tuesday
    })
  }
  look(DAY_MONTH, (m) => past(m[1], monthNumber(m[2]), m[3]))
  look(MONTH_DAY, (m) => past(m[2], monthNumber(m[1]), m[3]))
  look(SLASHED, (m) => (/^[13]\/[24]$/.test(m[0]) ? null : past(m[1], m[2], m[3]))) // 1/2, 1/4, 3/4: half a tablet
  look(ON_THE_NTH, (m) => {
    const d = m[1] ?? m[2] ?? m[3]
    const [y, mo] = today.split('-').map(Number)
    return Number(d) <= Number(today.slice(8)) ? past(d, mo, String(y)) : past(d, mo === 1 ? 12 : mo - 1, String(mo === 1 ? y - 1 : y))
  })
  if (VAGUE.test(t) || WORDS_DATE.test(t)) days.add('unclear')
  days.delete(today)
  if (!days.size) return null
  return days.size > 1 || MORE_DAYS.test(t) ? 'unclear' : [...days][0]
}

// ---------------------------------------------------------------- times

const PARTS: [RegExp, DayPart][] = [
  [/\b(morning)\b|ఉదయం|ఉదయాన్నే|పొద్దున్న|పొద్దున|\b(udayam|podduna|poddunna|pottuna)\b/, 'morning'],
  [/\b(afternoon|noon|midday)\b|మధ్యాహ్నం|\b(madhyahnam|madhyanam|madhyaanam|madhyanaam)\b/, 'afternoon'],
  [/\b(evening)\b|సాయంత్రం|సాయంకాలం|\b(saayantram|sayantram|saayankalam|sayankalam|sayantharam)\b/, 'evening'],
  [/\b(night|tonight)\b|రాత్రి|\b(raatri|rathri|ratri|raathri)\b/, 'night'],
]

function partOf(text: string): DayPart | undefined {
  if (/\bp\.?m\.?\b/.test(text)) return undefined // handled with the hour
  const t = text.replace(/\bgood (morning|afternoon|evening|night)\b|శుభోదయం|శుభ రాత్రి/g, ' ') // greetings are not times
  for (const [re, p] of PARTS) if (re.test(t)) return p
  return undefined
}

/** Hour + minutes + what we know about am/pm → "HH:MM". Bare hours 1-6 are afternoon, 7-11 morning (clinic hours). */
function resolve(h: number, mi: number, ampm: 'am' | 'pm' | undefined, part: DayPart | undefined): string | null {
  if (!Number.isInteger(h) || h < 0 || h > 23 || mi < 0 || mi > 59) return null
  let H = h
  if (h <= 12) {
    if (ampm === 'am') H = h % 12
    else if (ampm === 'pm') H = (h % 12) + 12
    else if (part === 'morning') H = h === 12 ? 12 : h
    else if (part === 'afternoon') H = h < 12 ? h + 12 : 12
    else if (part === 'evening') H = h < 12 ? h + 12 : 12
    else if (part === 'night') H = h === 12 ? 0 : h >= 6 ? h + 12 : h
    else H = h >= 1 && h <= 6 ? h + 12 : h
  }
  return `${pad(H)}:${pad(mi)}`
}

function findTime(t: string, bareHour: boolean, partHint?: DayPart): { time?: string; part?: DayPart } {
  const part = partOf(t) ?? partHint
  const ap = (s?: string): 'am' | 'pm' | undefined => (!s ? undefined : /^a/.test(s) ? 'am' : 'pm')
  let m: RegExpExecArray | null

  if (/\b(noon|midday)\b|మధ్యాహ్నం\s*12|\b12\s*noon\b/.test(t) && !/\d{1,2}[:.]\d{2}/.test(t)) return { time: '12:00', part: 'afternoon' }
  if (/\bmidnight\b|అర్ధరాత్రి/.test(t)) return { time: '00:00', part: 'night' }

  // "half past 4", "quarter past 10", "quarter to 5"
  m = new RegExp(String.raw`\b(half|quarter)\s+(past|to)\s+(${NUM_WORD})\b`).exec(t)
  if (m) {
    const h = num(m[3])
    if (h !== null) {
      // Place the hour first ("quarter to 1" is 12:45, not 00:45), then move the minutes.
      const base = resolve(h, 0, undefined, part)
      if (base) {
        const total = (toMinutes(base) + (m[1] === 'half' ? 30 : m[2] === 'past' ? 15 : -15) + 1440) % 1440
        return { time: `${pad(Math.floor(total / 60))}:${pad(total % 60)}`, part }
      }
    }
  }
  // Telugu "పదిన్నర" / "padinnara" = 10:30
  m = /(?<![ఀ-౿])(\S+?)న్నర|\b([a-z]+?)nnara\b/.exec(t)
  if (m) {
    const h = num(m[1] ?? m[2])
    if (h !== null) return { time: resolve(h, 30, undefined, part) ?? undefined, part }
  }

  // "10:30", "4.15 pm"
  m = /(?<![\d/])(\d{1,2})[:.](\d{2})(?!\d)\s*(a\.?m\b\.?|p\.?m\b\.?)?/.exec(t)
  if (m) return { time: resolve(Number(m[1]), Number(m[2]), ap(m[3]), part) ?? undefined, part }

  // "4 pm", "ten am", "10 o'clock", "10 గంటలకు", "10 gantalaku", "5 ki"
  m = new RegExp(
    String.raw`${NB}(${NUM_WORD})\s*(a\.?m\b\.?|p\.?m\b\.?|o'?\s?clock|baje|గంటలకు|గంటలకి|గంటకు|గంటకి|గంటల|\bgantalaku\b|\bgantalaki\b|\bgantaku\b|\bgantaki\b|\bgantala\b)`,
  ).exec(t)
  if (m) {
    const h = num(m[1])
    const a = /^[ap]/.test(m[2]) ? ap(m[2]) : undefined
    if (h !== null) return { time: resolve(h, 0, a, part) ?? undefined, part }
  }

  // "at 10", "at ten thirty"
  m = new RegExp(String.raw`\b(?:at|by|around|@)\s+(${NUM_WORD})(?:\s+(thirty|fifteen|forty five|forty-five))?\b(?!\s*(?:days?|weeks?|months?|years?|tablets?|glasses?|%))`).exec(t)
  if (m) {
    const h = num(m[1])
    const mi = m[2] ? (m[2] === 'thirty' ? 30 : m[2] === 'fifteen' ? 15 : 45) : 0
    if (h !== null) return { time: resolve(h, mi, undefined, part) ?? undefined, part }
  }

  // "morning 10", "10 in the morning", "సాయంత్రం 5", "saayantram 5 ki"
  if (part) {
    const pw = PARTS.find(([, p]) => p === part)![0].source.replace(/\((?!\?)/g, '(?:')
    m = new RegExp(String.raw`(?:${pw})\s*(?:at\s+)?(${NUM_WORD})(?![\d:a-z])|${NB}(${NUM_WORD})\s+(?:in\s+the\s+|at\s+)?(?:${pw})`).exec(t)
    if (m) {
      const h = num(m[1] ?? m[2])
      if (h !== null) return { time: resolve(h, 0, undefined, part) ?? undefined, part }
    }
  }
  // "5 ki" / "5 కి" only right after a date word or alone in a follow-up answer
  m = new RegExp(String.raw`${NB}(${NUM_WORD})\s*(?:\bki\b|\bku\b|కి|కు)(?![ఀ-౿])`).exec(t)
  if (m) {
    const h = num(m[1])
    if (h !== null && h >= 1 && h <= 12) return { time: resolve(h, 0, undefined, part) ?? undefined, part }
  }
  if (bareHour) {
    m = new RegExp(String.raw`${NB}(${NUM_WORD})(?![\d:/.a-z])`).exec(t)
    if (m) {
      const h = num(m[1])
      if (h !== null && h >= 0 && h <= 23) return { time: resolve(h, 0, undefined, part) ?? undefined, part }
    }
  }
  return { part }
}

/**
 * Pull a date and a time out of spoken text. `bareHour` accepts a lone number as the hour (an answer to "What time?").
 * `part` is a morning/evening already said in an earlier turn.
 */
export function parseWhen(text: string, now: Date, opts: { bareHour?: boolean; part?: DayPart } = {}): When {
  const t = normalize(text)
  const today = ymd(now)
  const d = findDate(t, today)
  const rest = d ? `${t.slice(0, d.start)} ${t.slice(d.end)}` : t
  const tm = findTime(rest.replace(/\s+/g, ' '), !!opts.bareHour, partOf(t) ?? opts.part)
  const out: When = {}
  if (d) out.date = d.date
  if (tm.time) out.time = tm.time
  if (tm.part ?? (/\btonight\b|ఈ\s?రాత్రి|\bee raatri\b/.test(t) ? 'night' : undefined)) out.part = tm.part ?? 'night'
  return out
}

// ---------------------------------------------------------------- speaking

/** "08:00" → "8 in the morning" / "ఉదయం 8 గంటలకు"; "14:30" → "2:30 in the afternoon". */
export function spokenTime(hhmm: string, lang: Lang): string {
  if (!isHm(hhmm)) return hhmm
  const [H, M] = hhmm.split(':').map(Number)
  const h12 = H % 12 === 0 ? 12 : H % 12
  const clock = M ? `${h12}:${pad(M)}` : `${h12}`
  if (lang === 'te') {
    const part = H >= 4 && H < 12 ? 'ఉదయం' : H < 16 && H >= 12 ? 'మధ్యాహ్నం' : H >= 16 && H < 19 ? 'సాయంత్రం' : 'రాత్రి'
    return M ? `${part} ${clock}కి` : `${part} ${clock} గంటలకు`
  }
  if (H === 12 && M === 0) return '12 noon'
  if (H === 0 && M === 0) return 'midnight'
  const part = H >= 4 && H < 12 ? 'in the morning' : H >= 12 && H < 16 ? 'in the afternoon' : H >= 16 && H < 19 ? 'in the evening' : 'at night'
  return `${clock} ${part}`
}

export const EN_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
export const TE_DAYS = ['ఆదివారం', 'సోమవారం', 'మంగళవారం', 'బుధవారం', 'గురువారం', 'శుక్రవారం', 'శనివారం']
const EN_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const TE_MONTHS = ['జనవరి', 'ఫిబ్రవరి', 'మార్చి', 'ఏప్రిల్', 'మే', 'జూన్', 'జూలై', 'ఆగస్టు', 'సెప్టెంబర్', 'అక్టోబర్', 'నవంబర్', 'డిసెంబర్']

/** "today", "tomorrow", "on Tuesday", "on 12 December" (Telugu: "ఈరోజు", "రేపు", "మంగళవారం", "డిసెంబర్ 12న"). */
export function spokenDate(date: string, now: Date, lang: Lang): string {
  if (!isYmd(date)) return date
  const diff = daysBetween(ymd(now), date)
  const [y, m, d] = date.split('-').map(Number)
  const wd = new Date(y, m - 1, d).getDay()
  if (lang === 'te') {
    if (diff === 0) return 'ఈరోజు'
    if (diff === 1) return 'రేపు'
    if (diff === 2) return 'ఎల్లుండి'
    if (diff === -1) return 'నిన్న'
    if (diff > 2 && diff < 7) return TE_DAYS[wd]
    return `${TE_MONTHS[m - 1]} ${d}న${y !== now.getFullYear() ? ` ${y}` : ''}`
  }
  if (diff === 0) return 'today'
  if (diff === 1) return 'tomorrow'
  if (diff === 2) return 'the day after tomorrow'
  if (diff === -1) return 'yesterday'
  if (diff > 2 && diff < 7) return `on ${EN_DAYS[wd]}`
  return `on ${d} ${EN_MONTHS[m - 1]}${y !== now.getFullYear() ? ` ${y}` : ''}`
}

/** Spoken date and time of an appointment's "YYYY-MM-DDTHH:MM". */
export function spokenAt(at: string, now: Date, lang: Lang): string {
  const date = at.slice(0, 10)
  const time = at.slice(11, 16)
  return lang === 'te' ? `${spokenDate(date, now, lang)} ${spokenTime(time, lang)}` : `${spokenDate(date, now, lang)} at ${spokenTime(time, lang)}`
}

/** Today's date and time in India, for the AI's context: "Monday, 7 December 2026, 9:05 am". */
export function indiaNow(now: Date): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit',
    }).format(now)
  } catch {
    return `${ymd(now)} ${hm(now)}`
  }
}
