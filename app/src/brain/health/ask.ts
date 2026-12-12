// One question at a time, like a doctor: side, exact place, since when, how strong, does it get in the way. The answer comes first
// (it holds the warning signs), then the questions, then one line on what to do. What was already said is never asked again.
// Here: which question belongs to which topic, how an answer is understood, and the last line. Who asks and when: openTalk and goOn in index.ts.
import type { Lang } from '../../core/types'
import { normalize, pick, wordNumber } from '../text'
import type { Topic } from './topic'

export type Ask = 'side' | 'place' | 'since' | 'strong' | 'stops'
/** Exact strings: the next turn finds them in Sara's last line. */
export const ASKS: Record<Ask, [string, string]> = {
  side: ['Is it on the left, on the right, or on both sides?', 'ఎడమ వైపా, కుడి వైపా, రెండు వైపులా?'],
  place: ['Where exactly does it hurt?', 'సరిగ్గా ఎక్కడ అనిపిస్తోంది?'],
  since: ['How long has this been going on?', 'ఇది ఎన్ని రోజుల నుంచి ఉంది?'],
  strong: ['From zero to ten, how strong is the pain?', 'నొప్పి సున్నా నుంచి పది వరకు ఎంత ఉంది?'],
  stops: ['Does it get in the way of walking, sleeping or work?', 'దీని వల్ల నడవడానికి, నిద్రకి లేదా పనికి ఇబ్బంది అవుతోందా?'],
}

const ids = (s: string) => new Set(s.split(' '))
const SIDE = ids('ear-pain knee-joint-pain elbow-arm-pain wrist-hand-pain finger-pain hip-pain buttock-thigh-pain groin-pain-hernia shin-pain calf-pain heel-foot-pain toe-pain leg-cramps face-jaw-pain neck-shoulder-pain numbness-tingling swelling-feet rib-breathing-pain')
const PLACE = ids('headache back-pain stomach-pain')
const PAIN = ids('headache migraine body-pain back-pain neck-shoulder-pain knee-joint-pain leg-cramps sprain-injury stomach-pain toothache ear-pain uric-acid-gout period-pain face-jaw-pain scalp-pain rib-breathing-pain tailbone-pain elbow-arm-pain wrist-hand-pain finger-pain hip-pain buttock-thigh-pain groin-pain-hernia shin-pain calf-pain heel-foot-pain toe-pain walking-stairs-pain widespread-pain pain-and-sleep pain-and-food pain-after-infection pelvic-pain ovulation-pain')
const STOPS = ids('tiredness-weakness dizziness tremor stress-anxiety low-mood cough-long morning-stiffness numbness-tingling heavy-legs-veins')
export const isPain = (t: Topic) => PAIN.has(t.id)
/** Her next question, or null when she knows enough. `asked`: what she asked before, never a second time.
 *  None for what needs no waiting time (days 0: facts, or "go now"). Weak pain, or pain that needs a doctor today anyway: no last question. */
export function nextAsk(t: Topic, f: Facts, asked: Ask[] = []): Ask | null {
  if (!t.days) return null
  const fits: Record<Ask, boolean> = {
    side: SIDE.has(t.id), place: PLACE.has(t.id), since: true, strong: PAIN.has(t.id),
    stops: STOPS.has(t.id) || (PAIN.has(t.id) && (f.strong === undefined || (f.strong > 3 && f.strong < 9))),
  }
  return (['side', 'place', 'since', 'strong', 'stops'] as const).find((a) => fits[a] && f[a] === undefined && !asked.includes(a)) ?? null
}

// ---------------------------------------------------------------- what was said

const UNIT_DAYS: [RegExp, number][] = [
  [/^(hours?|hrs?|ganta|gantalu|gantala)$|^గంట/, 0], [/^(days?|roju|rojulu|rojula|rojuluga|rojulaga)$|^రోజు/, 1],
  [/^(weeks?|vaaram|varam|vaaralu|varalu|vaarala|varala)$|^వార/, 7], [/^(months?|nela|nelalu|nelala|nelaluga)$|^నెల(?!సరి)/, 30],
  [/^(years?|yrs?|samvatsaram|samvatsaralu|ellu|yellu|yendlu)$|^(ఏళ్ళ|ఏళ్ల|సంవత్సర|ఏడాది)/, 365],
]

