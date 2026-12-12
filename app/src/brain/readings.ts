// Health readings spoken to Sara ("BP 190/120", "sugar 45", "fever 103", "oxygen 89", "షుగర్ 400").
// A number counts only when it sits right next to its keyword, so ages, prices, food amounts and tablet counts are ignored.
//
// AMBER thresholds (this needs a doctor today / call 112 if it gets worse). Sources, as AuraHealth used them:
// - Blood pressure: 180/120 or above is a hypertensive crisis (American Heart Association); below 90/60 is low.
// - Blood sugar: below 70 mg/dL is low, below 54 is serious (American Diabetes Association); 300 mg/dL or above is very high.
// - Temperature: 39.4 °C / 103 °F or above is a high fever that needs a doctor today; below 35 °C / 95 °F is too low (NHS).
// - Oxygen: 92 % or below needs urgent care (NHS home pulse-oximeter advice).
// - Pulse at rest: 130 or more, or 40 or less.
// No clinician has reviewed these thresholds yet.

export interface Readings {
  bp?: { sys: number; dia: number }
  bpWord?: 'high' | 'low' // "my BP is very high" with no number
  sugar?: number // mg/dL
  sugarWord?: 'high' | 'low'
  tempF?: number
  spo2?: number
  pulse?: number
}

// Words allowed between a keyword and its number: "sugar level is 62", "BP it showing 190/120", "షుగర్ 400 ఉంది".
const LINK = String.raw`(?:\s*(?:is|was|of|at|level|levels|reading|now|showing|shows|show|it|came|comes|to|about|around|checked|measured|today|my|the|undi|fasting|this morning|(?:after|before) (?:food|eating|breakfast|lunch|dinner|tiffin|meals?)|tinna tarvata|tinnaka|tinaka mundu|ఉంది|తిన్న తర్వాత|తిన్నాక|తినక ముందు|పరగడుపున|ఫాస్టింగ్(?:\s*లో)?|లెవెల్|లెవల్|ఇప్పుడు|ఈరోజు|:|=|-|,)\s*)*\s*`
const NOT_A_READING = /^\s*(?:years?|yrs?|days?|hours?|hrs?|weeks?|months?|mins?|minutes?|rupees|rs\b|tablets?|tabs?|pills?|capsules?|spoons?|teaspoons?|tsp|grams?|gm?s?\b|g\b|kg\b|kilos?|cubes?|ml\b|calories?|times\b|units?\b|%\s*(?:sugar|fat)|percent (?:sugar|fat)|ఏళ్|ఏండ్ల|సంవత్సర|రోజుల|వారాల|నెలల|రూపాయ|టాబ్లెట్|మాత్ర|స్పూన్|చెంచా|గ్రాము|కేజీ|కిలో|సార్లు)/i

function near(s: string, keywords: string): { value: number; rest: string } | null {
  const re = new RegExp(String.raw`(?:${keywords})${LINK}(\d{1,3}(?:\.\d+)?)(?![\d/])`, 'i')
  const m = re.exec(s)
  if (!m) return null
  const rest = s.slice(m.index + m[0].length)
  if (NOT_A_READING.test(rest)) return null
  return { value: Number(m[1]), rest }
}

const SUGAR = String.raw`\bsugar|\bglucose|\brbs\b|\bfbs\b|\bppbs\b|\bglucometer|షుగర్|చక్కెర|షుగరు`
const TEMP = String.raw`\btemp\b|\btemperature|\bfever|\bthermometer|\bjwaram|\bjvaram|జ్వరం|టెంపరేచర్|ఫీవర్`
const BP = String.raw`\bbp\b|\bblood pressure|\bpressure|బీపీ|బిపి|రక్తపోటు`
const SPO2 = String.raw`\boxygen|\bsaturation|\boximeter|ఆక్సిజన్`
const PULSE = String.raw`\bpulse(?: rate)?|\bheart ?rate|\bheart beat|\bheartbeat|పల్స్(?: ?రేట్)?|(?:హార్ట్|గుండె) ?రేట్`

// A blood pressure said in words: "one sixty by hundred", "నూట అరవై బై వంద". The recognizer does not always write digits.
const SAID: Record<string, number> = { one: 1, two: 2, ten: 10, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, five: 5, hundred: 100,
  నూట: 100, వంద: 100, పది: 10, ఇరవై: 20, ముప్పై: 30, నలభై: 40, యాభై: 50, అరవై: 60, డెబ్బై: 70, ఎనభై: 80, తొంభై: 90, ఐదు: 5 }
