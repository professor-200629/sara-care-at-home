// "I took my BP tablet": which medicine of the list is that? A wrong guess leaves the real one open, she reminds again, and it is taken twice.
// So a medicine is meant only when exactly one fits and every other one is known to be for something else. In all other cases Sara asks.
// shortcut: names in Latin letters only, a name written in Telugu script counts as unknown (then she asks). Add Telugu names when people type them.
import type { Medicine } from '../core/types'
import { HAS_DIABETES } from './signs'

interface Kind {
  en: string
  te: string
  said: string // what people call it
  names: RegExp // Indian names and the usual endings of the group
  daily?: true // taken for years: it must be in the list, so she asks. "A gas tablet" can be one from the shop.
}
const BP = String.raw`dipine|sartan|[a-z]pril\b|olol\b|alol\b|thiazide|thalidone|indapamide|prazosin|clonidine|methyldopa|amlo|telma|telsar|telvas|telmi|losa|olme|repace|cilacar|cilni|concor|nebi|metolar|seloken|tenormin|\baten\b|covance|cardace|envas|minipress|arkamin`
const KINDS: Kind[] = [
  { en: 'BP', te: 'బీపీ', daily: true, said: String.raw`\bb\.?p\b\.?|\bblood pressure\b|\bpressure\b|\bhypertension\b|బ[ిీ][. ]?ప[ిీ]\.?|రక్తపోటు|ప్రెషర్`, names: new RegExp(BP, 'i') },
  { en: 'sugar', te: 'షుగర్', daily: true, said: String.raw`\bsugar\b|\bdiabet\w+\b|షుగర్|మధుమేహం|డయాబెటిస్|చక్కెర`,
    names: new RegExp(`${HAS_DIABETES.source}|gluco|glimy|gemer|zoryl|glynase|tenelig|trajenta|jalra|istamet|zita|cetapin|obimet|jardiance|forxiga|rybelsus|ozempic|insulin`, 'i') },
  { en: 'cholesterol', te: 'కొలెస్ట్రాల్', daily: true, said: String.raw`\bcholest\w+\b|కొలెస్ట్రాల్|కొలస్ట్రాల్`, names: /statin|fibrate|ezetimibe|atorva|storvas|rosuva|rozavel|crestor|lipitor|lipikind|tonact/i },
  { en: 'thyroid', te: 'థైరాయిడ్', daily: true, said: String.raw`\bthyr?oid\b|థైరాయిడ్`, names: /thyro|eltroxin|carbimazole/i },
  // Many blood pressure tablets are also for the heart.
  { en: 'the heart', te: 'గుండె', daily: true, said: String.raw`\bheart\b|\bcardiac\b|\bblood thinn\w+\b|\bgunde\b|గుండె`, names: new RegExp(`${BP}|aspirin|ecosprin|clopi|plavix|deplatt|ticagrelor|brilinta|prasugrel|warfarin|acitrom|xaban|xarelto|eliquis|sorbitrate|isosorb|nitro|ranolazine|ivabradine|digoxin|lanoxin`, 'i') },
  { en: 'gas', te: 'గ్యాస్', said: String.raw`\bgas\b|\bacidity\b|\bgastric\b|గ్యాస్|అసిడిటీ|ఎసిడిటీ`, names: /prazole|\bpan\b|pantop|pantocid|omez|razo|rabe|ranitidine|rantac|famotidine|digene|gelusil|nexpro/i },
  { en: 'pain or fever', te: 'నొప్పి లేదా జ్వరం', said: String.raw`\b(?:(?:head|back|body|knee|leg|tooth|stomach) ?)?(?:pains?|aches?)\b|\bfever\b|\b\w*noppu?i?l?a?\b|\bjwaram\b|\bjvaram\b|[ఀ-౿]*నొప్పి|నొప్పుల|జ్వరం|జ్వరాని`,
    names: /paracetamol|acetaminophen|dolo|crocin|calpol|combiflam|ibuprofen|brufen|fenac|zerodol|voveran|tramadol|etoricoxib|naproxen|disprin|meftal|\bsumo\b/i },
  { en: 'vitamins', te: 'విటమిన్', said: String.raw`\bvitamins?\b|\bcalcium\b|\biron\b|\bb ?(?:12|complex)\b|\bd3\b|విటమిన్|కాల్షియం|క్యాల్షియం|ఐరన్`, names: /\bvit|calci|shelcal|\biron|ferr|folic|livogen|orofer|autrin|becosule|neurobion|cobal|\bd3\b|\bb ?12\b|zinc|supradyn|revital|uprise/i },
  { en: 'cold or allergy', te: 'జలుబు లేదా అలర్జీ', said: String.raw`\b(?:cold|cough|allergy|asthma|sleep(?:ing)?|jalubu|daggu|nidra)\b|జలుబు|దగ్గు|అలర్జీ|ఎలర్జీ|ఆస్తమా|నిద్ర`, names: /cetiriz|cetzine|montair|montek|montelukast|allegra|fexofen|avil\b|okacet|deriphyllin|asthalin|alprazolam|zolpidem|melatonin/i },
]