const MORE_NUMBERS: Record<string, number> = { fifteen: 15, twenty: 20, thirty: 30, padihenu: 15, iravai: 20, muppai: 30, పదిహేను: 15, ఇరవై: 20, ముప్పై: 30 }
const WEEKDAYS = [/\bsunday|\baadivaaram|\badivaram|ఆదివారం/, /\bmonday|\bsomavaaram|\bsomavaram|సోమవారం/, /\btuesday|\bmangalavaa?ram|మంగళవారం/, /\bwednesday|\bbudhavaa?ram|బుధవారం/,
  /\bthursday|\bguruvaa?ram|గురువారం/, /\bfriday|\bshukravaa?ram|శుక్రవారం/, /\bsaturday|\bshanivaa?ram|శనివారం/]

/** "three days", "since yesterday", "since Sunday", "oka vaaram", "రెండు నెలలు" → days. Null: no time was said. */
export function daysSaid(text: string, now = new Date()): number | null {
  const t = normalize(text)
  const words = t.split(/[\s,.-]+/)
  for (let i = 0; i < words.length; i++) {
    const unit = UNIT_DAYS.find(([re]) => re.test(words[i]))
    if (!unit) continue
    const n = i > 0 ? wordNumber(words[i - 1]) ?? MORE_NUMBERS[words[i - 1]] ?? null : null
    if (n !== null) return Math.round(n * unit[1])
    if (/^(few|some|konni|కొన్ని)$/.test(words[i - 1] ?? '')) return 3 * unit[1]
    if (/^(many|several|chala|chaala|చాలా)$/.test(words[i - 1] ?? '')) return 10 * unit[1]
    if (unit[1] > 1) return unit[1] // "since last week", "నెల నుంచి"
  }
  const weekday = WEEKDAYS.findIndex((re) => re.test(t))
  if (weekday >= 0) return (now.getDay() - weekday + 7) % 7 || 7
  if (/\b(day before yesterday|monna\w*)\b|మొన్న/.test(t)) return 2
  if (/\b(yesterday|last night|ninna\w*)\b|నిన్న/.test(t)) return 1
  if (/\b(today|morning|afternoon|evening|just now|now only|just started|ee roju|ivvala|ippude|poddun\w*|udayam|madhyahnam|sayantram)\b|ఈరోజు|ఇవ్వాళ|ఇవాళ|ఇప్పుడే|ఉదయం|పొద్దున|మధ్యాహ్నం|సాయంత్రం/.test(t)) return 0
  if (/\b(long time|very long|always|chala rojulu)\b|చాలా రోజుల|ఎప్పటి నుంచో/.test(t)) return 30
  return null
}

export function span(days: number, lang: Lang): string {
  if (days >= 60) return pick(lang, `${Math.round(days / 30)} months`, `${Math.round(days / 30)} నెలలు`)
  if (days === 30) return pick(lang, 'a month', 'నెల రోజులు')
  if (days >= 14 && days % 7 === 0) return pick(lang, `${days / 7} weeks`, `${days / 7} వారాలు`)
  return pick(lang, days === 1 ? '1 day' : `${days} days`, days === 1 ? '1 రోజు' : `${days} రోజులు`)
}

/** `number`: the pain was said as a number, so it may be said back. */
export interface Facts { side?: 'left' | 'right' | 'both'; place?: true; since?: number; strong?: number; number?: boolean; stops?: boolean }

