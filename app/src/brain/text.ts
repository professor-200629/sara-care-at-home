// Text helpers shared by the emergency check, the offline rules and the AI layer.
// Everything here is offline, synchronous and cheap.
import type { Lang } from '../core/types'

/** Any Telugu letter (block U+0C00–U+0C7F). */
export const TE_SCRIPT = /[ఀ-౿]/

/** Known voice-typing slips, fixed before any rule reads the text (lower-case input). */
const TYPOS: [RegExp, string][] = [
  // One word, written in several ways by people and by the speech recognizer
  [/ట(?:్యా|ే|ా)బ్(?:లె|లే|లి|ల)ట్/g, 'టాబ్లెట్'], [/టాబ్లెట్స్/g, 'టాబ్లెట్లు'],
  [/\bb(?:\. ?| )p\b\.?/g, 'bp'], [/(?<![ఀ-౿])బ[ిీ](?:[. ]ప[ిీ](?![ఀ-౿])\.?|ప[ిీ])/g, 'బీపీ'],
  [/(?<=సుకున్నా)నండి/g, 'ను'], [/(?<=sukunna)nandi\b/g, 'nu'],
  // "7వ నెల", "7va nela", "ఏడవ నెల": the rules know "ఏడో నెల", "edo nela"
  ...['రెండ', 'మూడ', 'నాలుగ', 'ఐద', 'ఆర', 'ఏడ', 'ఎనిమిద', 'తొమ్మిద'].map((m, i): [RegExp, string] => [new RegExp(`(?:(?<!\\d)${i + 2} ?[వో]|(?<![\\u0C00-\\u0C7F])${m}వ) ?నెల`, 'g'), `${m}ో నెల`]),
  ...['rendo', 'moodo', 'naalugo', 'aido', 'aaro', 'edo', 'enimido', 'tommido'].map((m, i): [RegExp, string] => [new RegExp(`\\b${i + 2} ?(?:va|vo|o|nd|rd|th)? nela(?!la|lu)`, 'g'), `${m} nela`]),
  [/ఖాళీ కడుపుతో/g, 'కడుపు ఖాళీగా'], [/\bkh?a+l[iy] kadupu ?tho?\b/g, 'kadupu khaali ga'], // an empty stomach, not "కడుపుతో" (pregnant)
  [/^(can ?not|can.?t) breathe\b/, "i can't breathe"], // "can't breathe when lying flat"
  [/\bchess (pain|pane)\b/g, 'chest pain'],
  [/\bchest pane\b/g, 'chest pain'],
  [/\b(hart|heart a) ?(attack|atack|tack)\b/g, 'heart attack'],
  [/\bheartattack\b/g, 'heart attack'],
  [/\b(seizer|sezure|seisure|siezure|seizur)\b/g, 'seizure'],
  [/\bchocking\b/g, 'choking'],
  [/\b(unconcious|unconsious|unconscius|uncounscious|unconsius|unconcius)\b/g, 'unconscious'],
  [/\bcolapsed\b/g, 'collapsed'],
  [/\b(breating|breathin)\b/g, 'breathing'],
  [/\bnot breeding\b/g, 'not breathing'],
  [/\bbreeding (a lot|heavily|badly|too much)\b/g, 'bleeding $1'],
  [/\bbleading\b/g, 'bleeding'],
  [/\bsu[ie]?c[ie]?de\b/g, 'suicide'],
  [/\bstrok\b/g, 'stroke'],
  [/\bface is dropping\b/g, 'face is drooping'],
  [/\b(anafilaxis|anaphalaxis)\b/g, 'anaphylaxis'],
  [/\balergic\b/g, 'allergic'],
  [/\bshort of breathe\b/g, 'short of breath'],
  [/\b(breeth|brethe|breth)\b/g, 'breathe'],
  [/\bpoisson\b/g, 'poison'],
  [/\bsnack bite\b/g, 'snake bite'],
  [/\bdizzi\b/g, 'dizzy'],
  [/\bb\.p\.?\b/g, 'bp'],
  [/\bspo\s?2\b|\bsp o2\b|\bo2 (level|saturation|sat)\b/g, 'oxygen'],
  [/\bbreath(e)? less\b/g, 'breathless'],
]

