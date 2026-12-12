// Offline emergency check. Runs on every utterance before anything else (rule 1 of CLAUDE.md).
//
// How it works:
// 1. The text is normalized (lower-case, speech-to-text slips fixed). Telugu script is matched as written.
// 2. Every rule (English, romanized Telugu, Telugu script) is matched over the whole text.
// 3. Each match is judged only inside its own clause: a past mention ("I had a stroke last year") switches off that clause
//    and nothing else, so "... and now my face is drooping" is still RED (an AuraHealth bug that must not come back).
//    Clauses are split on punctuation, conjunctions, "now", and on a new subject + verb ("he is", "my face is"), because
//    speech-to-text rarely gives punctuation.
// 4. Negation ("no chest pain", "ఛాతీ నొప్పి లేదు"), objects ("my phone is not responding"), films and news, hypotheticals
//    ("what if…") and general questions ("what are the signs of a stroke?") are not emergencies.
// 5. Recent past ("yesterday", "I had chest pain") lowers RED to AMBER; remote past ("last year", "in 2019") ignores it.
//
// Telugu wording was written by the developer's AI assistant and needs checking by native speakers.
import type { EmergencyCheck } from '../core/types'
import { abnormalReadings, parseReadings, type ReadingFlag } from './readings'
import { FEVER, MEDICINE, PREGNANT, SIGNS, SUDDEN, type Sign } from './signs'
import { inTelugu } from './loans'
import { isTelugu, normalize } from './text'

type Level = 'red' | 'amber'

interface Rule {
  id: string
  level: Level
  patterns: RegExp[]
  reason: [en: string, te: string]
  /** A context that makes this match minor (bleeding gums, a numb leg after sitting): level becomes `minorLevel`. */
  minor?: RegExp
  minorLevel?: Level | 'none'
  /** Level when the match is about the remote past ("last year"). Default: none. */
  remoteLevel?: Level | 'none'
  /** Skip tense analysis (requests for help cannot be in the past). */
  timeless?: boolean
  /** Drop matches whose subject is a thing ("my phone is not responding"). */
  objectCheck?: boolean
  /** Keeps its level even when the person says it went away (stroke signs that pass still need care now). */
  redWhenResolved?: boolean
  /** Raise AMBER to RED when this also appears in the text. */
  escalate?: RegExp
  /** A pattern over the whole text (signs.ts): tense and conditions are read from the whole text too. */
  sign?: Sign
}

const g = (parts: string[]) => parts.map((p) => new RegExp(p, 'g'))

/**
 * Every match of a global pattern, like String.matchAll. matchAll copies the pattern on each call, and the engine drops
 * what it prepared for a copy it has not seen for a while: on the Galaxy A36 this check then took about 40 ms on every
 * utterance, about 5 ms with exec on the pattern itself (measured 9 Dec 2026).
 */
function matchesOf(t: string, re: RegExp): RegExpExecArray[] {
  if (!re.global) throw new TypeError('matchesOf needs a global pattern') // exec would find the first match forever
  const out: RegExpExecArray[] = []
  re.lastIndex = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(t))) {
    out.push(m)
    if (!m[0]) re.lastIndex++ // an empty match: step on, as matchAll does
  }
  return out // a search that finds nothing more leaves lastIndex at 0
}

const TE ='\\u0C00-\\u0C7F'
/** A Telugu word boundary: not preceded by another Telugu letter. */
const tb = `(?<![${TE}])`

// ---------------------------------------------------------------- context words

const NEG_BEFORE =
  /\b(no|not|never|without|don'?t|doesn'?t|didn'?t|isn'?t|wasn'?t|aren'?t|haven'?t|hasn'?t|hadn'?t|won'?t|denies|nor|neither|free (of|from))\s+((have|has|had|having|any|a|an|signs?\s+of|been|feel|feeling|get|getting|got|experienced?|really|much|more|the|need|needs|want|call|calling)\s+)*$/
const PARTICLE = `(?:kuda|kooda|asalu|emi|em|gaa?ni|kaa?ni|కూడా|అసలు|ఏమీ|ఏం|గానీ|గాని)`
const NONE_TE = `(?:ledu|ledhu|leadu|levu|${tb}లేదు|${tb}లేవు)`
const NEG_AFTER = new RegExp(`^\\s*(?:${PARTICLE}\\s+){0,2}${NONE_TE}(?![a-z${TE}])|^\\s*(?:kaadu|kadu|${tb}కాదు)(?![a-z${TE}])`)
/** "No chest pain or breathing problems": the "no" is for both. Only a plain list of complaints that ends with "or"; "no fever or chest pain is killing me" stays as it is. */
const COMPLAINT = 'pains?|aches?|head ?aches?|fever|cough|cold|sweat(?:ing|s)?|vomit(?:ing|s)?|nausea|dizziness|giddiness|weakness|numbness|tightness|pressure|heaviness|discomfort|bleeding|swelling|palpitations?|breathlessness|breathing|shortness|problems?|troubles?|difficult(?:y|ies)|rash|itching|symptoms?'
const BESIDE = 'any|an?|the|my|his|her|of|in|with|while|to|severe|bad|big|much|other|such|chest|stomach|head|back|body|throat|neck|jaw|left|right|arm|hand|leg|heart|breath|breathe'
const ITEM = `(?:(?:${BESIDE})\\s+){0,4}(?:${COMPLAINT})(?:\\s+(?:${BESIDE}|${COMPLAINT}))*`
const NO_LIST = new RegExp(`\\b(?:no|without|(?:do|does|did|have|has|had)(?:\\s+not|n'?t)\\s+(?:have|had|having|feel|feeling|get|getting|got)|not\\s+(?:having|feeling|getting|had)|never\\s+had)\\s+${ITEM}(?:\\s*,\\s*${ITEM})*(?:\\s*,)?\\s+or\\s+${ITEM}(?=\\s*(?:$|[.,!?;]|\\b(?:but|and|only|just|today|now|right now|at all|so|i|he|she)\\b))`, 'g')
/** The whole sentence says only what is not there: "no fever or cough today". "No breathing" is no such thing. */
const NOT_HAVING = `(?:no|without|(?:do|does|did|have|has|had)(?:\\s+not|n'?t)\\s+(?:have|had|having|feel|feeling|get|getting|got)|not\\s+(?:having|feeling|getting|had)|never\\s+had)`
const TROUBLE_TE = `(?:(?:chest|chathi|chaati|ఛాతీ|ఛాతి|తల|కడుపు|tala|kadupu|breathing|oopiri|ఊపిరి)\\s+(?:(?:తీసుకోవడంలో|teesukovadam ?lo|lo|లో)\\s+)?)?(?:pain|noppi|problem|fever|నొప్పి|నెప్పి|aayasam|ayasam|jwaram|jvaram|daggu|jalubu|ibbandi|ఆయాసం|జ్వరం|దగ్గు|జలుబు|ఇబ్బంది|సమస్య|తలనొప్పి)`
const ONLY_NO = new RegExp(`^(?:(?:no|sorry|oh|ok|okay|sara|actually|well)[\\s,.!]+)*(?:(?:i|he|she|we|they|my \\w+)\\s+)?(?:(?:have|has|had|am|is|are)\\s+)?${NOT_HAVING}\\s+${ITEM}(?:(?:(?:\\s*,\\s*(?:(?:or|and)\\s+)?|\\s+(?:or|and)\\s+)(?:no\\s+)?|\\s+no\\s+)${ITEM})*(?:\\s+(?:today|now|right now|at all|anymore))*[\\s.,!]*$`
  + `|^(?:(?:naa?ku|నాకు)\\s+)?(?:${TROUBLE_TE}[\\s,]+(?:(?:${PARTICLE}|mariyu|మరియు)\\s+)*(?:${NONE_TE}[\\s,.]*)?)+$`)
const BARE_BREATH = /\bbreath(?:e|ing)?\b(?! (?:problem|trouble|difficult|issue|ibbandi))(?<!\b(?:trouble|problems?|difficulty) (?:in |with )?breathing|\bshortness of breath)/
export const onlyNo = (t: string) => t.length < 150 && ONLY_NO.test(t) && !BARE_BREATH.test(t) && !/^(?:no )+(?:problems?|troubles?|pressure)[\s.,!]*$/.test(t)
  && /(?:లేదు|లేవు)[\s.,!]*$|\b(?:no|not|without|never|ledu|ledhu|leadu|levu)\b|n'?t\b/.test(t)
const EITHER = '(?:gaa?ni|kaa?ni|గానీ|గాని|కానీ|కాని)'
/** "X గానీ Y గానీ లేదు": neither. One గానీ alone is "but": "chest pain kani breathing problem ledu" is chest pain. */
const NEITHER_TE = new RegExp(`\\s+${EITHER}\\s+((?:\\S+\\s+){1,4}?)${EITHER}\\s+(?=(?:(?:em|emi|ఏమీ|ఏం)\\s+)?${NONE_TE}(?![a-z${TE}]))`, 'g')
/** "నొప్పి, ఆయాసం లేవు": the plural is for both. With "లేదు", or with a word that is plural itself (చెమటలు), only the second is not there. */
const BOTH_TE = new RegExp(`(noppi|pain|problem|నొప్పి|నెప్పి)\\s*,?\\s*(?=(?:aayasam|ayasam|jwaram|jvaram|daggu|jalubu|(?:breathing|oopiri) (?:problem|ibbandi)|ఆయాసం|జ్వరం|దగ్గు|జలుబు|ఊపిరి (?:ఇబ్బంది|సమస్య))\\s+(?:(?:em|emi|kuda|ఏమీ|ఏం|కూడా)\\s+)?(?:levu|${tb}లేవు)(?![a-z${TE}]))`, 'g')
/** One "no" for several complaints, said with each of them, so that every rule sees it. */
const spreadNo = (t: string) => t.replace(NO_LIST, (list) => list.replace(/\s*,?\s+or\s+|\s*,\s*/g, (x) => (x.includes('or') ? ' or no ' : ', no ')))
  .replace(NEITHER_TE, (_, second: string) => ` ledu, ${second}`).replace(BOTH_TE, '$1 ledu, ')
const OBJECT_BEFORE = new RegExp(
  `(\\b(phone|mobile|cell ?phone|laptop|computer|pc|tv|television|bike|scooter|car|vehicle|wi-?fi|router|internet|network|app|application|website|site|printer|fan|ac|fridge|account|server|game|screen|system|lift|elevator|clock|watch|motor|engine|remote|charger|battery|machine|meter|device|keyboard|mouse|browser|whatsapp|youtube|sara|it|this|that|queue|line|traffic|market|stock|share|building|bridge|wall|roof|tent|chair|ceiling|bowels?|stomach|motions)\\b|ఫోన్|మొబైల్|యాప్|టీవీ|బండి|కారు|నెట్|ఇంటర్నెట్)(\\s+\\S+){0,3}\\s*$`,
)
const NOT_REAL = /\b(?:climax|twist|interval|scene)\b.*\b(?:gunde|heart) (?:aag|stop)\w*|(?:క్లైమాక్స్|సీన్).*గుండె ఆగి|\b(?:aa?kali|navv\w*|bore|boredom|bhayam|tension)(?: ?(?:tho|to|ki|valla))? (?:\w+ )?cha+ch\w*|\b(?:boss|office|manager|pani|work|overtime|duty|traffic|exams?|homework|syllabus|deadline|assignments?)\w* ?(?:tho|to|valla) (?:\w+ )?cha+ch\w*|(?:ఆకలి|నవ్వ|భయం|టెన్షన్)\S* (?:\S+ )?(?:చచ్చి|చస్తు)|\b(?:die|died|dying) (?:of|from|with) (?:tension|fear|laughter|hunger|boredom|curiosity|embarrassment|shame)\b|\bmy heart (?:almost |nearly |just )?stopped (?:\w+ )?when i\b|\bchoked (?:again )?(?:in|at) (?:the |a )?(?:\w+ )?(?:finals?|semis?|match|exams?|interview)\b|ఇన్నింగ్స్.{0,40}కుప్పకూలి|\b(?:india|pakistan|australia|england|south africa|batting|batsmen|openers|middle order|wickets?) (?:\w+ ){0,3}?collapsed\b|\b(?:butterfly|breast|back|brush|free ?style|pen|key) ?strokes?\b|పేపర్\S* (?:\S+ )?(?:చదివ|చూశా)|\bpaper ?lo (?:\w+ )?(?:chadiv|choos|chus)\w*|\bread in (?:the |a )?(?:\w+ )?paper\b|(?:కలలో|కల వచ్చి)|\bkala ?lo\b|\b(?:in my dream|dreamt|i had a dream)\b|(?:సంవత్సరీకం|తద్దినం)(?=.*పోయారు)|\b(?:samvatsarikam|taddinam|death anniversary)\b|\b(?:colou?r|dye)\b[^.?!]{0,50}\bbleed\w*\b(?=.*\b(?:bucket|wash\w*|water|machine|clothes)\b)|\b(?:this|ee|aa|the) (?:\w+ )?traffic\b.*\b(?:chach|chach?ip|chani|kill|die|dying|dead|death)\w*|ట్రాఫిక్.*(?:చచ్చి|చస్తు|చావు|చంపే)|\bchok\w+ (?:up )?on (?:his|her|my|their) (?:own )?words\b|గుండె ఆగి\S* ?పని?|\bgunde aagi\w* pan\w*|\b(giv\w+|gave) me an? heart attack\b|\bbleed\w* (me|us) dry\b|\bheart\s+is\s+broken\b|\b(movies?|films?|serials?|news|article|novel|song|episode|documentary|youtube|reels?|cinema|drama|tv show|web series)\b|సినిమా|సీరియల్|వార్త|\bcinema lo\b|\bserial lo\b|\bblood in (?:the )?(?:\w+ )?(?:packet|meat|chicken|mutton|fish|liver)\b|\bthe (?:king|queen|prince|princess|demon) (?:\w+ ){0,2}?(?:drank|fell|died|fainted|was killed)\b|\b(?:toy|rubber|plastic|fake) (?:\w+ )?(?:snake|spider|lizard|scorpion|gun|knife)\b|\btight ante andulo\b|^(?!.*(?:chest|gunde|chaa?thi|ఛాతీ|గుండె)).*(?:\b(?:blouse|dress|shirt|jeans|pants?|jacket)\b.*\btight\b|\btight\b.*\b(?:blouse|dress|shirt|jeans|pants?|jacket)\b|(?:బ్లౌజ్|డ్రెస్|చొక్కా|ప్యాంట్).*(?:టైట్|బిగుతు))|\b(?:santosham|aanandam|anandam)\w* (?:\w+ )?(?:\w+ )?maa?ta\w* raa?va\w*|(?:సంతోషం|ఆనందం)\S* (?:\S+ ){0,2}?మాట\S* రావ|(?:దాగుడు ?మూత|\bhide and seek\b|\bdaa?gudu ?moo?th?a).*(?:నవ్వు|laugh|navv)|(?:నవ్వు|laugh\w*|navvu) (?:మాత్రం |maatram )?(?:విని|vini)/
/** A film, a play, an old war story: the whole sentence is about nobody in danger now. */
const STAGED = /\b(?:heroine|villain|the hero|hero ?(?:ni|ki|ku))\b|హీరోయిన్|హీరో(?:ని|కి)|విలన్|\bsaying i am dead\b|అంటే తెలుగులో|తెలుగులో (?:ఏమంటారు|ఏమిటి|ఏంటి|అర్థం)|అనే (?:పదం|పదాని|మాట)|\b(?:is|was|only|just) pretending\b|\bthen (?:he|she|they) laughed\b|\b(?:in the war|in world war)\b|(?:మూవీ|సినిమా|సీరియల్|న్యూస్|టీవీ|వార్తల?|పేపర్|గేమ్|వీడియో) ?లో (?!.*(?:(?<![ఀ-౿])మా |నాకు|మాకు|నన్ను))[^.?!]*(?:సీన్|న్యూస్|గురించి|చూశా|చూసా|చూపించ|చూపిస్త|చెప్పారు)|\bha ?ha\b|\bjust kidding\b|హ+ ?హా?(?!\S)/
const HYPOTHETICAL = new RegExp(
  `(?<!\\b(sure|know|wonder|tell|check|see|ask|asking|knows|knew|seeing)\\s)\\b(if|in case|incase|suppose|supposing|what happens when|what to do when|when someone|god forbid)\\b|${tb}ఒకవేళ|\\bokavela\\b`,
)
const COND_AFTER = new RegExp(`^\\s*(${tb}వస్తే|${tb}ఉంటే|${tb}అయితే|${tb}అనిపిస్తే|vaste|vasthe|unte|aite|ayite)(?![a-z${TE}])`)
const GENERAL_START = /^(?:(?:hey|hi|ok|okay|hello)\s+)?(?:sara\W*\s*)?(?:please\s+)?(what|why|which|how|when|where|does|do|can|could|should|will|who|explain|define|meaning|tell me about)\b/
const PERSONAL = new RegExp(
  `\\b(i|i'm|im|i've|my|mine|he|she|he's|she's|his|her|him|they|we|our|us|someone|somebody|baby|child|kid|amma|nanna|father|mother|dad|mom|mum|husband|wife|son|daughter|grandma|grandpa|grandmother|grandfather|brother|sister|right now)\\b|\\b(is|could|can|might)\\s+(it|this|that)\\s+be\\b|\\bis\\s+(it|this|that)\\b(?!\\s+(?:different|the same|called|caused|treated)\\b)|నాకు|నేను|${tb}మా\\s|మాకు|\\bnaaku\\b|\\bnaku\\b|\\bnenu\\b|\\bmaa\\b|\\bmaaku\\b`,
)
const IS_IT_BAD = /^(?:is|are) (?:an? |the )?(?:\w+ ){1,4}(?:dangerous|serious|curable|contagious|harmful|common|normal|hereditary)\W*$/
/** A question about a thing in general: nobody has it now. `t`: normalized. */
export const isGeneral = (t: string) => (GENERAL_START.test(t) || IS_IT_BAD.test(t)) && !PERSONAL.test(t.replace(/\b(?:for|in|to improve) (?:my|our) (?:\w+ )?(?:knowledge|exams?|information|curiosity|project|class|assignment|viva|syllabus)\b|\b(?:want|wanted|need|like) to know (?:for|about) (?:my|our) \w+\b/, ''))
/** Talking about a topic, not living it: "how to avoid a heart attack", "symptoms of stroke". Checked before the match. */
const INFO_BEFORE =
  /\b(signs? of|symptoms? of|causes? of|prevent\w*|avoid\w*|risk of|risks of|chances? of|what is an?|what are|meaning of|information (on|about)|tell me about|learn about|read about|diet for|foods? for|exercise for|vaccin\w*|insurance for|medicine for|tablets? for|test for|first aid for|course on|training on|class on|afraid of|scared of|worried about)\b/
const INFO_PRESENT = /\b(has|have|having|showing|shows|show|got|getting|is|are|with)\s+(\w+\s+)?(signs?|symptoms?)\s+of\b/
const INFO_AFTER = new RegExp(
  `^\\s*(${tb}లక్షణాలు|అంటే|${tb}రాకుండా|lakshanalu|ante\\b|raakunda|${tb}వచ్చిన\\s*(?:వాళ్[ళల]|వారి|వారు|పేషెంట్)|vachina (?:vaa?ll?a|vaari|vaaru|patient)\\w*)(?![^.?!]{0,30}(ఉన్నాయి|కనిపిస్తున్నాయి|unnayi|kanipistunnayi))`
  // "stroke symptoms cheppu", "... enti". Not "stroke symptoms vachayi, cheppu", nor "... enti cheyali".
  + '|^\\s*(?:symptoms?|signs?)\\s+(?:(?:gurinchi|ento|em|emi|naa?ku|konche?m|anni)\\s+){0,2}(?:chepp\\w*|chepth?ava|ent[io]|emiti|explain|ela (?:v?untayi))\\b(?!\\s+chey)',
)

/** "heart attack ela vastundi": how or why it comes, asked in general (checked with no personal word in the sentence). */
const ASK_HOW_TE = /^\s*(?:ela|enduku|ఎలా|ఎందుకు)\s*(?:vastundi|vasthundi|vastadi|vastayi|vasthayi|వస్తుంది|వస్తది|వస్తాయి)\s*\??\s*$/