const LEFT = /\bleft\b(?! (over|out|for|the|my|him|her)\b)|\bedama|ఎడమ/
const RIGHT = /(?<!\b(all|is|that's|am) )\bright\b(?! (now|away|after|from|before)\b)|\bkudi(?![nr])|కుడి/
const BOTH = /\bboth\b|\b(knees|ears|legs|feet|hands|arms|eyes|shoulders|heels|calves|elbows|wrists|hips|shins)\b|\brendu (vaip|pakka|kaa?l|che|mok|bhuj)|రెండు (వైపు|పక్క|కాళ్|చేతు|కళ్|చెవు|మో|భుజ)|రెండూ|మోకాళ్|కాళ్ళు|చేతులు|\b(mo?kaallu|kaallu|chetulu)\b/
const PLACE_WORD = /\b(sides?|left|right|upper|lower|middle|centre|center|top|bottom|front|back|around|behind|near|all over|whole|entire|everywhere|inside|outside|below|above|under|between|forehead|temples?|head|eyes?|ears?|neck|navel|belly|tummy|stomach|chest|ribs?|waist|hips?|thighs?|knees?|calf|calves|shins?|ankles?|foot|feet|heels?|toes?|shoulders?|elbows?|wrists?|palms?|hands?|fingers?|arms?|legs?|face|cheeks?|nose|lips?|scalp|skin|armpits?|groin|buttocks?|spine)\b|వైపు|పైన|పై భాగ|కింద|మధ్య|వెనక|వెనుక|ముందు|చుట్టూ|అంతా|మొత్తం|దగ్గర|లోపల|నుదు|కణత|బొడ్డు|కడుపు|పొట్ట|నడుము|తొడ|మోకా|పిక్క|పాద|మడమ|చీలమండ|భుజ|మోచె|చేతి|చేతు|చెయ్|వేలు|వేళ్|కాలి|కాళ్|కాలు|మెడ|ముఖ|చంక|తల|కంటి|కళ్|చెవి|గజ్జ|గుండె|ఛాతీ|ఛాతి|రొమ్ము|వీపు|వెన్ను|పన్ను|పళ్|ఒళ్|అన్ని|\b(vaipu|paina|kinda|madhya\w*|vena\w*|mundu|chuttu|antha|anta|motham|mottam|daggara|lopala|nudu\w*|boddu|kadupu|potta|nadumu|thoda|toda|mokaa?l\w*|pikka\w*|paad\w*|madama|bhuj\w*|moche\w*|chey\w*|cheth?i\w*|velu|vellu|kaa?lu|kaali|meda|mukham|chanka\w*|tala|thala|kallu|kanti|chevi|gajj\w*|gunde\w*|chaa?th?i\w*|rommu\w*|veepu\w*|vennu\w*|pannu|pallu|ollu|vollu|anni|chest|back)\b/
const CANT = /\b(can'?t|cannot|can not|unable to|not able to|difficult to|hard to)\s+(even\s+|really\s+)?(sleep|walk|work|stand|climb|bend|move)\b|నడవలేక|నిద్ర (పట్ట|రా)|పని చేయలేక|\b(nadavaleka\w*|nidra (patt|raad|raav|rava)\w*|pani ch[ae]yaleka\w*)/
export const YES = /^\W*(yes|yeah|yep|ya|yup|ok(ay)?|correct|right|the first( one)?|first( one)?|avunu|aunu|avnu|ha+|haan|modatidi|modatide)\b|^(అవును|అవునండి|ఔను|హా|ఆ|మొదటిది|మొదటిదే)(?![ఀ-౿])/
export const NO = /^\W*(no|nope|neither|none|not that|kaadu|kadu|kaadhu|rendu kaadu)\b|^(కాదు|కాదండి|లేదు|రెండూ కాదు|ఏదీ కాదు)/
const LITTLE = /\b(a little|little|slight\w*|mild\w*|bit|low|less|small|konchem|koncham|takkuva|thakkuva)\b|కొంచెం|కొద్దిగా|తక్కువ/
const SOME = /\b(medium|moderate|middle|average|so so|okay|ok|normal|bearable|paravaa?ledu|parvaledu|madhyastham\w*)\b|మధ్యస్థ|పర్వాలేదు|ఓ మోస్తరు/
const MUCH = /\b(severe|strong|very|bad|badly|worst|terrible|unbearable|a lot|too much|high|heavy|extreme\w*|ekkuva|chaa?la|baaga|baga|teevram\w*|theevram\w*|bharinch\w*)\b|ఎక్కువ|చాలా|బాగా|తీవ్ర|భరించ/

/** Not "for many days": చాలా రోజులుగా. */
const VERY = /\b(severe|terrible|unbearable|horrible|very bad|very strong|really bad|a lot|too much|viparee?tam\w*|teevram\w*|bharinch\w*)\b|\b(chaa?la|baa?ga) (ekkuva|noppi|noppu)|విపరీత|తీవ్ర|భరించ|(చాలా|బాగా) (ఎక్కువ|నొప్పి)/

/** "On one side", "both my two legs", "ఒక పక్క": a number that counts things is no strength. */
const COUNTED = /\b(one|two|three|four|five|oka|rendu|moodu) (of|side|sides|leg|legs|hand|hands|arm|arms|knee|knees|eye|eyes|ear|ears|foot|finger|fingers|toe|toes|place|places|spot|times?|pakka\w*|vaipu\w*|kaalu|cheyyi|chota\w*)\b|(ఒక|రెండు|మూడు) (పక్క|వైపు|కాలు|కాళ్|చెయ్యి|చేతు|కన్ను|కళ్|చోట|చెవి|వేలు|వేళ్)\S*/g

function painSaid(t: string, asked: boolean): { strong: number; number: boolean } | null {
  const rated = /(\S+)\s*(?:out of|\/|by)\s*(?:10|ten)\b|(?:పదికి|\bpadiki)\s+(\S+)/.exec(t)
  const n = rated && wordNumber(rated[1] ?? rated[2])
  if (typeof n === 'number' && n <= 10) return { strong: n, number: true }
  if (!asked) return VERY.test(t) ? { strong: 8, number: false } : null
  // "Two days" is no strength, "a little" is not one.
  const said = daysSaid(t) !== null ? [] : t.replace(COUNTED, ' ').split(/[\s,.-]+/).filter((w) => !/^(an?|half)$/.test(w)).map((w) => (/^(zero|sunna|సున్నా)$/.test(w) ? 0 : wordNumber(w.replace(/(కి|లో|వరకు)$/, '')))).filter((x) => x !== null && x <= 10) as number[]
  if (said.length) return { strong: Math.max(...said), number: true }
  const strong = LITTLE.test(t) ? 2 : /\b(worst|unbearable)\b|భరించ|\bbharinch/.test(t) ? 10 : MUCH.test(t) ? 8 : SOME.test(t) ? 5 : null
  return strong === null ? null : { strong, number: false }
}

/** "My 3 year old", "6 months pregnant", "3 సంవత్సరాల పాప": how old, not how long. */
const AGE = /\S+[\s-]+(years?|yrs?|months?|weeks?|days?)[\s-]+(old|pregnant|baby|boy|girl|son|daughter|child)\b|\S+ (సంవత్సరాల|ఏళ్ళ|ఏళ్ల|నెలల|వారాల|రోజుల) (వయ|పాప|బాబు|పిల్ల|అమ్మాయి|అబ్బాయి|కొడుకు|కూతురు|గర్భ|బిడ్డ)\S*|\S+ (samvatsarala|yella|ella|nelala|vaarala|rojula) (vayas\w*|papa|paapa|babu|baabu|pilla\w*|ammayi|abbayi|koduku|kuthuru|garbh\w*|bidda)\b/g
const SINCE = /\b(for|since|from|past|last|back|ago|started|nunchi|nundi|nunci|nuncchi|rojuluga|rojulaga|nelaluga|yesterday|ninna\w*|monna\w*|today|ee roju|ivvala)\b|నుంచి|నుండి|(రోజు|వార|నెల|ఏళ్ళు|సంవత్సరా)\S*గా(?![ఀ-౿])|నిన్న|మొన్న|ఈరోజు|ఇవాళ|ఇవ్వాళ/

/** What a sentence says. `asked`: Sara's question just before it, so "left", "seven" and "yes" mean something. */
export function factsIn(text: string, now: Date, asked?: Ask): Facts {
  const t = normalize(text)
  const f: Facts = {}
  const [left, right] = [LEFT.test(t), RIGHT.test(t)]
  if (BOTH.test(t) && !(left !== right) || (left && right) || (asked === 'side' && /^(rendu|రెండు)/.test(t))) f.side = 'both'
  else if (left || right) f.side = left ? 'left' : 'right'
  if (asked && (asked === 'place' || (left || right) || t.split(' ').length <= 6) && PLACE_WORD.test(t)) f.place = true // "lower right side", also when she asked how strong
  const days = asked === 'since' || SINCE.test(t) ? daysSaid(t.replace(AGE, ' '), now) : null
  if (days !== null) f.since = days
  Object.assign(f, painSaid(t, asked === 'strong'))
  if (asked === 'stops' && (NO.test(t) || LITTLE.test(t) || SOME.test(t) || /అవ్వ(ట్లేదు|డం లేదు)|లేదు$|\b(avv?a(tledu|tledhu|dam ledu)|not really|not much|ledu|ledhu)\b/.test(t)) && !CANT.test(t)) f.stops = false
  else if (CANT.test(t) || (asked === 'stops' && (YES.test(t) || MUCH.test(t) || /\b(yes|sometimes|avutondi|avuthundi|avutundi|avthundi|kastam\w*|ibbandi\w*|difficult\w*|hard|sleep\w*|walk\w*|work\w*|night)\b|అవుతోంది|అవుతుంది|కష్ట|ఇబ్బంది|నిద్ర|నడ|పని/.test(t)))) f.stops = true
  return f
}

/** What the whole talk adds up to: home care, a doctor in a day or two, or a doctor today. */
export function verdict(topic: Topic, f: Facts, lang: Lang, left = false): string {
  const parts = [
    f.side ? pick(lang, f.side === 'both' ? 'on both sides' : `on the ${f.side}`, f.side === 'both' ? 'రెండు వైపులా' : f.side === 'left' ? 'ఎడమ వైపు' : 'కుడి వైపు') : '',
    f.since === undefined ? '' : f.since === 0 ? pick(lang, 'since today', 'ఈరోజు నుంచి') : pick(lang, `for ${span(f.since, lang)}`, `${span(f.since, lang)}గా`),
    f.number ? pick(lang, `${f.strong} out of 10`, `నొప్పి పదికి ${f.strong}`) : '',
  ].filter(Boolean)
  const recap = parts.length > 1 ? pick(lang, `So: ${parts.join(', ')}. `, `అంటే, ${parts.join(', ')}. `) : ''
  const pain = f.strong ?? 0
  const stops = f.stops && (isPain(topic) || STOPS.has(topic.id)) // "I can't sleep" is the trouble itself for sleep-problems
  if (pain >= 9 || (pain >= 7 && stops)) {
    return recap + pick(lang, 'Pain this strong needs a doctor today. Until then, keep up the care I described. If it came on suddenly, or gets worse, do not wait: go to a hospital, or call 112.',
      'ఇంత ఎక్కువ నొప్పికి ఈరోజే డాక్టర్‌ని కలవండి. అప్పటివరకు నేను చెప్పిన జాగ్రత్తలు కొనసాగించండి. నొప్పి ఉన్నట్టుండి మొదలై ఉంటే, లేదా ఇంకా పెరిగితే ఆగకండి: హాస్పిటల్‌కి వెళ్ళండి, లేదా 112కి ఫోన్ చేయండి.')
  }
  if (f.since !== undefined && f.since >= topic.days) {
    return recap + pick(lang, 'That is long enough that a doctor should look at it. Please see one in the next day or two, and keep up the care I described until then. If any warning sign I mentioned shows up, go the same day.',
      'ఇన్ని రోజులుగా ఉంది కాబట్టి డాక్టర్ ఒకసారి చూడటం మంచిది. ఒకటి రెండు రోజుల్లో డాక్టర్‌ని కలవండి, అప్పటివరకు నేను చెప్పిన జాగ్రత్తలు కొనసాగించండి. నేను చెప్పిన ప్రమాద సూచనల్లో ఏదైనా కనిపిస్తే అదే రోజు వెళ్ళండి.')
  }
  if (pain >= 7 || stops) {
    return recap + pick(lang, `${stops ? 'Because it gets in your way' : 'Because the pain is strong'}, please see a doctor in the next day or two. Keep up the care I described until then. If any warning sign I mentioned shows up, go the same day.`,
      `${stops ? 'రోజువారీ పనులకు ఇబ్బంది అవుతోంది' : 'నొప్పి ఎక్కువగా ఉంది'} కాబట్టి ఒకటి రెండు రోజుల్లో డాక్టర్‌ని కలవండి. అప్పటివరకు నేను చెప్పిన జాగ్రత్తలు కొనసాగించండి. నేను చెప్పిన ప్రమాద సూచనల్లో ఏదైనా కనిపిస్తే అదే రోజు వెళ్ళండి.`)
  }
  if (f.since === undefined) {
    return recap + (left ? '' : pick(lang, 'Thank you for telling me. ', 'చెప్పినందుకు ధన్యవాదాలు. ')) + pick(lang, "Keep up the care I described. If it troubles you or does not get better, please see a doctor, because I can't examine you.",
      'నేను చెప్పిన జాగ్రత్తలు కొనసాగించండి. ఇబ్బందిగా ఉన్నా, తగ్గకపోయినా డాక్టర్‌ని కలవండి, ఎందుకంటే నేను మిమ్మల్ని పరీక్షించలేను.')
  }
  return recap + pick(lang, `That is not long yet. Keep up the care I described. If it is no better after about ${span(topic.days, lang)} in all, or any warning sign I mentioned shows up, see a doctor.`,
    `ఇంకా ఎక్కువ రోజులు కాలేదు. నేను చెప్పిన జాగ్రత్తలు కొనసాగించండి. మొత్తం ${span(topic.days, lang)} దాటినా తగ్గకపోతే, లేదా నేను చెప్పిన ప్రమాద సూచనల్లో ఏదైనా కనిపిస్తే డాక్టర్‌ని కలవండి.`)
}