/** Lower-case, tidy spacing and invisible characters, fix known speech-to-text slips. Telugu script is kept as is. */
export function normalize(text: string): string {
  let t = (text || '')
    .normalize('NFC')
    .replace(/[​-‍﻿]/g, '') // zero-width joiners used in Telugu typing ("అపాయింట్‌మెంట్")
    .replace(/[‘’ʼ]/g, "'")
    .replace(/[“”]/g, '"')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
  for (const [re, to] of TYPOS) t = t.replace(re, to)
  return t
}

// Where the person is and who is not with them: it comes with any trouble and is not the trouble itself ("fever, and I am alone in my hostel room").
// "I feel alone", "I cannot bear to be alone" (ఉండలేక), "as if alone" (ఉన్నట్టు) and "I have nobody" are feelings and stay.
const WHERE = new RegExp([
  String.raw`(?<!\bfeel\w* (?:(?:so|very|really|too|all|quite|completely|totally) )*)\b(?:all )?alone\b`,
  String.raw`\b(?:room|hostel|int(?:i ?)?lo|ikkada|pakkana|daggara|thodu|todu)(?: ?lo)? evv?aru l(?:ee?|a)ru\b`,
  String.raw`\b(?:in |at )?(?:my |the |our )?(?:hostel|pg)(?: room)?(?: ?lo)?\b|\bin (?:my |the |our )?(?:room|flat)\b|\broom ?lo\b|\broom[ -]?mates?\b`,
  String.raw`\bv?ontari ?ga(?:ne)? (?:unn(?!at)|unt|und(?!al))\w*`,
  '(?:ఇంట్లో|ఇంటిలో|రూ(?:మ్|ం) ?లో|హాస్టల్ ?లో|ఇక్కడ|పక్కన|దగ్గర|తోడు) ఎవ(?:రూ|రు|్వరూ) లేరు',
  'ఒంటరిగా(?:నే)? (?:ఉ|వు)(?:న్న(?!ట్)|ంట|ండ(?!ల))[ఀ-౿]*',
  '(?<![ఀ-౿])హాస్టల్[ఀ-౿]*|(?<![ఀ-౿]|బాత్ )రూ(?:మ్|ం) ?(?:లో|మేట్)[ఀ-౿]*', // not బాత్‌రూమ్: people fall there
].join('|'), 'g')
// A trouble in the body, or something that does not work ("I cannot see well"): beside it "well", "fine" and "good" are no good news.
const TROUBLE = String.raw`pain\w*|hurt\w*|ach(?:e|es|ing)|sore|burn\w*|sting\w*|itch\w*|rash\w*|swell\w*|swollen|bleed\w*|blood|vomit\w*|nausea|dizz\w*|giddy|gas|loose|motions?|fever\w*|cough\w*|numb\w*|tingl\w*|weak\w*|cramps?|stiff\w*|lumps?|infect\w*|pus|blister\w*|blur\w*|sick|ill|unwell|trouble|difficult\w*|problems?|worse|nopp\w*|nopi\w*|neppi\w*|manta\w*|va+nth\w*|trenpu\w*|durada\w*|ubb\w*|vaapu|vapu|vaach\w*|jwaram|jvaram|daggu\w*|raktam|timmir\w*`
const TROUBLE_TE = 'నొప్పి|నొప్పులు|నెప్పి|నొస్త|మంట|వాంతి|వాంతు|త్రేన్పు|దురద|ఉబ్బ|వాచ|వాపు|విరేచన|మోషన్స్|జ్వరం|దగ్గు|రక్తం|తిమ్మిర'
const CANNOT = String.raw`\b(?:can'?t|cannot|can not|couldn'?t|unable to|not able to|hardly|barely|not (?:see|hear|sleep|walk|eat|breath|work|feel)ing)\b|\b\w+(?:a?tle\w*|a?tledu|lekapo\w*)\b|ట్లేదు|ట్లేవు|లేకపో|(?:డం|టం) లేదు`
const COMPLAINT = new RegExp(String.raw`\b(?:${TROUBLE})\b|${TROUBLE_TE}|${CANNOT}`)
const NO_TROUBLE = new RegExp([
  String.raw`\b(?:no|not any|without|don'?t have(?: any)?|do not have(?: any)?|no more|nothing)\s+(?:\w+\s+)?(?:${TROUBLE})\b`,
  String.raw`\b(?:can'?t|cannot) complain\b`,
  String.raw`\b(?:${TROUBLE})\s+(?:\w+\s+)?(?:ledu|levu)\b`,
  `(?:${TROUBLE_TE})[ఀ-౿]*\\s*(?:ఏమీ |ఏం )?(?:లేదు|లేవు)`,
].join('|'), 'g')
/** Normalized text: does the person complain of something? "No pain", "nothing hurts" and "నొప్పి లేదు" are no complaint. */
export const complains = (t: string): boolean => COMPLAINT.test(t.replace(NO_TROUBLE, ' '))

