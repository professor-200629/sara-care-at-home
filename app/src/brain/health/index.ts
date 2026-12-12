// Sara's health answers without the internet: the person names a problem ("I am losing hair", "నాకు తలనొప్పి"), Sara says
// what it usually is, what helps at home and when to see a doctor, and asks how long it has lasted. The texts are in data/*.json
// (written from standard guidance: NHS, WHO, MoHFW; no doses, no diagnosis). With internet and a key the AI answers instead, and
// gets the same text as its reference (claude.ts).
import type { BrainInput, BrainReply, ChatTurn, Lang } from '../../core/types'
import { parseReadings } from '../readings'
import { complains, normalize, pick, TE_SCRIPT, withoutPlace } from '../text'
import { readyEmergency } from '../emergency'
import { inTelugu } from '../loans'
import { requests } from '../rules'
import { ASKS, daysSaid, factsIn, isPain, nextAsk, NO, verdict, YES, type Ask, type Facts } from './ask'
import { tells } from './fit'
import { closest, everyday, heardWord, learning, nameOf, soundsUrgent } from './guess'
import type { Topic } from './topic'

export { daysSaid }
export type { Topic }
export const TOPICS: Topic[] = Object.values(import.meta.glob<Topic[]>('./data/*.json', { eager: true, import: 'default' })).flat()

/** What Sara may add after "see a doctor today" (the kind of warning decides). Always: what to do until then.
 *  Otherwise only the text about that same trouble: a "usually harmless" about something else must never follow a warning
 *  ("chest discomfort" + the acidity text). */
const FIRST_AID = ['dog-bite', 'snake-bite', 'burns', 'cuts-wounds', 'nosebleed', 'low-sugar', 'asthma-breathing', 'heat-dehydration', 'heart-stroke-signs', 'pregnancy-danger-signs']
const SAME_TROUBLE: Record<string, string[]> = {
  dizzy: ['dizziness', 'low-bp'],
  vomiting: ['vomiting', 'food-poisoning', 'loose-motions', 'pregnancy-nausea', 'child-loose-motions'],
  palpitations: ['palpitations', 'stress-anxiety'],
  fever_high: ['fever', 'child-fever', 'dengue-malaria', 'flu-covid'],
  severe_pain: ['kidney-stone', 'uric-acid-gout', 'toothache', 'period-pain', 'flu-covid', 'dengue-malaria'],
  bleeding: ['heavy-periods'], chest_pain: ['pms'], swelling_headache_vision: ['pregnancy-danger-signs'],
  bleeding_minor: ['piles', 'dry-skin-cracked-heels', 'heavy-periods'],
  swelling: ['skin-rash-itching', 'hives-angioedema'],
  fell: ['elderly-falls'],
  pregnancy: ['labour-signs'],
}
/** These warnings say themselves what to do until then (UNTIL_THEN in rules.ts): no "most small cuts heal by themselves" behind them. */
const WARNING_IS_ALL = ['urine_stopped', 'eye_danger', 'eye_chemical', 'leg_clot', 'medicine_rash', 'spreading_infection', 'nerve_back', 'hot_joint', 'appendix', 'belly_hard', 'alcohol_stopped']
export function firstAid(kind: string, text: string, lang: Lang): string | undefined {
  if (WARNING_IS_ALL.includes(kind)) return undefined
  const topic = kind === 'animal_bite' ? TOPICS.find((t) => t.id === 'dog-bite') : findTopic(text) // a bat, a rat, a fox: the same washing, the same vaccine
  return topic && (FIRST_AID.includes(topic.id) || SAME_TROUBLE[kind]?.includes(topic.id)) ? topic[lang] : undefined
}

export const NOT_A_DOCTOR: [string, string] = [
  "I'm not a doctor and I can't examine you, so take this as guidance.",
  'నేను డాక్టర్‌ని కాదు, మిమ్మల్ని పరీక్షించలేను, కాబట్టి దీన్ని ఒక సూచనగా తీసుకోండి.',
]

// ---------------------------------------------------------------- finding the topic

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** How a sentence sounds, word by word, so Telugu typed in English letters meets the Telugu keys ("thala noppi" = తల నొప్పి). */
const heard = (text: string) => text.split(' ').map(heardWord).filter(Boolean).join(' ')

interface PartRe { re: RegExp; sound?: RegExp }
/** One part of a key. English letters: whole words, next to each other, a plural s allowed, * lets a word go on.
 *  Telugu: anywhere in a word, and also by its sound from the start of a word. In the sound a word gap may fall only
 *  three or more letters from either end ("thala noppi"), or పానిక్ would be heard in "pani chesaka". */
function partRe(p: string): PartRe {
  if (TE_SCRIPT.test(p)) {
    const s = heard(p).replace(/ /g, '')
    const whole = esc(p).replace(/ /g, '\\s*').replace(/పాప$/, 'పాప(?!ం)').replace(/పిల్ల$/, 'పిల్ల(?!ి)') // not పాపం (poor thing), not పిల్లి (cat)
    return { re: new RegExp(whole), ...(s.length >= 4 && p !== 'పాప' ? { sound: new RegExp(`(?:^| )${[...s].map((ch, i) => (i >= 3 && s.length - i >= 3 ? ' ?' : '') + ch).join('')}`) } : {}) }
  }
  const words = p.split(' ').map((w) => (w.endsWith('*') ? `${esc(w.slice(0, -1))}[a-z']*` : `${esc(w)}(?:e?s)?`))
  return { re: new RegExp(`(?<![a-z0-9])${words.join("[\\s,'-]+")}(?![a-z0-9])`) }
}

interface Key { key: string; parts: PartRe[]; weight: number }
const compiled: { topic: Topic; keys: Key[] }[] = []
const compile = (topic: Topic) => compiled.push({
  topic,
  keys: topic.keys.map((k) => {
    const parts = k.split(' + ').map((p) => p.trim()).filter(Boolean)
    // The more a key says, the more it counts: "pregnan* + headache" beats "headache".
    return { key: k, parts: parts.map(partRe), weight: parts.reduce((n, p) => n + p.replace(/[* ]/g, '').length, 0) + 3 * (parts.length - 1) }
  }),
})

const lesson = learning(TOPICS)
/** Every topic by how close the sentence is to it, for words no key knows (guess.ts). */
export function guesses(text: string): { id: string; near: number }[] {
  finishLesson()
  return closest(text)
}
function finishLesson(): void {
  while (!lesson.next().done) { /* the rest of the lesson now: she was asked before it was over */ }
}
/** What to say first when no emergency rule fits and it still sounds like one. */
export function maybeUrgent(text: string, lang: Lang): string {
  finishLesson()
  return soundsUrgent(text) ? pick(lang, 'If this is happening now and it is serious, don\'t wait: call 112, or say "help" and I will start emergency help. ',
    'ఇది ఇప్పుడే జరుగుతుంటే, పరిస్థితి తీవ్రంగా ఉంటే ఆగకండి: 112కి ఫోన్ చేయండి, లేదా "సహాయం కావాలి" అనండి, నేను వెంటనే అత్యవసర సహాయం మొదలుపెడతాను. ') : ''
}

const ready = readyEmergency()
/** One small step of getting ready: a rule of the emergency check, the patterns of a topic, then a few sentences of the guesser's lesson. False: all done. */
function step(): boolean {
  if (!ready.next().done) return true
  if (compiled.length < TOPICS.length) {
    compile(TOPICS[compiled.length])
    for (const k of compiled[compiled.length - 1].keys) for (const p of k.parts) for (const s of ['a a', 'అ అ', 'a a', 'అ అ']) { p.re.test(s); p.sound?.test(s) }
    return true
  }
  return !lesson.next().done
}
/** Gets ready while the phone has nothing to draw, so that neither the start nor the first question waits (0.5 s on a computer,
 *  several times that on the A36). A pattern is only really built at its first uses, so each is used once here. */
