// Fits a finished answer to the person in the profile (Balu, 11 Dec 2026: Lakshmi is 68 and was told "if you are pregnant").
// Only for the speaker, never for a daughter or a friend they ask about. What Sara knows about them may take out what cannot be,
// add a line or raise a warning. It never lowers a warning: the emergency check comes first and does not look here to calm down.
import type { BrainInput, BrainReply, Profile } from '../core/types'
import { before, findTopic, mine, notPregnant, openTalk, PREGNANT, TOPICS } from './health'
import { CHECK_SUGAR } from './health/numbers'
import { PREGNANCY, swap, tells, versions, WATER } from './health/fit'
import { parseReadings } from './readings'
import { normalize, pick } from './text'

/** `not` is taken out first: "heart attack, heartburn" is still a heart. */
const ill = (p: Profile, re: RegExp, not = /^$/g) => p.conditions.some((c) => re.test(c.replace(not, ' ')))
const heart = (p: Profile) => ill(p, /heart|cardi|angina|bypass|\bstent|angioplast|\bcad\b|\bmi\b|infarct|valve|pace ?maker|atrial|\bafib\b|\bef ?\d|\bgunde|గుండె|హార్ట్/i, /heart ?burn|గుండె(?:ల్లో|లో)? మంట|gunde(?:llo|lo)? manta/gi)
const kidney = (p: Profile) => ill(p, /kidney|renal|dialysis|\bckd\b|\besrd\b|nephr|creatinine|కిడ్నీ|మూత్రపిండ|డయాల|క్రియాటిన/i, /(?:kidney|renal) stones?|stones? in (?:the )?kidneys?|(?:కిడ్నీ|మూత్రపిండా?)(?:ల్లో|లో)? (?:రాళ్\S*|రాయి)/gi) // with stones a lot of water is right
const littleWater = (p: Profile) => kidney(p) || ill(p, /heart fail|cardiac fail|weak heart|cardiomyopath|\bchf\b|\bef ?\d|హార్ట్ ఫెయిల్|గుండె (?:బలహీన|వైఫల్య|ఫెయిల్)/i)
const stroke = (p: Profile) => ill(p, /stroke|paraly|\btia\b|brain (?:clot|bleed|attack|h[a]?emor)|pa[a]?ksh?a ?va[a]?t|పక్షవాత|స్ట్రోక్|పెరాల/i, /(?:heat|sun) ?stroke|వడ ?దెబ్బ/gi)
const diabetes = (p: Profile) => ill(p, /diabet|sugar|\bdm\b|\bt[12]dm\b|madhumeh|chakkera|షుగర్|మధుమేహ|డయాబె|చక్కెర/i)
const weakDefence = (p: Profile) => ill(p, /cancer|chemo|tumou?r|carcinoma|sarcoma|radiation|radiotherap|leuk|lymphom|myeloma|transplant|క్యాన్సర్|కేన్సర్|కీమో|రేడియేషన్|ట్యూమర్|ట్రాన్స్‌?ప్లాంట్|(?:కిడ్నీ|లివర్|కాలేయ|మూత్రపిండ|గుండె|మజ్జ|అవయవ)\S* మార్పిడి/i, /^(?!.*(?:chemo|radiation|not |కీమో)).*(?:family|cured|కుటుంబ|నయమ).*|hair transplant\S*/gi)