/** Normalized text without the words that only say where the person is. */
export const withoutPlace = (t: string): string => t.replace(WHERE, ' ')

// Romanized Telugu ("naaku chest lo chala noppi ga undi", "help cheyyandi"): words that are not English.
const TE_ROMAN_STRONG = new Set(
  (
    'naaku naku nenu neenu nannu meeru miru meeku maaku maa memu undi unnadi unnanu unnaanu unnaru ledu ledhu leadu ' +
    'cheyyandi cheyandi cheyyi cheyi chey chesanu chesaanu chesa cheppandi cheppu cheppara emiti enti entii ela eppudu ekkada evaru ' +
    'ivvala ivala eeroju eroju repu ninna ellundi gantalaku gantaki gantalaki mandu mandulu maatra maatralu matra matralu vesukunna ' +
    'vesukunnanu veskunna veskunnanu vesukoledu veskoledu tagaanu taagaanu tagesanu taagesa tagesa tinnanu tinnaanu tinna noppi nopi neppi ' +
    'noppiga chala chaala baaga bagaa bagunnanu bagunna bagundi bagaledu bagaaledu kavali kaavali ippudu inka kooda kuda ayindi aindi vachindi ' +
    'vastundi vastunnayi ammayi abbayi koduku kuthuru koothuru bharya bharta aayana nidra bhayam bhayamga bayam bayamga oopiri upiri swasa ' +
    'jwaram jvaram daggu jalubu neellu neeru annam bhojanam matladu matladandi matladu telugulo pettu pettandi gurinchi kosam daggara ' +
    'avunu kaadu sare pilavandi piluvu kapadandi kaapaadandi kapaadandi rakshinchandi aagatledu agatledu adatledu aadatledu padipoyanu ' +
    'padipoyindi padipoyadu tirugutunnayi thirugutunnayi vaanthulu vanthulu vaanthi vanthi raktam rakthum raktham gunde mokham kallu ollu ' +
    'roju vaaram varam saayantram sayantram udayam raatri rathri ratri madhyahnam podduna poddunna tondarga tondaraga twaraga ' +
    'ammaki nannaki ammayiki abbayiki kodukuki kuthuruki phone_cheyyi teesukolekapotunna teesukolekapothunna spruha tappindi ' +
    'kindapaddanu lechalekapotunna levalekapotunna lechatledu levatledu chachipovalani chanipovalani chavalani brathakalani bratakalani ' +
    'cheppandi chupinchu chupinchandi vesukovali veskovali emi enduku ekkuvaga ekkuva takkuva taggindi taggaledu vachayi'
  ).split(/\s+/),
)
const TE_ROMAN_WEAK = new Set(['lo', 'ga', 'ki', 'ku', 'tho', 'ante', 'amma', 'nanna', 'naa'])