const MED = String.raw`(?:medicines?|medications?|meds|tablets?|pills?|capsules?|doses?|మందులు|మందు|మాత్రలు|మాత్ర|టాబ్లెట్లు|టాబ్లెట్|గోలీ|mandulu|mandu|maatralu|maatra|matralu|matra|goli)`
const SAID = `(?:${KINDS.map((k) => k.said).join('|')})`
const AND = String.raw`(?:\s*,|\s+and|\s+or|\s+mariyu|\s+మరియు)?\s+(?:(?:my|the|also|one|a|naa|oka|నా|ఒక)\s+)*`
const RUN = `${SAID}(?:${AND}${SAID})*`
const BEFORE = String.raw`${RUN}(?:\s*(?:కోసం|కి|కు)|\s+(?:kosam|ki|ku))?\s+${MED}` // "BP and sugar tablets", "బీపీకి మాత్ర", "bp ki tablet"
const AFTER = String.raw`${MED}\s+(?:for|of)\s+(?:(?:my|the|high|low)\s+)*${RUN}` // "the tablet for my BP"
const PHRASE = new RegExp(String.raw`(?<![ఀ-౿])(?:${BEFORE}|${AFTER})(?:${AND}(?:${BEFORE}|${AFTER}))*`, 'g')

export interface Purpose {
  kinds: Kind[]
  meds: Medicine[] | null // the medicines that are meant. Null: not clear, ask
  fits: number
  offer: Medicine[] // the ones it can be: those that fit and those Sara does not know. Empty: every medicine in the list is for something else
  daily: boolean
}

/** What the medicines in a (normalized) sentence are for. `t`: the sentence with "bp tablet" as "tablet xq0", so the rules can see what the verb acts on. */
export function purposes(text: string, active: Medicine[]): { t: string; found: Purpose[] } {
  const isFor = (k: Kind, m: Medicine) => k.names.test(m.name) || new RegExp(k.said, 'i').test(m.name)
  const unknown = active.filter((m) => !KINDS.some((k) => isFor(k, m)))
  const found: Purpose[] = []
  const t = text.replace(PHRASE, (phrase) => {
    const kinds = KINDS.filter((k) => new RegExp(k.said).test(phrase))
    const each = kinds.map((k) => active.filter((m) => isFor(k, m)))
    const fit = active.filter((m) => each.some((x) => x.includes(m)))
    const clear = each.every((x) => x.length === 1) && !unknown.length
    found.push({ kinds, meds: clear ? fit : null, fits: fit.length, offer: active.filter((m) => fit.includes(m) || unknown.includes(m)), daily: kinds.some((k) => k.daily) })
    return `${new RegExp(MED).exec(phrase)![0]} xq${found.length - 1}`
  })
  return { t, found }
}