const SAID_RUN = `((?:(?:${Object.keys(SAID).join('|')}|and)\\s+){0,4}(?:${Object.keys(SAID).join('|')}))`
const SAID_BP = new RegExp(`(?<![\\wఀ-౿])${SAID_RUN}\\s+(?:by|over|బై)\\s+${SAID_RUN}(?![\\wఀ-౿])`)
const total = (words: string) => words.split(/\s+/).filter((x) => SAID[x]).reduce((n, x) => (SAID[x] === 100 ? (n || 1) * 100 : n > 0 && n < 10 ? n * 100 + SAID[x] : n + SAID[x]), 0)

/** A number as it is said, with the words that belong to it: "and my sugar is 160", "naa sugar 150 vachindi tinna tarvata". What is left is the rest of the sentence. */
export const READING = /(\b(and )?((my|naa?) )?(sugar|glucose|bp|blood pressure|pulse|heart rate|oxygen|spo2)\b|(నా )?(షుగర్|బీపీ|పల్స్|ఆక్సిజన్))[^.,]{0,30}?\d{2,3}( ?(by|over|\/|బై) ?\d{2,3})?( (vachindi|undi|వచ్చింది|ఉంది))?( (tinna tar\w+|tinnaka|తిన్న తర్వాత|తిన్నాక))?|\b(tinna tar\w+|tinnaka)(?= (naa? )?(sugar|bp)\b)|(తిన్న తర్వాత|తిన్నాక)(?= (నా )?(షుగర్|బీపీ))/g

/** Pull every reading out of normalized (lower-case) text. */
export function parseReadings(said: string): Readings {
  const t = said.replace(SAID_BP, (_, a: string, b: string) => `${total(a)}/${total(b)}`)
  const r: Readings = {}

  // Blood pressure: "190/120", "190 by 120", "190 over 120"; systolic alone only right after "BP".
  const bpPair = /(?<![\d/.])(\d{2,3})\s*(?:\/|\bover\b|\bby\b|బై|\bbai\b)\s*(\d{2,3})(?![\d/])/.exec(t)
  const bpNamed = new RegExp(BP, 'i').test(t)
  if (bpPair) {
    const sys = Number(bpPair[1])
    const dia = Number(bpPair[2])
    const plausible = sys >= 60 && sys <= 280 && dia >= 30 && dia <= 180 && dia < sys
    if (plausible && (bpNamed || (sys >= 90 && sys <= 250 && dia >= 50 && dia <= 150))) r.bp = { sys, dia }
  } else if (bpNamed) {
    const one = near(t, BP)
    if (one && one.value >= 60 && one.value <= 280 && !/^\s*(?:\/|by|over|బై)/.test(one.rest)) r.bp = { sys: one.value, dia: 0 }
  }
  // Words without a number count only when they say it is very high right now ("BP shot up"); "I have high BP" is a condition.
  if (!r.bp && bpNamed) {
    if (/(?:\bbp\b|blood pressure|బీపీ|బిపి)[^.?!]{0,25}(?:(?:very|too|really|so|extremely|dangerously) high|shot up|chala ekkuva|చాలా ఎక్కువ|బాగా పెరిగ|చాలా పెరిగ)/.test(t)) r.bpWord = 'high'
    else if (/(?:\bbp\b|blood pressure|బీపీ|బిపి)[^.?!]{0,25}(?:(?:very|too|really|so|extremely|dangerously) low|dropped|chala takkuva|padipoyindi|చాలా తక్కువ|పడిపోయ)/.test(t)) r.bpWord = 'low'
  }

  // Blood sugar in mg/dL (mmol/L converted). "2 spoons of sugar" is not a reading.
  const sg = near(t, SUGAR)
  if (sg) {
    const mmol = /^\s*mmol/i.test(sg.rest)
    const mg = mmol ? Math.round(sg.value * 18) : sg.value
    if (mg >= 20 && mg <= 700 && (mmol || sg.value >= 20)) r.sugar = mg
  } else {
    const mgdl = /(?<![\d.])(\d{2,3})\s*mg\s*\/?\s*dl\b/.exec(t)
    if (mgdl) r.sugar = Number(mgdl[1])
  }
  // "It dropped from 250 to 140" is 140 now. "Dropped to 80" stays with the word "dropped": it may still be falling.
  const to = r.sugar === undefined ? /(?:sugar|glucose|షుగర్)[^.?!]{0,30}\bto (\d{2,3})\b(?! *(?:years|days|weeks|units|mg))/.exec(t) : null
  if (to && (Number(to[1]) < 70 || Number(to[1]) >= 100)) r.sugar = Number(to[1])
  if (r.sugar === undefined && new RegExp(SUGAR).test(t) && !/sugar[- ]?free|less sugar|no sugar|without sugar|sugar in (my )?(tea|coffee|milk)/.test(t)) {
    if (/(?:sugar|glucose|షుగర్)[^.?!]{0,20}(?:(?:very|too|really|so|extremely|dangerously) high|shot up|chala ekkuva|చాలా ఎక్కువ|బాగా పెరిగ|చాలా పెరిగ)/.test(t)) r.sugarWord = 'high'
    else if (/(?:sugar|glucose|షుగర్)[^.?!]{0,20}(?:very low|too low|\blow\b|dropped|down|takkuva|padipoyindi|తక్కువ|పడిపోయ)|\blow (?:blood )?sugar\b|\bhypo\b/.test(t)) r.sugarWord = 'low'
  }

  // Temperature: Celsius between 34 and 43 unless marked F; Fahrenheit 93-110.
  const tp = near(t, TEMP) ?? (() => {
    const m = /(?<![\d.])(\d{2,3}(?:\.\d)?)\s*(?:°|degrees?|deg)\s*(f|c|fahrenheit|celsius)?\b/.exec(t)
    return m ? { value: Number(m[1]), rest: m[2] ?? '' } : null
  })()
  if (tp) {
    const unitM = /^\s*(?:°|deg(?:rees?)?)?\s*(celsius|fahrenheit|c|f)\b/i.exec(tp.rest)
    const unit = unitM ? unitM[1][0].toLowerCase() : undefined
    const v = tp.value
    if ((unit === 'c' || (!unit && v >= 34 && v <= 43)) && v >= 30 && v <= 45) r.tempF = Math.round((v * 9 / 5 + 32) * 10) / 10
    else if ((unit === 'f' || (!unit && v >= 93 && v <= 110)) && v >= 86 && v <= 113) r.tempF = v
  }

  const ox = near(t, SPO2)
  if (ox && ox.value >= 50 && ox.value <= 100) r.spo2 = ox.value

  const pl = near(t, PULSE)
  if (pl && pl.value >= 20 && pl.value <= 250) r.pulse = pl.value

  return r
}