/** Did the person speak Telugu: Telugu script, or Telugu words in English letters? */
export function isTelugu(text: string): boolean {
  if (TE_SCRIPT.test(text)) return true
  const words = normalize(text).replace(/[^a-z' ]/g, ' ').split(/\s+/).filter(Boolean)
  let strong = 0
  let weak = 0
  for (const w of words) {
    if (TE_ROMAN_STRONG.has(w)) strong++
    else if (TE_ROMAN_WEAK.has(w)) weak++
  }
  return strong >= 1 || weak >= 2
}

/** The language Sara answers in: the profile's language, but Telugu whenever the person spoke Telugu. */
export function replyLang(text: string, profileLang: Lang): Lang {
  return isTelugu(text) ? 'te' : profileLang
}

/** The language a reply is written in, so the right voice reads it: asked in English to "say it in Telugu", the AI answers in Telugu. */
export function writtenLang(text: string, fallback: Lang): Lang {
  const te = text.match(/[ఀ-౿]/g)?.length ?? 0
  const en = text.match(/[a-z]/gi)?.length ?? 0
  return te > en ? 'te' : en > te ? 'en' : fallback
}

const YOURS: Record<string, string> = { i: 'you', "i'm": "you're", "i've": "you've", "i'll": "you'll", me: 'you', my: 'your', mine: 'yours', myself: 'yourself' }
/** The person's words said back to them: "call my son" → "call your son". */
export const toYou = (text: string): string => text.replace(/\bI am\b/gi, 'you are').replace(/\b(?:I(?:'(?:m|ve|ll))?|me|my|mine|myself)\b/gi, (w) => YOURS[w.toLowerCase()])

/** Pick the English or Telugu wording. */
export const pick = (lang: Lang, en: string, te: string): string => (lang === 'te' ? te : en)

const EN_NUMBERS: Record<string, number> = {
  a: 1, an: 1, one: 1, single: 1, two: 2, couple: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, half: 0.5,
}
const TE_NUMBERS: Record<string, number> = {
  oka: 1, okka: 1, okati: 1, rendu: 2, moodu: 3, mudu: 3, naalugu: 4, nalugu: 4, aidu: 5, ayidu: 5, aaru: 6, aru: 6, edu: 7, enimidi: 8,
  tommidi: 9, padi: 10,
  ఒక: 1, ఒకటి: 1, ఒక్క: 1, రెండు: 2, మూడు: 3, నాలుగు: 4, ఐదు: 5, అయిదు: 5, ఆరు: 6, ఏడు: 7, ఎనిమిది: 8, తొమ్మిది: 9, పది: 10,
  పదకొండు: 11, పన్నెండు: 12,
}

/** "2", "two", "రెండు", "rendu" → 2. Null if the word is not a number. */
export function wordNumber(word: string): number | null {
  const w = word.toLowerCase()
  if (/^\d+(\.\d+)?$/.test(w)) return Number(w)
  if (w in EN_NUMBERS) return EN_NUMBERS[w]
  if (w in TE_NUMBERS) return TE_NUMBERS[w]
  return null
}

/** Split into sentences for filtering AI text. */
export function sentences(text: string): string[] {
  // A decimal point is not a sentence end: "5.7" stays whole, so "Take 2.5 tablets" is checked as one sentence.
  return (text.match(/(?:\d\.(?=\d)|[^.!?।])+[.!?।]*\s*/g) ?? [text]).map((s) => s.trim()).filter(Boolean)
}

/** Remove markdown and list marks: Sara's words are spoken. */
export function plainSpoken(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^\s*>+\s?/gm, '') // quote marks only at a line start: "Range > 40" keeps its ">"
    .replace(/[*_#`]+/g, '')
    .replace(/^\s*[-•]\s+/gm, '')
    .replace(/https?:\/\/\S+|www\.\S+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

// ---------------- Fuzzy matching (medicine and contact names) ----------------

const TE_CONSONANTS: Record<string, string> = {
  క: 'k', ఖ: 'kh', గ: 'g', ఘ: 'gh', ఙ: 'n', చ: 'ch', ఛ: 'ch', జ: 'j', ఝ: 'jh', ఞ: 'n', ట: 't', ఠ: 'th', డ: 'd', ఢ: 'dh', ణ: 'n',
  త: 't', థ: 'th', ద: 'd', ధ: 'dh', న: 'n', ప: 'p', ఫ: 'f', బ: 'b', భ: 'bh', మ: 'm', య: 'y', ర: 'r', ఱ: 'r', ల: 'l', ళ: 'l',
  వ: 'v', శ: 'sh', ష: 'sh', స: 's', హ: 'h',
}
const TE_VOWELS: Record<string, string> = {
  అ: 'a', ఆ: 'a', ఇ: 'i', ఈ: 'i', ఉ: 'u', ఊ: 'u', ఋ: 'ru', ఎ: 'e', ఏ: 'e', ఐ: 'ai', ఒ: 'o', ఓ: 'o', ఔ: 'au',
}
const TE_SIGNS: Record<string, string> = {
  'ా': 'a', 'ి': 'i', 'ీ': 'i', 'ు': 'u', 'ూ': 'u', 'ృ': 'ru', 'ె': 'e', 'ే': 'e', 'ై': 'ai', 'ొ': 'o', 'ో': 'o', 'ౌ': 'au', 'ం': 'm', 'ః': 'h',
}

/** Rough Telugu-script → Latin, for matching "మెట్‌ఫార్మిన్" to "Metformin". Not for display. */
export function teluguToLatin(text: string): string {
  let out = ''
  const chars = [...text]
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i]
    if (c in TE_CONSONANTS) {
      out += TE_CONSONANTS[c]
      const next = chars[i + 1]
      if (next === '్') i++ // virama: no vowel
      else if (next && next in TE_SIGNS) {
        out += TE_SIGNS[next]
        i++
      } else out += 'a'
    } else if (c in TE_VOWELS) out += TE_VOWELS[c]
    else if (c in TE_SIGNS) out += TE_SIGNS[c]
    else out += c
  }
  return out
}

/** A word as it sounds, whatever the script or the spelling: "thala", "tala" and "తల" give the same letters. */
export function sounds(word: string): string {
  return teluguToLatin(word.toLowerCase())
    .replace(/[^a-z0-9]/g, '')
    .replace(/ph/g, 'f')
    .replace(/th/g, 't')
    .replace(/dh/g, 'd')
    .replace(/sh/g, 's')
    .replace(/ck/g, 'k')
    .replace(/[cq]/g, 'k')
    .replace(/z/g, 's')
    .replace(/w/g, 'v')
    .replace(/y/g, 'i')
    .replace(/ee|ea/g, 'i')
    .replace(/oo|ou/g, 'u')
    .replace(/(.)\1+/g, '$1')
}

/** A spelling key that ignores the usual spelling differences: ph/f, double letters, long vowels, trailing "a". */
export function soundKey(word: string): string {
  return sounds(word).replace(/(?<=.{3})[aeiou]$/, '')
}

export function editDistance(a: string, b: string): number {
  if (a === b) return 0
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0]
    prev[0] = i
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j]
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1))
      diag = tmp
    }
  }
  return prev[b.length]
}