/** Fever during cancer treatment is a hospital matter. Her words together with what the profile knows, for the emergency check. */
export function withIllness(input: BrainInput): string | null {
  const p = input.state.profile, t = normalize(input.utterance).replace(/చలి ?కాలం\S*|\bchali ?k[a]+lam\w*/g, '')
  if (heart(p) && GAS_IN_CHEST.test(t) && !/shirt|blouse|\bbra\b|dress|jacket|workout/.test(t) && mine(input)) return 'I have chest pain' // how people with a sick heart often tell a heart attack
  const shivers = /shiver|chills?\b|vanuku|వణుకు|చలి/.test(t)
  const said = Number(/(\d{2,3}(?:\.\d+)?) ?(?:degrees? )?(?:temperature|temp\b|fever|on the thermometer)/.exec(t)?.[1] ?? 0)
  const f = parseReadings(t).tempF ?? (said >= 35 && said <= 43 ? said * 1.8 + 32 : said >= 94 && said <= 110 ? said : 0)
  if (weakDefence(p) && f >= 100.4 && !PAST.test(t) && mine(input)) return 'I am on chemotherapy. I have fever.'
  if (!weakDefence(p) || (NO_FEVER.test(t) && !(shivers && /\bbut\b|\bkaa?ni\b|కానీ|కాని/.test(t))) || (PAST.test(t) && !AND_NOW.test(t)) || !mine(input)) return null
  if (f && f < 100.4 && !shivers) return null
  return `I am on chemotherapy. ${f >= 100.4 || findTopic(t)?.id === 'fever' ? 'I have fever. ' : ''}${t}`
}
const GAS_IN_CHEST = /\b(?:gas|tight\w*|heav\w*|pressure|uneas\w*|discomfort|baruvu\w*)\b.*\b(?:chest|chaa?th?i|gunde)|\b(?:chest|chaa?th?i|gunde)\w*\b.*\b(?:gas|tight\w*|heav\w*|pressure|uneas\w*|discomfort|baruvu\w*)|(?:ఛాతీ|ఛాతి|గుండె)\S* .*(?:గ్యాస్|బరువు|పట్టేసి|బిగుతు)/
/** No fever now: "I don't have fever", "the temperature is normal", "remind me to check my temperature". */
const NO_FEVER = /\b(?:no|not|never|without|have ?n.t|do ?n.t have|did ?n.t (?:get|have)|is ?n.t)(?: (?:any|a|the|having|getting|got|have|had))* (?:fever|temperature|chills|shivering)\b|\b(?:fever|temperature|jwaram|jaram)\b(?: (?!not\b|n.t)[\w']+){0,2} (?:normal|gone(?! up)|went(?! up)|ledu|raa?ledu|taggindi|taggipoyindi|poyindi)\b|(?:జ్వరం|ఫీవర్|టెంపరేచర్)(?: \S+)? (?:లేదు|రాలేదు|తగ్గింది|తగ్గిపోయింది|పోయింది|నార్మల్)|\bremind\b|\b(?:check|measure) (?:my |the )?temperature (?:daily|every|twice|at \d)|\b(?:afraid|scared|fear) of (?:getting )?(?:a )?fever|\bwhat is (?:a |the )?(?:\w+ )?fever|\bfever (?:meaning|ante (?:enti|emiti))|జ్వరం అంటే ఏ/
const PAST = /\blast (?:week|month|year)|(?:weeks?|months?|years?) (?:ago|back)\b|గత (?:వారం|నెల|సంవత్సరం|ఏడాది)|(?:వారాల|వారం|నెలల|నెల|ఏళ్ళ|ఏళ్ల|ఏడాది) క్రితం/
const AND_NOW = /chemo|radiation|\bnow\b|today|since|\bfrom\b|again|ippud|malli|nun[cd]h?[ie]|కీమో|ఇప్పుడ|ఈరోజ|నుం|మళ్ళీ|మళ్లీ/ // "chemo two weeks ago, now fever"

/** "If this is new, or only on one side, call 112", she had said to somebody who had a stroke. "Since this morning" or "on the left" to that is an emergency, not a fact to note. */
export function strokeAgain(input: BrainInput): boolean {
  const last = before(input).at(-1)?.text ?? '', t = normalize(input.utterance).replace(/[.,!?]/g, ' ').replace(/\s+/g, ' ').trim()
  if (![...STROKE_BEFORE, ...SINCE_TODAY].some((x) => last.includes(x)) || !mine(input)) return false
  if (SINCE_TODAY.some((x) => last.includes(x)) && /^(?:yes|yeah|avunu|haa|అవును)\b|^అవును/.test(t)) return true
  return t.split(' ').length <= 8 && NEW.test(t) && !t.replace(NEW_ALL, ' ').replace(ANSWER, ' ').trim()
}
/** The whole answer must be made of these: "good morning" or "now I am ok" is not one. */
const NEW_WORDS = String.raw`\b(?:new|newly|today|now|sudden|suddenly|morning|last night|yesterday|hours?|minutes?|mins|just (?:now|came|started)|left|right|one|single|kott?h?a(?:ga)?|okkasari(?:ga)?|ippud\w*|ee ?roj\w*|ivv?ala|podd?una\w*|ninna\w*|edama|kudi|oka|okka)\b|కొత్త\S*|ఇప్పుడ\S*|ఈ ?రోజ\S*|ఇవాళ\S*|ఉదయ\S*|పొద్దున\S*|నిన్న\S*|గంట\S*|ఒక్కసారి\S*|హఠాత్తు\S*|ఉన్నట్టుండి|అకస్మా\S*|ఎడమ|కుడి|ఒకే|ఒక్క|ఒక(?=\s|$)`
const NEW = new RegExp(NEW_WORDS), NEW_ALL = new RegExp(NEW_WORDS, 'g')
const ANSWER = /\b(?:yes|yeah|avunu|haa|it'?s?|is|has|this|that|was|start(?:ed|s)?|began|begun|came|come|happen(?:ed|s)?|only|since|from|for|in|on|the|my|a|an|at|about|around|few|some|of|sides?|arms?|legs?|hands?|face|foot|body|both|early|back|ago|before|\d+|two|three|four|five|six|undi|vundi|vachindi|modal\w*|ayyindi|nun[cd]h?[ie]|maa?trame|pakka\w*|vaipu\w*|cheyyi|chetu\w*|kaa?lu|kaa?li\w*|gantal\w*|rendu|moodu)\b|అవును|అండి|ఇది|మొదల\S*|స్టార్ట్|అయ్యింది|అయింది|వచ్చి\S*|ఉంది|నుం\S*|క్రితం|మాత్రమే|పక్క\S*|వైపు\S*|చెయ్యి\S*|చేయి|చేతి\S*|కాలు\S*|కాలి\S*|రెండు|మూడు/g
/** What a new stroke looks like in somebody who had one, told as everyday clumsiness. */
const CLUMSY = /\b(?:can ?not|can.t|unable to|not able to|could ?n.t) (?:hold|grip|lift|raise|button|walk straight)\b(?!.*\b(?:urine|pee|motions?|stools?|gas|breath|heavy|weights?|it in|anger|tears)\b)|\bdropp?(?:ed|ing) (?:my |the |a )?(?:cup|glass|spoon|plate|phone|things)|\b(?:my|no|los(?:e|ing|t)) balance\b|\bpatt?ukole\w*|\btoolut\w*|పట్టుకోలేక|పట్టు తప్పు|తూలు/
const SINCE_TODAY: [string, string] = ['Did it start today, or is it only on one side?', 'ఇది ఈరోజే మొదలైందా, లేక ఒక పక్కనే ఉందా?']
const NOT_NEW: [string, string] = ['All right. Please still tell your doctor about it today. If it gets worse, or one side turns weak, or your speech changes, call 112 at once.', 'సరే. అయినా దీని గురించి ఈరోజే మీ డాక్టర్‌కి చెప్పండి. ఎక్కువైనా, ఒక పక్క బలహీనంగా మారినా, మాట తడబడినా వెంటనే 112కి ఫోన్ చేయండి.']

const STROKE_BEFORE: [string, string] = ['You had a stroke before. If this is new, or only on one side, do not wait: call 112 now, or say "help".', 'మీకు ఇంతకు ముందు పక్షవాతం వచ్చింది. ఇది కొత్తగా మొదలైనా, ఒక పక్కనే ఉన్నా ఆగకండి: ఇప్పుడే 112కి ఫోన్ చేయండి, లేదా "సహాయం కావాలి" అనండి.']
const NO_METER: [string, string] = ['All right. If you also sweat, shake or feel very hungry, have something sweet now. And please have your sugar checked today, at a clinic or a pharmacy.', 'సరే. చెమటలు, వణుకు, బాగా ఆకలి కూడా ఉంటే ఇప్పుడే ఏదైనా తియ్యనిది తీసుకోండి. ఈరోజే క్లినిక్‌లో గానీ మెడికల్ షాపులో గానీ షుగర్ చూపించుకోండి.']
const TAKE_TIME: [string, string] = ['Good. Take your time, and tell me the number. If it is below 70, have something sweet first.', 'మంచిది. నిదానంగా చూసుకుని ఆ నంబర్ నాకు చెప్పండి. 70 కంటే తక్కువ ఉంటే ముందు ఏదైనా తియ్యనిది తీసుకోండి.']
const WEAK = ['tiredness-weakness', 'dizziness', 'low-bp', 'elderly-falls']
/** `say`: before the answer about one of these topics. `end`: after her last question, so that "that is not long yet" does not take it back. `calm`: not beside a warning that says more. */
const LINES: { has: (p: Profile) => boolean; topics: string[]; calm?: true; say: [string, string]; end?: [string, string] }[] = [
  { has: stroke, topics: ['tiredness-weakness', 'dizziness', 'numbness-tingling', 'weak-hand-grip', 'leg-weakness', 'double-vision'], say: STROKE_BEFORE,
    end: ['And if it is new, or only on one side, call 112 now.', 'ఇది కొత్తగా మొదలైనా, ఒక పక్కనే ఉన్నా ఇప్పుడే 112కి ఫోన్ చేయండి.'] },
  { has: diabetes, topics: WEAK,
    say: CHECK_SUGAR },
  { has: heart, topics: [...WEAK, 'acidity-gas', 'sweating', 'swelling-feet', 'heavy-legs-veins', 'asthma-breathing', 'palpitations', 'rib-breathing-pain'], calm: true,
    say: ['With your heart condition, please talk to a doctor today about this. If you have chest pain, trouble breathing, or you faint, call 112 at once.', 'మీకు గుండె సమస్య ఉంది కాబట్టి దీని గురించి ఈరోజే డాక్టర్‌తో మాట్లాడండి. ఛాతీ నొప్పి వచ్చినా, ఊపిరి ఆడకపోయినా, స్పృహ తప్పినా వెంటనే 112కి ఫోన్ చేయండి.'],
    end: ['Because of your heart, please still talk to a doctor today.', 'మీ గుండె సమస్య వల్ల ఈరోజే డాక్టర్‌తో మాట్లాడండి.'] },
  { has: kidney, topics: [...WEAK, 'leg-weakness', 'swelling-feet', 'asthma-breathing', 'palpitations', 'vomiting', 'loose-motions'], calm: true,
    say: ['With your kidney condition, please talk to a doctor today about this. If you go for dialysis, call the centre too.', 'మీకు కిడ్నీ సమస్య ఉంది కాబట్టి దీని గురించి ఈరోజే డాక్టర్‌తో మాట్లాడండి. డయాలసిస్ చేయించుకుంటుంటే ఆ సెంటర్‌కి కూడా ఫోన్ చేయండి.'],
    end: ['Because of your kidneys, please still talk to a doctor today.', 'మీ కిడ్నీ సమస్య వల్ల ఈరోజే డాక్టర్‌తో మాట్లాడండి.'] },
]

/** The finished answer, for this person. */
export function forPerson(input: BrainInput, r: BrainReply): BrainReply {
  const p = input.state.profile
  if (input.notes || r.source === 'ai' || r.actions.some((a) => a.type === 'emergency.start')) return r
  const said = mine(input)
  if (!said) return r
  const t = normalize(input.utterance), last = before(input).at(-1)?.text ?? ''
  if (SINCE_TODAY.some((x) => last.includes(x)) && /^(?:no|nope|ledu|kaa?du|లేదు|కాదు)\b|^(?:లేదు|కాదు)/.test(t)) return { ...r, text: pick(r.lang, ...NOT_NEW), actions: [], listenAgain: false }
  const yes = STROKE_BEFORE.some((x) => last.includes(x)) && /^(?:yes|yeah|avunu|haa|అవును)[.!]?$/.test(t)
  if (stroke(p) && r.source !== 'emergency' && (yes || CLUMSY.test(t)) && !/\d/.test(t)) return { ...r, text: `${pick(r.lang, ...STROKE_BEFORE)} ${pick(r.lang, ...SINCE_TODAY)}`, listenAgain: true }
  // "Check your sugar" … "I will check", "I don't have a machine": only where she would not have understood.
  if (CHECK_SUGAR.some((x) => last.includes(x)) && /I did not understand that|నాకు అది సరిగా అర్థం కాలేదు|I'm offline right now|ఇప్పుడు ఇంటర్నెట్ లేదు/.test(r.text)) {
    const no = /\b(?:no|not|can ?not|can.?t|don.?t|ledu|levu|lenu)\b|లేదు|లేవు|లేను/.test(t), it = /check|meter|machine|chus\w*|చూ|మిషన్|మెషిన్|మీటర్/.test(t)
    const say = no ? (it || !t.includes(' ') ? NO_METER : null) : /check|chus\w*|\bwait|\bok(?:ay)?\b|చూస్తా|చూసు|చూసి|సరే|ఆగు/.test(t) ? TAKE_TIME : null
    if (say) return { ...r, text: pick(r.lang, ...say), listenAgain: true }
  }
  let text = fitText(input, r.text, said)
  const rows = LINES.filter((x) => x.has(p))
  if (rows.length) {
    const told = TOPICS.find((t) => tells(text, t)), about = told ?? (r.source === 'emergency' ? findTopic(input.utterance, input) : null)
    const heard = input.history.filter((x) => x.role === 'sara' && input.now.getTime() - x.at < 10 * 60_000)
    const told10 = (x: (typeof LINES)[number]) => heard.some((h) => x.say.some((s) => h.text.includes(s)))
    const say = rows.filter((x) => about && x.topics.includes(about.id) && !told10(x) && !(x.calm && r.source === 'emergency') && !(x.has === diabetes && r.source === 'emergency' && /\bsugar\b|షుగర్/i.test(r.text.split(/[.] /)[0]))
      && !(x.has === kidney && heart(p))).map((x) => pick(r.lang, ...x.say)).join(' ')
    const body = told && versions(told[r.lang]).find((v) => text.includes(v))
    if (say) text = body ? text.split(body).join(`${say} ${body}`) : `${say} ${text}`
    else if (!r.listenAgain && openTalk(input) && /care I described|I'm glad it is better|నేను చెప్పిన జాగ్రత్తలు|తగ్గిందని విని/.test(text)) text = [text, ...rows.filter((x) => x.end && told10(x)).map((x) => pick(r.lang, ...x.end!))].join(' ')
  }
  return text === r.text ? r : { ...r, text }
}
/** Without what cannot be ("if you are pregnant" for a man) or must not be ("drink plenty of water" with sick kidneys). */
export function fitText(input: BrainInput, text: string, said = mine(input)): string {
  const p = input.state.profile
  if (!said) return text
  if (notPregnant(input, said)) text = swap(text, PREGNANCY)
  return littleWater(p) ? swap(text, WATER).replace(/ of \d+( glasses of water today| today)\./, '$1. Drink only the amount your doctor gave you.').replace(/ఈరోజు \d+లో (\d+)( గ్లాసుల నీళ్ళు తాగారు)?( అయ్యాయి)?\./, 'ఈరోజు $1$2$3. మీ డాక్టర్ చెప్పినంతే తాగండి.').replace(/ You've reached today's goal\. Well done\.| ఈరోజు లక్ష్యం పూర్తయింది\. చాలా బాగుంది\./, '') : text
}

/** "Can I take a painkiller?", "is Combiflam safe for me": asked, not told ("I took a painkiller"). */
const PAIN_TABLET = /\b(?:pain ?killers?|pain (?:tablets?|pills?|medicines?|relievers?)|combiflam|brufen|ibuprofen|diclofenac|voveran|naproxen|aceclofenac|zerodol|noppi (?:tablet|maa?tra|mandu)\w*)\b|నొప్పి (?:మాత్ర|టాబ్లెట్|మందు|గోలీ)|పెయిన్ ?కిల్లర్|కాంబిఫ్లామ్|ఇబుప్రోఫెన్|డైక్లోఫెనాక్/
const MAY_I = /\b(?:can|could|may|should|shall) (?:i|we|he|she|they|my)\b|\bis (?:it|this|that|\w+) (?:safe|ok|okay|good|fine)\b|\b(?:which|what) (?:pain|tablet)|\b(?:safe|ok|okay) (?:for|to)\b|\b(?:vesu|vaad[au]?|vada|teesu|tisu)\w*(?:vach|och|acch)\w*|వచ్చా|(?:ఏ|ఏది) .*(?:మాత్ర|కిల్లర్)/
const TAKEN = /\b(?:took|taken|had|already|vesuk\w*nna\w*|teesuk\w*nna\w*)\b|వేసుకున్నా|తీసుకున్నా/, MORE = /\b(?:more|another|again|one more|extra|inko\w*|inka|malli)\b|ఇంకో|ఇంకొక|ఇంకా|మళ్ళీ|మళ్లీ/
const THINNER = /warfarin|acitrom|clopid|clopilet|ecosprin|aspirin|apixaban|rivaroxaban|dabigatran|ticagrelor|prasugrel/i
/** Which pain tablet to leave, for this person, and who decides. Facts: NHS, MedlinePlus, American Heart Association. Null when nobody asked for one. */
export function painTablet(input: BrainInput, lang: 'en' | 'te' = 'en'): string | null {
  const t = normalize(input.utterance)
  if (!PAIN_TABLET.test(t) || !MAY_I.test(t)) return null
  if (TAKEN.test(t) && MORE.test(t)) return pick(lang, 'Please take no more now. Call your doctor or a pharmacist, and tell them what you took and when.', 'ఇప్పుడు ఇంకేమీ వేసుకోకండి. ఏం వేసుకున్నారో, ఎప్పుడో మీ డాక్టర్‌కి లేదా ఫార్మసిస్ట్‌కి ఫోన్ చేసి చెప్పండి.')
  const p = input.state.profile, said = mine(input)
  if (!said) return pick(lang, 'For somebody else: a child, an older or a pregnant person, or anyone with blood pressure, heart, kidney, liver or stomach trouble should ask a doctor or pharmacist before any pain tablet. Never give a child aspirin.',
    'వేరే వారికి అయితే: పిల్లలు, పెద్దవారు, గర్భిణులు, బీపీ, గుండె, కిడ్నీ, లివర్ లేదా కడుపు సమస్య ఉన్నవారు ఏ నొప్పి మాత్రకైనా ముందు డాక్టర్‌ని లేదా ఫార్మసిస్ట్‌ని అడగాలి. పిల్లలకి ఆస్పిరిన్ ఎప్పుడూ ఇవ్వకండి.')
  if (ill(p, /pregnan|breast ?feed|గర్భ/i) || (p.sex !== 'male' && [...said, t].some((x) => PREGNANT.test(normalize(x))))) return pick(lang, 'Please take no pain tablet before your doctor has said which one is right for you and the baby.', 'మీకూ బిడ్డకూ ఏది సరైనదో డాక్టర్ చెప్పే ముందు ఏ నొప్పి మాత్రా వేసుకోకండి.')
  const allergy = p.allergies.find((a) => /paracetamol|dolo|crocin|ibuprofen|brufen|combiflam|diclofenac|aspirin|nsaid|pain ?killer|పారాసెటమాల్|ఆస్పిరిన్|నొప్పి/i.test(a))
  if (allergy) return pick(lang, `You have an allergy to ${allergy}, so please take no pain tablet before your doctor or pharmacist has said which one is safe for you.`, `మీకు ${allergy} అలర్జీ ఉంది కాబట్టి, మీకు ఏది సురక్షితమో డాక్టర్ లేదా ఫార్మసిస్ట్ చెప్పే ముందు ఏ నొప్పి మాత్రా వేసుకోకండి.`)
  if (ill(p, /liver|cirrhos|hepat|jaundice|లివర్|కాలేయ|కామెర్ల/i)) return pick(lang, 'With your liver trouble, please take no pain tablet on your own, also not paracetamol. Ask your doctor which one is right for you.', 'మీకు లివర్ సమస్య ఉంది కాబట్టి మీ అంతట మీరు ఏ నొప్పి మాత్రా వేసుకోకండి, పారాసెటమాల్ కూడా. ఏది సరైనదో మీ డాక్టర్‌ని అడగండి.')
  const why: [string, string] | null = kidney(p) ? ['With your kidney trouble', 'మీకు కిడ్నీ సమస్య ఉంది కాబట్టి'] : heart(p) || stroke(p) ? ['With your heart and blood vessels', 'మీకు గుండె, రక్తనాళాల సమస్య ఉంది కాబట్టి']
    : ill(p, /ulcer|అల్సర్|పుండు/i) ? ['With your stomach ulcer', 'మీకు కడుపులో అల్సర్ ఉంది కాబట్టి'] : input.state.medicines.some((m) => m.active && THINNER.test(m.name)) ? ['With your blood thinner', 'మీరు రక్తం పలుచబడే మందు వాడుతున్నారు కాబట్టి']
    : ill(p, /high (?:bp|blood)|\bbp\b|blood pressure|hypertens|బీపీ|రక్తపోటు/i, /low (?:bp|blood pressure)|లో బీపీ/gi) ? ['With your high blood pressure', 'మీకు బీపీ ఉంది కాబట్టి'] : p.age && p.age >= 65 ? ['At your age', 'మీ వయసులో'] : null
  if (why) return pick(lang, `${why[0]}, please do not take ibuprofen, diclofenac or Combiflam on your own: they can do harm. Paracetamol is most often safer, but ask your doctor or pharmacist first.`,
    `${why[1]} ఇబుప్రోఫెన్, డైక్లోఫెనాక్, కాంబిఫ్లామ్ మీ అంతట మీరు వేసుకోకండి: వాటితో హాని జరగవచ్చు. పారాసెటమాల్ ఎక్కువగా సురక్షితం, అయినా ముందు మీ డాక్టర్‌ని లేదా ఫార్మసిస్ట్‌ని అడగండి.`)
  return pick(lang, 'For a few days of pain, paracetamol as the pack says is most often the safer choice. Take no ibuprofen or diclofenac with a stomach ulcer, blood pressure, heart or kidney trouble.',
    'కొన్ని రోజుల నొప్పికి, ప్యాక్ మీద ఉన్నట్టు పారాసెటమాల్ ఎక్కువగా సురక్షితం. కడుపులో అల్సర్, బీపీ, గుండె లేదా కిడ్నీ సమస్య ఉంటే ఇబుప్రోఫెన్, డైక్లోఫెనాక్ వేసుకోకండి.')
}