const NOW_EXPLICIT = new RegExp(
  [
    "\\b(now|right now|just now|currently|at the moment|suddenly|sudden|all of a sudden|started|starting|again|this minute|getting worse|worse now|keeps|keep|keeping|won'?t stop|not stopping|minutes? ago|few minutes|just (had|happened|fell|collapsed|started))\\b",
    '\\b(since|from) (the )?(last |past )?(this morning|morning|yesterday|last night|night|evening|afternoon|today|an hour|half an hour|\\d+ (hours?|hrs?|minutes?|mins?|days?)|(one|two|three|four|five|six|few|couple of) (hours?|days?))\\b',
    '\\bfor (the (last|past) )?(\\d+|an?|one|two|three|few|couple of|several) (minutes?|mins?|hours?|hrs?)\\b',
    `\\b(ippudu|ippude|nundi|nunchi|okkasariga|aakasmikamga)\\b|${tb}ఇప్పుడు|${tb}ఇప్పుడే|నుండి|నుంచి|అకస్మాత్తుగా|ఒక్కసారిగా|ఉన్నట్టుండి`,
  ].join('|'),
)
const REMOTE = new RegExp(
  [
    '\\b(last|previous|past)\\s+(year|month|week|time|summer|winter|monsoon|diwali|sankranti|years|months)\\b',
    '\\b(\\d+|an?|one|two|three|four|five|six|seven|eight|nine|ten|few|several|many|couple of)\\s+(years?|yrs?|months?|weeks?)\\s+(ago|back|before|earlier)\\b',
    '\\bin\\s+(19|20)\\d\\d\\b|\\bin\\s+two\\s+thousand\\b|\\bpo(y|i|yi)na\\s*(y?edu|yeadu)\\b|\\bpoyinedu\\b|\\bnirudu\\b|పోయినేడు|పోయిన ఏడు|నిరుడు|\\b(history|h/o)\\s+of\\b|\\bwhen\\s+(i|he|she|we|they)\\s+(was|were)\\b|\\bas\\s+a\\s+(child|kid|baby|boy|girl|teenager)\\b',
    '\\bused\\s+to\\b|\\bchildhood\\b|\\byears\\s+ago\\b|\\blong\\s+(time\\s+)?ago\\b|\\bknown\\s+case\\s+of\\b|\\b(survived|recovered from|survivor)\\b',
    '\\b(since|after|before)\\s+(my|his|her|their)\\s+(\\w+\\s+)?(heart attack|stroke|surgery|operation|bypass|accident|fall|seizure|delivery|angioplasty)\\b',
    "\\b(have|has|'ve)\\s+had\\b[^.?!]{0,40}\\b(before|in the past|previously|once|twice|times|years)\\b",
    '\\bonce\\s+had\\b|\\b(old|previous|past|earlier|first|second)\\s+(heart attack|stroke|seizure|fall)\\b',
    `పోయిన\\s*(సంవత్సరం|ఏడాది|నెల|వారం)|(సంవత్సరాల|[ఏే]ళ్[ళల]|నెలల|వారాల)\\s*క్రితం|([ఏే]ళ్[ళల]ు|సంవత్సరాలు)\\s*(అయింది|అయ్యింది|అవుతోంది|దాటింది)|ఇంతకు ముందు|గతంలో|చిన్నప్పుడు`,
    '\\bpoyina\\s+(samvatsaram|edadi|nela|vaaram|varam|year|month|week)\\b|\\b(samvatsarala|ella|yella|ellu|nelala|years?|months?)\\s+(kritam|kritham|krindata|kindata|kinda)\\b|\\b(intaku|inthaku)\\s+mundu\\b|\\bgatamlo\\b|\\bchinnappudu\\b',
  ].join('|'),
)
/** "Since yesterday": it goes on. For the rules that read the whole sentence at once, so nothing is left beside the match. */
const SINCE = /\b(?:since|from) (?:the )?(?:last |past )?(?:this morning|morning|yesterday|last night|night|evening|afternoon|today|an hour|half an hour|\d+ (?:hours?|hrs?|minutes?|mins?|days?)|(?:one|two|three|four|five|six|few|couple of) (?:hours?|days?))\b|\b(?:ninna|monna|ratri|raatri|podduna|rendu rojula)\s*(?:nundi|nunchi|nunci)\b|(?:నిన్న|మొన్న|రాత్రి|పొద్దున|ఉదయం)\s*(?:నుండి|నుంచి)/
const RECENT = new RegExp(
  [
    '\\byesterday\\b|\\blast\\s+night\\b|\\bthe other day\\b|\\bday before yesterday\\b',
    '\\b(\\d+|an?|one|two|three|few|couple of|several)\\s+(hours?|hrs?|days?)\\s+(ago|back)\\b',
    '\\blast\\s+(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\\b',
    `${tb}నిన్న|${tb}మొన్న|(గంట|గంటల|రోజుల|రోజు)\\s*క్రితం|\\bninna\\b|\\bmonna\\b|\\b(ganta|gantala|rojula|roju)\\s+(kritam|kritham)\\b`,
  ].join('|'),
)
/** Same-day times are past only with a past verb: "I had chest pain this morning" vs "I have chest pain this morning". */
const SAME_DAY = /\b(this|earlier this|in the)\s+(morning|afternoon|evening)\b|\bearlier( today)?\b|\btoday\b|ఈ ఉదయం|పొద్దున|\bpodduna\b|\bpoddunna\b/
const PAST_VERB = /\b(had|was|were|happened|went|felt|came)\b|వచ్చింది|అయ్యింది|\bvachindi\b|\bayindi\b/
const HAD_BEFORE = /\bhad\s+((a|an|some|bad|severe|mild|little|slight|small|sudden)\s+)*$/
const PRESENT_IN = /\b(is|are|am|can'?t|cannot|isn'?t|aren'?t|won'?t|keeps?|having)\b/
const RESOLVED = new RegExp(
  [
    '\\b(gone|went away|fine|okay|ok|better|normal|alright|all right|resolved|settled|subsided|passed|over)\\s+now\\b',
    "\\bnow\\s+(i'?m|i am|he'?s|she'?s|he is|she is|it'?s|it is|they are)\\s+(fine|okay|ok|better|normal|alright)\\b",
    '\\b(went away|has gone(?! (up|down|in|into|inside|numb|blue|cold|worse|black|pale|stiff|missing|high|low|dark|blurry|blurred|dim|hazy|white|yellow|red|limp|floppy|quiet|silent|hard|weak))|is gone|has passed|settled|subsided|disappeared|is better|is fine|feels fine|feels better|recovered|is okay|is ok)\\b',
    `${tb}తగ్గింది|${tb}తగ్గిపోయింది|బాగానే ఉంది|\\btaggindi\\b|\\btaggipoyindi\\b|\\bba+gane undi\\b`,
  ].join('|'),
)
/** "The bleeding stopped", "the fit has stopped": the thing itself is over. */
const STOPPED = /\b(it|bleeding|blood|pain|vomiting|fits?|seizure|shaking|jerking)\s+(has\s+|have\s+)?(stopped|reduced|gone(?! (up|down|in|into|inside|numb|blue|cold|worse|black|pale|stiff|missing|high|low|dark|blurry|blurred|dim|hazy|white|yellow|red|limp|floppy|quiet|silent|hard|weak))|settled)\b/
// "If it comes again" (మళ్ళీ వస్తే) is a question about tomorrow, not something that goes on.
const CONTINUES = new RegExp(
  `\\b(still|(?<!\\bif (?:\\w+ ){1,3})again|came back|is back|started again|getting worse|worse|not gone|hasn'?t (gone|stopped)|won'?t (go|stop)|continu\\w*)\\b|${tb}ఇంకా|మళ్[ళల]ీ(?!\\s*(?:వస్తే|జరిగితే))|తగ్గలేదు|తగ్గడం లేదు|\\binka\\b|\\bmalli\\b(?!\\s+(?:vasth?e|vasta?the|jarigith?e)\\b)|\\btaggaledu\\b|\\btaggatledu\\b`,
)
/** "Since my stroke I can't move my hand": a lasting effect of an old event, not a new one. "Since my fall" stays current. */
const SINCE_EVENT = /\bsince\s+(my|his|her|their|the)\s+(\w+\s+)?(heart attack|stroke|surgery|operation|bypass|accident|paralysis|delivery|angioplasty)\b/
const STILL = new RegExp(`\\bstill\\b|${tb}ఇంకా|\\binka\\b`)
const SEVERE = /\b(heavy|heavily|badly|severe\w*|a lot|lots|won'?t stop|not stop\w*|does not stop|pouring|spurting|gushing|very|unbearable|chala|ekkuva)\b|చాలా|ఎక్కువ|విపరీత/

// The same verb said "not doing it" in every region: aadatledu, aadtaledu, aadatle, aadadam ledu; ఆడట్లేదు, ఆడతలేదు, ఆడటం లేదు.
const RN = '(a?t+h?a?le\\w*|a?t+la\\b|a?[dt]h?am\\s*le\\w*|am\\s*le\\w*|a?sta?le\\w*)'
const TN = '(ట్లే|ట్లా|తలే|టలే|స్తలే|తాలే|త్తలే|డం\\s*లే|టం\\s*లే|డంలే|టంలే)'
const CHEMICAL = '(phen[iy]l\\w*|phin[iy]l\\w*|fin[ao]i?l\\w*|phenol|harpic|lizol|domex|kerosene|kirosin\\w*|petrol|diesel|bleach\\w*|thinner|turpentine|naphthalene|detergent|surf|soap oil|hair (dye|colou?r)|vasmol|sanitizer|mosquito (liquid|refill|coil)|(all ?out|good ?knight|good ?night) (liquid|refill|bottle)|rat (poison|cake|medicine)|elukala mandu|purug\\w* mandu|pesticide|insecticide|weed killer|gulikalu|paraquat|monocrotophos|toilet cleaner|floor cleaner|poison|visham\\w*)'
const CHEMICAL_TE = '(ఫినాయిల్|ఫినాయిలు|హార్పిక్|లైజాల్|కిరోసిన్|కిరసనాయిల్|పెట్రోల్|డీజిల్|బ్లీచింగ్|యాసిడ్|శానిటైజర్|హెయిర్ డై|ఎలుకల మందు|పురుగు\\S* మందు|గుళికలు|విషం|మస్కిటో|ఆలౌట్|నాఫ్తలీన్|థిన్నర్)'

// "I feel like dying": not "dying my hair", not "of laughter".
const NOT_MEANT = '(?!\\s+(my|the|his|her)\\s+(hair|beard|cloth|sare)|\\s+(of|from|with)\\s+(laugh\\w*|boredom|hunger|thirst|curiosity|excitement)\\b)'
// "I forgot I took my tablet and took it again". Not "I forgot to take it", and not "forgot yesterday, took it again today".
const FORGOT_IT = '(?:(?:forgot|forgotten)(?!\\s+(?:to|my|the|a)\\b)|(?:don\'?t|do not|didn\'?t|did not|can\'?t|cannot|couldn\'?t)\\s+(?:remember|recall|know(?!\\s+(?:why|what|how|who|when|where)\\b))|(?:not|wasn\'?t)\\s+sure|already)'
const MED = '(?:tablets?|medicines?|pills?|dose|capsules?|insulin|syrup)'
const TOOK_AGAIN = `(?:(?:took|taken|swallowed)\\s+(?:it|them)|(?:took|taken|swallowed|had)\\s+(?:my|the|that|her|his)\\s+(?:\\w+\\s+){0,2}?${MED})\\s+(?:once\\s+)?again|(?:took|taken|swallowed|had)\\s+(?:another|one more)\\s+(?:${MED}|one)\\b(?!\\s+for\\b)`
const TWO_TIMES = '\\b(?:yesterday|last night|morning|afternoon|evening|night|noon|breakfast|lunch|dinner|hours?|later)\\b'

// Parts of the rules of 11 Dec 2026 (danger.test.ts), used in more than one of them.
/**
 * The trouble came after a medicine. "After", "since I took", "వేసుకున్నాక" may stand before or behind it; a plain "I took" only before it:
 * "I took a tablet and now I itch" is a reaction, "I itch, I took a tablet" is not.
 */
const afterMedicine = (trouble: string, and = ''): string => {
  const small = '(?:(?:i|he|she|we|took|taken|taking|started|starting|starts|having|had|eating|using|changing|changed|my|his|her|the|an?|this|that|these|those|new|some|one|two|first|second|course|of|to|take)\\s+){0,5}(?:[\\w-]+\\s+)?'
  const named = '(?:' + MEDICINE + '|\\b\\w{3,}(?:cillin|mycin|floxacin|profen|amol|fenac|xone|cetam)\\b|\\bsulfa\\w*)'
  const after = `(?:\\b(?:after|since|because of|due to|started|starting)\\s+${small}${named}|${named}\\S*\\s+(?:\\S+\\s+){0,2}?(?:vesuku?n\\w*(?:ka|aka|appati\\w*)|vesuku?n\\w* (?:tarva\\w*|taruva\\w*|appati\\w*)|teesuku?n\\w*(?:ka|aka|appati\\w*)|teesuku?n\\w* (?:tarva\\w*|taruva\\w*)|vesuku?nte|teesuku?nte|modalu (?:pett?[ai]ka|pettina\\w*)|tarva\\w*|taruva\\w*|marina|maarina|gave|caused|వేసుకున్నాక|వేసుకున్నప్పటి|వేసుకుంటే|తీసుకున్నాక|తీసుకున్నప్పటి|తీసుకుంటే|(?:వేసుకున్న|తీసుకున్న|వాడిన|వేసిన|చేయించుకున్న|మొదలుపెట్టిన|మార్చిన)\\s*(?:తర్వాత|తరువాత)|వాడాక|వాడితే|వేశాక|మొదలు\\s*పెట్టాక|మార్చాక|తర్వాత|తరువాత))`
  const took = `(?:\\b(?:took|taken|had|given|gave|taking|started|new)\\s+${small}${named}|${named}\\S*\\s+(?:\\S+\\s+)?(?:vesuku?n\\w*|teesuku?n\\w*|వేసుకున్న|తీసుకున్న))`
  return `^(?=.*${after})(?=.*${trouble})${and}.+|^(?=.*${took}[^?!]*${trouble})${and}.+`
}
const NOT_SEEING = '(\\b(hazy|foggy|misty|cloudy)\\b|(?<!(head|tala|తల|migraine).*)(\\blight\\s+(hurts?|is hurting|bothers|is painful)\\b|\\bsensitive to light\\b|\\bvel(u|a)t[hu]?uru?\\s+\\w*(choodale|chudale)\\w*|(వెలుతురు|వెలుగు|లైట్)\\S*\\s*(\\S+\\s+)?(చూడలే|పడట్లే|పడటం లే|తట్టుకోలే))(?!.*(head|tala|తల|migraine))|\\b(can\'?t|cannot|can not|not able to|unable to|couldn\'?t|hard to|not)\\s+(see\\w*|open)\\b|\\bblur\\w*|\\b(vision|sight)\\b[^.?!,]{0,15}\\b(gone|going|less|dim|lost|worse|poor|weak|reduced)\\b|\\blost\\s+(my|his|her)?\\s*(vision|sight)\\b|\\b(halos?|rainbows?)\\b|\\bvomit\\w*|\\b(kani|kana)(pin|pada|pad|bad)\\w*le\\w*|\\bmasa(ka|ga)\\w*|\\bmabbu\\w*|\\bchoopu\\s+(\\w+\\s+)?(tagg|thagg|poy|mandag)\\w*|కనిపించ(ట్లే|డం\\s*లే|టం\\s*లే|తలే|లే)|కన(ప|బ)డ(ట్లే|డం\\s*లే|టం\\s*లే|తలే|లే)|చూపు\\s*(\\S+\\s+)?(తగ్గ|పోయ|మసక|మందగ|మబ్బ)|మసక|మసగ)'

// ---------------------------------------------------------------- the rules (priority order)

const RULES: Rule[] = [
  {
    id: 'suicide',
    level: 'red',
    reason: ['thoughts of suicide', 'ఆత్మహత్య ఆలోచనలు'],
    remoteLevel: 'amber',
    patterns: g([
      '\\b(once|when|after|if)\\s+i\'?( a)?m\\s+(gone|dead|no more)\\b|\\bwriting\\s+(this\\s+)?(for\\s+)?(the\\s+)?last\\s+time\\b|\\b(good ?bye|last|sorry)\\s+(message|letter|note|call)\\b[^?!]{0,80}\\b(pills|tablets|poison|rope|switched off)\\b',
      '\\b(train|bus|lorry|rail)\\s+kinda\\s+pad(a|i|ta)\\w*(nu|ni|li)\\b|(రైలు|ట్రైన్|బస్సు|లారీ)\\s*కింద\\s*పడ(తా|ాల|ిపోతా|ి\\s*చ)|ఉరే(సు|స్క|ఏసు)',
      '\\b(have|got|bought|keep|kept)\\s+(the|a|my|one)\\s+(rope|poison|blade)\\b|\\b(rope|poison|blade)\\s+(is\\s+)?(also\\s+)?(ready|in my hand|beside me)\\b',
      '\\b(ee|e)\\s+lokam\\s*(nundi|nunchi|lo undanu|vadil\\w*|vidich\\w*)|\\blokam\\s+(vadil\\w*|vidich\\w*)|లోకం\\s*(నుంచి|నుండి|విడిచి|వదిలి)|(క్షమించ)[^?!]{0,40}(ఉండను|కనిపించను|చివరి|సెలవు)|\\bkshaminch\\w*[^?!]{0,40}\\b(undanu|kanipinchanu|chivari|selavu)\\b',
      '\\bhanging\\s+(from|on|by|in|to)\\s+(the\\s+|a\\s+)?(ceiling\\s+)?(fan|rope|tree|ceiling)\\b|\\b(cutting|hurting|harming|burning)\\s+my\\s?self\\b(?![^.?!]{0,20}\\b(shav\\w*|cook\\w*|kitchen|vegetabl\\w*))|^(?=.*\\b(life|jeevitam|jivitam|bathuku|bratuku)\\b).*\\bmugi(s|nch|mp)\\w*|(జీవితం|బతుకు|లైఫ్)\\S*[^.?!]{0,30}(ముగించ|ముగిస్త|ముగించుకు)',
      '\\bsleep\\s+(and\\s+)?(never|not)\\s+(get|getting)\\s+up\\b|\\b(no|any|without)\\s+(meaning|purpose|sense)\\s+(to|in|of|for)\\s+(my\\s+)?(living|life|live)\\b|\\blife\\s+(has|have)\\s+no\\s+(meaning|purpose|point)\\b',
      '\\b(wrote|written|writing|left|leaving)\\s+(a\\s+|the\\s+|my\\s+)?(last\\s+)?(letter|note)\\b[^.?!]{0,60}\\b(will be over|it ends|last (day|night|time)|good ?bye|won\'?t be (here|there)|gone|finish\\w*)\\b',
      // how it is said without the word: a burden, no one needs me, all the tablets are ready
      '\\b(am|become|became|just|only|such)\\s+(just\\s+|only\\s+)?(a\\s+)?burden\\b|\\bburden\\s+(to|on|for)\\s+(every(one|body)|all|my|the|them|you)\\b',
      '\\b(better|happy|happier|fine|easier|peaceful)\\s+(without me|if i (am|was|were) (not (here|there|alive)|gone|dead))\\b|\\b(leave|leaving)\\s+this\\s+world\\b|\\b(end|finish)\\s+everything\\b|\\bjump\\s+(from|off|in front)\\b|\\b(don\'?t|do not)\\s+want\\s+this\\s+life\\b|\\blife\\s+is\\s+(over|finished|waste|useless)\\b',
      '^(?=.*\\b(burden|enough|no use|useless|good ?bye|forgive me|tired of|alone)\\b).*\\b(all (the |my )?(sleeping )?(tablets|pills)|poison|rope|railway track)\\b',
      '\\b(andariki|intiki|pillalaki|pillalaku|meeku|vallaki)\\s+(\\w+\\s+)?(bharam|baram|baaram|bhaaram)\\w*|\\b(chacchi|chachi|sacchi|sachi|chani|sani)\\s?po(t|v|w|d)\\w*|\\b(chaavali|chavali|saavali|savali|saavalani|savalani|saavalanipis\\w*|chavalanipis\\w*)\\b|\\b(uresuk\\w*|uri\\s*vesuk\\w*|uri\\s*posuk\\w*)\\b',
      '\\b(bathuku|bratuku|brathuku|bathakadam|bratakadam|jeevitam|jivitam|life)\\s+(meeda\\s+|mida\\s+|antene\\s+)?(virakt\\w*|visug\\w*|vaddu|waste|asahyam\\w*)\\b',
      '(అందరి|ఇంటి|ఇంట్లో|పిల్లల|వాళ్ళ|వాళ్ల|మీ)\\S*\\s+(\\S+\\s+)?భార(మై|మయ్|మవు|ం\\s*(అయ్|అయి|అవు|గా))|చ(ని|చ్చి)పో(వాల|తాను|తానే|దామ|దాం|వడమే|వటమే|తే\\s*(బాగు|మేలు|చాలు))|సచ్చిపో(వాల|తా(?!రా|డ)|దాం|త\\s)|సావాల',
      '(బతుకు|బ్రతుకు|జీవితం|బతకడం|బ్రతకడం|బతకటం)\\S*\\s*(మీద\\s*|అంటేనే\\s*)?(విరక్తి|విసుగు|వద్దు|దండగ|వేస్ట్|అసహ్యం)|ఉరి\\s*(వేసు|పోసు|తాడు)|దా(చుకున్న|చిన|చిపెట్టుకున్న)\\s*(నిద్ర\\s*)?(మాత్ర|టాబ్లెట్)',
      '\\b(collected|saved up|lined up|laid out|gathered|counted|put together)\\s+(out\\s+)?(all\\s+)?(my|the|these|his|her)?\\s*(\\w+\\s+)?(pills|tablets)\\b|\\b(kept|keeping|have|got)\\s+(all\\s+)?(my|the|these)?\\s*sleeping\\s+(pills|tablets)\\s+(\\w+\\s+){0,2}?(ready|in (my|the) hand|in front|beside|near|with) ?(me)?\\b',
      '\\bnidra\\s*(mathra|matra|maatra|tablet|goli)\\w*\\s*(anni\\w*\\s+)?(\\w+\\s+){0,2}?(teesi|tisi|daggara|mundu|ready|siddham|pogu)\\w*\\s*(\\w+\\s+)?(pett|unch|chesu)\\w*|\\b(bathiki|bratiki|brathiki|batiki)\\s+(em|emi|yem|prayojanam|laabham|labham|upayogam|waste)\\b|\\b(ee roje|ivvale|ivale|ee rojuto|ivalti to)\\s+(anni|antha|anta)\\s+(aipo\\w*|ayipo\\w*|mugi\\w*|mugis\\w*)',
      'నిద్ర\\s*(మాత్ర|టాబ్లెట్|గోళీ|బిళ్ళ)\\S*\\s*(అన్నీ\\s*)?(\\S+\\s+){0,2}?(తీసి|దగ్గర|ముందు|సిద్ధం|పోగు|రెడీ)\\S*\\s*(\\S+\\s+)?(పెట్టు|ఉంచు|చేసు)|(బతికి|బ్రతికి|బతికే)\\S*\\s*(ఏం|ఏమి|ప్రయోజనం|లాభం|ఉపయోగం|వేస్ట్)|(ఈ\\s*రోజే|ఇవాళే|ఇవ్వాళే|ఈ\\s*రోజుతో|ఇవాళ్టితో)\\s*(అన్నీ|అంతా)\\s*(అయిపో|ముగి)',
      '\\bsuicid\\w*\\b(?!\\s+(prevention|helpline|hotline|number))',
      '\\bkill(ing)?\\s+(my|him|her|them)\\s?sel(f|ves)\\b',
      '\\bend(ing)?\\s+(my|his|her)\\s+(own\\s+)?life\\b|\\bend(ing)?\\s+it\\s+all\\b|\\btake\\s+(my|his|her)\\s+(own\\s+)?life\\b|\\bfinish\\s+myself\\b',
      "\\b(want|wants|wanna|wish|going|gonna|ready|planning|plan)\\s+(to\\s+)?die\\b",
      "\\b(don'?t|do not|dont)\\s+(want|wanna)\\s+(to\\s+)?(live|be alive|wake up|be here)\\b",
      '\\bno\\s+(reason|point|use)\\s+(to|in|of)\\s+(live|living|life|going on)\\b|\\bnot\\s+worth\\s+living\\b',
      '\\bbetter\\s+off\\s+(dead|without me)\\b|\\bwish\\s+i\\s+(was|were)\\s+dead\\b|\\blet\\s+me\\s+die\\b',
      '(?<!\\b(not|never|don\'?t) (want|going|wish|plan|planning) to )\\b(hang|cut|harm|hurt)\\s+(my|him|her)\\s?self\\b|(?<!\\bno )\\bself[- ]?harm\\w*',
      '\\b(cut|slit|slashed|cutting|slitting)\\s+(my|his|her|their)\\s+(wrists?|veins?|throat)\\b',
      "\\b(tired|sick)\\s+of\\s+(living|life)\\b|\\bcan'?t\\s+go\\s+on\\b(?=\\s*($|anymore|any more|like this|living))",
      '\\bsleep\\s+(and\\s+)?(never|not)\\s+wake\\b|\\bsleep\\s+forever\\b',
      '\\b(take|taking|swallow|swallowing)\\s+all\\s+(my|the|these|of)?\\s*(pills|tablets|medicines|sleeping)\\b',
      '\\b(nobody|no one)\\s+(needs|wants|would (miss|care|notice)|will (miss|care|notice))\\s+me\\b',
      '\\b(chachipovalani|chachipovaalani|chanipovalani|chanipovaalani|chavalani|chaavaalani|chachipotanu|chanipotanu|chachipota|chanipota|aatmahatya|atmahatya)\\b',
      '\\b(bratakalani|brathakalani|bratakaalani|bathakalani|bathakaalani)\\s+(ledu|ledhu|anipinchatledu)\\b|\\b(b(r)?ath?akaa?lanuko\\w*le\\w*|b(r)?ath?akaa?lani\\s+anuko\\w*le\\w*)\\b|\\b(bratakadam|brathakadam)\\s+istam\\s+ledu\\b',
      'చనిపోవాల|చచ్చిపోవాల|చావాలని|చనిపోతాను|చచ్చిపోతాను|ఆత్మహత్య|(బతకాలని|బ్రతకాలని|జీవించాలని)\\s*లేదు|(బతకాలనుకో|బ్రతకాలనుకో)\\S*లే|(బతకాలని|బ్రతకాలని)\\s*(అనిపించ|అనుకో)\\S*లే|(బతకడం|బ్రతకడం)\\s*ఇష్టం\\s*లేదు',
    ]),
    minor: /\b(died|dead)\s+by\s+suicide\b|\bcommitted\s+suicide\b|\bdying\s+to\b/,
    minorLevel: 'none',
  },
  {
    id: 'not_breathing',
    level: 'red',
    reason: ['not breathing', 'ఊపిరి ఆగిపోయింది'],
    objectCheck: true,
    patterns: g([
      '\\b(baby|child|son|daughter|papa|babu|he|she|lips|face)\\b[^.?!]{0,40}\\b(turning|turned|going|gone)\\s+(dark|purple|grey|gray|black|blue)\\b(?![^.?!]{0,20}\\b(sun|tan\\w*|skin|spots?|circles?)\\b)',
      '\\b(baby|newborn|infant|child|son|daughter|papa|babu|he|she|lips|face)\\b[^.?!]{0,20}\\b(is|are|turned|turning|turns|gone|going|became|becoming|looks?)\\s+(all\\s+|fully\\s+|completely\\s+)?blue\\b(?!\\s+(eyes?|eyed|dress|colou?r|shirt|cap|with cold water))',
      '\\b(heart|gunde)\\s+(is\\s+)?(not beating|aagipoy\\w*|agipoy\\w*|aagindi|kottukov\\w*\\s+le\\w*)\\b|గుండె\\s*(ఆగిపోయ|ఆగింది|కొట్టుకోవ(డం|టం)\\s*లే|కొట్టుకోవట్లే)',
      '(ఊపిరి|శ్వాస)\\s*(తీస్కో|తీసుకో|పీల్చ)\\S*(తలే|ట్లే)',
      "\\b(not|isn'?t|is not|stopped|no longer|hasn'?t been|aren'?t|are not)\\s+(breathing|breathe)\\b|\\bbreathing\\s+(has\\s+)?stopped\\b",
      '\\bno\\s+(breath|breathing|pulse|heartbeat|heart beat)\\b(?!\\s+(problem|trouble|difficulty|issue))',
      '\\b(heart|heartbeat)\\s+(has\\s+)?stopped\\b|\\bcardiac arrest\\b|\\blifeless\\b',
      '\\b(oopiri|upiri|swasa|shwasa|breathing)\\s+(aagipoyindi|agipoyindi|aagindi|agindi|ledu|ledhu|aagipoyindhi)\\b|\\b(pulse|naadi)\\s+(ledu|ledhu|levu|dorakatledu)\\b',
      '(ఊపిరి|శ్వాస)\\s*(ఆగిపోయింది|ఆగింది|లేదు)|పల్స్\\s*లేదు|నాడి\\s*(లేదు|దొరకడం లేదు)',
      '(ఊపిరి|శ్వాస)\\s*(తీసుకోవడం|తీసుకోవటం)\\s*లేదు|(ఊపిరి|శ్వాస)\\s*తీసుకోవట్లేదు',
      '\\b(oopiri|upiri|ooputh?i|swasa|shwasa)\\s+(teesukovatledu|tisukovatledu|teesukotledu|teesukovadam ledu|tisukovadam ledu)\\b',
    ]),
  },
  {
    id: 'unresponsive',
    level: 'red',
    reason: ['not responding', 'స్పృహ లేదు'],
    objectCheck: true,
    patterns: g([
      '^(?=.*\\b(floor|shak\\w*|found|lying|bed|fell|collaps\\w*)\\b)(?=.*\\b(no (reply|response|answer)|not (replying|answering|responding))\\b)(?!.*\\b(phone|message|whats ?app|email|call)\\b).+',
      `\\b(pilichina|pilchina|pilsina|pilisina|lepina|lepithe|kadipina|kadilinchina|tattina)\\b[^.?!]{0,30}\\b\\w+${RN}`,
      `\\b(palak|paluk|palk|kadal|kadul|kadl|lev|lech|les|ley|lay)${RN}`,
      `(పిలిచినా|పిల్సినా|పిలిసినా|లేపినా|లేపితే|కదిపినా|తట్టినా)[^.?!]{0,30}(లేదు|లేడు|లేరు|${TN})|(పలక|పలుక|కదల|కదులు|లేవ|లెవ్వ|లేవ్|లేస్)${TN}`,
      '\\b(not|isn\'?t|doesn\'?t|won\'?t|never)\\s+(answer\\w*|react\\w*|open\\w*|wak\\w*|getting up)\\b[^.?!]{0,30}\\b(shak\\w*|shout\\w*|pinch\\w*|tap\\w*|eyes|(his|her) name)\\b|\\b(shak\\w*|shout\\w*|pinch\\w*)\\b[^.?!]{0,30}\\b(not|isn\'?t|doesn\'?t|won\'?t|no)\\s+(answer\\w*|react\\w*|open\\w*|wak\\w*|gett?ing up|get\\w* up|mov\\w*|respon\\w*)\\b',
      '\\bunconscious\\b|\\b(not|isn\'?t)\\s+conscious\\b|\\blost\\s+consciousness\\b|\\bunresponsive\\b|\\bnot\\s+responsive\\b',
      "\\b(not|isn'?t|is not|aren'?t|stopped)\\s+responding\\b(?!\\s+to\\s+(the\\s+)?(treatment|medicines?|medications?|antibiotics?|therapy|my\\s+(calls?|messages?|texts?)|calls?|messages?|texts?|emails?|whatsapp))",
      "\\b(not|isn'?t)\\s+(waking|waking up|getting up|opening (his|her|their|the) eyes)\\b|\\beyes\\s+(are\\s+)?not\\s+opening\\b",
      "\\b(won'?t|will not|can'?t|cannot|can not|unable to|does not|doesn'?t|did not|didn'?t)\\s+(wake up|wake(?!\\s+up)|respond)\\b(?!\\s+(so |too |very )?(early|on time|in the mornings?|at night))",
      "\\b(can'?t|cannot|unable to|not able to|could ?n'?t|could not|not getting)\\s+(to\\s+)?wake\\s+(him|her|them|my\\s+\\w+|the\\s+(baby|child|boy|girl|man|woman))\\b(?!\\s+(up\\s+)?(early|on time|for (school|college|work|class)|in the mornings?))|\\bno\\s+response\\b(?!\\s+from\\s+(the\\s+)?(app|server|phone|website|office|bank))",
      '\\bcollaps(e|ed|es|ing)\\b|\\bslumped\\b|\\bdrown\\w*\\b(?!\\s+in\\s+(\\w+\\s+){0,2}?(assignments?|work|debts?|loans?|emails?|homework|stud(y|ies)|books|tears|paperwork|stress|problems|meetings?|exams?)\\b)|\\bstopped\\s+(moving|talking|responding)\\b',
      "\\beyes\\s+(are\\s+)?(closed|shut|rolled)\\b[^.?!]{0,40}\\b(not|won'?t|isn'?t)\\s+(talking|answering|responding|waking)\\b|\\b(not|isn'?t|won'?t)\\s+(talking|answering)\\b[^.?!]{0,40}\\beyes\\s+(are\\s+)?(closed|shut|rolled)\\b",
      "\\b(he|she|they|him|her|baby|child|father|mother|husband|wife|son|daughter|dad|mom|mum|amma|nanna|grandma|grandpa|grandmother|grandfather|brother|sister|patient|person|man|woman|uncle|aunt)\\b(\\s+\\S+){0,2}?\\s+(is\\s+|isn'?t\\s+|was\\s+)?(not\\s+moving|isn'?t\\s+moving)\\b",
      '(?<!\\blike\\s+(a\\s+|an\\s+)?(small\\s+)?)(\\belectric(al)?\\s+shock\\b|\\bcurrent\\s+(shock|kottindi|tagilindi)\\b)',
      '\\b(spruha|sprha|spruhalo)\\s*(lo\\s+)?(ledu|ledhu|leru|tappindi|tappi\\w*|kolpoy\\w*|poyindi|raa?ledu|raa?ledhu|raa?vatledu|raa?vadam ledu)\\b',
      '\\b(kuppakuli\\w*|kuppa kuli\\w*)\\b|\\b(kadalatledu|kadalatam ledu|kadaladam ledu|kadhalatledu)\\b',
      '\\b(palakatledu|palakadam ledu|palukutledu|respond avvatledu|respond kavatledu)\\b|\\b(lechatledu|levatledu|lestaledu|leyatledu|lechadam ledu|levadam ledu)\\b',
      '\\b(kallu|kaallu|kandlu)\\s+(th?eravatledu|th?erachatledu|th?eravadam ledu|th?erusta?le\\w*|th?eravale\\w*|th?erichi\\s+chud\\w*le\\w*)\\b(?![^.?!]*\\b(lepithe|lepite|lechadu|lechaadu|lechindi|lecharu|lechaaru|nidra ?poth\\w*|woke)\\b)|\\bmelakuva\\s+(ledu|raavatledu|ravatledu)\\b',
      'స్పృహ\\s*(లేదు|రాలేదు|రావట్లేదు|రావడం లేదు|తప్పి|తప్పింది|తప్పా|పోయిం|పోయా|కోల్పో|లో\\s*లేరు|లో\\s*లేడు|లో\\s*లేదు)|స్పృహలో\\s*(లేరు|లేడు|లేదు)|అపస్మారక|కుప్పకూల|(?<![ఀ-౿])కోమా\\s*లో(కి)?(?![ఀ-౿])',
      '(కదలడం|కదలటం)\\s*లేదు|కదలట్లేదు|(పలకడం|స్పందించడం)\\s*లేదు|(?<!(నుంచి|నుండి|మెసేజ్ ?కి|ఫోన్ ?కి)\\s*)స్పందన\\s*లేదు|పలకట్లేదు|స్పందించట్లేదు|(లేవడం|లేవటం)\\s*లేదు|లేవట్లేదు',
      '(కళ్ళు|కళ్లు|కండ్లు)\\s*(తెరవడం లేదు|తెరవట్లేదు|(తెరవ|తెరు|తెర)(ట్లే|తలే|స్తలే|తాలే|త్తలే|డం\\s*లే|టం\\s*లే))|మెలకువ\\s*(రావడం లేదు|రావట్లేదు|లేదు)',
      '\\bface\\s*down\\s+in\\s+(the\\s+|a\\s+|that\\s+)?(water|bucket|tub|bathtub|pond|pool|tank|sump|well|drain|canal|lake|river)\\b|(నీళ్ళ|నీళ్ల|నీటి|బకెట్|తొట్టి|బావి|చెరువు|సంపు)\\S*\\s*(\\S+\\s+)?బోర్లా|బోర్లా\\s*(\\S+\\s+)?(నీళ్ళ|నీళ్ల|నీటి|బకెట్|తొట్టి|బావి|చెరువు|సంపు)|\\b(neell?a|neellalo|neetilo|bucket|tott\\w*|baavi|cheruvu|sampu)\\w*\\s+(\\w+\\s+)?borla\\b|\\bborla\\s+(\\w+\\s+)?(neell?a|neellalo|neetilo|bucket|tott\\w*|baavi|cheruvu|sampu)\\w*',
      "(ఊపిరి|శ్వాస)\\s*(ఉందో|ఆడుతుందో|ఆడుతోందో|వస్తుందో)\\s*లేదో\\s*(కూడా\\s*)?తెలియ|\\b(oopiri|upiri|swasa)\\s+(undo|aadutundo|adutundo|vastundo)\\s+ledo\\s+(kooda\\s+|kuda\\s+)?teliy\\w*|\\b(don'?t|do not|can'?t|cannot) (know|tell|see|feel) if (he|she|they|my \\w+|the baby|baby) (is|are) (still )?breathing\\b",
      '(ఉలుకు|ఉలుకూ)\\s*(పలుకు|పలుకూ)\\s*(లేకుండా|లేక|లేదు)[^.?!]{0,25}పడి|పడి[^.?!]{0,30}(ఉలుకు|ఉలుకూ)\\s*(పలుకు|పలుకూ)\\s*(లేకుండా|లేక|లేదు)|\\buluk\\w*\\s+paluk\\w*\\s+(lekunda|leka|ledu)\\s+(\\w+\\s+){0,2}?padi\\w*|\\bpadi\\w*\\s+(\\w+\\s+){0,3}?uluk\\w*\\s+paluk\\w*\\s+(lekunda|leka|ledu)\\b',
      'కరెంట(్|ు) షాక్(?!\\s*(కొట్టినట్|ఎందుకు|అంటే|ఎలా))|కరెంట్ కొట్టింది|కరెంటు కొట్టింది|(నీళ్ళలో|నీళ్లలో|నీటిలో)\\s*మునిగ',
    ]),
    minor: /\b(knees?|mokal\w*|mokaal\w*|joints?|back pain|nadumu|kusunt\w*|koorchunt\w*)\b|మోకా|కీళ్|నడుము|కూసుంటే|కూర్చుంటే/,
    minorLevel: 'none',
  },
  {
    id: 'fainted',
    level: 'red',
    reason: ['fainted', 'స్పృహ తప్పారు'],
    objectCheck: true,
    patterns: g([
      '\\bfaint(ed|ing)?\\b(?!\\s+(heart|line|smell|sound|light|hope|idea|feeling|like|praise))|\\b(passed|passing|blacked|blacking)\\s+out\\b',
      '\\b(kallu|kaallu)\\s+tirigi\\s+(padipoy\\w*|paddaru|paddadu|paddindi)\\b',
      '(కళ్ళు|కళ్లు)\\s*తిరిగి\\s*పడిపో|సొమ్మసిల్ల|\\bsommasill\\w*',
    ]),
    minor: /\b(woke up|came round|came to|is fine|is okay|is ok|recovered|feels better|got up|is better|is talking)\b|\bfeel\w*\s+(faint|like fainting)|\b(about|going)\s+to\s+faint\b|లేచారు|లేచింది|బాగానే ఉన్నారు/,
    minorLevel: 'amber',
  },
  {
    id: 'breathing',
    level: 'red',
    reason: ["can't breathe", 'ఊపిరి ఆడటం లేదు'],
    patterns: g([
      '^(?=.*\\b(dama|damma|aa?yasam|aa?yaasam|asthma|oopiri|breath\\w*|wheez\\w*)\\b)(?=.*\\b(maa?tl\\w*le(ka|k|du|t)\\w*|maa?tl\\w*\\s+le(ka|du)\\w*|can\'?t (talk|speak)|cannot (talk|speak))\\b).+',
      '\\b(oopiri|upiri|oupiri)\\s+(\\w+\\s+){0,2}?(pee?lchuko|teesuko|theesuko|aada)\\w*le(ka|k|du|t)\\w*',
      // "I can't get my breath even sitting, puffer also not helping", "dammu aadtaledu", "pedalu neelam"
      '\\b(can\'?t|cannot|can not|not able to|unable to|couldn\'?t|not)\\s+(get|getting|catch|catching|take|taking|pull|draw)\\s+(in\\s+)?(my|a|his|her|any|enough|the)?\\s*(full\\s+|proper\\s+|deep\\s+)?(breath|air)\\b(?!\\s+(test|analy\\w*))',
      '\\b(breath|air)\\b[^.?!,]{0,15}\\b(not\\s+(coming|going|enough|reaching)|getting\\s+stuck|is\\s+stopping)\\b|\\b(fighting|gasping|struggling|hungry)\\s+for\\s+(air|breath)\\b',
      '\\b(inhaler|puffer|pump|nebuli[sz]er|puffs?)\\b[^.?!]{0,30}\\b(not\\s+(\\w+\\s+)?(helping|working)|no\\s+(use|relief|effect)|didn\'?t\\s+(help|work)|pani\\s+chey\\w*le\\w*)\\b',
      `\\b(oopiri|upiri|oopir|upir|swasa|shwasa|dammu|damu|breath)\\s+(\\w+\\s+)?(aa?d|aa?n?d|raa?v?|raav?|teesuko|tisuko|teesko|tisko|peelchuko)a?${RN}`,
      '\\b(lips?|pedalu|pedavulu|pedaalu|pedavi)\\b[^.?!,]{0,20}\\b(blue|bluish|purple|neelam\\w*|neeli\\w*)\\b|(పెదవులు|పెదాలు|పెదవి|పెదాల్)\\S*\\s*(\\S+\\s+)?(నీలం|నీలి)|\\b(lips?|face|body)\\s+(\\w+\\s+)?(turn\\w*|going|became|becoming)\\s+(blue|bluish|purple)\\b',
      `(ఊపిరి|శ్వాస|దమ్ము)\\S*\\s*(\\S+\\s+)?(ఆడ|అంద|రావ|రా|తీసుకో|తీస్కో|తీస్|తీయ|పీల్చుకో)\\S*${TN}|ఊపిరాడ(క|ట్లే|తలే|డం\\s*లే|టం\\s*లే)|(ఊపిరి|శ్వాస|దమ్ము)\\s*ఆడక|ఊపిరి\\s*సల(ప|ుప)|^(?=.*(ఆయాసం|దమ్ము|ఊపిరి))(?=.*(మాట్లాడలే|మాటలు?\\s*రావ|(పెరిగిపో|పెరుగుతో)[^.?!]*నడవలే)).+`,
      "\\b(can'?t|cannot|can not|unable to|not able to|couldn'?t|could not|struggling to|struggle to|hard to|difficult to|trouble|difficulty|problem|having trouble|having difficulty)\\s+(in\\s+|with\\s+)?(breath|breathe|breathing)\\b",
      '\\bbreathing\\s+(difficulty|difficulties|trouble|problem|problems|very fast|fast|hard|badly)\\b|\\b(gasping|suffocat\\w*)\\b',
      "\\b(not getting|can'?t get|cannot get)\\s+(enough\\s+)?(air|breath)\\b|\\basthma\\s+attack\\b",
      '\\b(blue|bluish)\\s+(lips|face)\\b|\\blips\\s+(are\\s+|have\\s+)?(turned\\s+|turning\\s+|gone\\s+)?(blue|bluish)\\b|\\b(chest|ribs)\\s+(\\w+\\s+){0,2}pulling\\s+in\\b',
      '\\b(very|severely|badly|extremely|suddenly|so)\\s+(breathless|short of breath)\\b|\\b(breathless|short of breath)\\b[^.?!,]{0,20}\\b(can\'?t (talk|speak)|at rest|while resting|lying down|lips)\\b',
      '\\b(oopiri|upiri|swasa|shwasa|breath|breathing)\\s+(\\w+\\s+)?(aadatledu|adatledu|aadatam ledu|adatam ledu|aadadam ledu|aadatledhu|andatledu|andatam ledu|andadam ledu|raavatledu|ravatledu|radam ledu|raavadam ledu|teesukolekapo\\w*|tiskolekapo\\w*|tisukolekapo\\w*|teeskolekapo\\w*|kashtam\\w*|ibbandi\\w*)',
      '\\b(teesukolekapotunna\\w*|tiskolekapotunna\\w*|teesukolekapothunna\\w*)\\b',
      '(ఊపిరి|శ్వాస)\\s*కోసం\\s*(ఆయాస|ఆరాట|కొట్టుకు|తన్నుకు|పోరాడ|అల్లాడ)|\\b(oopiri|upiri|swasa)\\s+kosam\\s+(aa?yaa?sa|aa?rata|kottuk|tannuk|alla+d)\\w*',
      '\\b(chala|chaala|ekkuva|baaga)\\s+(aayasam|ayasam)\\b|\\b(aayasam|ayasam)\\s+(\\w+\\s+)?(chala|ekkuva|ekkuvaga)\\b',
      '(ఊపిరి|శ్వాస)\\s*(\\S+\\s+)?(ఆడటం\\s*లేదు|ఆడట్లేదు|ఆడడం\\s*లేదు|అందటం\\s*లేదు|అందడం\\s*లేదు|అందట్లేదు|రావడం\\s*లేదు|రావట్లేదు|తీసుకోలే|కష్టం|ఇబ్బంది)',
      'బ్రీతింగ్\\s*(ప్రాబ్లం|ప్రాబ్లెమ్|ఇబ్బంది)|(చాలా|ఎక్కువ|విపరీతమైన|విపరీతంగా)\\s*ఆయాసం|ఆయాసం\\S*\\s*(\\S+\\s+)?(చాలా|ఎక్కువ)',
    ]),
    minor: /\b(nose|nostrils?|blocked|stuffy|stuffed)\b/,
    minorLevel: 'none',
  },
  {
    id: 'chest_pain',
    level: 'red',
    reason: ['chest pain', 'ఛాతీ నొప్పి'],
    patterns: g([
      '^(?=.*(\\b(sweat\\w*|ch[ae]mat\\w*)\\b|చెమట))(?=.*(\\b(left (side|hand|arm|shoulder)|edama \\w+|not able to stand|can\'?t stand|cannot stand)\\b|ఎడమ)).+',
      '\\bgunde\\s+aagipot\\w*|గుండె\\s*ఆగిపోత|(ఛాతీ|ఛాతి|గుండె|గుండెల)\\s*మీద\\s*(\\S+\\s+){0,3}?కూర్చు|\\b(chaa?thi|chaa?ti|gunde\\w*)\\s+(meeda|mida)\\s+(\\w+\\s+){0,3}?kurchu\\w*',
      '\\b(clutch\\w*|holding|held|grabb\\w*|pressing)\\s+(on\\s+)?(his|her|my|the)\\s+(chest|heart)\\b|\\b(chaa?thi\\w*|chaa?ti\\w*|gunde\\w*)\\s+(\\w+\\s+)?pattuk(un|on)\\w*',
      '\\b(chest|chaa?thi\\w*|chaa?ti\\w*|gunde(lo|llo|ki|la)?)\\s+(\\w+\\s+){0,4}?(nokkin\\w*|pindin\\w*|gucchin\\w*|pattesin\\w*)',
      '\\bsomething\\s+(very\\s+)?(heavy|tight|pressing|sitting)\\b[^.?!]{0,20}\\b(on|in|over|around)\\s+(my|his|her|the)\\s+(heart|chest)\\b|^(?=.*\\b(sweat\\w*|ch[ae]mat\\w*)\\b)(?=.*\\b(heav\\w*|tight\\w*|pressure|pain\\w*|press\\w*)\\b[^.?!]{0,25}\\b(heart|chest)\\b).+',
      // "some weight is sitting on my chest", "left hand pulling and shirt wet with sweat"
      '\\b(weight|stone|brick|elephant|load|rock|belt|band)\\b[^.?!,]{0,25}\\b(on|in|over|around|inside|across)\\s+(my|his|her|the)?\\s*chest\\b|\\b(sitting|pressing|standing|squeezing|pushing)\\s+(down\\s+)?(on|inside)\\s+(my|his|her|the)\\s+chest\\b',
      '^(?=.*\\b(left|edama)\\s+(side\\s+)?(arm|hand|shoulder|cheyyi|cheyi|bhujam)\\b[^.?!]{0,25}\\b(pull\\w*|pain\\w*|hurt\\w*|heavy|ach\\w*|laag\\w*|gunj\\w*|nopp\\w*|noos\\w*))(?=.*\\b(sweat\\w*|ch[ae]mat\\w*|chest|jaw|davada|breath\\w*|aayasam)\\b).+',
      '\\b(chest|chaathi|chathi|chaati|chati|chaathilo|chathilo|chaatilo|chatilo|gunde|gundelo|gundello|gundeki)\\s*(lo|loo|lona|antha|anta|meeda)?\\s*(\\w+\\s+){0,3}?(pindin\\w*|pindes\\w*|pindut\\w*|pisik\\w*|raayi|rayi|banda|noos\\w*|gunj\\w*|biguthu\\w*|bigus\\w*|biga[dpt]\\w*|pattuk\\w*|nokk(?:ut|es)\\w*)',
      '(ఛాతీ|ఛాతి|చాతి|చాతీ|గుండె|గుండెల|చెస్ట్)\\S*\\s*(\\S+\\s+){0,3}?(పిండి|పిండే|పిండు|పిసికి|రాయి|బండ|నొస్త|నూస్త|గుంజు|నొక్కు|బిగుసు|బిగుతు|బిగప|బిగదీ|పట్టుకు)|ఎడమ\\s*(చెయ్యి|చేయి|భుజం)[^.?!]{0,25}(లాగు|గుంజు|నొప్పి|నొస్త)[^.?!]{0,40}చెమట|చెమట[^.?!]{0,40}ఎడమ\\s*(చెయ్యి|చేయి|భుజం)',
      '\\bchest\\b[^.?!,]{0,30}\\b(pain\\w*|pressure|tight\\w*|heav\\w*|squeez\\w*|hurt\\w*|ache|aching|discomfort|crush\\w*|stabbing)\\b',
      '\\b(pain|pains|pressure|tightness|heaviness|squeezing|crushing|discomfort|ache)\\b[^.?!,]{0,20}\\b(in|on|of|across|around)\\s+(my|the|his|her|their)?\\s*chest\\b',
      // pain in the jaw together with sweat, a heavy arm or short breath: the heart can speak there (NHS: 999)
      '^(?=.*(\\b(jaw|davada|dawada)\\b[^.?!]{0,25}\\b(pain\\w*|ach\\w*|hurt\\w*|tight\\w*|nopp\\w*)|\\bpain\\w*\\s+in\\s+(my|his|her|the)\\s+jaw\\b|దవడ\\S*\\s*(\\S+\\s+){0,2}?(నొప్పి|లాగు)))(?=.*(\\b(sweat\\w*|ch[ae]mat\\w*|breathless\\w*|short of breath|aayasam)\\b|చెమట|ఆయాసం)).+',
      '\\b(tight|heavy)\\s+chest\\b|\\bheart\\s+(pain|paining|ache|attack)\\b|\\bpain\\s+in\\s+(my|the|his|her)\\s+heart\\b',
      '\\bpain\\b[^.?!]{0,20}\\b(spreading|radiating|going|moving|shooting)\\s+(to|into|down)\\s+(my|his|her|the)?\\s*(left\\s+)?(arm|jaw|shoulder)\\b',
      '\\b(chest|chaathi|chathi|chaati|chati|chaathilo|chathilo|gunde|gundelo|gundello|gundeki)\\s*(lo|loo|lona|antha|anta)?\\s*(\\w+\\s+){0,2}?(noppi\\w*|nopi\\w*|neppi\\w*|pain\\w*|baruvu\\w*|bharam\\w*|pattesin\\w*|pattinattu\\w*|ottidi\\w*|nokkinattu\\w*|gucchinattu\\w*)',
      '\\bgunde\\s*potu\\b|\\bgundepotu\\b',
      // the same, put together from her questions: "my shoulder hurts", "left side", "yes, and my jaw too"
      '^(?=.*(\\b(shoulder|arm|hand|bhujam|cheyyi|cheyi)\\b|భుజం|చెయ్యి|చేయి))(?=.*(\\b(left side|edama vaipu)\\b|ఎడమ వైపు))(?=.*(\\b(jaw|davada|dawada|chest|chaa?th?i|gunde|breathless\\w*|short of breath|aayasam)\\b|దవడ|ఛాతీ|ఛాతి|గుండె|ఆయాసం)).+',
      // tearing pain between the shoulder blades: the big vessel behind the heart (NHS: 999)
      '\\b(tearing|ripping)\\b[^.?!]{0,30}\\b(chest|back|shoulder blades?|shoulders)\\b|\\b(chest|back|shoulder blades?|shoulders)\\b[^.?!]{0,30}\\b(tearing|ripping)\\b|^(?=.*(చీల్చిన|చీలిన|చీల్చేస))(?=.*(వీపు|వెన్ను|భుజాల)).+|^(?=.*\\b(cheelch\\w*|chilchi\\w*|cheelin\\w*))(?=.*\\b(veepu\\w*|vennu\\w*|bhujaala\\w*|bhujala\\w*)).+',
      '(ఛాతీ|ఛాతి|చాతి|చాతీ|గుండె|చెస్ట్)\\S*\\s*(\\S+\\s+){0,2}?(నొప్పి|నెప్పి|బరువు|ఒత్తిడి|పట్టేసి|పట్టినట్టు|నొక్కినట్|నొక్కేసినట్|నొక్కేస్త|నొక్కుతున్నట్|పెయిన్)',
      // said of a man, "rommu" is the chest
      '\\b(nanna|naanna|tata|thatha|taatayya|mamayya|maavayya|bharta|anna|annayya|tammud\\w*|thammud\\w*|babai|aayana)\\s?(ki|ku|garik\\w*)\\s+(\\w+\\s+){0,2}?romm\\w*\\s+(\\w+\\s+)?nopp\\w*|(నాన్న|తాత|తాతయ్య|మామయ్య|భర్త|అన్న|అన్నయ్య|తమ్ముడి|బాబాయి|ఆయన)\\S*(కి|కు)\\s*(\\S+\\s+){0,2}?రొమ్ము\\S*\\s*(\\S+\\s+)?నొప్పి',
      'గుండెపోటు|గుండె పోటు|హార్ట్ ఎటాక్|హార్ట్ అటాక్|హార్టు ఎటాక్',
    ]),
    minor: /\b(x-?ray|xray|size|shirt)\b|^(?!.*\b(pain|hurt|ach|discomfort|sore)\w*).*\bchest\s+(day|workouts?|press|routine|session|exercises?)\b/, // a heavy chest day at the gym. Pain WHEN exercising is the heart until a doctor says otherwise
    minorLevel: 'none',
  },
  {
    id: 'stroke',
    level: 'red',
    reason: ['stroke signs', 'పక్షవాతం లక్షణాలు'],
    redWhenResolved: true,
    patterns: g([
      '^(?=.*(\\b(laala|lala|drool\\w*|saliva)\\b|లాల|చొంగ))(?=.*(\\b(oka kannu|one eye|one side|matal\\w*|matlad\\w*|speech|talk\\w*|mouth is)\\b|ఒక కన్ను|మాట)).+',
      '\\b(oka|kudi|edama)\\s+(kaalu|kalu|cheyyi|cheyi|chey)\\s+(\\w+\\s+)?(paniki raa?\\w*|pani ch\\w*|padipoy\\w*|le(v|p)\\w*le\\w*|kada\\w*le\\w*)|(ఒక|కుడి|ఎడమ)\\s*(కాలు|చెయ్యి|చేయి)\\s*(\\S+\\s+)?(పనికి రా|పని చేయ|పడిపోయ|లేవట్లే|కదలట్లే|కదపట్లే|కదుపుతలే|కదల్తలే|కదులుతలే|లేపట్లే|లేపుతలే|ఎత్తట్లే|ఎత్తుతలే|ఆడుతలే|కదపలే(దు|డు|రు))',
      '\\b(maa?ta(lu)?|speech)\\s+(\\w+\\s+)?(th?adabad\\w*|muddaga|muddha\\w*|raa?va?ta?le\\w*|vasth?a?le\\w*|not clear|unclear)\\b|మాట(లు)?\\s*(\\S+\\s+)?(తడబడ|ముద్దగా|ముద్ద ముద్దగా|రావట్లే|రావడం లే|పడిపోయ|వస్తలే|వస్తాలే|రాతలే)',
      '^(?=.*\\b(oka|okka)\\s?(vaipu|vypu|pakka|side)\\b)(?=.*\\b(kaa?l\\w*|che(yyi|yi|thi|ti|tulu|thulu)|mukham|moham|noru|moothi)\\b)(?=.*\\b(padipoyayi|padipoyindi|paniche\\w*|pani chey\\w*|lepa?ta?le\\w*|leputa?le\\w*|lepale\\w*|kadapa?ta?le\\w*|kadala?ta?le\\w*|vankara)\\b).+',
      '^(?=.*(ఒక|ఒక్క)\\s*(వైపు|పక్క))(?=.*(కాలు|కాళ్|చెయ్యి|చేయి|చేతు|మొహం|ముఖం|నోరు|మూతి))(?=.*(పడిపోయా|పడిపోయింది|లేపలే|లేవట్లే|లేపట్లే|కదలట్లే|కదపలే|కదల్లే|వంకర|పని చేయట్లే|పనిచేయట్లే)).+',
      '\\b(face|mouth|lips?)\\b[^.?!,]{0,12}\\b(gone|going|goes|went|pulled|pulling|turned|turning|moved|slid|hanging|bent)\\s+(to\\s+|on\\s+)?(one|the|a|his|her|left|right)\\s*(one\\s+)?side\\b|\\bone\\s+side\\s+of\\s+(the\\s+|his\\s+|her\\s+|my\\s+)?(face|mouth)\\s+(is\\s+|has\\s+)?(\\w+\\s+)?(down|drop\\w*|droop\\w*|not moving|hanging|numb|dead)\\b',
      '\\b(talk|talking|speaking|speech)\\s+(is\\s+)?(like\\s+(a\\s+)?drunk\\w*|like\\s+drunken)\\b|\\b(smile|lips?)\\s+(is|are|has|have)?\\s*(\\w+\\s+)?(crooked|bent|one side|to one side)\\b',
      `\\b(cheyyi|cheyi|cheyya|kaalu|kalu)(?!\\s+jaa?ri)\\s+(\\w+\\s+){0,2}?(padipoyin\\w*|chachubad\\w*|sachubad\\w*|swaadheenam\\s+\\w*le\\w*|(levv?|aa?d|etta?|ettu)${RN})`,
      `(చెయ్యి|చేయి|కాలు|కాలూ చెయ్యీ|కాలు చెయ్యి)(?!\\s*జారి)\\s*(\\S+\\s+){0,2}?(పడిపోయిన|పడిపోయింది|చచ్చుబడ|సచ్చుబడ|స్వాధీనం\\S*\\s*లే|(లేవ|ఆడ|ఎత్త)${TN})`,
      '(?<!heat |sun |swimming |tennis |pen |brush |back |breast |master |golf |key |paint |heat-|sun-)\\bstroke\\b(?!\\s+(of|play|lessons?|technique|count|order|survivor))',
      '\\bface\\b[^.?!,]{0,20}\\b(droop\\w*|drop\\w*|fallen|twisted|crooked|deviated|lopsided)\\b|\\b(droop\\w*|crooked|twisted|lopsided)\\b[^.?!,]{0,15}\\bface\\b',
      '\\bmouth\\b[^.?!,]{0,20}\\b(crooked|twisted|droop\\w*|deviated|to one side|pulled)\\b|\\bslurr\\w*',
      '\\bspeech\\b[^.?!,]{0,15}\\b(strange|unclear|garbled|not clear|thick|weird|gone)\\b|\\bwords\\b[^.?!]{0,20}\\b(not coming|won\'?t come|jumbled|mixed up)\\b',
      "\\b(can'?t|cannot|unable to|not able to|couldn'?t)\\s+(speak|talk)\\s+(properly|clearly|suddenly|at all)\\b|\\bsuddenly\\s+(can'?t|cannot)\\s+(speak|talk)\\b",
      '\\b(one|left|right)\\s+side\\b[^.?!,]{0,25}\\b(weak\\w*|numb\\w*|paraly\\w*|not moving|can\'?t move|cannot move|dead|limp)\\b|\\b(weak\\w*|numb\\w*|paraly\\w*)\\b[^.?!,]{0,20}\\b(on|in)\\s+(one|the left|the right|left|right)\\s+side\\b',
      "\\b(left|right|one)\\s+(arm|leg|hand)\\b[^.?!,]{0,20}\\b(weak\\w*|numb\\w*|paraly\\w*|not moving|can'?t (move|lift)|cannot (move|lift)|limp|dead|no strength)\\b",
      "\\b(can'?t|cannot|unable to)\\s+(move|lift|feel)\\s+(my|his|her)\\s+(left|right)?\\s*(arm|leg|hand|side)\\b",
      "\\b(can'?t|cannot|unable to|could ?n'?t|not able to)\\s+find\\s+(her|his)\\s+words\\b|\\b(left|right|one)\\s+(arm|hand|leg)\\s+(\\w+\\s+)?(dropped|flopped|fell down|went (limp|dead|floppy))\\b(?!\\s+(the|a|an|my|her|his|it)\\b)|\\b(left|right|one)\\s+(arm|hand|leg)\\s+(and\\s+(arm|hand|leg)\\s+)?(is\\s+|are\\s+)?(just\\s+)?(hanging|dangling)\\b(?!\\s+(in|from|on|out)\\b)",
      '(?<!sleep )\\bparaly(s|z)\\w*\\b(?!\\s+(with fear|by fear))',
      '\\b(sudden\\w*|worst|thunderclap|exploding)\\b[^.?!,]{0,25}\\b(headache|head pain|pain in (my|his|her|the) head)\\b|\\bworst headache\\b',
      '\\b(headache|head pain|head hurts|head is paining)\\b[^.?!]{0,30}\\bworst\\s+(\\w+\\s+)?(ever|(of|in) my (whole )?life|i have (ever )?had)\\b|\\b(jeevitham|jeevithamlo|life)\\b[^.?!]{0,15}\\beppudu\\s+(raa?nantha|raa?ni|ledu)[^.?!]{0,15}\\bth?ala\\s?nopp\\w*|(జీవితంలో|లైఫ్‌?లో)[^.?!]{0,15}(ఎప్పుడూ|ఇంతవరకు)[^.?!]{0,15}తల\\s?నొప్పి',
      `${SUDDEN}\\S*\\s+(\\S+\\s+){0,2}?(teevra\\w*|theevra\\w*|bharincha\\w*|baga|baaga|chala|chaala|తీవ్ర\\S*|భరించలే\\S*|విపరీత\\S*|బాగా|చాలా)\\s+(\\S+\\s+)?(th?ala\\s?nopp\\w*|తల\\s?నొప్పి)|(th?ala\\s?nopp\\w*|తల\\s?నొప్పి)\\S*\\s+${SUDDEN}\\s+(\\S+\\s+)?(teevra\\w*|theevra\\w*|bharincha\\w*|తీవ్ర|భరించలే|విపరీత)`,
      "\\bsudden\\w*\\b[^.?!,]{0,15}\\b(blind|can'?t see|cannot see|lost (\\w+\\s+)?(vision|sight|eyesight)(?!\\s+of)|loss of (vision|sight)|vision loss|double vision)\\b",
      `^(?=.*${SUDDEN})(?=.*(\\bdouble vision\\b|\\b(see\\w*|became|becomes?|is|are|looks?|appear\\w*)\\s+(\\w+\\s+)?(double|two of)\\b|\\b(rendu|double)\\s?(ga|rendu\\w*)?\\s+(\\w+\\s+)?kan[iap]\\w*|(రెండుగా|రెండు\\s*రెండుగా|డబుల్)\\s*(\\S+\\s+)?కన)).+`,
      `^(?=.*${SUDDEN})(?=.*(\\b(hands?|arms?|legs?|face)\\b[^.?!]{0,25}\\b(weak\\w*|numb|no strength|no power|powerless|limp|lifeless|not working|lost (its |all )?(strength|power|grip))\\b|\\b(weak\\w*|numbness|lost (her |his |my |all )?(strength|power|grip)|no strength|no power)\\b[^.?!]{0,20}\\b(hands?|arms?|legs?|face)\\b)).+`,
      `^(?=.*${SUDDEN})(?=.*(\\b(cheyyi|cheyi|chethi\\w*|cheti\\w*|kaalu|kalu|kaallu)\\s+(\\w+\\s+){0,3}?(bala?heen\\w*|balam\\s+(\\w+\\s+)?(le\\w*|tagg\\w*|poy\\w*)|pattu\\s+(\\w+\\s+)?(le\\w*|tapp\\w*|poy\\w*)|weak)|(చెయ్యి|చేయి|చేతి|చేతు|కాలు|కాళ్)\\S*\\s*(\\S+\\s+){0,3}?(బలహీన|బలం\\s*(\\S+\\s+)?(లే|తగ్గ|పోయ)|పట్టు\\s*(\\S+\\s+)?(లే|తప్ప|పోయ)))).+`,
      `^(?=.*${SUDDEN})(?=.*(\\b(can'?t|cannot|can not|not able to|unable to)\\s+see\\b|\\b(vision|sight)\\s+(is\\s+|has\\s+)?(gone|lost)\\b|\\b(lost|losing|loss of)\\s+(\\w+\\s+)?(vision|sight|eyesight)\\b(?!\\s+of)|\\b(choopu|chupu)\\s+(\\w+\\s+)?poy\\w*|\\b(choo|chu)dale\\w*|\\b(kani|kana)(pin|pad|bad)\\w*le\\w*|చూపు\\s*(\\S+\\s+)?పోయ|చూడలే|కనిపించ(ట్లే|డం\\s*లే)|\\bone eye\\b.*\\b(dark|black|blind)\\b)).+`,
      '\\b(hand|arm|leg|fingers)\\s+(is|are|has)\\s+(not|stopped)\\s+(gripping|working|moving|lifting|responding)\\b|\\b(hand|arm|leg)\\s+(does ?n.?t|won.?t)\\s+(work|grip|move|lift)\\b|\\b(cheyyi|cheyi|kaalu|kalu)\\s+(\\w+\\s+)?pani\\s+(chey+a?(tledu|tle|dam ledu|datledu)|cheyyatam ledu)\\b|(చెయ్యి|చేయి|కాలు)\\s*(\\S+\\s+)?పని\\s*చే(య్య|య|స్త)(ట్లేదు|ట్లే|డం\\s*లేదు|టం\\s*లేదు|లేదు)',
      '\\b(pakshavatam|paksha vatam|pakshavaatam)\\b|\\bstroke\\s+vachindi\\b',
      '\\b(mokham|moham|mukham|face)\\s+(\\w+\\s+){0,2}?(vankara\\w*|vaali\\w*|jaari\\w*|pakkaki)\\b|\\b(mooti|moothi|muthi|mootiki|moothiki|noru)\\s+(\\w+\\s+)?(vankara\\w*|pakkaki)\\b',
      '\\b(maata|mata|maatalu|matalu)\\s+(\\w+\\s+)?(tadabad\\w*|mudda\\w*|raavatledu|ravatledu|sariga raavatledu|sariga ravatledu|ardham kavatledu)\\b|\\b(matladalekapo\\w*|maatladalekapo\\w*)\\b',
      '\\b(oka|okka)\\s*(vaipu|pakka|side)\\s+(\\w+\\s+){0,3}?(aadatledu|adatledu|padipoyindi|padipoyinatt\\w*|balam ledu|kadalatledu|moddubari\\w*|timmiri\\w*|pattu ledu|chachubadi\\w*)\\b',
      'పక్షవాతం|పక్ష వాతం|స్ట్రోక్|(మూతి|ముఖం|మొహం|నోరు)\\S*\\s*(\\S+\\s+){0,2}?(వంకర|వాలి|జారి|పక్కకి)',
      '(మాట|మాటలు)\\s*(\\S+\\s+)?(తడబడ|ముద్ద|రావడం లేదు|రావట్లేదు|సరిగా రావడం లేదు|అర్థం కావడం లేదు)|మాట్లాడలేకపో|మాట్లాడలేక పో',
      'ఒక\\s*(వైపు|పక్క)\\s*(\\S+\\s+){0,3}?(ఆడటం లేదు|ఆడట్లేదు|పడిపోయింది|బలం లేదు|కదలడం లేదు|కదలట్లేదు|తిమ్మిరి|మొద్దుబారి|చచ్చుబడి)',
    ]),
    minor: /\b(sitting|slept on|sleeping on|cross[- ]legged|pins and needles|went to sleep|fell asleep)\b|\b(since|from|for)\s+(\w+\s+)?(months?|years?)\b.*\b(comb\w*|hook\w*|shoulder|behind my back)\b|\b(comb\w*|hook\w*|shoulder|behind my back)\b.*\b(since|from|for)\s+(\w+\s+)?(months?|years?)\b/, // … or a frozen shoulder
    minorLevel: 'none',
  },
  {
    id: 'choking',
    level: 'red',
    reason: ['choking', 'గొంతులో ఏదో ఇరుక్కుంది'],
    patterns: g([
      "\\bchok(e|es|ed|ing)\\b(?!\\s+(up\\b|with\\s+(laugh\\w*|joy|tears|emotion|pride)|on\\s+(my|his|her)\\s+words|point|hold|chain))",
      '\\b(stuck|lodged)\\s+in\\s+(his|her|my|the|their)\\s+throat\\b|\\bstuck\\b[^.?!]{0,25}\\bthroat\\b',
      '\\bswallowed\\s+(a|the)\\s+(coin|button|battery|marble|bone|seed|toy|ring|magnet|pin)\\b',
      '\\b(gontu|gonthu|gontulo|gonthulo)\\s*(lo\\s+)?(\\w+\\s+)?(irukkupoyindi|irukkindi|irukkupoindi|addam paddadi|addam padindi|adda padindi|irukku\\w*)\\b|\\bukkiribikkiri\\w*',
      'ఉక్కిరిబిక్కిరి|గొంతు\\S*\\s*(\\S+\\s+)?(ఇరుక్కు|అడ్డం పడ|అడ్డుపడ)',
    ]),
  },
  {
    id: 'allergy',
    level: 'red',
    reason: ['severe allergic reaction', 'తీవ్రమైన అలర్జీ'],
    minor: /\b(pimples?|cold sore|bit (my|his|her) (own )?(lip|tongue)|dentist|tooth|boil|ulcer)\b|మొటిమ|పన్ను/,
    patterns: g([
      '\\b(bee|wasp|hornet|sting|stung|bite|bitten|injection|prawns?|peanuts?|egg|tablet|kandireega\\w*|tene ?teega\\w*)\\b[^?!]{0,60}\\b(throat|tongue|gonthu|naaluka)\\b[^.?!]{0,20}\\b(small\\w*|tight\\w*|clos\\w*|swell\\w*|swollen|thick|big|biga\\w*|mooskup\\w*|musuku\\w*|ubb\\w*)\\b',
      '\\b(lips?|tongue|eyelids?)\\b[^.?!,]{0,15}\\b(fat|thick|big|bigger|huge|like (a )?balloon)\\b(?=.*\\b(throat|breath\\w*|injection|tablet|after eating|prawns?|peanuts?|groundnuts?|sting|stung)\\b)',
      '\\banaphyla\\w*',
      // a sting and then a swollen face or hard breathing: a severe allergy
      '\\b(bees?|wasps?|hornet|sting|stung|tenetiga\\w*|teneteega\\w*|kandireega\\w*)\\b[^.?!]{0,60}\\b(face|eyes?|mukham|moham|breath\\w*|oopiri|aayasam)\\b[^.?!,]{0,20}(swell\\w*|swollen|puff\\w*|vaap\\w*|vaach\\w*|ubb\\w*|difficult|hard|trouble|kashtam\\w*)',
      '(తేనెటీగ|కందిరీగ)\\S*[^.?!]{0,50}(ముఖం|మొహం|కళ్ళు|కళ్లు)\\S*\\s*(\\S+\\s+)?(ఉబ్బ|వాచ|వాపు)',
      "\\b(bees?|wasps?|hornets?|stung|tenetiga\\w*|teneteega\\w*|kandireega\\w*)\\b[^?!]{0,80}\\b(wheez\\w*|gasp\\w*|(can'?t|cannot|not able to|unable to) breathe|throat (is )?(closing|tight\\w*))\\b|(తేనెటీగ|కందిరీగ)\\S*[^?!]{0,60}(ఆయాసం|పిల్లికూత|(ఊపిరి|శ్వాస)\\S*\\s*(\\S+\\s+)?(ఆడ|అంద)\\S*(ట్లే|తలే|డం లే|టం లే|క))",
      '\\b(lips?|tongue|throat|mouth)\\b[^.?!,]{0,20}\\b(swell\\w*|swollen|closing|clos\\w* up|puff\\w* up|block\\w*)\\b|\\b(swell\\w*|swollen)\\b[^.?!,]{0,15}\\b(lips?|tongue|throat)\\b',
      '\\b(severe|bad|serious|strong)\\s+allergic\\s+reaction\\b|\\ballergic\\s+reaction\\b[^.?!]{0,30}\\b(breath\\w*|throat|swell\\w*|lips?|tongue|severe)\\b',
      '\\b(gontu|gonthu|pedavulu|pedavi|naaluka|nalika)\\s+(\\w+\\s+)?(vachindi|vaachindi|vaachayi|vachayi|vaapu|vapu|ubbindi|ubbipoyindi)\\b',
      '(గొంతు|పెదవులు|పెదవి|పెదాలు|నాలుక)\\S*\\s*(?!ముందు|బయట)(\\S+\\s+)?(వాచ|వాపు|ఉబ్బ)',
    ]),
  },
  {
    id: 'pregnancy_bleeding',
    level: 'red',
    reason: ['bleeding in pregnancy', 'గర్భంతో ఉన్నప్పుడు రక్తస్రావం'],
    patterns: g([
      '\\bi\\s*\'?(m| am)\\s+(\\w+\\s+)?([2-9]|two|three|four|five|six|seven|eight|nine)\\s+months\\b[^?!]{0,60}\\b(bleed\\w*|blood)\\b|\\b(bleed\\w*|blood)\\b[^?!]{0,60}\\bi\\s*\'?(m| am)\\s+(\\w+\\s+)?([2-9]|two|three|four|five|six|seven|eight|nine)\\s+months\\b',
      '\\bkadupu\\s?tho?\\b[^.?!]{0,40}\\b(raktam|raktham|raktha|blood|bleeding)\\b|\\b(raktam|raktham|blood|bleeding)\\b[^.?!]{0,40}\\b(kadupu\\s?tho?|garbh\\w*)\\b',
      '\\bpregnan\\w*\\b[^.?!]{0,60}\\b(bleed\\w*|blood)\\b|\\b(bleed\\w*|blood)\\b[^.?!]{0,40}\\bpregnan\\w*|\\bmiscarr\\w*',
      '\\b(garbhini|garbhavati|garbham|kaduputo|pregnant)\\b[^.?!]{0,40}\\b(raktam|raktham|blood|bleeding|rakthasravam)\\b',
      '(గర్భ\\S*|కడుపుతో|ప్రెగ్నెంట్|ప్రెగ్నెన్సీ)[^.?!]{0,40}(రక్తం|రక్తస్రావం|బ్లీడింగ్)',
      // "naaku 7th month, bleeding avuthondi": many say the month and not the word. Not "the third month of heavy periods".
      '^(?!.*(\\bperiods?\\b|\\bmens|నెలసరి|పీరియడ్|బహిష్టు)).*(\\b([2-9](nd|rd|th)|second|third|fourth|fifth|sixth|seventh|eighth|ninth)\\s+month|\\b(rendo|rendava|moodo|mudo|mudava|naalugo|nalugo|aido|aidava|aaro|aro|aarava|edo|yedo|edava|enimido|enimidava|tommido|thommido|tommidava)\\s+nela|(రెండ|మూడ|నాలుగ|ఐద|ఆర|ఏడ|ఎనిమిద|తొమ్మిద)(ో|వ)\\s*నెల)[^.?!]{0,40}(\\bbleed\\w*|\\bblood\\b|\\bspotting\\b|\\braktha?m\\b|రక్తం|రక్తస్రావం|బ్లీడింగ్)',
    ]),
  },
  {
    id: 'birth_now',
    level: 'red',
    reason: ['a birth is starting', 'ప్రసవం మొదలైంది'],
    patterns: g([
      '\\b(water|waters)\\s+(is\\s+|has\\s+|have\\s+)?(gone|broke|broken|leak\\w*|came out|bag broke)\\b[^?!]{0,40}\\b(green|months?|pregnan\\w*|baby|pain\\w*)\\b|\\b(months?|pregnan\\w*)\\b[^?!]{0,40}(?<!\\b(?:tap|hot|cold|drinking|bath) )\\b(water|waters)\\s+(is\\s+|has\\s+|have\\s+)?(gone|broke|broken|leak\\w*|came out)\\b',
      '\\bumm[au]\\s?neeru\\s+(\\w+\\s+)?(poy\\w*|poth?un\\w*|kaa?r\\w*|leak\\w*|pagil\\w*)|ఉమ్మ\\s*నీరు\\s*(\\S+\\s+)?(పో|కార|లీక్|పగిల)',
      '\\b(labou?r|delivery|contractions?|pregnan\\w*|noppulu|purudu|purit\\w*)\\b[^.?!]{0,40}\\b(every|prati)\\s+([123]|one|two|three|few|couple of|oka|rendu|moodu)\\s+(minutes?|mins?|nimish\\w*)\\b|\\b(every|prati)\\s+([123]|one|two|three|few|couple of|oka|rendu|moodu)\\s+(minutes?|mins?|nimish\\w*)\\b[^.?!]{0,30}\\b(labou?r|delivery|contractions?|purudu|purit\\w*)\\b|\\b(purudu|purit\\w*|kaanpu|delivery)\\s*noppul\\w*|(పురుడు|పురిటి|కాన్పు|డెలివరీ)\\s*నొప్ప(ులు|ి\\s+(\\S+\\s+)?(మొదల|స్టార్ట్|వస్తో))',
      '\\b(baby\'?s?|shishuvu|bidda)\\s+(\\w+\\s+)?(head|hand|foot|feet|leg|cord|tala|cheyyi|kaalu)\\b[^.?!]{0,20}\\b(seen|visible|coming|came|showing|outside|hanging|out|kanipist\\w*|bayatiki|vachindi|vastondi)\\b|\\b(cord|boddu thadu|boddutadu)\\b[^.?!]{0,15}\\b(hanging|outside|came out|coming out|bayatiki)\\b|\\bbaby\\s+is\\s+coming\\s+(out|now)\\b',
      '(బిడ్డ|శిశువు|పాప)\\S*\\s*(తల|చెయ్యి|చేయి|కాలు)\\S*\\s*(\\S+\\s+)?(బయటికి|బయటకు|కనిపిస్త|వస్తోంది|వచ్చేసింది)|బొడ్డు\\s*తాడు\\S*\\s*(\\S+\\s+)?(బయటికి|బయటకు)',
    ]),
  },
  {
    id: 'bleeding_after_birth',
    level: 'red',
    timeless: true,
    reason: ['heavy bleeding after a birth', 'కాన్పు తర్వాత ఎక్కువ రక్తస్రావం'],
    patterns: g([
      '^(?=.*(\\b(delivery|gave birth|after birth|childbirth|c ?section|prasavam|kaanpu)\\b|డెలివరీ|ప్రసవం|కాన్పు))(?=.*(\\b(bleed\\w*|blood|raktam|raktham)\\b|రక్తం|బ్లీడింగ్))(?=.*(\\b(clots?|gaddal\\w*|soak\\w*|every (\\w+ )?(minutes?|hour)|faint\\w*|dizz\\w*|giddy|kallu tir\\w*|aagat\\w*|aagaledu|won\'?t stop|not stopping)\\b|గడ్డల|కళ్ళు తిరు|కళ్లు తిరు|ఆగట్లే|ఆగడం లే)).+',
    ]),
  },
  {
    id: 'black_stool',
    level: 'red',
    reason: ['black motions with dizziness', 'నల్లటి విరేచనం, కళ్ళు తిరగడం'],
    patterns: g([
      '^(?=.*(\\bblack\\s+(\\w+\\s+)?(stools?|motions?|poo|potty)\\b|\\b(stools?|motions?|potty)\\s+(is\\s+|are\\s+)?(\\w+\\s+)?black\\b|నల్ల(గా|టి)\\s*(\\S+\\s+)?(విరేచన|మోషన్|మలం)|(విరేచన|మోషన్|మలం)\\S*\\s*(\\S+\\s+)?నల్ల|\\bnalla(ga|gaa|ti)\\s+(\\w+\\s+)?(motion|virechan|malam)))(?=.*(\\b(dizz\\w*|giddy|faint\\w*|sweat\\w*|collaps\\w*|can\'?t stand)\\b|కళ్ళు తిరు|కళ్లు తిరు|చెమట|\\bkallu tir\\w*|\\bch[ae]mat\\w*)).+',
    ]),
  },
  {
    id: 'vomiting_blood',
    level: 'red',
    reason: ['vomiting blood', 'రక్తం వాంతి'],
    patterns: g([
      '(రక్తం|నెత్తురు)\\S*\\s*(\\S+\\s+)?కక్క',
      '\\b(raktam|raktham|netturu|nethuru)\\s+(\\w+\\s+)?kakk\\w*',
      '\\b(vomit\\w*|threw up|throwing up|vaan?thi?\\w*|vanthulu)\\b[^.?!]{0,60}(\\bcoffee\\s+(powder|ground\\w*|colou?r|podi|rangu|like)|\\blike\\s+coffee|\\b(black|dark brown|nalla\\w*|red|erra\\w*)\\s+(colou?r|liquid|rangu|ga)\\b)',
      '(వాంతి|వాంతులు|కక్కు)\\S*[^.?!]{0,40}(కాఫీ\\s*(పొడి|రంగు|లాగా|కలర్)|నల్లగా|నల్లటి|ఎర్రగా|నెత్తురు|రకతం)|(నెత్తురు|రకతం)\\S*\\s*(\\S+\\s+)?(కక్కు|కక్కి|వాంతి)',
      '\\b(vomit\\w*|throw\\w* up|threw up|cough\\w* up|coughing)\\b[^.?!,]{0,15}\\bblood\\b|\\bblood\\b[^.?!,]{0,10}\\bin\\s+(my|his|her|the)?\\s*(vomit|sputum)\\b|\\bblood\\s+vomit\\w*',
      '\\b(raktham|raktam|blood)\\s+(vaanthi|vanthi|vomiting)\\b|\\b(vaanthi|vanthi|vaanthulu|vanthulu)\\s*(lo\\s+)?(raktam|raktham|blood)\\b',
      'రక్తపు వాంతి|రక్తం వాంతి|వాంతి\\S*\\s*రక్తం|రక్తం\\s*(కక్కు|కక్కి)',
    ]),
  },
  {
    id: 'bleeding',
    level: 'red',
    reason: ['heavy bleeding', 'రక్తం ఆగడం లేదు'],
    patterns: g([
      '\\b(raktam|raktham|netturu)\\s+((chaa?la|baa?ga|ekkuva(ga)?)\\s+){1,2}(po|kaa?r|vast|vasth)\\w*|(రక్తం|నెత్తురు)\\s*((చాలా|బాగా|ఎక్కువగా?)\\s*){1,2}(పో|కార|వస్త|వస్తో)',
      '(చాలా|బాగా|ఎక్కువగా?)\\s*(రక్తం|నెత్తురు|బ్లీడింగ్)\\s*(పో|కార|వస్త|వస్తో|అవుతో|అవుతు)',
      'రక్తం\\S*\\s*(\\S+\\s+)?(కారుతూనే|పోతూనే|వస్తూనే|కారిపోతో|ధారగా)|\\b(raktam|raktham|netturu)\\s+(\\w+\\s+)?(kaa?rutu?ne|pothu?ne|potu?ne|vastu?ne|dhaa?raga)\\b',
      `\\b(raktam|raktham|rakatam|netturu|nethuru|nettru|blood|bleeding)\\s+(\\w+\\s+){0,2}?(aa?ga?${RN}|aagakunda|agakunda|kaaripo\\w*|karipo\\w*|dhaaraga)`,
      `(రక్తం|రకతం|నెత్తురు|బ్లీడింగ్)\\s*(\\S+\\s+){0,2}?(ఆగ${TN}|ఆగకుండా|కారిపో|ధారగా)`,
      "\\bbleed\\w*\\b[^.?!,]{0,20}\\b(heavily|heavy|badly|a lot|lot|profusely|non[- ]?stop|won'?t stop|wont stop|not stopping|doesn'?t stop|does not stop|everywhere|too much|so much|very much|continuously|severely)\\b",
      '\\b(heavy|severe|massive|uncontrolled|serious|profuse)\\s+bleeding\\b|\\b(lot|lots|a lot|too much|so much)\\s+of\\s+blood\\b',
      "\\bblood\\b[^.?!,]{0,20}\\b(pouring|gushing|spurting|everywhere|won'?t stop|not stopping|doesn'?t stop|keeps coming)\\b|\\b(bleeding|blood)\\b[^.?!,]{0,10}\\b(won'?t|will not|is not|isn'?t|not)\\s+(stop|stopping)\\b",
      '\\b(deep|big|large)\\s+(cut|wound)\\b[^.?!]{0,30}\\bbleed\\w*|\\b(finger|hand|toe)\\s+(\\w+\\s+)?cut\\s+off\\b',
      '\\b(raktam|raktham|rakthum|blood|bleeding)\\s+(\\w+\\s+)?(aagatledu|agatledu|aagadam ledu|agadam ledu|aagatam ledu|chala potundi|chala pothundi|chala vastundi|ekkuva potundi|ekkuva vastundi|ekkuvaga)\\b|\\b(rakthasravam|raktasravam|rakta sravam)\\b',
      'రక్తం\\s*([^\\s.?!,]+\\s+)?(ఆగడం లేదు|ఆగట్లేదు|ఆగటం లేదు|(చాలా|ఎక్కువ|బాగా)(?!\\s*నొప్పి))|రక్తస్రావం|బ్లీడింగ్\\s*(\\S+\\s+)?(ఆగడం లేదు|ఆగట్లేదు|చాలా|ఎక్కువ)',
    ]),
  },
  {
    id: 'seizure_now',
    level: 'red',
    timeless: true,
    reason: ['a fit', 'ఫిట్స్'],
    patterns: g([
      '\\bfits?\\b[^.?!]{0,30}\\b(now|came|kottuk\\w*|gilagila\\w*|tho kinda|to kinda|vachayi|vachesay\\w*|vastunn\\w*)\\b(?![^.?!]{0,20}\\b(last|years?|ago|childhood|chinnappudu|eppudo)\\b)',
      '^(?!.*(\\b(manchiga|baa?gu\\w*|aa?dukunt\\w*|fine now|ok now|okay now|playing|normal now)\\b|బాగున్న|బాగానే|ఆడుకుంట))(?=.*(\\b(fits?|seizures?|convulsions?)\\b(?! (me|him|her|well|and fine))|ఫిట్స్|మూర్ఛ))(?=.*(\\b(just now|right now|still|again and again|one after another|aagatle\\w*|aagaledu|ippude|ippudu|\\d+\\s+(minutes?|mins?|nimish\\w*))\\b|ఇప్పుడే|ఆగట్లే|నిమిష)).+',
    ]),
  },
  {
    id: 'seizure',
    level: 'red',
    reason: ['seizure', 'ఫిట్స్ వస్తున్నాయి'],
    patterns: g([
      // "eyes went up, hands and legs beating", "kallu paiki tippi kaallu chetulu kottukuntaandi"
      '\\beyes\\s+(are\\s+|have\\s+|has\\s+)?(\\w+\\s+)?(went|gone|going|turned|turning)\\s+(up|upwards?|back|white)\\b|\\b(hands?|arms?)\\s+(and|n)\\s+(legs?|feet)\\b[^.?!,]{0,20}\\b(jerk\\w*|beat\\w*|stiff\\w*|kick\\w*|twist\\w*)\\b|\\b(body|baby|child|he|she)\\s+(has\\s+|is\\s+)?(became|become|becoming|went|gone|going|got)\\s+(all\\s+)?stiff\\b',
      '\\b(froth\\w*|foam\\w*|bubbles)\\b[^.?!,]{0,25}\\bmouth\\b|\\bmouth\\b[^.?!,]{0,20}\\b(froth\\w*|foam\\w*|bubbles)\\b|\\b(noti|notlo|nootlo|nooti|noru)\\s*(\\w+\\s+){0,2}?nura?u?g\\w*',
      '\\b(kaallu|kallu|kaalu|kalu)\\s+(chetulu|chethulu|cheyyulu|cheyyi)\\s+(\\w+\\s+){0,2}?(kottuk\\w*|bigus\\w*|konkar\\w*|gilagila\\w*)|\\b(chetulu|chethulu)\\s+(kaallu|kallu|kaalu)\\s+(\\w+\\s+){0,2}?(kottuk\\w*|bigus\\w*|konkar\\w*)|\\b(kallu|kandlu|kanugudlu|guddlu)\\s+(paiki|meediki|midiki)\\s+(\\w+\\s+)?(tipp\\w*|tele\\w*|thele\\w*|pett\\w*|poy\\w*|vell\\w*)',
      'నో(టి|ట్లో|ట్ల|రు)\\S*\\s*(\\S+\\s+){0,2}?నుర(గ|ుగ)|(కాళ్ళు|కాళ్లు|కాల్లు)\\s*(చేతులు|చెయ్యి)\\S*\\s*(\\S+\\s+){0,2}?(కొట్టుకు|బిగుసు|కొంకర్లు|గిలగిల)|చేతులు\\s*(కాళ్ళు|కాళ్లు)\\S*\\s*(\\S+\\s+){0,2}?(కొట్టుకు|బిగుసు|కొంకర్లు)|(కళ్ళు|కళ్లు|కండ్లు|గుడ్లు|కనుగుడ్లు)\\s*(పైకి|మీదికి|మీదకి)\\s*(\\S+\\s+)?(తేలే|తిప్ప|పోయ|పెట్టే|వెళ్ళ|వెళ్లి)',
      '\\bseizures?\\b(?!\\s+(medicines?|medications?|tablets?|drugs?|pills?|disorder))|\\bconvuls\\w*',
      '\\b(is|are|was|started|keeps?|keep)\\s+fitting\\b|\\b(having|getting|got|has|have)\\s+(a\\s+)?fits?\\b(?!\\s+(of\\s+(laughter|anger|rage)))|\\bfits\\s+(are\\s+)?coming\\b',
      '\\bshaking\\s+all\\s+over\\b|\\bwhole\\s+body\\b[^.?!,]{0,15}\\b(jerk\\w*|shak\\w*|stiff\\w*)\\b|\\buncontrollabl\\w*\\s+(jerk\\w*|shak\\w*)\\b|\\beyes\\s+(rolled|rolling)\\b',
      '\\bfoam\\w*\\b[^.?!,]{0,20}\\bmouth\\b|\\bepilep\\w*\\s+(attack|fit)\\b',
      '\\b(fits|phits|murcha|moorcha|moorchha|murchha)\\s+(\\w+\\s+)?(vachindi|vachayi|vastunnayi|vastundi|occhindi|vochindi|vastunnay|vacchindi)\\b|\\bnoti\\s*(nundi|nunchi)\\s+nurugu\\b',
      'మూర్ఛ(?!\\s*(వ్యాధి|మందు|మాత్ర))|ఫిట్స్(?!\\s*(మందు|మాత్ర|టాబ్లెట్))|(నోటి నుండి|నోట్లో)\\s*నురుగు',
      // "the eyes are rolling up": how a fit (also a child's fever fit) is told in Telugu
      '(కళ్ళు|కళ్లు|కనుగుడ్లు)\\s*(పైకి\\s*)?తేలే|\\b(kallu|kanugudlu)\\s+(paiki\\s+)?tele\\w+',
    ]),
  },
  {
    id: 'fall',
    level: 'red',
    reason: ["fell and can't get up", 'పడిపోయి లేవలేకపోతున్నారు'],
    patterns: g([
      '\\bbone\\b[^.?!,]{0,20}\\b(out|showing|visible|sticking|outside)\\b|\\b(lying|fallen)\\s+on\\s+the\\s+(floor|ground|road)\\b[^.?!]{0,30}\\b(not|can\'?t|cannot|blood|bleeding)\\b|ఎముక\\S*\\s*(\\S+\\s+)?(బయటికి|బయటకు|కనిపిస్త)',
      "\\b(fell|fallen|fall|falling|slipped|tripped)\\b[^.?!]{0,40}\\b(can'?t|cannot|can not|unable to|not able to|couldn'?t|could not|is not|isn'?t|not)\\s+(get up|getting up|stand|standing|move|moving|walk|get back up)\\b",
      "\\b(can'?t|cannot|unable to)\\s+get\\s+up\\b[^.?!]{0,30}\\b(fell|fall|floor|ground)\\b",
      '\\bfell\\s+(from|off)\\s+(the\\s+|a\\s+)?(moving\\s+)?(terrace|roof|train|bus|stairs|staircase|height|tree|building|ladder|balcony|first floor|second floor)\\b|\\bfell\\s+down\\s+the\\s+stairs\\b',
      '\\b(kinda(?!\\s+(\\w+\\s+)?k(u|oo)r(ch|s)\\w*|\\s+((?!pad)\\w+\\s+){0,3}?nopp)|kindha(?!\\s+(\\w+\\s+)?k(u|oo)r(ch|s)\\w*)|kindapadi\\w*|padipoy\\w*|paddanu|paddadu|paddaru|paddindi|jaaripad\\w*|jaari pad\\w*|jaripadd\\w*)\\b[^.?!]{0,40}\\b(lechalekapo\\w*|levalekapo\\w*|leyalekapo\\w*|lechatledu|levatledu|lestaledu|leyatledu|lechadam ledu|kadalalekapo\\w*|nadavalekapo\\w*|lechaleka\\w*|levaleka\\w*)',
      '(మేడ|మిద్దె|డాబా|టెర్రస్|బిల్డింగ్|బాల్కనీ|చెట్టు|నిచ్చెన|మెట్ల|రైలు|ట్రైన్|బస్సు?)\\S*\\s*(మీద|పై|లో)?\\s*(నుంచి|నుండి|నుంచీ|లోంచి)\\s*(\\S+\\s+){0,2}?(పడిపోయా|పడ్డా)(డు|రు|ను)',
      '(?<![ఀ-౿])(అమ్మ|అమ్మమ్మ|నానమ్మ|పాప|పిల్ల|అమ్మాయి|అక్క|చెల్లి|చెల్లెలు|కూతురు|భార్య|ఆమె|ఆవిడ|అత్త)\\S*\\s+(\\S+\\s+)?(మేడ|మిద్దె|డాబా|టెర్రస్|బిల్డింగ్|బాల్కనీ|చెట్టు|నిచ్చెన|మెట్ల|రైలు|ట్రైన్|బస్సు?)\\S*\\s*(మీద|పై|లో)?\\s*(నుంచి|నుండి|నుంచీ|లోంచి)\\s*(\\S+\\s+)?(పడిపోయింది|పడింది)',
      '\\b(medha|meda|terrace|stairs|mettu|mettula)\\s*(meeda|mida|paina)?\\s*(nundi|nunchi)\\s+(padi\\w*|paddadu|paddaru|paddindi|padipoy\\w*)',
      '(పడిపోయ|పడ్డా|పడిపో|జారి పడ|కింద పడ)\\S*[^.?!]{0,40}(లేవలేక|లేవడం లేదు|లేవట్లేదు|లేవటం లేదు|కదలలేక|నడవలేక)',
      '(మేడ|మెట్ల|మెట్లు|డాబా)\\S*\\s*(\\S+\\s+)?(పడ్డా|పడిపో|పడ్డారు|పడింది)',
    ]),
  },
  {
    id: 'snakebite',
    level: 'red',
    reason: ['snake or scorpion bite', 'పాము లేదా తేలు కాటు'],
    patterns: g([
      // Said while showing it: "this mark is from a snake", "ఇది పాము కాటా?", "idi paamu kaata?"
      '\\b(marks?|rash|swelling|wound|bite|holes?)\\b(?:(?!\\bnot\\b|\\b(?:is|are|was|were)n\\W?t\\b)[^.?!]){0,20}\\b(from|by) (a |the )?(snake|cobra|krait|viper)\\b(?! (skin|yoga|pose|gourd|plant|fruit|tattoo|toy|belt|bag|print|leather|and ladder))|పాము\\s*కాటా|\\b(paamu|pamu) kaataa?\\b',
      '^(?=.*(\\b(something|some insect|edo|yedo)\\b|ఏదో))(?=.*(\\b(bit|bitten|bite|karich\\w*|kaatu|kutt\\w*)\\b|కరిచ|కుట్టి|కాటు))(?=.*(\\b(field|dark|grass|farm|polam\\w*|chelo|cheekat\\w*|totalo|thota\\w*|eyes? clos\\w*)\\b|పొల|చేను|చీకట|తోట|కళ్ళు మూత)).+',
      '\\b(snake|krait|cobra|viper|paamu|pamu|naagu)\\b[^?!]{0,60}\\b(marks?|droop\\w*|bitten|swelling|swollen|swelled|vaapu|vachindi vaapu)\\b',
      '\\b(paamu|pamu)\\b[^.?!]{0,50}\\b(gaatl?\\w*|gaayam|kaatu|katu)\\b|\\b(gaatl?\\w*|rendu\\s+(chukka\\w*|randhral\\w*))\\b[^.?!]{0,50}\\b(paamu|pamu)\\b|పాము[^.?!]{0,40}(గాట్|గాటు|కాటు)|గాట్\\S*[^.?!]{0,40}పాము',
      '\\b(two|2)\\s+(\\w+\\s+)?(marks|holes|dots|punctures)\\b[^.?!]{0,50}\\bsnake\\b|\\bsnake\\b[^.?!]{0,50}\\b(two|2)\\s+(\\w+\\s+)?(marks|holes|dots)\\b',
      '\\b(paamu|pamu|paam|naagu|naagupaamu|snake)\\s+(\\w+\\s+){0,3}?(kari[cs]h?in\\w*|karsin\\w*|kar[cs](?!\\w*the?\\b)\\w*|kaat(?!\\w*(the?|ki|ku)\\b)\\w*|kat(u|es)(?!\\w*(the?|ki|ku)\\b)\\w*|kottin\\w*)|\\b(thelu|telu|scorpion)\\s+(\\w+\\s+){0,2}?(kutt\\w*|kari[cs]\\w*)',
      'పాము\\S*\\s*(\\S+\\s+){0,3}?(కరిచ|కరిస(?!్తే)|కర్స(?!్తే)|కర్చ|కాటు(?!కి|కు)|కాటే(?!స్తే)|కొట్టింది|కుట్టిం)|తేలు\\S*\\s*(\\S+\\s+){0,2}?(కుట్ట|కరిచ|కరిస)',
      '\\b(snake|cobra|viper|krait)\\b[^.?!,]{0,20}\\b(bit|bitten|bite|bites|biting)\\b|\\bsnake\\s*bite\\b|\\bbitten\\s+by\\s+(a\\s+)?(snake|cobra|viper|krait)\\b',
      '\\bscorpion\\b[^.?!]{0,15}\\b(sting|stung|bit|bite)\\b|\\b(stung|bitten)\\s+by\\s+(a\\s+)?scorpion\\b',
      '\\b(paamu|pamu|naagu|naagupaamu|snake|jerr?ipothu|jerr?ipotu)\\s+(\\w+\\s+)?(karichindi|kattindi|kaatu|kaatesindi|kottindi|karichesindi)\\b|\\b(thelu|telu|scorpion)\\s+(kuttindi|kuttesindi)\\b',
      '(?:పాము|జెర్రిపోతు|జెర్రిగొడ్డు)\\s*(\\S+\\s+)?(కరిచ|కాటు|కాటే)|తేలు\\s*(\\S+\\s+)?కుట్ట',
    ]),
  },
  {
    id: 'poisoning',
    level: 'red',
    reason: ['poisoning or overdose', 'విషం లేదా ఎక్కువ మాత్రలు'],
    patterns: g([
      '\\brat\\s+(powder|medicine|cake|paste|tablet|mandu)\\b[^.?!]{0,40}\\b(drank|drunk|ate|eaten|mixed|swallow\\w*|taken|took)\\b|\\b(drank|ate|eaten|mixed|swallow\\w*|taken|took)\\b[^.?!]{0,30}\\brat\\s+(powder|medicine|cake|paste|mandu)\\b',
      '\\b((year|month)s? old|baby|child|kid|toddler|son|daughter|papa|paapa|babu|baabu|pilla\\w*)\\b[^?!]{0,50}\\b(tablets?|pills?|medicines?|syrup|mandu\\w*)\\b[^?!]{0,30}\\b(empty|khaa?li|missing|finished|all gone)\\b',
      'రోజుల\\S*\\s*(మాత్ర|మందు|టాబ్లెట్)\\S*\\s*(\\S+\\s+)?(ఒకేసారి|ఒక్కసారే|ఒక్కసారిగా)|\\brojula\\s+(tablets?|mandulu|maa?t\\w*lu)\\s+(\\w+\\s+)?(okesaari|okesari|okkasare)\\b|\\b(days?|weeks?|week\'?s|months?)\\s+(worth\\s+(of\\s+)?)?(tablets?|pills?|medicines?)\\s+(\\w+\\s+){0,2}?(at once|together|in one go|at one time|at a time)\\b',
      '\\b(tablets?|pills?|maa?thral\\w*|goli\\w*)\\s+([89]|[1-9]\\d)\\s+(\\w+\\s+)?(took|taken|swallow\\w*|had|ate|vesuku?nn\\w*|vesesuk\\w*|ming\\w*|tinn\\w*)\\b|\\b(took|taken|swallowed|ate)\\s+([89]|[1-9]\\d)\\s+(?!(days?|weeks?|mg|ml|am|pm)\\b)(\\w+\\s+){0,2}?(tablets?|pills?|capsules?)\\b|\\b([89]|[1-9]\\d)\\s+(?!(days?|rojul\\w*|mg|ml|ki|ku|gantal\\w*|nel\\w*)\\b)(\\w+\\s+)?(tablets?|pills?|maa?thral\\w*|goli\\w*)\\s+(\\w+\\s+)?(vesuku?nn\\w*|vesesuk\\w*|ming(aa?|ee?)\\w*)',
      '(గడ్డి|కలుపు|ఎలుకల|ఎలుక|పురుగుల|పురుగు|చీమల|దోమల)\\s*మందు\\S*\\s*(\\S+\\s+)?(తాగ|తిన్న|తినే|మింగ|వేసుకున్న)|\\b(gaddi|kalupu|elukala|eluka|purugula|purugu|cheemala|domala)\\s*mandu\\s+(\\w+\\s+)?(th?aa?g\\w*|tinn\\w*|tine\\w*|ming\\w*)',
      '\\b(enni|chaa?la|anni|khaa?li|dabba|strip)\\b[^.?!]{0,30}\\b(tablet\\w*|maa?thral\\w*|maa?tral\\w*|golil\\w*|bill?al\\w*|syrup|mandu\\w*)\\b[^.?!]{0,15}\\bming(i|a|e)(nd|n|dd|d|s)\\w*|\\b(papa|paapa|babu|baabu|pillodu|pilladu|pilla|chinnodu)\\b[^.?!]{0,30}\\b(tablet\\w*|maa?thral\\w*|maa?tral\\w*|golil\\w*)\\b[^.?!]{0,15}\\bming(i|a|e)(nd|n|dd|d|s)\\w*',
      '(ఎన్ని|చాలా|అన్నీ|ఖాళీ|డబ్బా|పాప|బాబు|పిల్ల)[^.?!]{0,30}(మాత్ర|టాబ్లెట్|బిళ్ళ|గోళీ|సిరప్)\\S*[^.?!]{0,15}మింగ(ింద|ాడ|ేస|ిన)',
      // a chemical and "drank / ate it", in any order and language
      `\\b(drank|drunk|drink|drinks|drinking|swallow\\w*|ate|eaten|eating|lick\\w*|consum\\w*|tasted|sipped)\\b[^.?!]{0,40}\\b${CHEMICAL}\\b|\\b${CHEMICAL}\\b[^.?!]{0,40}\\b(drank|drunk|drinking|swallow\\w*|ate|eaten|lick\\w*|consum\\w*|sipped|(taa?g(?!il)|thaa?g(?!il)|tinn?|tines|tinna|thinn|ming|minges|naaki|naki)\\w*)`,
      `${CHEMICAL_TE}\\S*[^.?!]{0,40}(తాగ|తాగే|మింగ|తిన|తినే|(?<![\\u0C00-\\u0C7F])నాక)`,
      // sprayed the field, and now ill
      '^(?=.*\\b(mandu|pesticide|spray\\w*)\\b)(?=.*\\b(kod\\w*|kott(?!h?a\\b)\\w*|spray\\w*|fields?|polam\\w*|totalo|thotalo|chelo|farm)\\b)(?=.*\\b(notlo\\w*|noti\\w*|nurug\\w*|masak\\w*|vaan?th\\w*|vomit\\w*|giddy|dizzy|blurr\\w*|sweat\\w*|ch[ae]mat\\w*|saliva|tirugut\\w*)\\b).+',
      '^(?=.*(మందు|స్ప్రే|పిచికారీ))(?=.*(పొలం|పొలంలో|తోట|చేను|చేనులో|కొడ|కొట్ట|పిచికారీ))(?=.*(నోట్లో|నురగ|నురుగ|మసక|వాంతి|వాంతు|తల తిరుగు|కళ్ళు తిరుగు|చెమట)).+',
      '\\b(drank|drunk|swallowed|drinking)\\s+(the|some|that|this)\\s+(\\w+\\s+){0,3}?(spray|crop\\s+(medicine|mandu)|field\\s+(medicine|mandu))\\b',
      '(?<!food\\s|\\b(?:is|are)\\s(?:pure|slow|total|literally|basically|like)\\s)\\bpoison(ed|ing|ous)?\\b(?!\\s+(ivy|oak|control))|\\boverdos\\w*|\\bover\\s+dose\\b',
      "\\b(swallowed|ate|eaten|consumed|taken|took|had|drank|drunk|swallow)\\b[^.?!]{0,25}\\b(\\d{2,}(?!\\s*(days?|weeks?|months?|years?|mg|mcg|ml|units?|rupees|rs)\\b)|ten|fifteen|twenty|thirty|forty|fifty|many|several|lots? of|a lot of|all|all the|all his|all her|all my|whole|entire|too many|too much|a handful of|handful)\\b[^.?!]{0,20}\\b(pills?|tablets?|medicines?|capsules?|sleeping|insulin|paracetamol|dolo|crocin)\\b(?!\\s+(today|a day|per day|daily|every day|in a day))",
      '\\b(swallowed|drank|drunk|ate|consumed|taken|took|had|drinking)\\b[^.?!]{0,30}\\b(kerosene|pesticide|insecticide|bleach|acid|phenyl|phenol|harpic|toilet cleaner|floor cleaner|rat poison|rat kill\\w*|weed killer|chemical|detergent|thinner|petrol|diesel)\\b',
      '\\b(child|baby|kid|toddler|son|daughter|grandson|granddaughter)\\b[^.?!]{0,20}\\b(ate|swallowed|drank)\\b[^.?!]{0,30}\\b(tablets?|pills?|medicines?|syrup|battery|cleaner|kerosene)\\b|\\bwhole\\s+(bottle|strip)\\b',
      '\\b(visham|vishamu|poison)\\s+(\\w+\\s+)?(taagindi|tagindi|taagadu|tagadu|taagaru|tagaru|taagaanu|tagaanu|tinnadu|tinnaru|tinnaanu|tinnanu|tagesadu|tagesindi|tagesaru|taagesadu|teesukunnadu|teesukundi)\\b',
      '\\b(purugula mandu|purugu mandu|pesticide|kerosene|phenyl|harpic|acid)\\s+(\\w+\\s+)?(taagindi|tagindi|taagadu|tagadu|taagaru|tagaru|taagaanu|tagaanu|tagesadu|tagesindi|tagesaru|taagesadu|mingesadu|mingindi)\\b',
      '\\b(maatralu|matralu|tablets|mandulu|pills)\\s+(\\w+\\s+){0,2}?(anni|ekkuva|chala|motham)\\s+(\\w+\\s+)?(vesukunna\\w*|vesukundi|vesukunnadu|mingesa\\w*|mingindi|mingadu|tinnadu|tinesadu)\\b|\\b(anni|ekkuva|chala|motham)\\s+(maatralu|matralu|tablets|mandulu|pills)\\s+(\\w+\\s+)?(vesukunna\\w*|vesukundi|vesukunnadu|mingesa\\w*|mingindi|mingadu|tinnadu|tinesadu)\\b',
      '\\b(nidra maatralu|nidra matralu|sleeping pills|sleeping tablets)\\s+(\\w+\\s+)?(ekkuva|anni|chala)\\b',
      // a child ATE tablets ("tinesadu": medicines one takes are "vesukunna"), or anyone ate ten or more
      '\\b(babu|paapa|papa|pilladu|pillavadu|pilla|biddu|bidda|baby|child|koduku|kuturu|manavadu|manavaralu)\\b[^.?!]{0,25}\\b(tablets?|maatralu|matralu|mandulu|pills?|golilu|syrup)\\s+(\\w+\\s+)?(tinesa\\w*|tinna\\w*|mingesa\\w*|minga\\w*|mingindi|taagesa\\w*|tagesa\\w*)\\b',
      '\\b\\d{2,}\\s+(tablets?|maatralu|matralu|pills?|golilu)\\s+(\\w+\\s+)?(tinesa\\w*|tinna\\w*|mingesa\\w*|minga\\w*|mingindi)\\b',
      '(బాబు|పాప|పిల్లాడు|పిల్లవాడు|పిల్ల|బిడ్డ|చిన్నారి)\\S*\\s+(\\S+\\s+){0,3}?(మాత్రలు|మందులు|టాబ్లెట్లు|టాబ్లెట్స్|గోలీలు)\\s*(\\S+\\s+)?(తినేశ|తినేస|తిన్న|మింగేశ|మింగేస|మింగా|మింగిం)',
      'విషం\\S*\\s*(\\S+\\s+)?(తాగ|తిన|మింగ)|(పురుగుల మందు|పురుగు మందు|కిరోసిన్|ఫినాయిల్|యాసిడ్|హార్పిక్)\\s*(\\S+\\s+)?(తాగ|మింగ|తిన)',
      '^(?!.*(రోజుకి|రోజుకు|రోజూ|రోజుల్లో|\\broju ?(ki|ku)\\b|\\broju\\b|\\brojullo\\b)).*((పది|పదిహేను|ఇరవై|ముప్పై|నలభై|యాభై|(?<![\\d.])\\d{2,3})\\s*(మాత్రలు|టాబ్లెట్లు|టాబ్లెట్స్|బిళ్ళలు|గోలీలు)\\s*(\\S+\\s+){0,2}?(వేసుకున్న|వేసుకుంది|వేసుకున్నా|మింగిం|మింగా|మింగేశ|మింగేస|తిన్న|తినేస)|\\b(padi|padihenu|iravai|muppai|\\d{2,3}) (maa?tra\\w*|tablet\\w*|goli\\w*) (\\w+ ){0,2}?(vesukunna\\w*|veskunna\\w*|vesukundi|ming\\w*|tinn?a\\w*|tines\\w*))',
      '(మాత్రలు|మందులు|టాబ్లెట్లు)\\s*(\\S+\\s+){0,2}?(అన్నీ|ఎక్కువ|చాలా|మొత్తం)\\s*(\\S+\\s+)?(వేసుకు|మింగ|తిన)|(అన్నీ|ఎక్కువ|చాలా|మొత్తం)\\s*(మాత్రలు|మందులు|టాబ్లెట్లు)\\s*(\\S+\\s+)?(వేసుకు|మింగ|తిన)|నిద్ర మాత్రలు\\s*(\\S+\\s+)?(ఎక్కువ|అన్నీ|చాలా)',
    ]),
  },
  {
    id: 'insulin_extra',
    level: 'red',
    timeless: true,
    reason: ['too much insulin', 'ఇన్సులిన్ ఎక్కువ'],
    patterns: g([
      '^(?=.*(\\binsulin\\b[^.?!]{0,30}\\b(ekkuva|too much|extra|double|twice|(?:2|rendu) ?saa?rlu|2 times|more than)\\b|\\b(too much|extra|double|more)\\s+insulin\\b|ఇన్సులిన్[^.?!]{0,30}(ఎక్కువ|రెండుసార్లు|(?:2|రెండు) సార్లు)))(?=.*(\\b(shak\\w*|shiver\\w*|sweat\\w*|drows\\w*|confus\\w*|faint\\w*|vanuk\\w*|ch[ae]mat\\w*|chikatl\\w*|kallu tir\\w*)\\b|వణుకు|చెమట|చీకట్లు|కళ్ళు తిరు|మత్తు)).+',
    ]),
  },
  {
    id: 'after_injury',
    level: 'red',
    reason: ['warning signs after a fall or a blow to the head', 'పడిన తర్వాత లేదా తలకు దెబ్బ తర్వాత ప్రమాద సూచనలు'],
    timeless: true,
    patterns: g([
      '(?<!\\b(bp|sugar|pressure|level|it|price|prices|rate|market|teeth|tooth|hair|night|rain) )\\b(fell|fallen|slipped|accident|(hit|banged|bumped) (on )?(his|her|my|the) head|head (injury|got hit)|tala\\w* debba|thala\\w* debba|debba tagil\\w*|kinda pad\\w*|padipoy\\w*|jaari ?pad\\w*)\\b.*\\b(vomit\\w*|vaan?th?i?\\w*|(talk\\w*|speak\\w*|say\\w*|tell\\w*)\\b[^.?!]{0,25}\\b(without (meaning|sense)|nonsense|rubbish|strange\\w*|something else|confus\\w*)|confus\\w*|drowsy|drowsiness|very sleepy|keeps sleeping|mattu\\w*|(not|doesn.?t) recogni\\w*|(blood|water) (is )?(coming )?from (the |his |her )?ear)',
      '(తలకు\\s*(\\S+\\s+)?దెబ్బ|దెబ్బ\\s*తగిలి|పడిపోయ|పడ్డా|జారి\\s*పడ)\\S*.*(వాంతి|వాంతు|మత్తు|అయోమయ|పిచ్చి(గా)?\\s*మాట్లాడ|గుర్తుపట్ట(డం|టం|ట్లే|తలే)|చెవి(లో)?\\s*(నుండి|నుంచి)\\s*(రక్తం|నెత్తురు))',
    ]),
  },
  {
    id: 'sick_newborn',
    level: 'red',
    reason: ['a very young baby who is seriously ill', 'పసిబిడ్డకు ప్రమాద సూచన'],
    patterns: g([
      '^(?=.*(\\b(new ?born|pasi ?(bidda|papa|babu|pilla)\\w*|days? old|just born)\\b|పసి\\s*(బిడ్డ|పాప|బాబు|పిల్ల)|పురిటి\\s*(బిడ్డ|పాప|బాబు)))(?=.*(\\b(won\'?t (feed|drink|suck|wake)|not (feeding|drinking|sucking|waking|taking milk)|stopped (feeding|drinking)|taa?ga\\w*le\\w*|challaga|cold)\\b|తాగట్లే|తాగడం లే|చల్లగా)).+',
      '(?<![0-9ఀ-౿] ?)(నెల|నెలన్నర|రెండు నెలల|ఒక నెల)\\s+(బాబు|పాప|బిడ్డ|పిల్ల)\\S*[^.?!]{0,30}(జ్వరం|టెంపరేచర్)|\\b(nela|nelanna|rendu nelala|one month|1 month|two months?|2 months?)\\s+(old\\s+)?(baby|babu|papa|paapa|bidda)\\w*\\b[^.?!]{0,30}\\b(jwaram|jvaram|fever|temperature)\\b',
      '\\b([1-9]|[1-8]\\d)\\s+(days?|rojula|rojul|roju)\\s+(old\\s+)?(baby|papa|paapa|babu|baabu|bidda|pilla\\w*|boy|girl|son|daughter)\\b[^.?!]{0,30}\\b(fever|temperature|jwaram|jvaram|hot body)\\b|\\b(fever|jwaram)\\b[^.?!]{0,30}\\b([1-9]|[1-8]\\d)\\s+(days?|rojula|roju)\\s+(old\\s+)?(baby|papa|paapa|babu|baabu|bidda|boy|girl)\\b',
      '\\d{1,2}\\s*రోజుల\\s*(పాప|బాబు|బిడ్డ|పిల్ల)\\S*[^.?!]{0,30}(జ్వరం|టెంపరేచర్)',
      // the first two months: fever, cold, or sleepy, together with not feeding
      '^(?=.*\\b(newborn|new born|just born|((\\d+|one|two|three|four|five|six|seven|eight|nine|ten)\\s+(days?|weeks?)|(1|2|one|two)\\s+months?)\\s+(old|baby|babu|paapa|papa|bidda)|puttina|putti|rojula\\s+(babu|paapa|papa|bidda|pilla\\w*))\\b)(?=.*\\b(hot|fever|jwaram|cold|chall\\w*|kaal\\w*|only sleep\\w*|always sleep\\w*|very sleepy|sleeping (all|too)|drowsy|limp|mattu\\w*|fast breath\\w*|breathing fast|fits?)\\b)(?=.*\\b(not\\s+(\\w+\\s+)?(tak\\w*|drink\\w*|feed\\w*|suck\\w*)|refus\\w*|no\\s+milk|paalu\\s+(\\w+\\s+)?(taa?g|thaa?g)\\w*\\s*le\\w*)\\b).+',
      '^(?=.*(రోజుల\\s*(బాబు|పాప|బిడ్డ|పిల్ల)|పసి(బిడ్డ|పాప|పిల్ల|కందు)|పుట్టి\\S*\\s+(\\S+\\s+){0,3}(రోజు|వారం|వారా)))(?=.*(జ్వరం|వేడి|కాలి|చల్లగా|చల్లబడ|మత్తు|నిద్రపో|నీరసం|ఊపిరి))(?=.*పాలు\\s*(\\S+\\s+)?(తాగ|తాగడం|తాగటం)\\S*\\s*(లే|ట్లే|తలే)?).+',
    ]),
  },
  {
    id: 'testicle',
    level: 'red',
    reason: ['sudden severe testicle pain', 'వృషణంలో తీవ్రమైన నొప్పి'],
    patterns: g([
      '\\b(andakosh\\w*|vrushan\\w*|vrishan\\w*|vattalu|beejalu)\\b[^.?!]{0,30}\\b(okkasari\\w*|sudden\\w*|teevra\\w*|bharincha\\w*|chaa?la noppi)\\b|(వృషణ|వృషణాల|అండకోశ)\\S*[^.?!]{0,30}(ఒక్కసారి|తీవ్ర|భరించ)',
      '^(?=.*(\\b(in|of)\\s+(one|my|the|his|left|right|both)\\s+(\\w+\\s+)?balls?\\b|\\b(one|left|right)\\s+(side\\s+)?ball\\b|\\btesti(cle|s|cular)\\w*\\b|\\bscrotum\\b|\\bvrushan\\w*|\\bbeejaal?\\w*|వృషణ|బీజం|బీజాల|వట్ట))(?=.*(\\b(pain\\w*|hurt\\w*|nopp\\w*|noppi)\\b|నొప్పి))(?=.*(\\b(sudden\\w*|severe|very bad|unbearable|terrible|worst|vomit\\w*|gone up|bharinchale\\w*|okkasariga|vaan?th\\w*)\\b|భరించలే|ఒక్కసారిగా|తీవ్ర|వాంతి|వాంతు)).+',
    ]),
  },
  {
    id: 'fever_neck',
    level: 'red',
    reason: ['fever with a stiff neck', 'జ్వరంతో మెడ బిగుసుకుపోయింది'],
    patterns: g([
      '^(?=.*\\b(fever|jwaram|temperature)\\b)(?=.*\\b(spots?|rash|machcha\\w*|machalu)\\b)(?=.*\\b(neck|meda|don\'?t fade|not fad\\w*|doesn\'?t fade|purple|drowsy|confus\\w*)\\b).+',
      '^(?=.*\\b(jwaram|jvaram|fever)\\b)(?=.*\\bmeda\\s+(\\w+\\s+)?(tippa?le\\w*|thippa?le\\w*|vancha?le\\w*|biga\\w*|bigus\\w*|pattes\\w*)\\b).+|^(?=.*(జ్వరం|ఫీవర్))(?=.*మెడ\\S*\\s*(\\S+\\s+)?(తిప్పలే|వంచలే|బిగు|పట్టేస)).+',
'\\b(fever|temperature|jwaram)\\b[^.?!]{0,40}\\b(stiff neck|neck (is )?stiff)\\b|\\bstiff neck\\b[^.?!]{0,40}\\b(fever|temperature)\\b', 'జ్వరం[^.?!]{0,30}మెడ\\s*(బిగుసు|పట్టేసి)']),
  },
  {
    // Skin that blisters or comes off after a medicine: one of the few drug reactions that kill (NHS: 999 or A&E).
    id: 'skin_peeling',
    level: 'red',
    timeless: true, // "oodipoyindi" (has come off) is not "has gone"
    reason: ['blisters or peeling skin after a medicine', 'మందు తర్వాత బొబ్బలు, ఊడుతున్న చర్మం'],
    patterns: g([
      afterMedicine('(\\b(peeling|peels|peeled off|blister\\w*|coming off|comes off|falling off|bobb\\w*|pokkulu|oodu\\w*|oodi\\w*|udu\\w*)\\b|బొబ్బ|పొక్కు|ఊడు|ఊడి|పొరలు)', '(?=.*(\\b(skin|body|rash|charmam|ollu|onti|onti\\s?meeda|vanti|vantlo|vantiki)\\b|చర్మం|తోలు|ఒళ్ళు|ఒళ్లు|ఒంటి|ఒళ్ళంతా|శరీరం))'),
    ]),
  },
  {
    id: 'sepsis',
    level: 'red',
    reason: ['signs of a severe infection', 'తీవ్రమైన ఇన్ఫెక్షన్ లక్షణాలు'],
    patterns: g([
      '\\bsepsis\\b|\\bsepti[cs]\\s+shock\\b|\\bblood\\s+poison\\w*|సెప్సిస్',
      `^(?=.*(${FEVER}|\\b(infect\\w*|pus|pneumonia)\\b|ఇన్ఫెక్షన్|చీము))(?=.*(\\b(clammy|blotchy|mottled)\\b|\\b(skin|lips?|hands?|feet)\\b[^.?!]{0,20}\\b(blue|grey|gray)\\b|\\b(purple|blue|dark|black)\\s+(\\w+\\s+)?(spots?|patch\\w*|rash|marks?)\\b[^.?!]{0,15}\\b(skin|body|all over|legs?|arms?)\\b|(ఊదా|నీలం|నల్ల)\\S*\\s*(రంగు\\s*)?(మచ్చ|దద్దు))).+`,
    ]),
  },
  {
    // A possible pregnancy outside the womb, or the womb in trouble: severe belly pain, fainting, pain at the tip of the shoulder (NHS: 999).
    id: 'pregnancy_severe',
    level: 'red',
    reason: ['severe pain or fainting in pregnancy', 'గర్భంతో ఉన్నప్పుడు తీవ్రమైన నొప్పి లేదా స్పృహ తప్పడం'],
    patterns: g([
      `^(?=.*(\\b(might|may|could|think i(\\s*'?m| am)?) (be )?pregnan\\w*|\\bearly pregnan\\w*|\\bpregnan\\w*\\s+test\\b.*\\bpositive\\b|\\bmissed\\s+(my\\s+|a\\s+|her\\s+)?periods?\\b))(?=.*(\\b(pain\\w*|hurt\\w*)\\b[^.?!]{0,20}\\b(one|left|right)\\s+side\\b|\\b(one|left|right)\\s+side\\b[^.?!]{0,25}\\b(pain\\w*|hurt\\w*)\\b)).+`,
      `^(?=.*(${PREGNANT}|\\bmissed\\s+(my\\s+|a\\s+|her\\s+)?periods?\\b|\\bperiods?\\s+(is\\s+|are\\s+)?(late|missed)\\b|పీరియడ్\\S*\\s*మిస్))(?=.*(\\b(severe|unbearable|very bad|terrible|worst|sharp|teevra\\w*|bharincha\\w*|tattuko\\w*)\\b[^.?!]{0,30}\\b(belly|stomach|tummy|abd\\w*|one side|pain in)\\b|\\b(belly|stomach|tummy|abd\\w*|kadupu\\w*)\\b[^.?!]{0,30}\\b(severe|unbearable|very bad|terrible|teevra\\w*|bharincha\\w*|tattuko\\w*)\\b|కడుపు(లో|\\s)[^.?!]{0,25}(తీవ్ర|భరించలే|తట్టుకోలే|విపరీత)|(తీవ్ర|భరించలే|తట్టుకోలే|విపరీత)[^.?!]{0,20}కడుపు(లో|\\s)|\\b(faint(ed|ing)|collapsed|passed out|blacked out)\\b|\\bshoulder\\b[^.?!]{0,30}\\b(belly|stomach|tummy|abd\\w*)\\b|\\btip of (my|the|her) shoulder\\b|స్పృహ\\s*తప్ప)).+`,
    ]),
  },
  {
    // A leg or arm that turns cold and pale or blue at once, or with bad pain: no blood gets through (NHS: 999).
    id: 'limb_cold',
    level: 'red',
    reason: ['a limb that is suddenly cold and pale or blue', 'ఒక్కసారిగా చల్లబడి రంగు మారిన కాలు లేదా చెయ్యి'],
    patterns: g([
      `^(?=.*(\\b(leg|foot|arm|hand|toes?|kaa?lu|cheyyi|paadam)\\b|కాలు|చెయ్యి|చేయి|పాదం))(?=.*(\\b(cold|challag\\w*|challaba\\w*)\\b|చల్ల))(?=.*(\\b(blue|pale|white|grey|gray|black|neelam\\w*|tellag\\w*|nallag\\w*)\\b|నీల|తెల్లగా|నల్లగా|పాలిపో))(?=.*(${SUDDEN}|\\b(severe|very bad|bad|unbearable|lot of)\\s+pain\\b|\\bhurts? (a lot|badly)\\b|తీవ్ర|భరించలే|\\bnumb\\b)).+`,
    ]),
    minor: /\b(winter|ice|fridge|snow|cold water|weather)\b|చలికాలం|ఐస్/,
    minorLevel: 'none',
  },
  {
    id: 'trauma',
    level: 'red',
    reason: ['serious injury', 'తీవ్రమైన గాయం'],
    patterns: g([
      '^(?=.*(\\b(sun|enda\\w*|heat)\\b|ఎండ))(?=.*(\\b(padipoy\\w*|collaps\\w*|faint\\w*|confus\\w*|spruha|talking nonsense)\\b|పడిపోయ|తేడాగా మాట్లాడ|పిచ్చిగా మాట్లాడ|స్పృహ)).+',
      '\\bcut\\s+(\\w+\\s+){0,2}?(fingers?|hand|toes?|leg|arm|thumb)\\s+off\\b|\\b(fingers?|hand|toes?|leg|arm|thumb)\\s+(is\\s+|got\\s+|was\\s+)?(cut off|chopped( off)?|severed|came off|tegipoy\\w*|tegi padi\\w*)\\b|(వేలు|వేళ్[ళల]ు|చెయ్యి|చేయి|కాలు)\\s*తెగి\\s*(పడి|పోయి|పోయా|పడ్డా)',
      '(కడుపు|పొట్ట|ఛాతీ|మెడ)\\S*\\s*(\\S+\\s+)?(గుచ్చుకుంది|దిగింది|దిగిపోయింది|దిగబడింది)|కాలిపోయా(రు|డు)|^(?=.*(కాలిం|కాలిపో|కాలాయి|మంటల్లో))(?=.*(ఒళ్[ళల]ంతా|శరీరమంతా)).+|(బస్|బస్సు|కారు|కార్|ఆటో|లారీ|బైక్|వ్యాన్|ట్రాక్టర్|జీప్)\\s*(\\S+\\s+){0,2}?బోల్తా|తల\\s*పగిలి(ంది|పోయింది)(?!\\s*(లా|నొప్పి))|(కరెంటు?|కరెంట్|విద్యుత్)\\s*(తీగ|వైర్|వైరు)\\S*\\s*(\\S+\\s+){0,3}?(మీద\\s*పడి|తగిలి|పట్టుకు)',
      '^(?=.*\\b(hit|kick\\w*|gored?|attack\\w*|podich\\w*|kummin\\w*|tannin\\w*)\\b)(?=.*\\b(stomach|belly|chest|head|abdomen|kadupu\\w*|tala\\w*)\\b)(?=.*\\b(pale|faint\\w*|sweat\\w*|swollen|swelling|blood|bleed\\w*|vomit\\w*|not able to stand|breath\\w*)\\b).+',
      '\\b(nalagipo\\w*|naligipo\\w*|nujjun\\w*|nujju\\w*|run over|crushed)\\b(?!\\s+(garlic|ginger|tablet|pepper))|నలిగిపో|నుజ్జు',
      '\\b(electric\\w*|current|live wire|switch ?board|shock)\\b[^.?!]{0,40}\\b(stuck|pattukund\\w*|pattesind\\w*|not letting go)\\b',
      '\\b(munig(i|a)\\w*|drown\\w*|sank|sinking)\\b[^.?!]{0,30}\\b(cheruvu\\w*|baa?vi\\w*|river|lake|well|pond|sea|canal|nadi\\w*|kaluva\\w*|neellalo|neetilo)\\b|\\b(cheruvu\\w*|baa?vi\\w*|river|lake|well|pond|sea|canal|nadi\\w*|kaluva\\w*|neellalo|neetilo)\\b[^.?!]{0,30}\\b(munig(i|a)\\w*|drown\\w*)|(చెరువు|బావి|నది|కాలువ|నీళ్ళ|నీళ్ల|నీటి)\\S*\\s*(\\S+\\s+)?ముని(గి|గా)',
      '\\bacid\\s+(\\w+\\s+){0,4}?(pad(ind|d)\\w*|pos\\w*|chall\\w*)\\b|యాసిడ్\\s*(\\S+\\s+)?(పడ|పోస|పోశ|చల్ల)',
      '\\beyes?\\b[^.?!]{0,40}\\b(hit|injur\\w*|poked|pierced|stick|stone|glass)\\b[^?!]{0,60}\\b(can\'?t see|cannot see|can\'?t open|bleed\\w*|blood)\\b',
      '\\b(knife|rod|glass piece|nail|stick|bullet|arrow|branch|kathi|katti)\\b[^.?!]{0,20}\\b(went|gone|stuck|entered|pierced|stabbed|inside|into|digindi|guchukundi|gucchukundi)\\b[^.?!]{0,15}\\b(stomach|chest|neck|eye|throat|head|belly|abdomen|kadupu\\w*|chaa?thi\\w*|medal?o|kantlo)\\b|\\bstabbed\\b',
      '\\b(cylinder|gas|stove|cooker|boiler|cracker|petrol|kerosene)\\b[^.?!]{0,30}\\b(blast\\w*|burst\\w*|explo\\w*|pelindi|peli\\w*)\\b',
      '\\b(baby|child|son|daughter|kid|toddler|papa|paapa|babu|baabu|pilla\\w*)\\b[^.?!]{0,30}\\b(hot|boiling|vedi|maruguthunna)\\s+(oil|water|tea|milk|sambar|rasam|nune|neellu|nillu|paalu)\\b[^.?!]{0,25}\\b(fell|spill\\w*|spilt|pour\\w*|padd\\w*|padi\\w*|poll\\w*)|\\b(hot|boiling)\\s+(oil|water|tea|milk|sambar|rasam)\\b[^.?!]{0,30}\\b(fell|spill\\w*|spilt|pour\\w*)\\b[^.?!]{0,20}\\b(baby|child|son|daughter|kid|toddler)\\b',
      '(పిల్ల|పాప|బాబు|బిడ్డ)\\S*[^.?!]{0,30}(వేడి|మరిగే|మరుగుతున్న|సలసల)\\S*\\s*(నూనె|నీళ్ళు|నీళ్లు|టీ|పాలు|సాంబారు)[^.?!]{0,20}(పడ|ఒలి)|(మొహం|ముఖం|ముఖమంతా|ఒళ్ళు|ఒళ్లు|ఒళ్ళంతా|ఒళ్లంతా|శరీరం|ఛాతీ)\\S*\\s*(\\S+\\s+)?కాలి(ంది|పోయి)|(సిలిండర్|గ్యాస్)\\S*\\s*(\\S+\\s+)?పేలి(ంది|పోయి)|పేలి(ంది|పోయి)[^.?!]{0,30}(కాలి(ంది|పోయి)|గాయ|దెబ్బ)|\\b(moham|mukham|ollu|vollu)\\s+(\\w+\\s+)?kaali?(ndi|poyi\\w*)\\b',
      '^(?=.*(\\b(sun|endalo|enda|heat)\\b|ఎండ))(?=.*(\\b(confus\\w*|not sweat\\w*|no sweat\\w*|collaps\\w*|mattu\\w*|spruha|talking (rubbish|nonsense))\\b|మత్తు|స్పృహ|చెమట\\s*(రావడం|పట్టడం)\\s*లే)).+',
      '\\b(heat|sun)\\s?stroke\\b|\\b(caught|catches|catching)\\s+fire\\b|(?<!\\b(feels?|feeling|like|as if|burns?|burning)\\b[^.?!]{0,25})\\bon fire\\b|\\bfire accident\\b',
      '\\b(severe|bad|serious|big|large|major|third[- ]degree|second[- ]degree)\\s+burns?\\b|\\bburn(ed|t|s)?\\b[^.?!,]{0,20}\\b(face|whole body|chest|eyes|baby|badly|severely)\\b|\\bacid\\s+(attack|fell|splash\\w*|thrown)\\b',
      '\\b(road|bike|car|bus|auto|truck|lorry|scooter)\\s+accident\\b|\\bmet\\s+with\\s+an?\\s+accident\\b|\\bhit\\s+by\\s+a\\s+(car|bus|bike|truck|lorry|vehicle|auto)\\b',
      "\\bacid\\b[^.?!]{0,25}\\b(fell|splash\\w*|spill\\w*|thrown|poured)\\b[^.?!]{0,25}\\b(face|eyes?|skin|body)\\b(?![^.?!]*\\b(serum|cream|face ?wash|toner|peel)\\b)|యాసిడ్[^.?!]{0,30}(ముఖం|మొహం|కళ్ళ|కళ్ల|కంట్లో|ఒంటి|చర్మం|చేతి|చెయ్యి)\\S*\\s*(\\S+\\s+)?(పడ|పోశ|పోసా|చల్ల|చిమ్మ|తగిలి)",
      '\\b(vadadebba|vada debba)\\b|\\b(accident|aksident)\\s+(ayindi|aindi|jarigindi)\\b|\\bnippu\\s+(antukundi|antukunnadi)\\b',
      'వడదెబ్బ|ప్రమాదం జరిగింది|యాక్సిడెంట్(?!\\s*(జోన్|స్పాట్|ఇన్సూరెన్స్|పాలసీ|కేసు|కేస్|గురించి|అంటే|వీడియో|న్యూస్|సీన్))|నిప్పు అంటుకుంది|మంటలు అంటుకు',
    ]),
  },
  {
    id: 'ambulance',
    level: 'red',
    reason: ['asked for emergency help', 'అత్యవసర సహాయం కోరారు'],
    timeless: true,
    patterns: g([
      '\\b(kaapaadandi|kaapadandi|kapadandi|kaapadu|kapadu|rakshinchandi)\\b|కాపాడండి|కాపాడు(?!క)|రక్షించండి|\\b(please\\s+)?save\\s+(me|him|her|my\\s+(baby|child|son|daughter|father|mother|wife|husband))\\b',
      '\\b(call|get|send|need|want|bring|phone|dial|ring|contact)\\b[^.?!]{0,20}\\b(an?\\s+)?(ambulance|112|108|911|999|emergency services?)\\b',
      "^\\W*(please\\s+)?(ambulance|emergency)(\\s+please)?\\W*$|^\\s*(ప్లీజ్\\s+)?అంబులెన్స్[\\s.,!]*(ప్లీజ్)?[\\s.,!]*$|\\b(this is|it'?s|its|it is|there'?s|there is|we have|i have)\\s+an?\\s+(medical\\s+)?emergency\\b|\\bmedical emergency\\b",
      '\\b(ambulance|108|112)\\s+(\\w+\\s+)?(pilavandi|piluvu|pilu|call cheyyandi|call cheyandi|call cheyyi|ki call|ku call|k[iu] phone (che|kott)\\w*|rappinch(andi|u)|teppinch(andi|u)|pamp(andi|u|inchandi|inchu))\\b|\\bambulance\\s+(\\w+\\s+)?(kaa?vali|raa?vali|rammanu\\w*|rammana\\w*)\\b|\\b(atyavasaram|atyavasaramga)\\b|\\bemergency\\s+(undi|ayindi)\\b',
      'అంబులెన్స్\\S*\\s*((కి|కు|ని|ను)\\s+)?(\\S+\\s+)?(పిలవండి|పిలువ|పిలు|కావాలి|రావాలి|రమ్మన|కాల్|ఫోన్\\s*(చె|చే|కొట్ట|కల)|రప్పించ(ండి|ు)|తెప్పించ(ండి|ు)|పంప(ండి|ు|ించండి|ించు))|(108|112|నూట\\s*ఎనిమిది|వన్\\s*(జీరో|ఓ)\\s*ఎయిట్|వన్\\s*వన్\\s*టూ)\\s*(కి|కు)?\\s*(కాల్|ఫోన్)|అత్యవసరం|ఎమర్జెన్సీ(?!\\s*(కాంటాక్ట్|గురించి|వార్డ్|అంటే|అనే|లైట్|లోన్|ఫండ్|కోటా|డోర్|ఎగ్జిట్|కిట్|లీవ్|మీటింగ్|ల్యాండింగ్|నంబర్|నెంబర్|సెట్టింగ్|బటన్|మోడ్))',
    ]),
  },

  // ---------------- AMBER: needs a doctor today, call 112 if it gets worse
  {
    id: 'swelling_headache_vision',
    level: 'amber',
    timeless: true, // "ubbi poyayi" (have swollen up) is not "has gone"
    reason: ['swelling with a headache and blurred eyes', 'వాపుతో పాటు తలనొప్పి, మసక చూపు'],
    patterns: g(['^(?=.*(\\b(swell\\w*|swollen|ubb\\w*|vaapu|vapu)\\b|వాపు|వాచి|ఉబ్బ))(?=.*(\\bhead\\s?ache\\b|\\btala\\s?(\\w+\\s+)?nop\\w*|తల\\s*(\\S+\\s+)?నొప్పి))(?=.*(\\bblur\\w*|\\bmabbu\\w*|\\bmasaka\\w*|మసక|మబ్బు|మసగ)).+']),
  },
  {
    id: 'pregnancy',
    level: 'amber',
    reason: ['pregnancy warning sign', 'గర్భంలో ప్రమాద సూచన'],
    patterns: g([
      '\\bpregnan\\w*\\b[^.?!]{0,60}\\b(severe (pain|headache)|blurr\\w*|baby (is )?not moving|no movement|water broke|(?<!\\b(?:tap|pipe|bottle|roof) (?:\\w+ ){0,2}?)leaking|swelling)\\b|\\bbaby\\s+(is\\s+)?(not\\s+kicking|moving\\s+less)\\b|\\bwater\\s+(broke|has broken)\\b|\\blabou?r\\s+pains?\\b',
      '(గర్భ\\S*|కడుపుతో|ప్రెగ్నెంట్)[^.?!]{0,40}(నీళ్లు పోతున్నాయి|నొప్పులు)',
      // headache together with swelling: high blood pressure in pregnancy
      '(\\bpregnan\\w*|గర్భ|ప్రెగ్నె|కడుపుతో|(\\b([2-9](nd|rd|th)|second|third|fourth|fifth|sixth|seventh|eighth|ninth)\\s+month|\\b(rendo|rendava|moodo|mudo|mudava|naalugo|nalugo|aido|aidava|aaro|aro|aarava|edo|yedo|edava|enimido|enimidava|tommido|thommido|tommidava)\\s+nela|(రెండ|మూడ|నాలుగ|ఐద|ఆర|ఏడ|ఎనిమిద|తొమ్మిద)(ో|వ)\\s*నెల))(?=.*(\\bhead\\s*ache|\\bhead\\b[^.?!]{0,12}\\b(hurt|pain|ach)\\w*|\\bth?ala\\s*n[o]ppi|తల\\s*నొప్పి))(?=.*(\\bswell\\w*|\\bswollen\\b|\\bvaapu|\\bvapu|వాపు|వాచ))',
      // spots, flashes or dim sight: the same blood pressure trouble. Not spots on the skin.
      `^(?=.*${PREGNANT})(?=.*(\\b(see|seeing|saw)\\b[^.?!]{0,20}\\b(spots|flash\\w*|stars|dots|double)\\b|\\b(spots|dots|stars|flash\\w*)\\b[^.?!]{0,20}\\beyes?\\b|\\bflashing\\b|\\b(vision|sight|eyes?)\\b[^.?!]{0,15}\\b(blur\\w*|dim|dark|going|gone)\\b|\\bblur\\w*\\b|\\bkalla\\s+(mundu|edhuta|eduta)\\b|\\bmasa(ka|ga)\\w*|\\b(kani|kana)(pin|pad|bad)\\w*le\\w*|(కళ్ళ|కళ్ల|కంటి)\\s*(ముందు|ఎదుట)|మసక|మసగ|చూపు\\s*(\\S+\\s+)?(తగ్గ|మందగ)|సరిగా\\s*కనిపించ)).+`,
      // a very bad headache
      `^(?=.*${PREGNANT})(?=.*(\\b(severe|very bad|terrible|unbearable|worst|teevra\\w*|theevra\\w*|bharincha\\w*)\\b[^.?!]{0,12}\\b(head\\s?ache|head pain|tala\\s?nopp\\w*|thala\\s?nopp\\w*)|\\b(head\\s?ache|head pain|tala\\s?nopp\\w*|thala\\s?nopp\\w*)\\b[^.?!]{0,15}\\b(severe|very bad|terrible|unbearable|teevra\\w*|theevra\\w*|bharincha\\w*)\\b|(తీవ్ర|భరించలే|విపరీత)\\S*\\s*(\\S+\\s+)?తల\\s?నొప్పి|తల\\s?నొప్పి\\S*\\s*(\\S+\\s+){0,2}?(తీవ్ర|భరించలే|విపరీత))).+`,
      // the baby moves less, or not at all
      '\\b(baby|babys|bidda|biddu|shishuvu)\\b[^.?!]{0,20}\\b(kadilika\\w*|kadalika\\w*|movements?|kadaladam|kadalatam)\\b[^.?!]{0,15}\\b(tagg\\w*|thagg\\w*|takkuva\\w*|thakkuva\\w*|ledu|ledhu|levu|aagi\\w*|less|reduced|stopped|decreased)\\b|\\b(baby|bidda|biddu)\\s+(\\w+\\s+)?(kadalatledu|kadalatam ledu|kadaladam ledu)\\b',
      '\\b(less|reduced|no|fewer|decreased)\\s+(\\w+\\s+)?(baby|fetal|foetal)\\s+(movements?|kicks?|kicking)\\b|\\bbaby\\b[^.?!]{0,15}\\b(stopped|not)\\s+(moving|kicking)\\b',
      '(బిడ్డ|బేబీ|శిశువు|పాప)\\S*\\s+(\\S+\\s+)?(కదలిక\\S*|కదలడం|కదలటం)\\s*(\\S+\\s+)?(తగ్గ|తక్కువ|లేదు|లేవు|ఆగి)',
    ]),
    escalate: /\b(not moving|no movement|not moved|stopped moving|kadala?ta?le\w*|kadalaledu)\b|కదలట్లేదు|కదలడం లేదు|కదలలేదు/,
  },
  {
    id: 'head_injury',
    level: 'amber',
    reason: ['head injury', 'తలకు దెబ్బ'],
    escalate: /\b(vomit\w*|drows\w*|sleepy|confus\w*|unconscious|bleed\w*|blood|fits?|seizure|without meaning|nonsense|mattu\w*)\b|వాంతి|వాంతు|రక్తం|మత్తు|\bvaan?th\w*|\brakt\w*/,
    patterns: g([
      '\\b(hit|bang\\w*|bump\\w*|knock\\w*|struck|injur\\w*|hurt)\\b[^.?!,]{0,20}\\bhead\\b(?!\\s+(nurse|of|doctor|teacher|office|start|over))|\\bhead\\s+(injury|wound)\\b|\\bfell\\b[^.?!]{0,30}\\b(hit|on)\\s+(my|his|her|the)\\s+head\\b',
      '\\b(head\\b[^.?!]{0,15}\\b(hurt|pain|ach)\\w*|head\\s?ache)\\b[^.?!]{0,25}\\b(after|since|when)\\b[^.?!]{0,20}\\b(hit|bang\\w*|bump\\w*|knock\\w*|struck|fell|fall|accident|injur\\w*)\\b(?!\\s+asleep)',
      'దెబ్బ\\s*(తగిలాక|తగిలిన\\s*(తర్వాత|తరువాత|నుంచి|నుండి|దగ్గర\\s*నుంచి))\\s*(\\S+\\s+)?తల\\s?నొప్ప',
      '\\b(tala|thala|talaki|thalaki)\\s+(\\w+\\s+)?(debba|gaayam|gayam)\\b',
      '\\b(tala|thala)\\s+(\\w+\\s+){0,2}?(ki\\s+)?(kottuk\\w*|guddukun\\w*)\\b|(?<![\\u0C00-\\u0C7F])తల\\s+(\\S+\\s+){0,2}?(కొట్టుకుం|కొట్టుకున్నా|గుద్దుకు)',
      '(?<![\\u0C00-\\u0C7F])తల\\S*\\s*(\\S+\\s+)?(దెబ్బ|గాయం)',
    ]),
  },
  {
    // Cannot pass urine, or cannot hold it, with a bad back and numb legs: a nerve in the spine is pressed (hospital the same day).
    id: 'nerve_back',
    level: 'amber',
    timeless: true,
    reason: ['back pain with numbness or loss of control', 'నడుము నొప్పితో తిమ్మిరి లేదా అదుపు తప్పడం'],
    patterns: g([
      '^(?=.*(\\b(back|spine|nadumu|sciatica)\\b|నడుము|వెన్ను))(?=.*(\\bnumb\\w*\\b[^.?!]{0,20}\\b(between|groin|private|bottom|buttock\\w*)\\b|\\b(both|two)\\s+(\\w+\\s+)?legs\\b[^.?!]{0,20}\\b(weak|numb|not working)\\b|\\b(my|his|her|the)\\s+legs\\b[^.?!]{0,20}\\bnumb\\b|\\b(kaa?llu|kaalla\\w*)\\s+(\\w+\\s+){0,2}?th?immi?r\\w*|(కాళ్ళు|కాళ్ళూ|కాళ్లు|కాళ్లూ|కాళ్ళలో|కాళ్లలో)\\s*(\\S+\\s+){0,2}?తిమ్మిర|\\b(can\'?t|cannot|can not|not able to|unable to|lost)\\s+(hold|control|feel)\\s*(\\w+\\s+){0,2}(urine|pee|motions?|stools?|bowels?|bladder)\\b|\\b(mootram|mutram|urine|motion)\\s+(\\w+\\s+)?aapuko\\w*le\\w*|(మూత్రం|యూరిన్|మోషన్|విరేచనం)\\s*(\\S+\\s+)?ఆపుకో\\S*\\s*లే\\S*|ఆపుకోలేక)).+',
    ]),
  },
  {
    // Daily drinking stopped at once: shaking and sweating can turn into fits (NHS: medical advice the same day).
    id: 'alcohol_stopped',
    level: 'amber',
    timeless: true,
    reason: ['shaking after stopping alcohol', 'మద్యం మానేసిన తర్వాత వణుకు'],
    patterns: g([
      "^(?=.*(\\b(stopped|quit|left|gave up|without|no)\\s+(\\w+\\s+)?(drinking|alcohol|drinks?|liquor)\\b|\\b(mandu th?aa?g\\w*|maddyam|madyam|taagudu|thaagudu|alcohol)\\s+(\\w+\\s+)?(maan\\w*|man[ei]\\w*|aap\\w*)|(మద్యం|తాగుడు|మందు తాగడం|ఆల్కహాల్)\\s*(\\S+\\s+)?(మాన|ఆప)))(?=.*(\\b(shak\\w*|trembl\\w*|tremors?|sweat\\w*|seeing things|hearing voices|confus\\w*|vanuk\\w*|vanak\\w*|ch[ae]mat\\w*)\\b|వణుకు|వణుకుతు|చెమట|భ్రమ)).+",
    ]),
    escalate: /\b(confus\w*|seeing things|hearing voices|fits?|seizure)\b|అయోమయం|భ్రమ|ఫిట్స్/,
  },
  {
    id: 'urine_stopped',
    level: 'amber',
    timeless: true, // "aagipoyindi" (has stopped) is the trouble itself
    reason: ['not being able to pass urine', 'మూత్రం రాకపోవడం'],
    patterns: g([
      "\\b(can'?t|cannot|can not|couldn'?t|unable to|not able to|inability to)\\s+(pass|passing|make|urinate|pee)\\b(?!\\s+(stool\\w*|motion\\w*|gas|exam\\w*|the|this))(\\s+(any|my)?\\s*(urine|pee|water))?(?!\\s+(properly|freely|easily|fully|completely|well|fast|in public|in front|when|if|outside|standing|alone|without))",
      "\\b(have|has|did|hasn'?t|haven'?t|didn'?t|not|never)\\s*(not|n'?t)?\\s+(pass(ed)?|passing)\\s+(any\\s+)?(urine|pee)\\b|\\b(have not|has not|haven'?t|hasn'?t|did not|didn'?t)\\s+(urinated?|peed?)\\b(?!\\s+(in|on)\\s+(his|her|the|my)\\s+bed)",
      '\\b(urine|pee)\\s+(is\\s+|has\\s+|was\\s+)?(\\w+\\s+)?(not\\s+(\\w+\\s+)?(coming|passing|going)|stopped|blocked|stuck)\\b(?!\\s+(properly|freely))|\\bno\\s+(urine|pee)\\s+(is\\s+|was\\s+)?(coming|passing|since|from|for|at all)\\b',
      `\\b(mootram|mutram|moothram|muthram|urine|yoorin|ontelu|vontelu)\\s+(?!sari)(\\w+\\s+){0,2}?(?<!sariga )(?<!sarigga )(raa?v?${RN}|raa?le\\w*|poy?ya?${RN}|aagipo\\w*|band\\b)`,
      `(మూత్రం|యూరిన్|ఒంటేలు)\\s*(?!సరి)(\\S+\\s+){0,2}?(?<!సరిగా )(?<!సరిగ్గా )(రావ?${TN}|రావు\\b|రాలే|పోయలేక|ఆగిపోయ|ఆగిపోతు|బంద్)`,
    ]),
    escalate: /\b(confus\w*|legs? (are |is )?(\w+ )?(weak|numb)|can'?t walk)\b|అయోమయం/,
  },
  {
    id: 'eye_chemical',
    level: 'amber',
    timeless: true,
    reason: ['a chemical in the eye', 'కంట్లో కెమికల్ పడడం'],
    patterns: g([
      `^(?=.*(\\b(in|into|inside)\\s+(my|his|her|the|our|both|one)\\s+(\\w+\\s+){0,2}?eyes?\\b|\\bkant?[lt]+o\\b|కంట్లో|కళ్ళల్లో|కళ్లల్లో|కంటిలో))(?=.*(\\b(acid|lime|chemical|cement|battery|glue|fevi ?quick|super ?glue|sunnam|chuna)\\b|\\b${CHEMICAL}|${CHEMICAL_TE}|సున్నం|సిమెంట్|కెమికల్|ఫెవిక్విక్)).+`,
    ]),
  },
  {
    // Pain in the eye together with poor sight, rainbow rings or vomiting: the pressure in the eye, or an infection of the clear front (NHS: A&E).
    id: 'eye_danger',
    level: 'amber',
    reason: ['eye pain with poor sight', 'కంటి నొప్పి, చూపు తగ్గడం'],
    patterns: g([
      `^(?=.*(\\beyes?\\b[^.?!]{0,20}\\b(pain\\w*|hurt\\w*|ach\\w*)\\b|\\b(pain|ache)\\b[^.?!]{0,12}\\beyes?\\b|\\b(kannu|kallu|kanti|kantlo|kantiki)\\s+((?!th?ala)\\w+\\s+){0,2}?(nopp\\w*|nopi|potu)|(కన్ను|కళ్ళు|కళ్లు|కంటి|కంట్లో|కంటికి)\\s*((?!తల)\\S+\\s+){0,2}?(నొప్పి|నొస్త|పోటు)))(?=.*${NOT_SEEING}).+`,
    ]),
    minor: /\b(screen|laptop|computer|mobile|phone|reading|study\w*|specs|glasses|spectacles|chaduv\w*)\b|స్క్రీన్|ఫోన్|చదువు|కళ్ళజోడు/,
    minorLevel: 'none',
  },
  {
    // One swollen leg: a clot, until a doctor has looked (NHS: the same day; with breathlessness or chest pain 999). Both legs is the topic swelling-feet.
    id: 'leg_clot',
    level: 'amber',
    timeless: true,
    reason: ['one swollen leg', 'ఒక కాలు మాత్రమే వాచడం'],
    patterns: g([
      '\\blegs?\\b[^.?!]{0,20}\\b(swell\\w*|swollen)\\b[^.?!]{0,15}\\b(only|just)\\s+(on\\s+)?(one|the left|the right|left|right)\\b|\\b(one|left|right)\\s+leg\\b[^.?!]{0,15}\\b(bigger|thicker|fatter|larger)\\s+than\\b|\\b(one|left|right|single)\\s+(\\w+\\s+)?(leg|calf|thigh)\\b[^.?!]{0,40}?\\b(swell\\w*|swollen|puffed up)\\b|\\bone\\s+of\\s+(my|his|her)\\s+legs\\b[^.?!]{0,30}\\b(swell\\w*|swollen)\\b|\\b(swell\\w*|swollen)\\b[^.?!]{0,20}\\b(one|left|right)\\s+(leg|calf|thigh)\\b|\\bcalf\\b[^.?!]{0,25}\\b(swell\\w*|swollen|red|warm|hot)\\b|\\bcalf\\b[^.?!]{0,60}\\bswollen\\b|\\b(swollen|hot|warm|red)\\s+calf\\b',
      '\\b(oka|okka|okate|edama|kudi|left|right)\\s+(side\\s+)?(kaa?l[ui]\\w*|pikka\\w*)\\s+(\\w+\\s+){0,3}?(vaach\\w*|vaap\\w*|vapu|ubb\\w*|swell\\w*)\\b',
      '\\bone[- ]sided\\s+(leg|calf)\\s+swell\\w*\\b',
      '(ఒక|ఒక్క|ఒకే|ఎడమ|కుడి)\\s*(కాలు|కాలి|కాలే|పిక్క)\\S*\\s*(\\S+\\s+){0,3}?(వాచ|వాపు|ఉబ్బ)|పిక్క\\S*\\s*(\\S+\\s+){0,8}?(వాచ|వాపు|ఉబ్బ)|\\bpikka\\W+(\\w+\\W+){0,8}?(vaach\\w*|vaap\\w*|vapu|ubb\\w*|swell\\w*|swollen)\\b',
    ]),
    minor: /\b(twist\w*|sprain\w*|mosquito|insect|ant|bite|bit|bitten|sting|stung|pimple|boil|benik\w*|doma)\b|బెణ|దోమ|చీమ|కురుపు|కుట్టి/,
    minorLevel: 'none',
    escalate: /\b(breath\w*|chest|cough\w* (up )?blood|aayasam|ayasam|oopiri|chaa?thi|gunde)\b|ఆయాసం|ఊపిరి|ఛాతీ|ఛాతి|గుండె/,
  },
  {
    id: 'medicine_rash',
    level: 'amber',
    timeless: true,
    reason: ['a rash after a medicine', 'మందు తర్వాత దద్దుర్లు, దురద'],
    patterns: g([
      afterMedicine('(\\b(rash\\w*|hives|itch\\w*|red spots|allerg\\w*|dadd?ur\\w*|dadd?ul\\w*|durad\\w*|alarj\\w*)\\b|దద్దుర్ల|దద్దురు|దద్దుల|దురద|ఎర్రటి మచ్చ|అలర్జీ)'),
    ]),
    minor: /\b(rash|itching|hives|allergy) (is |has )?(gone|went|reduced|better)\b|\b(tablet|medicine|cream|pill|mandu)s? for\b|(దురద|దద్దుర్లు|అలర్జీ)\S* (మందు|టాబ్లెట్|తగ్గ)|\b(durada|daddurlu) (tagg\w*|ki)\b/,
    minorLevel: 'none',
    escalate: /\b(breath\w*|throat|tongue|lips?|faint\w*|swell\w*|swollen|aayasam|oopiri|gonthu|gontu)\b|ఊపిరి|ఆయాసం|గొంతు|నాలుక|పెదవ|వాచ|వాపు/,
  },
  {
    // Redness that spreads, or pus, together with fever: it can reach the blood (NHS: the same day).
    id: 'spreading_infection',
    level: 'amber',
    timeless: true,
    reason: ['an infection that may be spreading', 'పాకుతున్న ఇన్ఫెక్షన్ కావచ్చు'],
    patterns: g([
      '\\bred\\s+(lines?|streaks?)\\b[^.?!]{0,20}\\b(up|from|towards?|along)\\b|\\b(redness|red\\s+(area|patch|skin|part|line|lines|streaks?)|infection|rash|swelling)\\b[^.?!]{0,30}\\b(spread\\w*|grow\\w*|moving up|getting bigger)\\b[^.?!]{0,15}\\b(fast|quick\\w*|rapid\\w*|every hour|in hours|within hours)\\b|\\b(fast|quickly|rapidly)\\s+(spreading|growing)\\s+(red\\w*|rash|infection)\\b',
      `^(?=.*${FEVER})(?=.*(\\b(red\\w*|swelling|infection|rash|erupu|errag\\w*)\\b[^.?!]{0,30}\\b(spread\\w*|growing|getting bigger|moving up|paak\\w*|perug\\w*)\\b|(ఎరుపు|ఎర్రగా|ఎర్రదనం|వాపు|దద్దుర్లు)\\S*[^.?!]{0,25}(పాకు|వ్యాపి|పెరుగు|స్ప్రెడ్))).+`,
      `^(?=.*${FEVER})(?=.*(\\b(wound|cut|stitch\\w*|operation|surgery|incision|ulcer|boil|abscess)\\b[^.?!]{0,30}\\b(pus|infect\\w*|smell\\w*|oozing|red|swollen)\\b|\\b(pus|infect\\w*|bad smell)\\b[^.?!]{0,20}\\b(wound|cut|stitch\\w*|operation|boil|leg|foot|hand|finger|toe)\\b|\\b(ga+yam\\w*|pundu|kutlu|operation|debba|kurupu)\\b[^.?!]{0,30}\\b(chee?mu|pus|infection|vaasana|vasana)\\b|(గాయం|పుండు|కుట్ల|కుట్లు|ఆపరేషన్|దెబ్బ|కురుపు|గడ్డ)\\S*[^.?!]{0,30}(చీము|ఇన్ఫెక్షన్|వాసన))).+`,
    ]),
    escalate: /\b(confus\w*|drows\w*|breath\w* (very )?fast|fast breath\w*|cold sweat|black|purple)\b|అయోమయం|మత్తు|నల్లగా/,
  },
  {
    id: 'hot_joint',
    level: 'amber',
    reason: ['a hot or swollen joint with fever', 'జ్వరంతో వాచిన కీలు'],
    patterns: g([
      `^(?=.*${FEVER})(?=.*(\\b(knee|hip|ankle|elbow|shoulder|wrist|joint)\\b[^.?!]{0,25}\\b(hot|red|swollen|swelling|swelled)\\b|\\b(hot|red|swollen)\\s+(knee|hip|ankle|elbow|shoulder|wrist|joint)\\b|\\bmokaa?lu\\s+(\\w+\\s+){0,2}?(vaach\\w*|vaapu|ubb\\w*)|మోకాలు\\s*(\\S+\\s+){0,2}?(వాచ|వాపు|ఉబ్బ))).+`,
    ]),
  },
  {
    // a belly as hard as a board: something has burst, or the bowel is blocked (NHS: A&E)
    id: 'belly_hard',
    level: 'amber',
    reason: ['a hard, painful belly', 'గట్టిపడి నొప్పిగా ఉన్న కడుపు'],
    patterns: g([
      '^(?=.*(\\b(pain\\w*|hurt\\w*|ach\\w*|nopp\\w*)\\b|నొప్పి))(?=.*(\\b(belly|stomach|tummy|abd\\w*)\\b[^.?!]{0,30}\\b(hard|rigid|stiff)\\s+(like|as)\\s+(a\\s+)?(board|stone|rock|wood|table|wall)\\b|\\b(kadupu|potta)\\w*\\s+(\\w+\\s+){0,2}?(raayi|rayi|chekka|banda)\\s?(la|laa|laga|laaga)\\b|(కడుపు|పొట్ట)\\S*\\s*(\\S+\\s+){0,2}?(రాయి|చెక్క|బండ)\\s?లా)).+',
    ]),
  },
  {
    id: 'appendix',
    level: 'amber',
    reason: ['pain low on the right side of the belly', 'కడుపులో కుడి వైపు నొప్పి'],
    patterns: g([
      `^(?=.*(\\b(lower right|right lower|bottom right|low on the right|right side|kudi (vaipu|vypu|pakka|side))\\b|కుడి\\s*(వైపు|పక్క)))(?=.*(\\b(belly|stomach|tummy|abd\\w*|kadupu\\w*)\\b|కడుపు))(?=.*(\\b(pain\\w*|hurt\\w*|ach\\w*|nopp\\w*)\\b|నొప్పి))(?=.*(${FEVER}|\\b(vomit\\w*|threw up|throwing up|vaan?th\\w*|severe|very bad|unbearable|(can'?t|cannot) (walk|stand)|nadavale\\w*|teevra\\w*|baa?ga noppi\\w*)\\b|వాంతి|వాంతు|నడవలే|తీవ్ర|భరించలే|బాగా నొప్పి)).+`,
    ]),
  },
  {
    id: 'breathless',
    level: 'amber',
    reason: ['shortness of breath', 'ఆయాసం'],
    minor: /\b(after|when i|while|whenever i)\s+(\w+\s+)?(run|running|jog\w*|exercis\w*|gym|workout|play\w*|danc\w*|laugh\w*)\b|పరిగెత్తాక|పరిగెత్తితే|\bparigett\w*|నవ్వితే/,
    patterns: g([
      '\\b(breathless|breathlessness|short(ness)?\\s+of\\s+breath|out\\s+of\\s+breath|wheez\\w*|panting|breathing\\s+heavily)\\b',
      '\\b(aayasam|ayasam|aayaasam)\\b|\\bdammu\\s+(\\w+\\s+)?(vast\\w*|vach\\w*|ekkuva|pattes\\w*|lest\\w*)',
      'ఆయాసం|దమ్ము\\s*(\\S+\\s+)?(వస్త|వచ్చ|ఎక్కువ|పట్టే|లేస్త)',
    ]),
  },
  {
    id: 'confusion',
    level: 'amber',
    reason: ['new confusion', 'అయోమయం'],
    patterns: g([
      '\\bmaa?tl(?!aa?du\\b|aa?dandi\\b|aa?dava\\b)\\w*\\s+(\\w+\\s+)?art[h]?am\\s+(kaa?|av)\\w*|\\bmattuga\\b|మాట్లా(?!డు\\s|డండి\\s|డవా\\s)\\S*\\s*(\\S+\\s+)?అర్థం\\s*(కా|అవ్వ)|మత్తుగా',
      "\\b(confused|confusion|disoriented|not making sense|talking nonsense|talking strangely|not recogni[sz]ing|very drowsy|can'?t stay awake|unusually sleepy)\\b",
      "\\b(doesn'?t|does not|didn'?t|did not|can'?t|cannot)\\s+(know|recogni[sz]e)\\s+(me|us|where|who)\\b",
      '\\bmaa?ta\\w*\\s+(\\w+\\s+)?th?e+da+ga+\\b|(?<!\\bna+tho? )\\bth?e+da+ga+\\s+maa?tla+d\\w*|మాట\\S*\\s+(\\S+\\s+)?తేడాగా|(?<!నాతో )తేడాగా\\s+మాట్లాడ',
      '\\b(gurtu|gurthu)\\s*(pattatledu|pattadam ledu|pattaledu)\\b|\\b(ayomayam|ayomayamga)\\b',
      'గుర్తు\\s*పట్ట(డం లేదు|ట్లేదు|లేదు)|గుర్తుపట్ట(డం లేదు|ట్లేదు)|అయోమయం',
    ]),
    minor: /\b(confused|confusion)\s+(about|by|with|over|regarding)\b|\bconfusing\b/,
    minorLevel: 'none',
    escalate: /\b(fever|temperature|jwaram|jvaram|head injury|fell|sugar)\b|జ్వరం|తలకి దెబ్బ|షుగర్/,
  },
  {
    id: 'bleeding_minor',
    level: 'amber',
    reason: ['bleeding', 'రక్తం కారుతోంది'],
    patterns: g([
      '(నల్లగా|నల్లటి)\\s*(\\S+\\s+)?(విరేచన|మోషన్|మలం|దొడ్డి)|(విరేచన|మోషన్|మలం)\\S*\\s*(\\S+\\s+)?నల్ల(గా|టి)|\\bnalla(ga|gaa|ti)\\s+(\\w+\\s+)?(motion\\w*|virechan\\w*|malam|doddi)\\b|\\b(motion\\w*|virechan\\w*)\\s+(\\w+\\s+)?nalla(ga|gaa)\\b',
      '\\bbleed(s|ing)?\\b|\\bblood\\s+(in|from)\\s+(my|his|her|the)?\\s*(urine|stool|stools|motion|motions|poo|nose)\\b|\\bblack\\s+(tarry\\s+)?(stool|stools|motions)\\b',
      '\\b(raktam|raktham|blood)\\s+(vastundi|vastondi|karutundi|kaarutundi)\\b',
      '\\bcough\\w*\\b[^.?!]{0,40}(?<!\\b(?:no|without|any) )\\bblood\\b(?!\\s*(pressure|sugar|test|report|group|bp))|\\b(blood|bloody)\\b(?!\\s*(pressure|sugar|test|report|group))[^.?!]{0,20}\\b(when|while|with|in)\\s+(i\\s+|he\\s+|she\\s+|my\\s+|the\\s+)?(cough\\w*|phlegm|sputum|spit)\\b',
      'రక్తం\\s*(వస్తోంది|వస్తుంది|కారుతోంది|కారుతుంది)|బ్లీడింగ్\\s*(అవుతోంది|అవుతుంది|అవుతూ|వస్తోంది|వస్తుంది)',
    ]),
    minor: /\b(gums?|periods?|menstrua\w*|pimple|scratch|stopped bleeding|small cut|minor cut|tiny cut|little cut|paper cut|shaving|tooth|teeth|brushing|lips?|pedav\w*)\b|పెదవు|నెలసరి|పీరియడ్|బహిష్టు/,
    minorLevel: 'none',
  },
  {
    id: 'fever_high',
    level: 'amber',
    reason: ['high fever', 'ఎక్కువ జ్వరం'],
    patterns: g([
      '\\b(very\\s+high|high|severe|bad|burning)\\s+(fever|temperature)\\b',
      "\\bfever\\b[^.?!,]{0,15}\\b(very high|too high|not (coming down|going down|reducing)|won'?t (go|come) down|for (3|4|5|6|7|three|four|five|six|seven|a week|many) days|(since|from) (3|4|5|three|four|five|a week|many) days)\\b",
      '\\b(jwaram|jvaram|fever)\\s+(\\w+\\s+)?(chala|chaala|ekkuva|baaga|bagaa|vipareet\\w*|high)\\b|\\b(chala|chaala|ekkuva|baaga|vipareetamaina|high)\\s+(jwaram|jvaram|fever)\\b|\\b(jwaram|fever)\\s+(taggatledu|taggadam ledu)\\b',
      'జ్వరం\\S*\\s*(\\S+\\s+)?(చాలా|ఎక్కువ|విపరీతం|తీవ్ర|తగ్గడం లేదు|తగ్గట్లేదు)|(చాలా|ఎక్కువ|విపరీతమైన|తీవ్రమైన|హై)\\s*(జ్వరం|ఫీవర్)',
    ]),
  },
  {
    id: 'dizzy',
    level: 'amber',
    reason: ['dizziness', 'కళ్ళు తిరుగుతున్నాయి'],
    minor: /\bwhen\s+i\s+(get up|stand up|stand|get out of bed)\b(?!.*\b(faint\w*|fell|fall)\b)|లేచినప్పుడు|నిలబడినప్పుడు/,
    patterns: g([
      '\\b(dizzy|dizziness|giddy|giddiness|light[- ]?headed|vertigo)\\b|\\b(room|head|everything)\\s+is\\s+spinning\\b',
      "\\bfeel\\w*\\s+(faint|like fainting|like i'?ll faint|like passing out)\\b|\\b(about|going)\\s+to\\s+faint\\b",
      '\\b(kallu|kaallu|kalu)\\s+(tirugutunnayi|thirugutunnayi|tirugutunnay|tirugutundi|thirugutundi|tiruguthunnayi)\\b|\\b(tala|thala)\\s+(tirugutundi|thirugutundi|tiruguthundi)\\b',
      '(కళ్ళు|కళ్లు)\\s*తిరుగు|(?<![\\u0C00-\\u0C7F])తల\\s*తిరుగు',
    ]),
  },
  {
    id: 'vomiting',
    level: 'amber',
    reason: ['repeated vomiting or loose motions', 'వాంతులు లేదా విరేచనాలు ఆగడం లేదు'],
    patterns: g([
      "\\b(vomit\\w*|throwing up|throw up|threw up)\\b[^.?!,]{0,25}\\b(repeatedly|again and again|continuously|non[- ]?stop|nonstop|many times|several times|\\d+ times|five times|six times|(since|from) (morning|yesterday|last night|night)|all (day|night|morning)|whole day|won'?t stop|not stopping)\\b",
      "\\b(keep|keeps|kept|keeping)\\s+(vomiting|throwing up)\\b|\\b(can'?t|cannot|unable to)\\s+keep\\s+(anything|water|food|fluids|liquids)\\s+down\\b|\\bvomited\\s+(\\d+|many|several|five|six|seven|eight|ten)\\s+times\\b",
      '\\b(loose motions|diarrh?o?ea|diarrhea)\\b[^.?!,]{0,20}\\b(many times|\\d+ times|since|repeatedly|non[- ]?stop|a lot|severe)\\b',
      '\\b(vaanthulu|vanthulu|vamthulu|vaantulu)\\b|\\b(vaanthi|vanthi)\\s+(\\w+\\s+)?(aagatledu|agatledu|aagadam ledu|chala sarlu|malli malli|ekkuva)\\b|\\b(virechanalu|motions)\\s+(\\w+\\s+)?(chala|ekkuva|aagatledu)\\b',
      'వాంతులు|వాంతి\\S*\\s*(\\S+\\s+)?(ఆగడం లేదు|ఆగట్లేదు|మళ్ళీ మళ్ళీ|చాలా సార్లు|ఎక్కువ)|విరేచనాలు\\s*(\\S+\\s+)?(చాలా|ఎక్కువ|ఆగడం లేదు)',
    ]),
  },
  {
    id: 'severe_pain',
    level: 'amber',
    reason: ['severe pain', 'తీవ్రమైన నొప్పి'],
    patterns: g([
      '\\b(severe|unbearable|terrible|excruciating|worst|intense|extreme|very bad|horrible)\\s+(\\w+\\s+)?(pain|ache|headache|stomach ?ache|abdominal pain|cramps)\\b',
      "\\bpain\\b[^.?!,]{0,15}\\b(is\\s+)?(unbearable|severe|excruciating|too much|very bad|intolerable)\\b|\\b(can'?t|cannot)\\s+(bear|stand|tolerate)\\s+(the|this)\\s+pain\\b",
      '\\b(chala|chaala|bhayankaram\\w*|vipareet\\w*|tattukoleni|bharinchaleni|ekkuva|baaga)\\s+(\\w+\\s+)?(noppi|nopi|neppi)\\w*|\\b(noppi|nopi|neppi)\\w*\\s+(\\w+\\s+)?(tattukolekapo\\w*|bharinchalekapo\\w*|tattukoleka\\w*|bharinchaleka\\w*|bharinchalenu|tattukolenu)\\b',
      '(చాలా|విపరీతమైన|విపరీతంగా|భయంకరమైన|ఎక్కువ|తీవ్రమైన|భరించలేని|తట్టుకోలేని)\\s*(\\S+\\s+)?(నొప్పి|నెప్పి)|(నొప్పి|నెప్పి)\\S*\\s*(\\S+\\s+)?(భరించలేక|తట్టుకోలేక|భరించలేను|తట్టుకోలేను)',
    ]),
    minor: /\b(mild|slight|little|small)\b/,
    minorLevel: 'none',
    escalate: /\b(thunder\w*|worst (head\s?ache |pain )?(of|in) my life)\b|\b(hard|rigid|stiff)\s+(like|as)\s+(a\s+)?(board|stone|rock|wood)\b|\b(stomach|belly|abdomen|kadupu)\s+(is\s+|has\s+become\s+)?(\w+\s+)?(hard|rigid|gattiga)\b/,
  },
  {
    id: 'palpitations',
    level: 'amber',
    reason: ['fast or uneven heartbeat', 'గుండె దడ'],
    patterns: g([
      '\\b(palpitation\\w*|irregular\\s+heart\\s?beat)\\b|\\bheart\\s+(is\\s+)?(racing|pounding|beating (very |too )?fast|fluttering)\\b',
      '\\b(gunde|gundelu)\\s+(dadaga|dada dada|veganga|vegamga|fast ga)\\b',
      'గుండె\\s*(దడ|వేగంగా కొట్టుకు)',
    ]),
    // after a run or before the exam results, and quiet again: a healthy heart
    minor: /^(?=.*(?:\b(?:running|ran|jogging|climbing|exams?|results?|interview|parigeth?i\w*|pariget\w*)\b|పరిగె|రిజల్ట్|పరీక్ష|ఇంటర్వ్యూ))(?=.*(?:\b(?:normal|fine|settled|taggipo\w*|taggind\w*)\b|తగ్గి|నార్మల్|క్లాస్|పాస్))/,
    minorLevel: 'none',
  },
  {
    id: 'chest_burn',
    level: 'amber',
    reason: ['chest discomfort', 'ఛాతీలో మంట'],
    patterns: g(['\\bchest\\b[^.?!,]{0,20}\\b(burning|burn)\\b|\\bburning\\s+(in|on)\\s+(my|the)\\s+chest\\b', '\\b(chest|gunde|chaa?th?i)\\s*(lo\\s+)?(manta|mantaga)\\b', '(ఛాతీ|ఛాతి|గుండె)\\S*\\s*(\\S+\\s+)?మంట']),
  },
  {
    id: 'swelling',
    level: 'amber',
    timeless: true, // "vaachipoyindi" (has swollen up) is not "has gone"
    reason: ['swelling or an allergic reaction', 'వాపు లేదా అలర్జీ'],
    patterns: g([
      '\\ballergic\\s+reaction\\b|\\b(face|eyes|eyelids)\\b[^.?!,]{0,25}\\b(swell\\w*|swollen|puff\\w* up)\\b|\\b(swollen|swelling (of|on|in) (my|the|his|her))\\s+face\\b|\\bhives\\b[^.?!]{0,20}\\b(all over|everywhere|whole body)\\b',
      '\\b(mokham|mukham|moham|kanureppalu)\\s+(\\w+\\s+){0,2}?(vachindi|vaach\\w*|ubb\\w*|vaapu|vapu)\\b',
      '(ముఖం|మొహం|కనురెప్పలు)\\S*\\s*(\\S+\\s+){0,2}?(వాచ|వాపు|ఉబ్బ)',
    ]),
    minor: /\b(cry\w*|cried|wept|weeping|every morning|wake up|waking|woke up|sleep\w*|last year|went down|gone down)\b|ఏడ్చ|ఏడిచ|ఏడుపు|నిద్ర|లేచ/,
    minorLevel: 'none',
    // at once, or after food, a medicine or a sting: the start of a severe allergy
    escalate: new RegExp(`${SUDDEN}|\\b(rapidly|quickly|within minutes|in minutes)\\b|\\bafter\\b[^.?!]{0,25}\\b(eat\\w*|ate|food|taking|took|tablet|medicine|antibiotic|injection|vaccine|prawns?|fish|egg|peanuts?|nuts|sting|stung|bee|wasp)\\b|\\b(breath\\w*|throat|tongue|lips?|aayasam|oopiri)\\b|\\b(tablet|mandu|injection|ro[yi]+alu|chepa\\w*|guddu)\\s+(\\w+\\s+)?(vesuku\\w*|teesuku\\w*|tin\\w*|thin\\w*|tarva\\w*)|(టాబ్లెట్|మందు|ఇంజెక్షన్)\\S*\\s*(\\S+\\s+)?(వేసు|తీసు|వేసిన|తర్వాత)|తిన్నాక|తిన్న తర్వాత|తినగానే|తేనెటీగ|కందిరీగ|కుట్టి|ఊపిరి|ఆయాసం|గొంతు|నాలుక|పెదవ`),
  },
  {
    id: 'animal_bite',
    level: 'amber',
    reason: ['animal bite', 'జంతువు కాటు'],
    patterns: g([
      '\\b(dog|puppy|cat|kitten|monkey|rat|mouse|bat|squirrel|fox|jackal|wolf|mongoose|bear|pig|boar|animal)\\b[^.?!,]{0,20}\\b(bit|bitten|bite|bites|clawed|scratched|scratch(es)?(?!\\s+(the|on the|at the)\\b))\\b|\\b(bitten|scratched|clawed)\\s+by\\s+(an?|the|my|our)\\s+(\\w+\\s+){0,2}?(dog|puppy|cat|kitten|monkey|rat|mouse|bat|squirrel|fox|jackal|wolf|mongoose|bear|pig|animal)\\b',
      '\\b(kuk+a|pil+i|kothi|koti|elaka|eluka|yelaka|yeluka|gabb?ilam|uduta|udutha|nakka|pandi|mungisa)\\s+(\\w+\\s+){0,2}?(kari?ch\\w*|kattindi|kaat(?!uka)\\w*|geeri\\w*|geesi\\w*|geeki\\w*|gee?ka\\w*|rakk\\w*|bariki\\w*|gokki\\w*|korik\\w*|koruk\\w*)\\b',
      '(కుక్క|పిల్లి|కోతి|ఎలుక|గబ్బిలం|ఉడుత|నక్క|పంది|ముంగిస|ఎలుగుబంటి)\\S*\\s*(\\S+\\s+){0,2}?(కరిచ|కరిసి|కాటు|గీరి|గీసి|గీకి|రక్కి|బరికి|గోక్కి|కొరిక|కొరుక)',
      // a bat that touched somebody, a lick on a wound: the same washing and the same vaccine (WHO)
      '\\bbat\\b[^.?!]{0,15}\\b(touched|flew into|flew in to|fell on|landed on|licked)\\s+(me|my|him|his|her|us|the (baby|child))\\b|గబ్బిలం\\S*\\s*(\\S+\\s+)?(తగిల|తాకి|మీద పడ)|\\bgabb?ilam\\s+(\\w+\\s+)?(tagil\\w*|thagil\\w*|taaki\\w*)',
      '\\b(dog|puppy|cat|monkey|bat)\\b[^.?!,]{0,12}\\blick\\w*\\b[^.?!]{0,20}\\b(wound|cut|sore|scratch|broken|eyes?|mouth|lips)\\b|(కుక్క|పిల్లి|కోతి)\\S*[^.?!]{0,20}(గాయం|పుండు|కంట్లో|నోట్లో)\\S*\\s*(\\S+\\s+)?నాకి|\\b(kukka|pilli|kothi)\\w*\\s+[^.?!]{0,20}\\b(ga+y?am|pundu|kantlo|notlo)\\w*\\s+(\\w+\\s+)?naaki\\w*',
    ]),
  },
  {
    id: 'burn',
    level: 'amber',
    reason: ['a burn', 'కాలిన గాయం'],
    patterns: g([
      '\\b(hot|boiling)\\s+(oil|water|tea|coffee|milk|curry|rice|dal|sambar|steam)\\b[^.?!]{0,40}\\b(fell|fallen|spill\\w*|spilt|pour\\w*|splash\\w*)\\b',
      '(?<!(heart|sun|eyes?|feet|foot|soles?|stomach|skin|palms?|throat|tongue|mouth|lips?|nose|urine|pee|it) )\\bburns?\\b(?!\\s+(when|while|after|during|every|at night|by evening|like|a lot|so much)\\b)(?!\\s+((the|my|our|a|whole|entire|full|all)\\s+){0,3}(\\w+\\s+of\\s+)?(rice|food|toast|roti|chapati|dosa|milk|dal|calories|fat|bread|pan|vessel|curry|sambar|pot|kadai|cooker|pulihora|biryani|upma|pongal|tea|coffee|cake|chicken|egg|omelette|oil|vegetables?))|(?<!(heart|sun) )\\bburn(ed|t)\\b(?!\\s+((the|my|our|a|whole|entire|full|all)\\s+){0,3}(\\w+\\s+of\\s+)?(rice|food|toast|roti|chapati|dosa|milk|dal|calories|fat|bread|pan|vessel|curry|sambar|pot|kadai|cooker|pulihora|biryani|upma|pongal|tea|coffee|cake|chicken|egg|omelette|oil|vegetables?))|\\bscald\\w*',
      '\\b(kaalipoyindi|kalipoyindi|kaalindi)\\b',
      'కాలిపోయింది|కాలింది|కాలాయి|కాలిపోయాయి',
    ]),
    minor: /\b(small|minor|tiny|little|slight|finger|fingertip|rice|food|toast|roti|chapati|dosa|milk|dal|calories|cooking)\b/,
    minorLevel: 'none',
  },
  {
    id: 'fell',
    level: 'amber',
    reason: ['a fall', 'కింద పడ్డారు'],
    minor: /\b(he|she|they)\s+(is|are|was)\s+(\w+\s+)?(playing|running around|laughing)\b|\bwhile playing\b|\b(?:phone|mobile|laptop|jar|box|glass|cup|plate|bottle|remote|specs|spectacles|watch|purse|coconut|kobbari ?kaa?ya) (?:(?:has|just|also|kinda|accidentally) )*(?:fell|slipped|padipo\w*|padind\w*|jaari\w*)|(?:shares?|stocks?|sensex|nifty) (?:\w+ ){0,2}?fell|(?:షేర్లు|షేర్|మార్కెట్|ధరలు|రేట్లు|ఫోన్|గ్లాసు|ప్లేటు|కొబ్బరికాయ|రిమోట్|బాటిల్|కళ్ళద్దాలు) (?:కింద |జారి )*(?:పడిపో|పడింది)/,
    patterns: g([
      '(?<!\\b(bp|sugar|pressure|level|price|prices|rate|market|teeth|tooth|hair|night|rain) )\\b(fell|fell down|had a fall|slipped and fell|tripped and fell|have fallen|has fallen)\\b(?!\\s+(asleep|in love|for|apart|behind|short|ill|sick|off the))',
      '\\b(padipoyanu|padipoyindi|padipoyadu|padipoyaru|kinda paddanu|kindapaddanu|jaaripaddanu|jaaripadindi|jaari paddanu)\\b',
      '(పడిపోయా|పడిపోయింది|పడిపోయారు|పడిపోయాడు|జారి పడ్డ|కింద పడ్డ)',
    ]),
  },
  {
    id: 'extra_dose',
    level: 'amber',
    reason: ['extra or wrong dose', 'మందు ఎక్కువ లేదా తప్పుగా వేసుకున్నారు'],
    patterns: g([
      '\\b(took|taken|had|swallowed)\\b[^.?!]{0,30}\\b(twice|two times|double|extra dose|two doses|2 doses|by mistake|wrong (tablet|medicine|pill|dose))\\b(?![^.?!]{0,20}\\b(as (prescribed|told|advised)|like the doctor said|a day|daily|every day))',
      '\\b(double|extra)\\s+dose\\b|\\bwrong\\s+(medicine|tablet|pill|insulin)\\b|\\bby\\s+mistake\\b[^.?!]{0,20}\\b(tablet|medicine|pill|dose|insulin)\\b',
      '\\b(rendu saa?rlu|2 saa?rlu|rendusarlu|double)\\s+(\\w+\\s+)?(vesukunna\\w*|veskunna\\w*)\\b',
      '(?:రెండు|2) సార్లు\\s*(\\S+\\s+)?వేసుకున్నా|పొరపాటున\\s*(\\S+\\s+){0,2}?వేసుకున్నా',
      `\\b${FORGOT_IT}\\b[^.?!]{0,70}?\\b(?:${TOOK_AGAIN})`,
      `\\b(?:took|taken|swallowed)\\b(?:(?!${TWO_TIMES})[^.?!]){0,40}?\\b(?:and|then|but)\\s+(?:i\\s+|then\\s+)*(?:${TOOK_AGAIN})(?!\\s+(?:at|in|on|after|before|today|tonight|this|next)\\b)`,
      '(?<!కోవడం\\s|కోడం\\s|కోవటం\\s)(మర్చిపోయి|మరిచిపోయి|మరచిపోయి|గుర్తు\\s*(లేక|రాక))[^.?!]{0,30}?(మళ్ళీ|మళ్లీ|మరోసారి|ఇంకోసారి|ఇంకొకసారి)\\s*(\\S+\\s+){0,2}?(వే|తీ)(సు|స్)కు(న్నా|ంది)',
      '(?<!kovadam\\s|kodam\\s)\\b(marchi\\s?poyi|gurth?u\\s+(leka|lekunda|raaka|raka))\\b[^.?!]{0,30}?\\b(malli|malla|inko\\s?sari|maro\\s?sari)\\s+(\\w+\\s+){0,2}?(ve|tee|ti)su?ku(nna|ndi)',
    ]),
  },
  {
    // Balu, 11 Dec 2026: "helpline numbers first", not the emergency screen. Wanting to die is the first rule above, and RED.
    id: 'dying',
    level: 'amber',
    reason: ['feeling like dying', 'చనిపోయేలా అనిపించడం'],
    timeless: true,
    patterns: g([
      `\\b(feel|feels|feeling|felt)\\s+(\\w+\\s+){0,3}?(like|as if|as though)\\s+(to\\s+)?(dying|dieing|die|death)\\b${NOT_MEANT}`,
      `\\b(feel|feels|feeling|felt)\\s+((like|as if|as though|that)\\s+)?(i|he|she)\\s+(will|would|might|may|could|can)\\s+(just\\s+)?die\\b${NOT_MEANT}`,
      `\\bi\\s?('?m|am|was)\\s+(\\w+\\s+)?(dying|dieing)\\b(?!\\s+(to|for)\\b)${NOT_MEANT}`,
      `(?<!(?:నవ్వ|ఆకలి)\\S*\\s)(చచ్చి|చని|సచ్చి)పో(యే(లా|ట్టు|టట్టు)|తున్న(ట్టు|ట్లు)|తున్నాను)|చచ్చేలా\\s*ఉ|ప్రాణం\\s*(\\S+\\s+)?పో(యే(లా|ట్టు|టట్టు)|తున్న(ట్టు|ట్లు))|చావు\\s*(వస్తున్న(ట్టు|ట్లు)|వచ్చేలా)`,
      '\\b(chacchi|chachi|sacchi|sachi|chani|sani)\\s?poye(la|laa|ttu|tattu)\\w*|\\bpra+nam\\s+(\\w+\\s+)?po(yela|yettu|yetattu|th?unn?a?t)\\w*',
    ]),
  },
  ...SIGNS.map((s) => ({ ...s, sign: s })),
]

// ---------------------------------------------------------------- requests for help (English, romanized, Telugu)

const HELP_TASK =
  /^(with|to|in|on|for|about|add|set|book|find|remember|understand|know|read|log|record|make|change|cancel|move|plan|write|choose|pick|check|figure|learn|use|open|call|reach|schedule|track|manage|fill|order|buy|get my|get the|take my|search|look|translate|explain|calculate|count|note|update|edit|remove|delete|send|share|create|start|stop|organi[sz]e|prepare|arrange|sort|go|see|hear|listen|talk|speak|sleep|relax|calm|(take|click|snap|capture) (a |an |the |my |this |that )?([a-z]+ ){0,2}(photo|picture|pic|selfie|screenshot|snap|scan|image)s?)\b/
// "help booking a slot", "help reading my report": the -ing form of an everyday task. Not "breathing", "standing" or "getting up".
const HELP_TASK_ING =
  /^re-?(order|fill|book|schedule|set|new)\w*\b|^(reading|booking|setting|finding|remembering|understanding|logging|recording|making|changing|cancell?ing|planning|writing|choosing|picking|checking|figuring|learning|using|opening|calling|reaching|scheduling|tracking|managing|filling|ordering|buying|getting (my|the|a|an)\b|taking my|(taking|clicking|snapping|capturing) (a |an |the |my |this |that )?([a-z]+ ){0,2}(photo|picture|pic|selfie|screenshot|snap|scan|image)s?|photographing|searching|looking|translating|explaining|calculating|counting|noting|updating|editing|removing|deleting|sending|sharing|creating|organi[sz]ing|preparing|arranging|sorting|adding|typing|downloading|installing|paying|renewing|printing|scanning|uploading|entering|registering|signing|connecting|comparing|deciding|cooking|studying)\b|^(add|type|download|install|pay|renew|print|scan|upload|enter|register|sign|connect|compare|decide|cook|study)\b/
// A danger word after the help keeps it red: "help me call an ambulance", "help me book a doctor, he fell".
const URGENT_TASK =
  /\b(ambulance|112|108|emergency|police|fire|cpr|bleed\w*|fell|fallen|fall down|faint\w*|collaps\w*|unconscious|breath\w*|chest (pain|hurt\w*|tight\w*|pressure|heavy)|fits|seizure|poison\w*|burn(t|ed|ing)?|accident|chok\w*|stroke|heart attack|dying|die|suicid\w*|kill\w*|not waking|not responding|drown\w*|snake|kerosene|pesticide|overdose|raktham|oopiri|swasa|spruha|murcha|visham|padipo\w*|padda\w*|kaalip\w*|paamu|chachipo\w*)\b|చచ్చిపో|రక్తం|ఊపిరి|శ్వాస|స్పృహ|మూర్ఛ|ఫిట్స్|విషం|పడిపో|పడ్డ|కాలిపో|మంట|యాక్సిడెంట్|పాము|కిరోసిన్|పురుగు మందు|ఛాతీ (నొప్పి|బరువు|పట్టేస)|గుండె (నొప్పి|పట్టేస)|అంబులెన్స్|ఎమర్జెన్సీ|పోలీస్/
// "హెల్ప్ కావాలి, రిపోర్ట్ చదవాలి": help, then an everyday task in the same breath.
const TE_TASK_AFTER =
  /^[\s,.]*(\S+\s+){0,6}?(చదవ|చదివి|బుక్|సెట్|రాయ|రాసి|వెతక|అర్థం|ఆర్డర్|నింప|ఫిల్|యాప్|రిమైండర్|అపాయింట్\S*మెంట్|రిపోర్ట్|ప్రిస్క్రిప్షన్|ఫామ్|ఫారం|భోజన|ఆహార|డైట్|ఏమి తింటే|ఏం తినాలి|ట్రాక్|క్లినిక్|ఫోన్ చేసి|అడగ|chadav|chadiv|book|set|raay|rasi|vetak|ardham|order|nimp|fill|app|reminder|appointment|report|prescription|form|bhojan|diet|food|emi tinte|em tinali|track|clinic|phone chesi|call chesi|adag)/
const HELP_NOT =
  /\b(no|don'?t|do not|didn'?t|never)\s+(need\s+)?(any\s+)?help\b|\bthank(s| you)\s+(\w+\s+)?for\s+(\w+\s+)?help\b|\bhelp\s+(line|lines|desk|screen|page|section|menu|center|centre|button|number|option|topics?)\b|\bself[- ]help\b|\bhelp\s+yourself\b/g
const TE_TASK_BEFORE = /(daniki|taniki|adaniki|aniki|lo|tho|gurinchi|vishayam lo)\s*$|(డానికి|టానికి|దానికి|లో|తో|గురించి)\s*$/

const SAVE_ME = new RegExp(
  [
    '\\b(kapadandi|kaapaadandi|kapaadandi|kaapadandi|kapadu|kaapadu|rakshinchandi|rakshinchu)\\b|కాపాడండి|కాపాడు(?!క)|రక్షించండి|రక్షించు',
    '\\b(save|rescue)\\s+(me|us|him|her|my\\s+(father|mother|husband|wife|son|daughter|child|baby))\\b(?!\\s+(a|some|the|time|money|seat|place|spot|data|file|number|contact|this|it|from\\s+(the\\s+)?(trouble|hassle|boredom)))',
    '\\b(evarainaa|evaraina|evarina)\\s+(randi|raandi|ravali)\\b|ఎవరైనా\\s*(రండి|రావాలి)|\\bcall\\s+for\\s+help\\b|\\bget\\s+(me\\s+)?help\\b',
  ].join('|'),
)
const TE_HELP =
  /\b(sahayam|saayam|sayam|sahaayam|help)\s+(cheyyandi|cheyandi|cheyyi|cheyi|chey|kavali|kaavali|kaavaali|cheyara|cheyyara|chestara|chestava|chesthava|chestaava|chestaru|chestharu|cheyagalava|cheyyagalava)\b|(సహాయం|సాయం|హెల్ప్)\s*(చేయండి|చెయ్యండి|చేయి|చెయ్యి|చేస్తారా|కావాలి|చేయరా|చెయ్యరా|చేయ్యండి)/
const HELP_WORD = /\bhelp(me)?\b/g
const POLITE_ASK =/\b(can|could|will|would)\s+you\s+$|\bhow\s+(can|do|will|could)\s+(you|i)\s+$|\bwhat\s+can\s+you\s+$/

/** "Help me", "Sara help me", "save me", "help cheyyandi", "సహాయం చేయండి". Not "help me add an appointment" or "can you help me?". */
function helpRequest(t: string): string | null {
  const s = t.replace(HELP_NOT, ' ')
  const save = SAVE_ME.exec(s)
  if (save) return save[0]
  for (const m of matchesOf(s, HELP_WORD)) {
    const i = m.index
    const before = s.slice(0, i)
    const after = s.slice(i + m[0].length).trim()
    if (/^(cheyyandi|cheyandi|cheyyi|cheyi|chey|kavali|kaavali|kaavaali|cheyara|cheyyara|chestara|chestava|chesthava|chestaava|chestaru|chestharu|cheyagalava|cheyyagalava)\b/.test(after)) continue // romanized Telugu, below
    const rest = after
      .replace(/^(me|us|him|her|them|my\s+\w+)\b\s*/, '')
      .replace(/^((please|sara|now|quickly|fast|urgently|immediately)\b[\s,]*)+/, '')
      .trim()
    if ((HELP_TASK.test(rest) || HELP_TASK_ING.test(rest)) && !URGENT_TASK.test(after)) continue // "help me add an appointment", "help reading my report"
    if (POLITE_ASK.test(before) && !/\b(i|i'm|he|she|my)\b/.test(rest)) continue // "can you help me?": Sara asks what they need
    if (/\b(a|big|great|good|real|such a|much|more|little|any|some|of)\s+$/.test(before)) continue // "you were a big help"
    if (/\b(can|could|will|would|does|do|did|may|might)\s+(the |this |that |my |some |a |any )?(food|foods|diet|exercise|yoga|walking|it|this|that|these|those|medicines?|tablets?|water|honey|milk|fruits?|juice|vitamins?|massage|oil|sleep|rest|home remed\w+|losing weight)\s+(really |also |still )?$/.test(before)) continue // "can food help?"
    return after ? `help ${after.split(/\s+/).slice(0, 2).join(' ')}` : 'help'
  }
  const te = TE_HELP.exec(s)
  if (te && !TE_TASK_BEFORE.test(s.slice(0, te.index)) && !(TE_TASK_AFTER.test(s.slice(te.index + te[0].length)) && !URGENT_TASK.test(s))) return te[0]
  return null
}

const PERIOD = /\b(periods?|menstrua\w*|menses|monthly date|my date|muttu|this month|every month|each month|ee nela)\b|నెలసరి|పీరియడ్|బహిష్టు|ముట్టు/
/** "Every month before my period my chest hurts": sore breasts. A doctor today, no 112, unless it comes with anything of a heart attack. */
const BEFORE_PERIOD = /\b(before|prior to)\s+(my\s+|the\s+|every\s+|each\s+)?(periods?|date|menses)\b|\b(periods?|date|nelasari|muttu)\s+(ki\s+|ku\s+)?(\w+\s+){0,2}?(mundu|mundhu|before)\b|(నెలసరి|పీరియడ్|ముట్టు|బహిష్టు|రుతుక్రమ)\S*\s*(\S+\s+){0,2}?ముందు/
const HEART = /\b(sweat\w*|chemat\w*|arm|hand|cheyyi|cheyi|jaw|davada|breath\w*|aayasam|ayasam|oopiri|ippudu|now|sudden\w*|faint\w*|giddy|dizz\w*)\b|చెమట|చెయ్యి|చేయి|భుజం|దవడ|ఆయాసం|ఊపిరి|ఇప్పుడు|ఉన్నట్టుండి|కళ్ళు తిరుగు/
/** Sore after the gym: most often the muscle. Still a doctor today, because nobody can tell from outside. */
const AFTER_GYM = /\bafter\s+(my\s+|the\s+|a\s+)?(\w+\s+)?(gym|workout|push[- ]?ups|bench press|chest (day|press|workout|exercises?)|weights?|weight lifting)\b|\b(did|done|doing)\s+(\d+\s+|\w+\s+)?(push[- ]?ups|bench press|chest (day|press|workout|exercises?)|weight lifting)\b|(జిమ్|వ్యాయామం) (అయ్యాక|చేశాక|చేసాక|తర్వాత|చేసిన తర్వాత)|\b(gym|workout) (chesaka|chesina tarvata|tarvata|ayyaka|ayyina tarvata)\b/
/** The muscles themselves, after training, and nothing that points to the heart: the answer names the signs of the heart. */
const SORE_MUSCLE = /\b(muscles?|kandar\w*)\b|కండర/
const FLOODING = /\b(won'?t stop|not stop\w*|does not stop|doesn'?t stop|non[- ]?stop|a+ga\w* ?le\w*|a+gakunda|every (half )?(an )?hour|each hour|one hour|faint\w*|dizz\w*|giddy|pregnan\w*|kallu tirug\w*|can'?t stand|very weak)\b|ఆగ|తిరుగుతున్నా|కళ్ళు తిరుగు|గంటకొక|గంటకో|గర్భ/

/** Builds the patterns, one per step (the engine does it at their first two uses, for English and Telugu letters apart), so that the first sentence does not wait. */
export function* readyEmergency(): Generator<void> {
  for (const rule of RULES) {
    for (const re of rule.patterns) {
      for (const t of ['a a', 'అ అ', 'a a', 'అ అ']) matchesOf(t, re)
      yield
    }
  }
}

// ---------------------------------------------------------------- clauses and tense

const CLAUSE_BREAK = new RegExp(
  [
    '[.!?;,।|]+',
    '\\s(?:and|but|however|though|although|yet|then|because|so|also|plus|kani|kaani|aithe|kaabatti|mariyu)(?=\\s)',
    '(?=\\b(?:now|right now|ippudu|ippude)\\b)',
    `(?=(?:ఇప్పుడు|ఇప్పుడే|కానీ|కాని|మరియు)(?![${TE}]))`,
    "(?=\\b(?:i'm|im|i am|he's|she's|it's|they're|we're|he is|she is|it is|they are|we are|i have|i can't|i cannot|he can't|she can't|he has|she has|i feel|i keep|he keeps|she keeps)\\b)",
    "(?=\\b(?:my|his|her|their|our)\\s+[a-z]+\\s+(?:is|are|has|have|keeps|can't|cannot|won't|isn't|feels|looks)\\b)",
  ].join('|'),
  'g',
)

interface Clause {
  start: number
  end: number
}

function clausesOf(t: string): Clause[] {
  const out: Clause[] = []
  let start = 0
  for (const m of matchesOf(t, CLAUSE_BREAK)) {
    const i = m.index
    if (i > start && t.slice(start, i).trim()) out.push({ start, end: i }) // "and my eyes are" breaks twice: nothing stands between
    start = Math.max(start, i + m[0].length)
  }
  if (start < t.length) out.push({ start, end: t.length })
  return out.length ? out : [{ start: 0, end: t.length }]
}

type When = 'now' | 'recent' | 'remote' | 'resolved' | 'skip'

function clauseIndex(cl: Clause[], i: number): number {
  for (let k = 0; k < cl.length; k++) if (i < cl[k].end) return k
  return cl.length - 1
}

/** For a pattern over the whole text. "I gave birth last week" and "bitten yesterday" are not old; "as a child" and "two years ago" are. */
const OLD = /\b(years?|yrs?|months?) (ago|back|before)\b|\blong (?:ago|back)\b|\blast year\b|\bas an? (child|kid|baby|boy|girl|teenager)\b|\bused to\b|\bchildhood\b|\bhistory of\b|\bin (19|20)\d\d\b|([ఏే]ళ్[ళల]|సంవత్సరాల|నెలల|ఏడాది)\s*క్రితం|పోయిన (సంవత్సరం|ఏడాది)|గతంలో|చిన్నప్పుడు|\b(samvatsarala|\w*ella|nelala) (kritam|kritham|krit?am)\b|\bchinnappudu\b/
const WHAT_IF = /^(?:\S+ ){0,2}if\b|\bwhat (?:if|happens|to do (?:if|when))\b|\bin case\b|\bsuppose\b|ఒకవేళ|\bokavela\b|(?:స్తే|ంటే|యితే|గితే|రిస్తే) (?:ఏం|ఏమి|ఎలా)|\b\w+(?:ste|sthe|nte|nthe|ite|ithe) (?:em|emi|ela)\b/
/** "What are my allergies?": a question about what is saved, no complaint. */
export const MY_ALLERGIES = new RegExp([
  String.raw`^(?:sara[\s.,!]+)?(?:(?:please|can you|could you|do you know)\s+)*(?:(?:list|tell me|show(?: me)?|read(?: out)?|what are|which are)\s+(?:all\s+)?(?:of\s+)?my allerg(?:y|ies)|(?:what|which (?:medicines?|foods?|things?)) am i allergic to|am i allergic to(?:\s+\S+){1,4}|(?:do i have|have i got) (?:any|an) (?:\w+ )?allerg(?:y|ies))[\s.,!?]*$`,
  String.raw`^(?:నా|naa?)\s+(?:అలర్జీ|అలెర్జీ|allerg)\S*\s+(?:ఏంటి|ఏమిటి|ఏవి|చెప్పు|చెప్పండి|enti|emiti|evi|cheppu|cheppandi)[\s.,!?]*$`,
  String.raw`^(?:నాకు|naa?ku)\s+(?:ఏ|ఏం|ఏమి|ఏమైనా|e|em|emi|emaina)\s+(?:అలర్జీ|అలెర్జీ|allerg)\S*\s+(?:ఉంది|ఉందా|ఉన్నాయి|ఉన్నాయా|undi|unda|unnayi|unnaya)[\s.,!?]*$`,
].join('|'))
/** May this sentence count together with what is said next? Not a question about a thing in general, a "what if", a film or an old story,
 *  nor one that only says what is not there: "I took my tablet" … "no chest pain or breathing problems" … "what are my allergies" made an alarm. */
export const aboutNow = (text: string): boolean => {
  const t = normalize(text)
  return !isGeneral(t) && !WHAT_IF.test(t) && !NOT_REAL.test(t) && !OLD.test(t) && !onlyNo(t) && !MY_ALLERGIES.test(t)
}
function judgeWhole(t: string): When {
  if (NOT_REAL.test(t) || WHAT_IF.test(t)) return 'skip'
  if (OLD.test(t) && !/\b(now|today|sudden\w*|since (morning|yesterday|last night))\b|ఇప్పుడు|ఈరోజు|ఇవాళ/.test(t)) return 'remote'
  return RESOLVED.test(t) && !CONTINUES.test(t) ? 'resolved' : 'now'
}

function judge(t: string, cl: Clause[], start: number, end: number, rule: Rule): When {
  if (rule.sign) return judgeWhole(t)
  const a = clauseIndex(cl, start)
  const b = clauseIndex(cl, Math.max(start, end - 1))
  const cStart = cl[a].start
  const cEnd = cl[b].end
  const prefix = t.slice(cStart, start)
  const matchText = t.slice(start, end)
  const ctx = t.slice(cStart, cEnd)
  const ctxNoMatch = prefix + ' ' + t.slice(end, cEnd)
  const after = t.slice(end, Math.min(t.length, end + 30))

  if (NEG_BEFORE.test(prefix.slice(-60)) || NEG_AFTER.test(after)) return 'skip'
  if (rule.objectCheck && OBJECT_BEFORE.test(prefix.slice(-50))) return 'skip'
  if (NOT_REAL.test(ctx)) return 'skip'
  if (rule.timeless) return 'now'
  if (HYPOTHETICAL.test(prefix) || COND_AFTER.test(after)) return 'skip'
  if ((INFO_BEFORE.test(prefix) && !INFO_PRESENT.test(prefix)) || INFO_AFTER.test(after)) return 'skip'
  if (ASK_HOW_TE.test(after) && !PERSONAL.test(t)) return 'skip'

  const later = cl
    .slice(b + 1, b + 3)
    .map((c) => t.slice(c.start, c.end))
    .join(' ')
  const earlier = cl
    .slice(Math.max(0, a - 2), a)
    .map((c) => t.slice(c.start, c.end))
    .join(' ')

  if (NOW_EXPLICIT.test(ctxNoMatch) || (!ctxNoMatch.trim() && SINCE.test(matchText))) return 'now'
  if (SINCE_EVENT.test(`${earlier} ${prefix}`) && !RECENT.test(`${earlier} ${ctx}`)) return 'remote'
  if (STILL.test(ctx) && REMOTE.test(earlier)) return 'remote' // "had a stroke 2 years ago and still can't move my arm"
  if (REMOTE.test(ctx)) return 'remote'
  const recent =
    RECENT.test(ctx) ||
    (SAME_DAY.test(ctx) && PAST_VERB.test(ctxNoMatch)) ||
    (HAD_BEFORE.test(prefix) && !PRESENT_IN.test(matchText)) ||
    (STILL.test(ctx) && RECENT.test(earlier))
  if (recent) return CONTINUES.test(later) || CONTINUES.test(ctxNoMatch) ? 'now' : 'recent'
  const stopped = !/stopped/.test(matchText) && (STOPPED.test(ctx) || STOPPED.test(later))
  if (RESOLVED.test(ctxNoMatch) || RESOLVED.test(later) || stopped) return CONTINUES.test(later) ? 'now' : 'resolved'
  return 'now'
}

function levelFor(rule: Rule, when: When): Level | 'none' {
  if (when === 'skip') return 'none'
  if (rule.id === 'animal_bite' && (when === 'recent' || when === 'resolved')) return rule.level // the rabies vaccine is needed even when the wound is closed
  if (when === 'remote') return rule.remoteLevel ?? 'none'
  if (when === 'recent') return rule.level === 'red' ? 'amber' : 'none'
  if (when === 'resolved') return rule.redWhenResolved ? rule.level : rule.level === 'red' ? 'amber' : 'none'
  return rule.level
}

// ---------------------------------------------------------------- readings

const READING_REASON: Record<ReadingFlag['key'], [string, string]> = {
  bp_high: ['very high BP', 'బీపీ చాలా ఎక్కువ'],
  bp_low: ['low BP', 'బీపీ తక్కువ'],
  sugar_low: ['low sugar', 'షుగర్ తక్కువ'],
  sugar_high: ['very high sugar', 'షుగర్ చాలా ఎక్కువ'],
  fever_high: ['high fever', 'ఎక్కువ జ్వరం'],
  temp_low: ['low body temperature', 'శరీర ఉష్ణోగ్రత తక్కువ'],
  spo2_low: ['low oxygen', 'ఆక్సిజన్ తక్కువ'],
  pulse_abnormal: ['unusual pulse', 'పల్స్ అసాధారణంగా ఉంది'],
}
/** With these a very high or low reading needs a hospital now (NHS); alone, a doctor today. */
const READING_WITH = /\b(head ?aches?|head|chest|breath\w*|blur\w*|vision|confus\w*|vomit\w*|weak\w*|numb\w*|sweat\w*|cold|faint\w*|dizz\w*|gidd\w*|sleepy|drowsy|talanoppi|vaanth\w*|chemat\w*|aayasam)\b|తలనొప్పి|ఛాతీ|ఊపిరి|ఆయాసం|మసక|అయోమయం|వాంతు|వాంతి|చెమట|కళ్ళు తిర|మత్తు|నీరసం/
const cannotWait = (f: ReadingFlag, t: string): boolean => {
  const n = parseInt(f.text)
  if (f.key === 'temp_low' || f.key === 'spo2_low') return !!f.text
  if (f.key === 'fever_high') return n >= 105
  if (f.key === 'sugar_high') return n >= 500 || READING_WITH.test(t)
  return f.key !== 'sugar_low' && !!f.text && READING_WITH.test(t) // low sugar: something sweet now, at home
}
const LOW_SUGAR_SEVERE = /\b(confus\w*|drows\w*|not waking|unconscious|can'?t swallow|cannot swallow|fits?|seizure)\b|స్పృహ|అయోమయం/

// ---------------------------------------------------------------- public

/** AMBER that cannot wait until tomorrow (NHS: A&E). */
const HOSPITAL_NOW = ['urine_stopped', 'eye_danger', 'eye_chemical', 'spreading_infection', 'nerve_back', 'hot_joint', 'appendix', 'belly_hard', 'confusion']

interface Hit {
  level: Level
  reason: [string, string]
  matched: string
  order: number
  past: boolean
  kind: string
  sign?: Sign
  hospital?: boolean
}

export interface EmergencyAnalysis {
  check: EmergencyCheck
  /** The rule that decided ("chest_pain", "sugar_low", "help"…), for a fitting first-aid line. Empty when none. */
  kind: string
  /** True when the deciding match was about the past (lowered to AMBER). */
  past: boolean
  /** A hospital now, not a doctor today (AMBER). */
  hospital: boolean
  /** Found by a danger sign of signs.ts, which says what to do until then. */
  sign?: Sign
  /** "I feel like dying" was said, alone or beside another warning: the helpline numbers come first. */
  dying: boolean
}

const NONE: EmergencyAnalysis = { check: { level: 'none', reason: '', matched: [] }, kind: '', past: false, hospital: false, dying: false }

/** The full result behind detectEmergency, with the deciding rule. English words in Telugu letters get a second look as Telugu words. */
export function analyzeEmergency(text: string): EmergencyAnalysis {
  const first = analyze(text), said = first.check.level === 'red' ? null : inTelugu(text)
  const second = said ? analyze(said) : first
  return rank(second) > rank(first) ? second : first
}
export const rank = (a: EmergencyAnalysis) => (a.check.level === 'red' ? 3 : a.check.level === 'none' ? 0 : a.hospital ? 2 : 1)

function analyze(text: string): EmergencyAnalysis {
  const t = spreadNo(normalize(text))
  if (!t) return NONE
  const te = isTelugu(text)
  const hits: Hit[] = []

  const help = helpRequest(t)
  if (help) hits.push({ level: 'red', reason: ['asked for help', 'సహాయం కోరారు'], matched: help, order: -1, past: false, kind: 'help' })

  // "What are the signs of a stroke?" asks for information; nobody is in danger.
  const general = isGeneral(t) || STAGED.test(t)
  const cl = clausesOf(t)

  RULES.forEach((rule, order) => {
    if (general && !rule.timeless) return
    for (const re of rule.patterns) {
      for (const m of matchesOf(t, re)) {
        const start = m.index
        const end = start + m[0].length
        if (end === start) continue
        const when = judge(t, cl, start, end, rule)
        let level = levelFor(rule, when)
        if (level !== 'none' && rule.minor) {
          const a = clauseIndex(cl, start)
          const b = clauseIndex(cl, Math.max(start, end - 1))
          const around = t.slice(cl[Math.max(0, a - 1)].start, cl[Math.min(cl.length - 1, b + 1)].end)
          if (rule.minor.test(around) && !SEVERE.test(t.slice(cl[a].start, cl[b].end))) {
            const ml = rule.minorLevel ?? 'none'
            if (ml === 'none') level = 'none'
            else if (level === 'red') level = ml
          }
        }
        if (level === 'red' && rule.id === 'bleeding' && PERIOD.test(t) && !FLOODING.test(t)) level = 'amber'
        if (level === 'red' && rule.id === 'chest_pain' && BEFORE_PERIOD.test(t) && !HEART.test(t)) level = 'amber'
        if (level !== 'none' && rule.id === 'chest_pain' && AFTER_GYM.test(t) && !HEART.test(t)) level = SORE_MUSCLE.test(t) ? 'none' : 'amber'
        if (level === 'amber' && rule.escalate?.test(t) && when === 'now') level = 'red'
        if (level === 'none') continue
        const past = (when === 'recent' || when === 'remote' || (when === 'resolved' && !rule.redWhenResolved)) && rule.id !== 'animal_bite'
        hits.push({ level, reason: rule.reason, matched: m[0].trim(), order, past, kind: rule.id, sign: rule.sign })
      }
    }
  })

  // Readings: "BP 190/120", "sugar 45", "fever 104". A reading from last week is not today's problem.
  const pastReading = (REMOTE.test(t) || RECENT.test(t)) && !NOW_EXPLICIT.test(t)
  if (!general && !pastReading) {
    for (const f of abnormalReadings(parseReadings(t))) {
      const [en, tel] = READING_REASON[f.key]
      const level: Level = (f.key === 'sugar_low' && LOW_SUGAR_SEVERE.test(t)) || (f.key === 'spo2_low' && parseInt(f.text) < 90) ? 'red' : 'amber' // oxygen under 90: WHO emergency sign; 90 to 92: hospital now (NHS)
      const reason: [string, string] = [f.text ? `${en} ${f.text}` : en, f.text ? `${tel} ${f.text}` : tel]
      hits.push({ level, reason, matched: f.text || f.key, order: 1000, past: false, kind: f.key, hospital: cannotWait(f, t) })
    }
  }

  if (!hits.length) return NONE
  const level: Level = hits.some((h) => h.level === 'red') ? 'red' : 'amber'
  const top = hits.filter((h) => h.level === level).sort((x, y) => x.order - y.order)
  const now = (h: Hit) => !h.past && (h.sign ? !h.sign.today && !h.sign.alone : h.hospital || HOSPITAL_NOW.includes(h.kind))
  const first = top.find((h) => h.kind !== 'dying' && now(h)) ?? top.find((h) => h.kind === 'sugar_low') ?? top.find((h) => h.kind !== 'dying') ?? top[0] // "my sugar is 55 and I feel like dying": what the sugar needs is said too
  let reason = te ? first.reason[1] : first.reason[0]
  if (first.past && level === 'amber') reason = te ? `ఇంతకు ముందు ${reason}` : `${reason} earlier`
  const matched = [...new Set(top.map((h) => h.matched))]
  return { check: { level, reason, matched }, kind: first.kind, past: first.past, hospital: level === 'amber' && now(first), sign: first.sign, dying: hits.some((h) => h.kind === 'dying') }
}

/** Is this utterance an emergency? Offline, synchronous, well under 5 ms. */
export function detectEmergency(text: string): EmergencyCheck {
  return analyzeEmergency(text).check
}