/** Everyday words that sound like a medicine: "them" is not Telma, "then" and "ten" are not Aten. */
const NO_NAME = /^(?:them|then|ten|tell|term|like|lime|along|among|eaten|folk|tella)$/

/** Does `name` (a medicine or person) occur in the utterance, allowing small spelling and transliteration differences? */
export function mentions(utterance: string, name: string): boolean {
  const target = name.toLowerCase().trim()
  if (!target) return false
  const t = normalize(utterance)
  if (t.includes(target)) return true
  const nameWords = target.split(/[^a-z0-9ఀ-౿]+/).filter((w) => w.length >= 3)
  if (!nameWords.length) return false
  const first = soundKey(nameWords[0])
  if (first.length < 3) return false
  const words = t.split(/[^a-z0-9ఀ-౿]+/).filter((w) => w && !NO_NAME.test(w))
  for (const w of words) {
    // Telugu case endings stuck to the name: "ప్రియకి", "metforminని", "priyaki"
    const forms = [w, w.replace(/(ki|ku|ni|nu|tho|ను|ని|కి|కు|తో|గారికి|గారు)$/, '')]
    for (const f of forms) {
      const k = soundKey(f)
      if (k.length < 3) continue
      if (k === first) return true
      const allowed = first.length >= 7 ? 2 : first.length >= 4 ? 1 : 0
      if (allowed && Math.abs(k.length - first.length) <= allowed && editDistance(k, first) <= allowed) return true
    }
  }
  return false
}

// Sara's name as the phone's recognizer writes it ("Hey Sara", "Sarah", "సారా"), with the greeting in front of it.
const WAKE = /(?:\b(?:hey|hi|hello|ok|okay)[\s,]+)?\bsa+ra+h?\b[\s,.!?]*|(?:(?:హే|ఈ|హాయ్|హలో|ఓకే)[\s,]+)?(?<![ఀ-౿])సారా(?![ఀ-౿])[\s,.!?]*/i

/** What was said to Sara when her name is in it ("Hey Sara, call my son" gives "call my son"). Null: her name is not in it. */
export function afterWake(text: string): string | null {
  if (!WAKE.test(text)) return null
  return text.replace(WAKE, ' ').replace(/\s+/g, ' ').trim()
}