export type ReadingFlag = { key: 'bp_high' | 'bp_low' | 'sugar_low' | 'sugar_high' | 'fever_high' | 'temp_low' | 'spo2_low' | 'pulse_abnormal'; text: string }

/** Readings that cross an AMBER threshold, with the reading as spoken ("190/120"). */
export function abnormalReadings(r: Readings): ReadingFlag[] {
  const out: ReadingFlag[] = []
  if (r.bp) {
    const shown = r.bp.dia ? `${r.bp.sys}/${r.bp.dia}` : `${r.bp.sys}`
    if (r.bp.sys >= 180 || r.bp.dia >= 120) out.push({ key: 'bp_high', text: shown })
    else if (r.bp.sys < 90 || (r.bp.dia > 0 && r.bp.dia < 60)) out.push({ key: 'bp_low', text: shown })
  } else if (r.bpWord) out.push({ key: r.bpWord === 'high' ? 'bp_high' : 'bp_low', text: '' })
  if (r.sugar !== undefined) {
    if (r.sugar < 70) out.push({ key: 'sugar_low', text: String(r.sugar) })
    else if (r.sugar >= 300) out.push({ key: 'sugar_high', text: String(r.sugar) })
  } else if (r.sugarWord) out.push({ key: r.sugarWord === 'high' ? 'sugar_high' : 'sugar_low', text: '' })
  if (r.tempF !== undefined) {
    if (r.tempF >= 103) out.push({ key: 'fever_high', text: `${r.tempF}°F` })
    else if (r.tempF < 95) out.push({ key: 'temp_low', text: `${r.tempF}°F` })
  }
  if (r.spo2 !== undefined && r.spo2 <= 92) out.push({ key: 'spo2_low', text: `${r.spo2}%` })
  if (r.pulse !== undefined && (r.pulse >= 130 || r.pulse <= 40)) out.push({ key: 'pulse_abnormal', text: String(r.pulse) })
  return out
}