export function warmUp(idle?: IdleDeadline): void {
  do if (!step()) return
  while (idle && idle.timeRemaining() > 4)
  if (typeof requestIdleCallback === 'function') requestIdleCallback(warmUp)
  else setTimeout(warmUp, 10)
}

/** Every topic with a key in the sentence, best first: by its heaviest key, then by how many keys fit. `key`: that heaviest key (for tuning). */
export function topicHits(text: string): { topic: Topic; top: number; hits: number; key: string }[] {
  const t = normalize(text).replace(/[.?!,;:"()]/g, ' ').replace(/\s+/g, ' ')
  const s = heard(t)
  const telugu = TE_SCRIPT.test(t) // written in Telugu, only the sound fits: కాళ్ళు (legs) sounds like కళ్ళు (eyes), so it counts less
  while (compiled.length < TOPICS.length) compile(TOPICS[compiled.length])
  const found: { topic: Topic; top: number; hits: number; key: string }[] = []
  for (const { topic, keys } of compiled) {
    let top = 0
    let hits = 0
    let key = ''
    for (const k of keys) {
      if (!k.parts.every((p) => p.re.test(t) || p.sound?.test(s))) continue
      hits++
      const weight = k.weight * (telugu && !k.parts.every((p) => p.re.test(t)) ? 0.6 : 1)
      if (weight > top) { top = weight; key = k.key }
    }
    if (hits) found.push({ topic, top, hits, key })
  }
  return found.sort((x, y) => y.top - x.top || y.hits - x.hits)
}

// A child and a pregnant woman get their own answer, whatever key was heaviest: the adult text may name a tablet that is wrong for them.
export const CHILD = /\b(baby|babies|babys|child|children|kid|kids|toddler|infant|newborn|babu|baabu|paapa|(?<!my )papa|pillalu|pillala|pillalaki|pilla|pilladu|pilladiki|pillodiki|bidda|biddaki|babuki|paapaki|papaki|manavadu|manavadiki|manavaralu|manavaraliki|grandson|granddaughter)\b|\b([1-9]|1[0-2]|one|two|three|four|five|six)[ -](year|month|week|day)s?[ -]old\b|బాబు|పాప(?!ం)|పిల్ల(?!ి)|బిడ్డ|మనవడి|మనవరాలి|మనవడు|మనవరాలు|చిన్నారి|శిశువు/
const PREGNANT_WORD = /\bpregnan|\bgarbh(?!asanchi)|\bkaduputo\b|\bkadupu tho\b|\bcarrying\b.*\bmonth|గర్భ(?!సంచి)|ప్రెగ్న|కడుపుతో ఉన్న/
const NTH_MONTH = /\b([2-9](nd|rd|th)|second|third|fourth|fifth|sixth|seventh|eighth|ninth) month|\b(rendo|moodo|mudo|naalugo|nalugo|aido|aaro|aro|edo|yedo|enimido|tommido|thommido) nela|(రెండ|మూడ|నాలుగ|ఐద|ఆర|ఏడ|ఎనిమిద|తొమ్మిద)(ో|వ) ?నెల|నాకు (?:ఆరు|ఏడు|ఎనిమిది|తొమ్మిది|[6-9]) నెలలు(?!\S)|\bna+a?ku (?:[6-9]|aaru|edu|yedu|enimidi|tommidi|thommidi) nelalu\b(?! (?:ga|gaa|nunchi|nundi)\b)/
/** "Naaku 7th month": many say the month and not the word. Not a baby's third month, and not the third month of heavy periods. */
export const PREGNANT = { test: (t: string) => PREGNANT_WORD.test(t) || (NTH_MONTH.test(t) && !CHILD.test(t) && !/\bperiods?\b|నెలసరి|పీరియడ్/.test(t)) }
const NEWBORN = /\b(newborn|new born|just born|puttina|putti|days old|weeks? old)\b|పుట్టి/
const FOR_CHILD: Record<string, string> = {
  fever: 'child-fever', 'flu-covid': 'child-fever', 'dengue-malaria': 'child-fever', 'cold-cough': 'child-cold-cough', 'cough-long': 'child-cold-cough',
  'loose-motions': 'child-loose-motions', vomiting: 'child-loose-motions', 'food-poisoning': 'child-loose-motions', 'appetite-weight-loss': 'child-not-eating', 'weight-gain': 'child-not-eating',
}
const FOR_PREGNANT: Record<string, string> = {
  headache: 'pregnancy-danger-signs', migraine: 'pregnancy-danger-signs', 'stomach-pain': 'pregnancy-danger-signs',
  fever: 'pregnancy-medicine-safety', 'flu-covid': 'pregnancy-medicine-safety', 'cold-cough': 'pregnancy-medicine-safety', 'urine-burning': 'pregnancy-medicine-safety',
  'back-pain': 'pregnancy-common-problems', 'body-pain': 'pregnancy-common-problems', 'leg-cramps': 'pregnancy-common-problems', 'acidity-gas': 'pregnancy-common-problems',
  'pain-and-food': 'pregnancy-danger-signs', 'gallbladder-pain': 'pregnancy-danger-signs', 'appendix-pain': 'pregnancy-danger-signs', 'pelvic-pain': 'pregnancy-danger-signs',
  'unexpected-bleeding': 'pregnancy-danger-signs', 'double-vision': 'pregnancy-danger-signs', 'eye-pain-light': 'pregnancy-danger-signs', 'swollen-hands': 'pregnancy-danger-signs',
  'buttock-thigh-pain': 'pregnancy-common-problems', 'tailbone-pain': 'pregnancy-common-problems', 'heavy-legs-veins': 'pregnancy-common-problems',
  'heavy-periods': 'pregnancy-danger-signs', constipation: 'pregnancy-common-problems', 'swelling-feet': 'pregnancy-common-problems', vomiting: 'pregnancy-nausea', 'healthy-diet-water': 'pregnancy-diet',
}

const RELATIVE = /\bmy (\w+ )?(mother|mom|mum|mummy|father|dad|daddy|amma|nanna|wife|husband|brother|sister|son|daughter|grand\w+|friend|uncle|aunt\w*|parents?|neighbou?r|in-laws?|boy|girl|bhabhi|bhaiya|didi|nephew|niece|cousin|roommate|colleague)\b|\b(?:mummy|daddy|bhabhi|bhaiya|didi) (?:has|have|is|feels?|got|had|ki)\b|\b(amma|nanna|naanna|bharya|bhaarya|bharta|akka|anna|chelli|chellelu|tammudu|thammudu|tammudi|thammudi|tata|thatha|nanamma|naanamma|ammamma|aayana|aavida|aame|athani|atani|abbayi|ammayi|koduku|kuturi|kuthuri|attayya|athayya|mamayya|maavayya) ?(ki|ku)\b|(కోడలి|అల్లుడి|మరదలి|వదిన|బావ|అమ్మ|నాన్న|భార్య|భర్త|అక్క|అన్న|చెల్లి|చెల్లెలి|తమ్ముడి|తాత|తాతయ్య|నానమ్మ|అమ్మమ్మ|ఆయన|ఆవిడ|ఆమె|అతని|అబ్బాయి|అమ్మాయి|కొడుకు|కూతురి|అత్తయ్య|అత్త|మామయ్య|మామ|స్నేహితుడి|స్నేహితురాలి)(కి|కు)|కొడుక్కి/
const MYSELF = /\b(naaku|naku|i (also |too |have |am having |had |get |got |feel )(a |an |got )?)\b|నాకు/

/** True when somebody else is ill: it must not go into the speaker's own check-in, which a doctor may read. */
export function aboutSomeoneElse(text: string): boolean {
  const t = normalize(text)
  return ((CHILD.test(t) && !PREGNANT.test(t)) || RELATIVE.test(t)) && !MYSELF.test(t)
}

const OURS = /\b(maa|ma|naa|na) (koduku|kuth?ur|abbayi|ammayi|amma|nanna|naanna|bharta|bharya|akka|anna|chelli|th?ammudu|tata|thatha|naa?namma|babu|baabu|paapa|aayana|aavida)\w*|(?:^|\s)(?:మా|నా) (?:కొడుకు|కూతురు|అబ్బాయి|అమ్మాయి|అమ్మ|నాన్న|భర్త|భార్య|అక్క|అన్న|చెల్లి|తమ్ముడు|తాత|నానమ్మ|ఆయన|ఆవిడ|బాబు|పాప)/
const KIN_BARE = /\b(mother|father|mom|dad|husband|wife|son|daughter|brother|sister|grand(?:mother|father|ma|pa|son|daughter)|uncle|aunt(?:y|ie)?|naa?nn?amma|ammamma|th?atha|tata|tatayya|nanna|naanna|attayya|athayya|mamayya|maavayya)\b|నానమ్మ|అమ్మమ్మ|తాత|నాన్న(?!ా)|అత్తయ్య|మామయ్య|మావయ్య/
/** The speaker's own doing: "I took my tablets", "వేసుకున్నాను". */
const I_DID = /\bi (?:have |had )?(?:took|taken|take|swallowed|ate|eaten|drank|fell|vomited|fainted|cut|burn\w*|felt)\b|\b(?:ve|tee|ti)su?kunna\w*\b|\b(?:tinn|taag|tag|padd)aanu?\b|(?:ున్నా|ిన్నా|గా|డ్డా)ను(?![ఀ-౿])/
/** Done to the speaker by one of them: still the speaker's trouble. */
const HURTS_ME = /\b(?:hits?|hitting|beats?|beating|slap\w*|kick\w*|touch\w*|forc\w*|threaten\w*|strangl\w*|chok\w*|abus\w*) me\b|(?:నన్ను|\bnannu\b).*(?:కొట్ట|కొడ|ముట్టు|తన్న|బెదిరి|\b(?:kott|kod|muttu|tann|bediri))/
/** "I took my father's tablet by mistake" names him, but the speaker is the patient. */
const MY_MISTAKE = /\bi (?:have )?(?:took|taken|swallowed|ate|drank)\b(?=.*\b(?:tablets?|medicines?|pills?|syrup)\b)/
const KIN: [string, RegExp][] = [
  ['child', /\b(son|daughter|boy|girl|koduku|kuth?ur|abbayi|ammayi)|కొడుకు|కొడుక్కి|కూతురు|కూతురి|అబ్బాయి|అమ్మాయి/],
  ['grandparent', /\b(grand|naa?nn?amma|ammamma|tata|thatha)|నానమ్మ|అమ్మమ్మ|తాత/],
  ['husband', /\b(husband|bharta|maa? aayana)|భర్త|మా ఆయన/], ['wife', /\b(wife|bharya|bhaarya|maa? aavida)|భార్య|మా ఆవిడ/],
  ['mother', /\b(mother|mom|mum|mummy|amma)|అమ్మ/], ['father', /\b(father|dad|daddy|nanna|naanna)|నాన్న/],
]
const HE = /\b(he|she|his|her|him|ath?an[iu]\w*|aayana\w*|aame\w*|aavida\w*|vaadi\w*|vaadu)\b|అతను|అతని|ఆయన|ఆమె|ఆవిడ|వాడు|వాడి|తనకి|తనకు/
const TO_ME = /(?<!\b(?:help|tell|told|give|gave|show|for|to|with|let|call|ask|asked) )\bme\b|\bnannu\b|నన్ను/
const I_GAVE_BIRTH = /\bi (?:have |had |just )*(?:delivered|gave birth|given birth|had (?:a|my|the) (?:baby|delivery|c ?section))\b|\bnaa?ku (?:\w+ )?(?:delivery|kaanpu)|నాకు (?:\S+ )?(?:డెలివరీ|కాన్పు)/
/** Whose trouble a sentence tells: "me", a relative, "they" (he or she, after the speaker's own). Null when it does not say, or names both: then it belongs to what was said before. */
function whose(text: string, before: string | null, expecting: boolean): string | null {
  const t = normalize(text)
  if (HURTS_ME.test(t) || MY_MISTAKE.test(t) || I_GAVE_BIRTH.test(t)) return 'me'
  const relative = RELATIVE.test(t) || OURS.test(t) || KIN_BARE.test(t)
  const he = HE.test(t)
  const kin = CHILD.test(t) && !/\bit\b/.test(t) ? 'child' : relative ? KIN.find(([, re]) => re.test(t))?.[0] ?? (he ? null : 'other') : null
  const own = MYSELF.test(t) || I_DID.test(t) || (!relative && /\b(my|naa|i am|i'?m)\b|(^|\s)నా\s/.test(t) && complains(t))
  if (!kin && !he) return own ? 'me' : null
  if (own || TO_ME.test(t) || (kin === 'child' && expecting && !relative)) return null // "my husband hits me"; "the baby is not moving" of a pregnant woman
  return kin ?? (before && before !== 'me' ? null : 'they')
}
const same = (a: string | null, b: string | null) => !a || !b || a === b || (a !== 'me' && b !== 'me' && (a === 'they' || b === 'they'))
/** Of what was said before, only what is about the person this sentence is about: the speaker's belly pain and a son's fever are two patients. */
export function samePerson(said: string[], now: string): string[] {
  let who: string | null = null
  const expecting = [...said, now, [...said, now].join('. ')].some((x) => PREGNANT.test(normalize(x))) // "seventh month" … "the baby is not moving": together they could also be a child of seven months
  const people: (string | null)[] = []
  for (const x of [...said, now]) {
    const next = whose(x, who, expecting)
    // "Stomach pain" … "my son has fever": two complaints, so the first one was the speaker's. "Fever" … "my son is two months old" is one.
    if (next && next !== 'me' && !who && complains(normalize(x)) && said.slice(0, people.length).some((y) => complains(normalize(y)))) people.fill('me')
    people.push((who = next ?? who))
  }
  return said.filter((_, i) => same(people[i], who))
}
const OWN = 'I have diabetes' // any sentence about the speaker
/** What the speaker said about themselves lately, or null when this sentence is about somebody else. */
export function mine(input: BrainInput): string[] | null {
  const [me, ...said] = samePerson([OWN, ...saidLately(input)], input.utterance)
  return me === OWN && !aboutSomeoneElse(input.utterance) ? said : null
}
/** The speaker is a man, a child under 12 or over 55 (Lakshmi is 68), and says nothing of a pregnancy or of periods: those words count more than the profile. */
export function notPregnant(input: BrainInput, said = mine(input)): boolean {
  const { sex, age } = input.state.profile
  return !!said && (sex === 'male' || (!!age && (age < 12 || age > 55)))
    && ![...said, input.utterance].map(normalize).some((t) => PREGNANT.test(t) || /\bperiods?\b|\bexpecting\b|\bcarrying$|\bconc(?:ei|ie)v\w*|\babort\w*|పీరియడ్|నెలసరి|బహిష్టు|అబార్షన్/.test(t))
}
/** "Is paracetamol safe for fever?" of a man is about the fever. But a word of a baby, of months or of pains keeps the answer about a pregnancy, whoever's phone it is. */
const PREGNANCY_TOPIC = /^pregnancy-(?:medicine-safety|diet|nausea|care-checkups)$/
const OF_PREGNANCY = /\b(?:baby|babies|womb|months?|trimester|labou?r|contraction\w*|\w*birth|c[a]?esar\w*|deliver\w*|miscarr\w*|missed|date|scan|test|milk|breast\w*|nelal?\w*|kaanpu\w*|prasav\w*|bidda\w*|purit\w*)\b|నెల|కాన్పు|ప్రసవ|డెలివరీ|సిజేరియన్|బిడ్డ|పురిట|పాలు|డేట్|టెస్ట్/
/** "Sweating a lot" names nobody. */
export const namesSomeone = (text: string) => whose(text, null, false) !== null

const MIND = ['low-mood', 'stress-anxiety', 'sleep-problems']
const GENERAL = ['pain-and-sleep', 'kinds-of-pain', 'chronic-pain']
/** Talk of death that no emergency rule takes: beside "alone" it keeps the answer with the helpline in it. */
const DYING = /\b(die|dying|dead|death|kill\w*|harm\w*|cha(?:c?ch|v|ni)\w*)\b|చచ్చ|చావ|చనిపో|బ్రతక|బతక/

/** The topic a sentence is about, or null when no key fits. Keys and closeness decide together: "one side of my head, light hurts,
 *  I feel like vomiting" has the key "vomiting" and is a migraine. But in a short, plain sentence ("Amma has fever") the key is always right:
 *  a topic without a key wins only in a longer story, and only when it is clearly closer. Measured on 200 lines of people Sara had not met. */
export function findTopic(text: string, input?: BrainInput): Topic | null {
  const not = input && notPregnant(input) && !OF_PREGNANCY.test(normalize(text)) ? PREGNANCY_TOPIC : undefined
  const said = topicIn(text, not) ? null : inTelugu(text)
  return (said ? topicIn(said, not) : topicIn(text, not)) ?? (not ? findTopic(text) : null) // nothing else fits: "I am having contractions"
}
function topicIn(text: string, not = /^$/): Topic | null {
  let hits = topicHits(text).filter((h) => !not.test(h.topic.id))
  if (!hits.length) { // "160 by 100 came on the machine"
    const bp = parseReadings(normalize(text)).bp
    return bp ? TOPICS.find((x) => x.id === (bp.sys < 100 ? 'low-bp' : 'high-bp'))! : null
  }
  // "Fever, and I am alone in my hostel room" is about the fever. If it sounds like a low mood without those words too, it stays one.
  const said = normalize(text)
  const rest = DYING.test(said) ? said : withoutPlace(said)
  const left = rest === said ? [] : topicHits(rest).filter((x) => !not.test(x.topic.id))
  if (left.some((h) => !MIND.includes(h.topic.id)) && !left.some((h) => h.topic.id === 'low-mood') && guesses(rest)[0].id !== 'low-mood') [text, hits] = [rest, left]
  // "I am pregnant" alone is a topic, but "I am pregnant with toothache" is about the tooth.
  if (hits[0].topic.id === 'pregnancy-care-checkups' && !hits[0].key.includes('+')) {
    const other = hits.filter((h) => !/pregnan|labour|delivery/.test(h.topic.id))
    if (other.length) hits = other
  }
  // "Toothache, no sleep all night" is about the tooth: a topic about pain in general steps back behind any other.
  if (hits.some((h) => !GENERAL.includes(h.topic.id) && !MIND.includes(h.topic.id))) hits = hits.filter((h) => !GENERAL.includes(h.topic.id))
  const near = guesses(text).filter((x) => !not.test(x.id))
  const closeTo = (id: string) => near.find((x) => x.id === id)?.near ?? 0
  const keyed = hits.map((h) => ({ id: h.topic.id, sum: closeTo(h.topic.id) + (0.2 * Math.min(h.top, 24)) / 24 })).sort((x, y) => y.sum - x.sum)
  // Without a word for it a pregnancy must be very close, and it is never guessed for somebody who cannot be pregnant: "naaku tala noppi ga undi.
  // ninnati nundi undi" is 0.17 close to one, real ones that do not say the word ("my belly grows and the skin itches") 0.21 to 0.32.
  const expecting = PREGNANT.test(said) || OF_PREGNANCY.test(said) || /\bexpecting\b|\bcarrying\b|\bconc(?:ei|ie)v/.test(said)
  // "My skin is itchy after using a new soap" was close to one about a private part. Not when another part of the body is named.
  const fresh = near.find((x) => !keyed.some((k) => k.id === x.id) && !(PRIVATE_PART.test(x.id) && ELSEWHERE.test(said) && !SAYS_PRIVATE.test(said)) && (expecting || !x.id.startsWith('pregnancy-') || (not !== PREGNANCY_TOPIC && x.near >= 0.2)))
  const story = text.trim().split(/\s+/).length >= 7
  const best = story && fresh && fresh.near >= 0.1 && fresh.near > keyed[0].sum && fresh.near >= 1.4 * closeTo(keyed[0].id) ? fresh.id : keyed[0].id
  // "My papa has fever": papa is a little girl in Telugu and a father here.
  const grown = /\b(my papa|paapam)\b|పాపం/.test(normalize(text)) && hits.find((h) => FOR_CHILD[h.topic.id] === best)?.topic
  const topic = grown || TOPICS.find((x) => x.id === best)
  return topic ? forPerson(topic, text) : null
}

/** Never a loose guess: "dosa batter" and "do you understand Telugu" sounded like two of these. */
const PRIVATE = /sex|semen|penis|genital|vagin|erect|ejacul|masturb|testicle|prostat|discharge/
/** About a private part itself, and the words for one. Shy people use none ("a bad habit with hand"): then only another part of the body rules it out. */
const PRIVATE_PART = /^(?:vagin|penis|testicle|genital|white-discharge)/
const SAYS_PRIVATE = /\b(?:private|vagin\w*|yoni\w*|labia|vulva|penis|angam|genital\w*|groin|crotch|intimate|testic\w*|balls?|scrotum|foreskin|discharge|down (?:there|below)|there|akkada|kinda)\b|ప్రైవేట్|యోని|అంగం|పురుషాంగ|మర్మ|అక్కడ|కింద|వృషణ|తెల్లబట్ట/
const ELSEWHERE = /\b(?:skin|arms?|hands?|fingers?|legs?|knees?|foot|feet|toes?|face|neck|back|shoulders?|elbows?|stomach|scalp|ears?|cheyyi|cheyi|chethulu|kaalu|kaallu|mokaa?lu|moham|mukham|meda|veepu|charmam)\b|చర్మ|చెయ్యి|చేయి|చేతు|కాలు|కాళ్ళ|మోకా|ముఖం|మెడ|వీపు|భుజ/
/** What the sentence sounds like when no key fits. One topic: Sara is sure enough to answer. Two: she asks which. None: not about health. */
export function guessTopics(text: string, input?: BrainInput): Topic[] {
  if (/^(?:in |on |at )?(?:the |my )?(?:front|left|right|middle|top|bottom|side|(?:left|right) side)$/.test(normalize(text))) return [] // a position, and no word of what
  const not = input && notPregnant(input) && !OF_PREGNANCY.test(normalize(text)) ? /^pregnancy-/ : /^$/
  const [a, b] = guesses(text).filter((x) => !not.test(x.id))
  // In a short sentence one shared sound is enough to be close ("my laptop is hanging"): right in 10 of 22, wrong in 18 of 178 everyday ones.
  // With 8 words or more the same closeness was right in 38 of 48, for people she had not met (11 Dec 2026).
  if (a.id === 'other' || a.near < (text.trim().split(/\s+/).length < 8 ? 0.2 : 0.08) || everyday(text)) return []
  const two = [a, b].filter((x) => x.near >= (PRIVATE.test(x.id) ? 0.1 : 0)).map((x) => TOPICS.find((t) => t.id === x.id)).filter((t) => !!t).map((t) => forPerson(t, text))
  return a.near >= 1.4 * b.near || two.length < 2 || two[0] === two[1] ? two.slice(0, 1) : two
}

function forPerson(topic: Topic, text: string): Topic {
  const t = normalize(text)
  const id = PREGNANT.test(t) ? FOR_PREGNANT[topic.id]
    : !CHILD.test(t) ? undefined
    : topic.id === 'jaundice' && NEWBORN.test(t) ? 'baby-care' : FOR_CHILD[topic.id]
  return (id && TOPICS.find((x) => x.id === id)) || topic
}

// ---------------------------------------------------------------- the reply

/** The talk of the last ten minutes, up to what Sara said just before this utterance. Empty if she did not speak last. */
export function before(input: BrainInput): ChatTurn[] {
  const h = input.history.filter((x) => input.now.getTime() - x.at <= 10 * 60_000)
  if (h.at(-1)?.role === 'user' && h.at(-1)!.text.trim() === input.utterance.trim()) h.pop()
  return h.at(-1)?.role === 'sara' ? h : []
}

/** What the person said in the last ten minutes, before this sentence. */
export const saidLately = (input: BrainInput): string[] => {
  const said = input.history.filter((x) => x.role === 'user' && input.now.getTime() - x.at <= 10 * 60_000).map((x) => x.text)
  return (said.at(-1)?.trim() === input.utterance.trim() ? said.slice(0, -1) : said).slice(-8)
}

/** "The headache is gone." Only a complaint that is gone is good news: "the baby's movement", "urine", "milk" or "sugar" that got less is not. */
const BAD = 'pain|ache|headache|migraine|fever|cough|cold|cramps?|itching|rash|swelling|burning|vomiting|motions?|dizziness|acidity|gas|infection|noppi|noppulu|jwaram|jvaram|jaram|daggu|jalubu|vaapu|vapu|manta|durada|vaanth\\w*|vanth\\w*|virechan\\w*'
const BETTER = new RegExp([
  '\\b(?:' + BAD + ')\\s+(?:is|are|has|have)\\s+(?:now\\s+|almost\\s+|completely\\s+|all\\s+)?(?:gone(?!\\s+(?:up|to|high|above|over|down to))|better|fine|cured|stopped|reduced)\\b',
  '(?<!\\bto\\s)(?<!\\bnot\\s)\\bfeel(?:ing)?\\s+(?:much\\s+|a lot\\s+)?better\\b|\\bno more\\s+(?:' + BAD + ')\\b',
  '\\b(?:' + BAD + ')\\s+(?:\\w+\\s+)?(?:taggindi|thaggindi|taggayi|thaggayi|taggipoyindi|thaggipoyindi|poyindi)\\b',
  '(?:నొప్పి|నొప్పులు|జ్వరం|దగ్గు|జలుబు|వాపు|మంట|దురద|వాంతులు|విరేచనాలు|మోషన్స్)\\s+(?:\\S+\\s+)?(?:తగ్గింది|తగ్గాయి|తగ్గిపోయింది|తగ్గిపోయాయి|పోయింది)',
].join('|'))
const BUT = /\b(but|kani|kaani|still|inka)\b|కానీ|ఇంకా/

/** Exact strings again: the next turn finds them in Sara's last line. */
const IS_IT: [string, string] = ['Is it about', 'మీరు అడుగుతున్నది']
/** The two halves of that question, each naming one topic. Whole halves are compared, because "a burn" also stands in "a burning feeling". */
const isItAbout = (t: Topic, te: boolean) => (te ? `${IS_IT[1]} ${nameOf(t.id, true)} గురించా,` : `${IS_IT[0]} ${nameOf(t.id, false)},`)
const orAbout = (t: Topic, te: boolean) => (te ? ` లేక ${nameOf(t.id, true)} గురించా?` : ` or ${nameOf(t.id, false)}?`)
const SECOND = /^\W*(the )?(second( one)?|last( one)?|rendodi|rendodhi|rendavadi)\b|^రెండోది|^రెండవది/

// ---------------------------------------------------------------- one question at a time

/** "My leg hurts": the place first, because the hip, the knee and the calf have different answers. Only when nothing else is said. */
const LIMBS: [RegExp, [string, string]][] = [
  [/బొటన ?వేలు|\bbotana ?velu\b/, ['It can be the thumb or the big toe.', 'బొటనవేలు చేతిది కావచ్చు, కాలిది కావచ్చు.']],
  [/\blegs?\b|కాలు|కాళ్|\b(kaa?lu|kaa?llu|kaalla)\b/, ['A leg can hurt in the hip, the thigh, the knee, the calf or the foot.', 'కాలిలో నొప్పి తుంటి, తొడ, మోకాలు, పిక్క లేదా పాదంలో ఉండొచ్చు.']],
  [/\b(arms?|hands?)\b|చెయ్యి|చేయి|చేతులు|\b(cheyyi|cheyi|cheyya|chethulu|chetulu)\b/, ['An arm can hurt in the shoulder, the elbow, the wrist or the fingers.', 'చేతిలో నొప్పి భుజం, మోచెయ్యి, మణికట్టు లేదా వేళ్ళలో ఉండొచ్చు.']],
]
const PAIN_WORD = /\b(pains?|paining|painful|hurts?|hurting|aches?|aching|noppi|noppiga|noppulu|noppuluga)\b|నొప్పి|నొప్పులు/
const NOTHING_MORE = /\b(i|i'm|am|have|having|feel|feeling|got|get|getting|a|an|the|my|me|is|are|in|on|of|some|there|there's|it|it's|this|very|so|really|bad|badly|severe|lot|too|much|little|pains?|paining|painful|hurts?|hurting|aches?|aching|legs?|arms?|hands?|left|right|both|side|one|and|since|for|from|last|past|days?|weeks?|months?|yesterday|today|morning|please|sara|hi|hello|doctor|oka|rendu|edama|kudi|naa|naku|naaku|na|lo|ga|gaa|undi|undhi|unnayi|unnay|noppi|noppiga|noppulu|noppuluga|kaa?lu|kaa?llu|kaalla\w*|chey+i|cheyya|che[ht]h?ulu|chaa?la|baa?ga|konche?am|ekkuva|ekkuvaga|two|three|four|five|rojuluga|rojula|rojulu|roju|nunchi|nundi|ninna|vaaram|\d+)\b|నాకు|నా(?= )|^నా|ఎడమ|కుడి|రెండు|కాలు|కాళ్ళు|కాళ్ళలో|కాలిలో|కాల్లో|చెయ్యి|చేయి|చేతులు|చేతిలో|నొప్పిగా|నొప్పులుగా|నొప్పులు|నొప్పి|ఉంది|ఉన్నాయి|వస్తోంది|చాలా|బాగా|కొంచెం|ఎక్కువగా|ఎక్కువ|మూడు|రోజులుగా|రోజుల|నుంచి|నుండి|నిన్నటి|నిన్న|వారంగా|డాక్టర్|సారా|బొటన ?వేలు|\bbotana ?velu\b/g
/** "My father has pain" says no more than "I have pain". */
const PERSON = /\b(mother|mom|mum|mummy|father|dad|daddy|amma|nanna|naanna|wife|husband|brother|sister|son|daughter|baby|child|kid|grand(?:mother|father|ma|pa|son|daughter)|friend|uncle|aunt\w*|bharya|bharta|akka|anna|chelli|th?ammudi|koduku|kuth?uri|tata|thatha|naa?namma|ammamma|babu|paapa)(?:ki|ku)?\b|\b(he|she|his|her|him|has|maa|ma)\b|(?:అమ్మ|నాన్న|భార్య|భర్త|అక్క|అన్న|చెల్లి|తమ్ముడి|కొడుకు|కూతురి|తాత|నానమ్మ|బాబు|పాప)(?:కి|కు)?(?![ఀ-౿])|(?<![ఀ-౿])(?:మా|నా)(?![ఀ-౿])/g
function vague(text: string): [string, string] | null {
  const t = text.replace(PERSON, ' ')
  if (!PAIN_WORD.test(t) || /[\p{L}\p{N}]/u.test(t.replace(NOTHING_MORE, ' '))) return null
  const limbs = LIMBS.filter(([re]) => re.test(t))
  return limbs.length > 1 ? null : limbs[0]?.[1] ?? (aboutSomeoneElse(text) ? ["I'm sorry to hear that.", 'అయ్యో.'] : ["I'm sorry you are in pain.", 'అయ్యో, నొప్పిగా ఉందా.'])
}

const asksFor = (text: string): Ask | undefined => (Object.keys(ASKS) as Ask[]).find((a) => ASKS[a].some((q) => text.includes(q)))
/** `topic` null: only the place was asked so far ("my leg hurts"). `own`: Sara answered from her own topics, not Claude. */
export interface Talk { own: boolean; topic: Topic | null; asked: Ask; lang: Lang; said: string; first: string; facts: Facts; done: Ask[] }

/** The questions Sara is in the middle of, read back from the talk itself: her own exact lines, and what was said to each. Null when none is open. */
export function openTalk(input: BrainInput): Talk | null {
  const h = before(input)
  const asked = h.length ? asksFor(h.at(-1)!.text) : undefined
  if (!asked || h.length < 2) return null
  const turns: { said: string; next?: Ask }[] = []
  let topic: Topic | undefined
  for (let i = h.length - 1; i >= 1 && h[i].role === 'sara' && h[i - 1].role === 'user'; i -= 2) {
    const next = asksFor(h[i].text)
    const told = TOPICS.find((t) => tells(h[i].text, t))
    // Before her answer only "Is it about a burn, or …?" and "my leg hurts" – "where exactly?" still belong to this trouble.
    if (topic && (told || !(next === 'place' || IS_IT.some((q) => h[i].text.includes(q))))) break
    turns.unshift({ said: h[i - 1].text, next })
    if (topic || !next) break
    topic = told
  }
  const facts = turns.reduce<Facts>((f, x, i) => ({ ...f, ...factsIn(x.said, input.now, turns[i - 1]?.next) }), {})
  const lang = h.at(-1)!.text.includes(ASKS[asked][1]) ? 'te' : 'en'
  // "Left" to "is it on the left or the right?": the emergency check knows "left side"
  const said = turns.map((x, i) => (turns[i - 1]?.next === 'side' && x.said.trim().split(/\s+/).length < 3 ? `${x.said}${TE_SCRIPT.test(x.said) ? ' వైపు' : /edama|kudi/i.test(x.said) ? ' vaipu' : ' side'}` : x.said)).join(', ')
  return { own: !!topic, topic: topic ?? (asked === 'place' ? null : findTopic(said) ?? guessTopics(said)[0] ?? null), asked, lang, said, first: turns[0].said, facts, done: turns.flatMap((x) => x.next ?? []) }
}

const ACK: Record<Ask, [string, string]> = { side: ['Okay.', 'సరే.'], place: ['I see.', 'అర్థమైంది.'], since: ['Thank you.', 'సరే, అర్థమైంది.'], strong: ['I understand.', 'అర్థమైంది.'], stops: ['Okay.', 'సరే.'] }
const LEAVE = /\b(stop|enough|that'?s all|no more( questions)?|leave it|skip|never ?mind|thank(s| you)|dhanya\w*|chaa?lu|vadd?h?u|vadileyi|aapu|aapandi)\b|చాలు|వద్దు|వదిలే|ఆపు|ఆపండి|ధన్యవాద|థాంక్స్|థ్యాంక్స్/
const DONT_KNOW = /\b(don'?t know|do not know|not sure|no idea|can'?t say|teli[yv]\w*|theli[yv]\w*)\b|తెలియ|తెలీ/
const GONE = /^\W*((it|pain|the pain|noppi|now)\W+)?(is |has |'s )?(gone|better|fine|stopped|reduced|tagg?indi|thagg?indi|poyindi)( now)?\W*$|^(నొప్పి )?(ఇప్పుడు )?(తగ్గింది|తగ్గిపోయింది|పోయింది)\W*$/
/** Troubles that may be named in an answer without being a new one: "yes, I can't sleep". */
const IN_THE_WAY = ['sleep-problems', 'pain-and-sleep', 'walking-stairs-pain', 'tiredness-weakness', 'leg-weakness']

/** Is this an answer to her open question? A new trouble named in it, or a question of their own, wins over her question. */
export function answersTo(talk: Talk, input: BrainInput): boolean {
  const t = normalize(input.utterance)
  if (GONE.test(t) || PREGNANT.test(t) || (t.split(' ').length <= 6 && (LEAVE.test(t) || DONT_KNOW.test(t)))) return true
  const said = factsIn(input.utterance, input.now, talk.asked)
  if (said[talk.asked] === undefined && !(talk.own && t.split(' ').length <= 7 && Object.keys(said).length)) return false // "since two days" to "where exactly?"
  const other = talk.asked === 'place' ? null : findTopic(input.utterance)
  return !other || other === talk.topic || (other.days > 0 && !complains(t)) || (talk.asked === 'stops' && IN_THE_WAY.includes(other.id))
}

const SUDDEN = /\b(sudden\w*|all at once|okkasari\w*|unn?attundi|unnatlundi)\b|ఒక్కసారిగా|ఉన్నట్టుండి|ఉన్నట్లుండి|అకస్మాత్తుగా|హఠాత్తుగా/
/** What was said so far with this answer, as one sentence. "In my chest" to "where exactly?" is a pain in the chest. */
export function together(talk: Talk, answer: string): string {
  const strong = talk.asked === 'strong' ? factsIn(answer, new Date(), 'strong').strong ?? 0 : 0
  if (strong >= 8 && ['headache', 'migraine'].includes(talk.topic?.id ?? '') && SUDDEN.test(normalize(`${talk.said} ${answer}`))) return `${talk.said}, ${answer}, sudden severe headache`
  const side = talk.topic?.id === 'swelling-feet' ? factsIn(answer, new Date(), talk.asked).side : undefined
  if (side && side !== 'both') return `${talk.said}, ${answer}, ${talk.lang === 'te' ? 'ఒక కాలు వాచింది' : 'one leg is swollen'}` // can be a clot
  const pain = talk.asked !== 'place' && !factsIn(answer, new Date(), talk.asked).place ? '' : TE_SCRIPT.test(answer) ? ' నొప్పి' : talk.lang === 'te' ? ' noppi' : ' pain'
  return `${talk.said}, ${answer}${pain}`
}

/** "In the front", "on the left": a position and no part of the body. With the closeness of words a headache "in the front" became the shin, and a leg "on the left" a kidney stone. */
const POSITION = /\b(?:it|is|it's|its|on|in|at|the|my|only|just|mostly|sides?|parts?|area|portion|of|one|both|left|right|front|back|top|middle|cent(?:er|re)|inside|outside|upper|lower|low|bottom|behind|up|down|all|over|everywhere|whole|around|here|there|pain|hurts?|mundu|venak\w*|paina|pai|kinda|madhya\w*|lopala?|antha|antata|motham|mottham|edama|kudi|oka|rendu|vaipu\w*|pakka\w*)\b|ముందు|వెనక\S*|పైన|కింద|మధ్యలో|లోపల|అంతా|అంతటా|మొత్తం|ఎడమ|కుడి|ఒక|రెండు|వైపు\S*|పక్క\S*|భాగం\S*/g
const positionOnly = (t: string) => !/[\p{L}\p{N}]/u.test(t.replace(POSITION, ' '))

/** After an answer: her next question, or what it all adds up to. */
export function goOn(talk: Talk, input: BrainInput): BrainReply {
  const lang = input.lang ?? (TE_SCRIPT.test(input.utterance) ? 'te' : talk.lang) // "7" does not change the language
  const reply = (text: string, listenAgain: boolean): BrainReply => ({ text, lang, actions: [], source: 'rules', listenAgain })
  const t = normalize(input.utterance)
  if (GONE.test(t)) return reply(pick(lang, ...GLAD), false)
  const told = factsIn(input.utterance, input.now, talk.asked)
  const facts = { ...talk.facts, ...told }
  const placed = talk.asked === 'place' || !!told.place
  // She got another fact than the one she asked for: she takes it, and asks once more.
  const missed = facts[talk.asked] === undefined && Object.keys(told).length > 0 && talk.done.filter((a) => a === talk.asked).length < 2
  const done = missed ? talk.done.filter((a) => a !== talk.asked) : talk.done
  const leave = LEAVE.test(t) && t.split(' ').length <= 6
  const both = together(talk, input.utterance)
  // The place can point to something else than the first answer did: "my stomach hurts", "on the right, under the ribs". So can "I am pregnant".
  const limb = !talk.topic && LIMBS.some(([re]) => re.test(normalize(talk.first)))
  const guessed = findTopic(both, input)
  const where = placed && positionOnly(limb ? t.replace(/\b(?:legs?|arms?|hands?|kaa?lu|cheyyi)\b|కాలు|చెయ్యి|చేయి/g, ' ') : t) && guessed?.id !== 'heart-stroke-signs' && !(!talk.topic && !limb && /\bback\b/.test(t)) // "I have pain" … "back"
  const keyed = !where || (talk.topic && /\b(all over|everywhere|whole)\b/.test(t)) ? undefined : topicHits(limb ? talk.said : both.replace(/\bbottom\b/g, 'lower').replace(/\b(left|right)\b(?! side)/g, '$1 side')).find((x) => x.key !== 'side pain' && !(limb && x.topic.id === 'body-pain'))?.topic // "headache" … "on the left"
  const found = where ? keyed && forPerson(keyed, both) : guessed
  const unclear = !talk.topic && talk.asked === 'place' && (facts.place === undefined || (where && !found)) && !leave && talk.done.length < 2
  const there = unclear ? null : (placed || (PREGNANT.test(t) && !PREGNANT.test(normalize(talk.said)))) && !leave ? found ?? (talk.topic ? null : guessTopics(both)[0] ?? findTopic(talk.said) ?? TOPICS.find((x) => x.id === 'body-pain')!) : null
  if (there && there !== talk.topic && (!talk.topic || (!there.days && there.id !== 'eye-pain-light') || isPain(there))) return about(there, { ...input, utterance: both }, lang, { facts, asked: [...done] })
  if (unclear) return reply(`${pick(lang, 'Tell me the place in one word, such as the knee, the back or the chest.', 'ఆ చోటు ఒక్క మాటలో చెప్పండి, ఉదాహరణకు మోకాలు, నడుము లేదా ఛాతీ.')} ${pick(lang, ...ASKS.place)}`, true)
  if (!talk.topic) return reply(pick(lang, 'All right. If it gets worse, or you feel very unwell, call 112 or say "help".', 'సరే. నొప్పి పెరిగినా, బాగా ఇబ్బందిగా అనిపించినా 112కి ఫోన్ చేయండి, లేదా "సహాయం కావాలి" అనండి.'), false)
  const next = leave ? null : nextAsk(talk.topic, facts, done)
  return next ? reply(`${pick(lang, ...ACK[talk.asked])} ${pick(lang, ...ASKS[next])}`, true) : reply((leave ? pick(lang, 'All right. ', 'సరే. ') : '') + verdict(talk.topic, facts, lang, leave), false)
}

/** Her question got words she does not know. She says so, names the safe way, and asks once more. */
function lost(talk: Talk, input: BrainInput, reply: (text: string, listenAgain: boolean) => BrainReply): BrainReply {
  const te = input.lang ? input.lang === 'te' : TE_SCRIPT.test(input.utterance) || talk.lang === 'te'
  const again = talk.done.filter((a) => a === talk.asked).length < 2
  const text = te ? 'నాకు అది సరిగా అర్థం కాలేదు. ఇది కొత్తగా మొదలైనా, ఎక్కువవుతున్నా ఈరోజే డాక్టర్‌ని కలవండి. ప్రమాదం అనిపిస్తే 112కి ఫోన్ చేయండి.' : 'I did not understand that. If it is new or getting worse, please see a doctor today. In danger, call 112.'
  return { ...reply(`${text}${again ? ` ${ASKS[talk.asked][te ? 1 : 0]}` : ''}`, again), lang: te ? 'te' : 'en' }
}

/** "Since two days" when she had asked nothing: she takes it, instead of saying that she cannot answer. */
export function bareFact(input: BrainInput, lang: Lang): BrainReply | null {
  const last = before(input).at(-1)?.text
  if (!last || input.utterance.trim().split(/\s+/).length > 5) return null
  if (!samePerson(saidLately(input).slice(-1), input.utterance).length) return null // "my baby has fever" … "I cannot sleep"
  const fact = (asked?: Ask) => Object.keys(factsIn(input.utterance, input.now, asked)).length > 0
  // After a warning it never gets softer, and a bare "8" is the pain.
  const hospital = /go to a hospital now|ఇప్పుడే ఆసుపత్రికి/i.test(last)
  if ((hospital || /talk to a doctor today|ఈరోజే డాక్టర్‌తో మాట్లాడండి/i.test(last)) && (fact() || fact('strong'))) {
    return { text: hospital ? pick(lang, 'Thank you for telling me. Please do not wait: go to a hospital now, and if it gets worse, call 112.', 'చెప్పినందుకు ధన్యవాదాలు. ఆగకండి, ఇప్పుడే ఆసుపత్రికి వెళ్ళండి. ఎక్కువైతే 112కి ఫోన్ చేయండి.')
      : pick(lang, 'Thank you for telling me. Please talk to a doctor today, and if it gets worse, call 112.', 'చెప్పినందుకు ధన్యవాదాలు. ఈరోజే డాక్టర్‌తో మాట్లాడండి. ఎక్కువైతే 112కి ఫోన్ చేయండి.'), lang, actions: [], source: 'rules', listenAgain: false }
  }
  if (!TOPICS.some((t) => tells(last, t)) || !fact()) return null
  return { text: pick(lang, 'Thank you for telling me. If it is getting worse, or any warning sign I mentioned shows up, please see a doctor today.', 'చెప్పినందుకు ధన్యవాదాలు. ఎక్కువవుతున్నా, నేను చెప్పిన ప్రమాద సూచనల్లో ఏదైనా కనిపించినా ఈరోజే డాక్టర్‌ని కలవండి.'), lang, actions: [], source: 'rules', listenAgain: false }
}

const GLAD: [string, string] = ["I'm glad it is better. Tell me if it comes back.", 'తగ్గిందని విని సంతోషంగా ఉంది. మళ్ళీ వస్తే నాకు చెప్పండి.']

/** Has she said in the last ten minutes that she is not a doctor? Then not again. */
export const toldNotADoctor = (input: BrainInput) => input.history.some((x) => x.role === 'sara' && input.now.getTime() - x.at < 10 * 60_000 && NOT_A_DOCTOR.some((s) => x.text.includes(s)))

/** What Sara knows about a topic, and her first question about it. */
function about(topic: Topic, input: BrainInput, lang: Lang, o: { noted?: boolean; unsure?: boolean; facts?: Facts; asked?: Ask[] }): BrainReply {
  const heardNow = normalize(input.utterance)
  const takesMeds = input.state.medicines.some((m) => m.active) && /pharmac|paracetamol|antacid|tablet|cream|syrup|lotion/i.test(topic.en)
  const facts = o.facts ?? factsIn(input.utterance, input.now)
  const next = nextAsk(topic, facts, o.asked)
  const text = [
    o.unsure ? pick(lang, `I think you mean ${nameOf(topic.id, false)}. If not, tell me in other words.`, `మీరు చెప్తున్నది ${nameOf(topic.id, true)} గురించి అనుకుంటున్నాను. కాకపోతే ఇంకోలా చెప్పండి.`) : '',
    o.noted ? pick(lang, ...NOTED) : '',
    lang === 'te' ? topic.te : topic.en,
    (PREGNANT.test(heardNow) || (input.state.profile.conditions.some((c) => /pregnan|గర్భ/i.test(c)) && mine(input))) && !/pregnan|delivery|labour|breastfeeding|baby/.test(topic.id)
      ? pick(lang, 'Because of the pregnancy, tell the doctor about this, and take no medicine without asking, not even one from the shop.', 'గర్భంతో ఉన్నారు కాబట్టి ఈ విషయం డాక్టర్‌కి చెప్పండి, అడగకుండా ఏ మందూ వేసుకోకండి, షాపులో దొరికేవి కూడా.') : '',
    takesMeds ? pick(lang, 'You take regular medicines, so ask your doctor or pharmacist before you take anything new.', 'మీరు రోజూ మందులు వాడుతున్నారు కాబట్టి, కొత్తగా ఏ మందైనా వేసుకునే ముందు మీ డాక్టర్‌ని లేదా ఫార్మసిస్ట్‌ని అడగండి.') : '',
    toldNotADoctor(input) ? '' : pick(lang, ...NOT_A_DOCTOR),
    next ? pick(lang, ...ASKS[next]) : topic.days ? verdict(topic, facts, lang) : '', // "loose motions for five days": nothing left to ask
  ].filter(Boolean).join(' ')
  return { text, lang, actions: [], source: 'rules', listenAgain: !!next }
}
export const NOTED: [string, string] = ["I'm sorry you're not feeling well. I've noted it in today's check-in.", 'మీకు బాగోలేదని విని బాధగా ఉంది. ఈరోజు చెక్-ఇన్‌లో నోట్ చేశాను.']

/** The offline health answer, or null when the sentence is about no topic Sara knows. `noted`: this turn also went into the check-in. */
export function healthReply(input: BrainInput, lang: Lang, noted = false): BrainReply | null {
  const reply = (text: string, listenAgain: boolean): BrainReply => ({ text, lang, actions: [], source: 'rules', listenAgain })
  const last = before(input).at(-1)
  // "Is it about a headache, or a migraine?" was asked: yes, no, one of the two, or something else altogether.
  const q = last?.text ?? ''
  const inTelugu = q.includes(IS_IT[1])
  const asked = [isItAbout, orAbout].map((half) => TOPICS.find((t) => q.includes(half(t, inTelugu)))).filter((t) => !!t)
  const answer = normalize(input.utterance)
  const named = asked.length && answer.split(' ').length <= 4 ? guesses(answer.replace(NO, '')).find((g) => g.near >= 0.03 && asked.some((t) => t.id === g.id)) : undefined // "gas"
  const chosen = !asked.length ? null : SECOND.test(answer) ? asked[1] ?? asked[0] : YES.test(answer) ? asked[0] : asked.find((t) => t.id === named?.id) ?? null
  if (asked.length) lang = input.lang ?? (inTelugu ? 'te' : 'en') // "gas", "rendodi": one word does not change the language
  if (asked.length && !chosen && NO.test(answer)) {
    return reply(pick(lang, 'All right. Tell me in a few words what the trouble is and where, such as "my ear hurts" or "fever for two days".', 'సరే. ఇబ్బంది ఏమిటో, ఎక్కడో కొన్ని మాటల్లో చెప్పండి. ఉదాహరణకు "చెవి నొప్పి" లేదా "రెండు రోజులుగా జ్వరం".'), true)
  }
  const waiting = !!last && asksFor(last.text) // her question comes first: "since Sunday" is an answer, not a new trouble
  const where = chosen || waiting ? null : vague(answer)
  if (where) return reply([noted ? pick(lang, ...NOTED) : '', noted && where[0].startsWith("I'm sorry") ? '' : pick(lang, ...where), pick(lang, ...ASKS.place)].filter(Boolean).join(' '), true)
  const found = chosen ?? findTopic(input.utterance, input)
  const guess = found || waiting || !/[\p{L}\p{N}]/u.test(answer.replace(NOTHING_MORE, ' ')) ? [] : guessTopics(input.utterance, input) // "since yesterday" alone is about nothing
  if (guess.length === 2) {
    return reply(`${pick(lang, 'If someone is in danger now, call 112 or say "help".', 'ఎవరైనా ఇప్పుడు ప్రమాదంలో ఉంటే 112కి ఫోన్ చేయండి, లేదా "సహాయం కావాలి" అనండి.')} ${pick(lang, 'I want to be sure I understood you.', 'మిమ్మల్ని సరిగ్గా అర్థం చేసుకోవాలని అడుగుతున్నాను.')} ${isItAbout(guess[0], lang === 'te')}${orAbout(guess[1], lang === 'te')}`, true)
  }
  const topic = found ?? guess[0]
  if (topic) {
    if (BETTER.test(answer) && !BUT.test(answer)) return reply(pick(lang, ...GLAD), false)
    const asking = chosen && before(input).at(-2)?.text // "Yes" to "Is it about …?": what was said before that counts
    return about(topic, asking ? { ...input, utterance: `${asking}. ${input.utterance}` } : input, lang, { noted, unsure: !!guess.length })
  }
  if (!waiting) return null
  // Neither an answer nor a new trouble: she goes on, and does not ask the same thing twice.
  const talk = openTalk(input)
  // She asked something and does not know what she got: she never says "keep up the care" to words she did not understand.
  return talk && !requests(answer) ? (answersTo(talk, input) || (!talk.topic && talk.asked === 'place') ? goOn(talk, input) : lost(talk, input, reply)) : null
}
