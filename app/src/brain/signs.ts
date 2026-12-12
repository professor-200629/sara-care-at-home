// Danger signs that need two or three facts together ("my stomach hurts" + "my period is late"), said in one sentence or spread over a talk.
// Each pattern asks for all its parts anywhere in the text, in any order; respond() also runs them over everything said in the last minutes.
// Found by a second reader on 11 Dec 2026. Levels after NHS, WHO, MedlinePlus and the Indian health ministry; no doctor has read them yet.
// Telugu wording was written by the developer's AI assistant and needs checking by native speakers.

export const SUDDEN = '(\\b(sudden\\w*|all of a sudden|sadd?en\\w*|okka ?saa?ri(ga+)?|unn?att?u?ndi|achanak\\w*|aakasmik\\w*|akasma\\w*)\\b|అకస్మాత్తుగా|ఒక్కసారి|ఒకేసారి|ఉన్నట్టుండి|ఉన్నట్లుండి|సడన్|హఠాత్తుగా)'
export const FEVER = '((?<!\\bno )(?<!\\bwithout )(?<!\\bnot )\\b(fever\\w*|temperature|chills|shiver\\w*|jwaram|jvaram|jaram|chali)\\b(?!\\s+(ledu|ledhu|tagg\\w*|is gone|has gone))|(జ్వరం|జరం|ఫీవర్|చలి)(?!\\s*(లేదు|తగ్గ)))'
export const MEDICINE = '(\\b(tablets?|medicines?|pills?|capsules?|antibiotics?|pain ?killers?|injections?|syrup|mandu|mandulu|maatra|matra|maatralu)\\b|టాబ్లెట్|మందు|మాత్ర|ఇంజెక్షన్|యాంటీబయాటిక్|సిరప్)'
export const PREGNANT = '(\\bpregnan\\w*|\\bgarbh(?!asanchi)\\w*|\\bkadupu ?tho?\\b|గర్భ(?!సంచి)|ప్రెగ్నె|కడుపుతో|\\bi\\s*\'?(m| am)\\s+(\\w+\\s+)?([4-9]|four|five|six|seven|eight|nine)\\s+months\\b(?!\\s+old)|\\b(fourth|fifth|sixth|seventh|eighth|ninth|[4-9]th)\\s+month\\b(?!.*\\bperiod)|\\b(i\'?m|i am|she is|she\'s|at)\\s+(\\w+\\s+)?[1-4]\\d\\s+weeks\\b(?!\\s+(old|post|after|since)))'

/** All parts anywhere in the text, in any order. `not`: words that give it a harmless meaning. */
const all = (...parts: string[]) => new RegExp(`^${parts.map((p) => (p.startsWith('!') ? `(?!.*(?:${p.slice(1)}))` : `(?=.*(?:${p}))`)).join('')}.+`, 'g')
/** English and romanized words (whole words, not "no …", not "… ledu"), and Telugu ones (not "… లేదు"). */
const w = (en: string, te = '') =>
  `(?<!\\b(?:no|not|without|never|any)\\s)\\b(?:${en})\\b(?!\\s+(?:ledu|ledhu|levu)\\b)${te ? `|(?:${te})(?!\\S*\\s+(?:లేదు|లేవు)(?![\\u0C00-\\u0C7F]))` : ''}`

const CANT = "(?:can'?t|cannot|can not|could not|couldn'?t|unable to|not able to|won'?t|don'?t|doesn'?t|does not|do not)"
const NUM = '(?:\\d+|an?|half an?|one|two|three|four|five|six|seven|eight|nine|ten|few|some)'
/** It began within hours: since this morning, two hours back, just now, suddenly. */
const NEW = `${SUDDEN}|\\bsince (?:the |this |early |last )?(?:morning|night|evening|afternoon|today|now)\\b|\\b${NUM} (?:hours?|hrs?|minutes?|mins?)\\b|\\b(?:today|just now|this morning|woke up|right now)\\b|\\b(?:ganta|gantala|gantalu|nimish\\w*|podd?un\\w*|udayam|ivvala|ee roju|ippude|ippudu)\\b|గంట|నిమిష|ఉదయం|పొద్దు|ఈరోజు|ఇవాళ|ఇవ్వాళ|ఇప్పుడే`
const NEW_OR_YESTERDAY = `${'\\b(?:ninna|monna|raatri|ratri|rathri|yesterday|last night)\\b|నిన్న|రాత్రి'}|${NEW}`
const BLOOD = w('blood|bleed\\w*|rak+t+h*(?:am|apu)\\w*|netturu\\w*', 'రక్తం|రక్తపు|నెత్తురు')
/** The skin feels like fire: people say that instead of fever. */
const HOT = `${FEVER}|${w('(?:body|skin|head|forehead) (?:is |feels )?(?:very |so |too )?(?:like (?:a )?(?:fire|stove|oven)|burning|hot)|very hot body|(?:ollu|vollu|ontlo|body) (?:\\w+ )?(?:kaal\\w*|vedi\\w*)', '(?:ఒళ్ళు|ఒళ్లు|ఒంట్లో) (?:\\S+ )?(?:కాలి|వేడి)')}`
const CONFUSED = w("not making sense|talking (?:strange|weird|odd)\\w*|behaving (?:strange|weird|odd)\\w*|edo ?edo (?:\\w+ )?maa?t\\w*|confus\\w*|talking (?:nonsense|rubbish|something|like mad)|emi? matlad\\w* teli\\w*|pichi (?:pichi )?(?:ga |gaa )?(?:ma+ta\\w*|matlad\\w*|maatlad\\w*)|ayomay\\w*|ekkada (?:undo|unnado|unnaro|unnamo|unnano) (?:\\w+ )?teliy\\w*le\\w*|(?:does ?n.?t|not) (?:know|recogni[sz]e) (?:who|where|me|us|anyone)", 'అయోమయ|ఏదేదో (?:\\S+ )?మాట్లాడు|ఏదో ఏదో (?:\\S+ )?మాట్లాడు|పిచ్చి ?(?:పిచ్చిగా |గా )?మాట|పొంతన లే|ఎక్కడ (?:ఉందో|ఉన్నాడో|ఉన్నారో|ఉన్నామో) (?:\\S+ )?తెలియ|ఏమి? ?మాట్లాడు\\S* (?:\\S+ )?తెలియ|ఏం మాట్లాడు\\S* (?:\\S+ )?తెలియ')
const SWEAT = w('sweat\\w*|chemat\\w*|chamat\\w*', 'చెమట')
const PAIN = w('pains?|paining|painful|hurts?|hurting|aches?|aching|stabbing|noppi\\w*|noppul\\w*|podust\\w*|podich\\w*', 'నొప్పి|నొప్పు|పొడుస్తో|పొడుస్తుం|పొడిచిన')
const VOMIT = w('vomit\\w*|threw up|throwing up|vaan?th\\w*|va+nth[iu]\\w*|vaant[iu]\\w*|vantulu', 'వాంతి|వాంతు')
const HEADACHE = w('head ?aches?|head (?:\\w+ )?(?:hurts?|hurting|paining|pain|aches?)|th?ala ?nopp?i\\w*|migraine', 'తలనొప్పి|తల నొప్పి')
/** "Very severe", "unbearable". Not "not very severe", "severe ga ledu", "తీవ్రంగా లేదు". */
const VERY_BAD = "(?<!\\b(?:no|not|never|isn'?t)\\s(?:(?:so|very|too|that|really|all)\\s){0,2})\\b(?:severe(?:ly)?|unbearabl[ey]|terribl[ey]|extreme(?:ly)?|excruciating|intense|very (?:bad(?:ly)?|strong|much|painful)|teevra\\w*|theevra\\w*|bharincha\\w*|bharinchale\\w*|tattuko\\w*|(?:chaa?la|baa?ga) (?:\\w+ )?ekkuva)\\b(?!\\s+(?:ga\\s+)?(?:em\\s+)?(?:ledu|ledhu))|(?:తీవ్ర|భరించలే|తట్టుకోలే|విపరీత|చాలా ఎక్కువ)(?!\\S*\\s+(?:లేదు|లేవు)(?![\\u0C00-\\u0C7F]))"
const GADGET = '(?:phone|mobile|network|internet|wi-?fi|power|current|light|rain|traffic|bus|train|car|bike|tv|laptop|computer|news|price|bill)'
const BELLY = w('period pain|stomach|belly|tummy|abdomen|kadupu\\w*|potti ?kadupu\\w*|pottalo', 'కడుపు|పొట్ట|పొత్తి')
/** A pad filled every hour or sooner (NHS, WHO: heavy bleeding that cannot wait). */
const PADS = w('(?:pads?|napkins?|cloth) (?:\\w+ ){0,3}?(?:every|each|in|per|within) (?:an? |one |half an? |half )?(?:hour|hr|half hour)|(?:pads?|napkins?) (?:\\w+ ){0,3}?(?:every|each|in) (?:\\w+ )?(?:minutes?|mins?)|nimish\\w* (?:\\w+ ){0,2}?pads?|(?:pads?|napkins?) (?:\\w+ )?(?:gantak\\w*|ganta lo)', 'గంటకి? ?(?:ఒక|ఒకటి|ఒక్క)?\\S* ?(?:ప్యాడ్|పాడ్)|(?:ప్యాడ్|పాడ్)\\S* (?:\\S+ )?(?:గంటలో|గంటకో|గంటకి|అరగంట)')
const CHILD = w('bab(?:y|ies)|newborn|new born|infant|(?:small|little|young) one|(?:[1-9]|one|two|three|four|five|six|seven|eight|nine|ten)[- ](?:year|month)s?[- ]old|child|children|kid|son|daughter|toddler|babu\\w*|baabu\\w*|papa(?:ki|ku)?|paapa\\w*|pillo?a?d\\w*|pillalu|bidda\\w*|bujji\\w*|chinnod\\w*|chinnari\\w*', 'పాప|బాబు|బిడ్డ|పిల్ల|కొడుకు|కూతురు|పసి|బుజ్జి|చిన్నోడు|చిన్నారి')
const SLEEPY = w('(?:very |too |so )?(?:sleepy|drowsy|floppy)|not (?:waking|responding|answering|talking)\\w*|does ?n.?t wake\\w*|nidra ?pot\\w*|mattu\\w*|mandanga', 'మత్తుగా|మగతగా|నిద్రపోతూనే|నిద్రపోతున్నా|మందంగా|లేవట్లే')
const DIABETIC = w('diabet\\w*|insulin|chakkera vyadhi|sugar vyadhi|sugar jabbu|sugar (?:patient|undi|vundi|tablets?|medicines?|problem|complaint|maatra|matra|billa)\\w*|has sugar|have sugar|type (?:1|one|2|two)', 'షుగర్|చక్కెర వ్యాధి|చక్కెర జబ్బు|చక్కెర మాత్ర|చక్కెర బిళ్ళ|షుగరు|మధుమేహ|డయాబెట|ఇన్సులిన్')
const EYE = w('eyes?|eyelids?|vision|sight|kannu\\w*|kanti\\w*|kantlo|kallu|kallalo', 'కన్ను|కంటి|కంట్లో|కళ్ళ|కళ్ల|చూపు')
const BLUR = w(`blur\\w*|hazy|masa[kg]a\\w*|(?:vision|sight) (?:\\w+ ){0,2}(?:gone|going|lost|less|dim)|${CANT} see\\w*|kani?pinch\\w*le\\w*`, 'మసక|మసగ|కనిపించట్లే|కనిపించడం లే|చూపు తగ్గ|చూపు పో')
const MISSED = w("(?:missed|late|skipped|delayed) (?:\\w+ )?(?:periods?|date)|periods? (?:is |are |has |have )?(?:\\w+ ){0,3}?(?:late|missed|delayed|not come)|(?:could|may|might) be pregnant|(?:period|date|nela\\w*) (?:\\w+ )?(?:late|raale|rale|raava?tle|miss|tapp|thapp)\\w*|pregnancy test (?:\\w+ )?positive|positive pregnancy test", 'ప్రెగ్నెన్సీ (?:\\S+ ){0,2}?పాజిటివ్|నెల తప్ప|నెలసరి (?:\\S+ ){0,2}?(?:రాలే|ఆలస్య|తప్ప)|పీరియడ్ (?:\\S+ ){0,2}?(?:రాలే|ఆలస్య|లేట్|మిస్)|పీరియడ్స్ (?:\\S+ ){0,2}?(?:రాలే|ఆలస్య|లేట్|మిస్)')
const BIRTH = w('(?:after|since) (?:the |my |her )?(?:delivery|birth|c ?section|caesarean|cesarean)|delivered|gave birth|given birth|had (?:a|my|the|her) baby|baby (?:came|was born|is born) (?:\\w+ ){1,3}(?:ago|back)|delivery (?:ayy?i\\w*|ayi\\w*|ayina\\w*|tarva\\w*|taruva\\w*)|kaanpu\\w*|post ?partum', 'కాన్పు|డెలివరీ అయ|డెలివరీ తర్వాత|ప్రసవం (?:అయ|తర్వాత)')
const EXPECTING = `${PREGNANT}|\\b(?:aaro|aro|edo|yedo|enimido|tommido|thommido|[6-9] ?(?:va|vo|o)) nela+\\b|(?:ఆరో|ఏడో|ఎనిమిదో|తొమ్మిదో) నెల|\\bbaby bump\\b|నాకు (?:ఆరు|ఏడు|ఎనిమిది|తొమ్మిది|[6-9]) నెలలు(?!\\S)|\\bna+a?ku (?:[6-9]|aaru|edu|yedu|enimidi|tommidi|thommidi) nelalu\\b(?! (?:ga|gaa|nunchi|nundi)\\b)`
const LIMB = w('hands?|arms?|legs?|foot|feet|fingers?|toes?|cheyyi|cheyi|chetulu|kaalu|kalu|kaallu|kaali|velu|vellu', 'చెయ్యి|చేయి|చేతులు|చేతి|కాలు|కాళ్ళ|కాళ్ల|కాలి|పాదం|వేలు|వేళ్ళ')
const WEAK = w(`weak\\w*|numb\\w*|(?:no|any|without|lost|losing) (?:all )?(?:\\w+ or )?(?:feeling|movement|sensation)(?! of)|heavy|heaviness|no strength|not moving|paraly\\w*|tingl\\w*|balah[ei]\\w*|baruv\\w*|thimmir\\w*|timmir\\w*|modd?u\\w*|${CANT} (?:lift|raise|move|hold|use)`, 'బలహీన|బరువు|తిమ్మిరి|మొద్దు|నీరసం|ఎత్తలే|కదపలే|కదల్చలే|చచ్చుబడ')
const SWALLOWED = w('swallow\\w*|chew\\w*|lick\\w*|ate|eaten|eat|took|taken|drank|taag\\w*|thaag\\w*|tagind\\w*|tagad\\w*|thagind\\w*|thagad\\w*|guta?ka (?:ves|taag|thaag|ming)\\w*|put (?:\\w+ ){0,4}(?:in|into) (?:his|her|the|its) mouth|ming\\w*|thinn?\\w*|tinn?\\w*|tinesa\\w*|notlo pettuk\\w*', 'మింగ|గుటక|తిన్న|తినేస|నోట్లో|తాగేస|తాగింద|తాగాడ|తాగాన')
const THINNER = w('blood thinn\\w*|warfarin|acitrom|rivaroxaban|apixaban|dabigatran|clopidogrel|heparin|raktam palucha\\w*', 'రక్తం పలచ|రక్తం పలుచ')
/** Water went into the lungs: nearly drowned, or swallowed water while swimming. */
const WATER_IN = `${w('(?:almost |nearly |near )?drown\\w*|went under water|neellalo (?:munig|muniki)\\w*', 'నీళ్ళలో మునిగి|నీటిలో మునిగి')}|(?=.*${w('swim\\w*|pool|river|lake|sea|beach|pond|canal|ee?tha?|cheruvu\\w*|kaluva\\w*', 'ఈత|స్విమ్మింగ్|చెరువు|కాలువ|కొలను|నదిలో|సముద్ర')}).*${w('(?:swallow\\w*|gulp\\w*|inhal\\w*|drank) (?:\\w+ ){0,3}?water|water (?:\\w+ ){0,3}?(?:lungs|nose|mouth)|neellu (?:\\w+ )?(?:ming\\w*|taagesa\\w*)', '(?:నీళ్ళు|నీళ్లు|నీరు) (?:\\S+ )?(?:మింగ|తాగేశా)')}`
const HIT = w('hit|bump\\w*|bang\\w*|knock\\w*|fell(?! asleep)|fallen|falling|fall|accident|crash|injur\\w*|debba\\w*|padd\\w*|padipo\\w*|tagilin\\w*|thagilin\\w*', 'దెబ్బ|పడ్డ|పడిపో|గుద్దు|తగిలిం|యాక్సిడెంట్|ప్రమాదం జరిగ')

const HIT_OR_SLIP = `${HIT}|${w('slip\\w*|jaari\\w*', 'జారి')}`

/** Somebody hurts them: beaten, strangled, touched, forced, locked in, kept from food. Not "he hit his head" and not "my son hits his brother while playing". */
const HURTS = [
  '\\b(?:my |the |his |her |our )?(?:husband|wife|boyfriend|girlfriend|partner|father|mother|step ?father|step ?mother|in ?laws?|(?:mother|father|brother|sister) in law|uncle|teacher|brother|boss|son|daughter in law|neighbou?r|he|she|they|someone|somebody|a man|caretaker|coach|warden) (?:\\w+ ){0,2}?(?:hits?|beats?|slap(?:s|ped)?|kick(?:s|ed)?|punch(?:es|ed)?|strangl\\w*|chok(?:es|ed)|threat\\w*|abus(?:es|ed)|tortur\\w*|tried to (?:strangle|kill|choke|rape)|(?:is|was|keeps|started) (?:hitting|beating|strangling|slapping|abusing|threatening)) (?:me|my mother|my sister|my mom|us)\\b',
  '\\b(?:bruis\\w*|cuts?|burns?|injur\\w*|wounds?|marks?|hurt)\\b.*\\b(?:my |the )(?:husband|wife|boyfriend|partner|father|mother|uncle|brother|son|teacher|in ?laws?) (?:did (?:it|this)|gave (?:me )?(?:it|this|these))\\b',
  '\\b(?:will|going to|wants to|tried to|threaten\\w* to) kill me\\b(?! if i (?!leave|go|tell|say|talk|call|complain))(?!.*\\b(?:marks|exam\\w*|homework|report card|grades?|late|phone bill|paper|chapters?|syllabus|tests?|project|assignments?|deadline|viva|revision)\\b)(?<!\\b(?:mosquitoe?s|heat|semester|exams?|traffic|job|work|boss|paper|syllabus|tests?|project|assignments?|deadline|viva) (?:is |are )?(?:will |going to )?kill me)',
  '\\b(?:my |the |his |her |our )?(?:husband|wife|boyfriend|girlfriend|partner|father|mother|step ?father|step ?mother|in ?laws?|(?:mother|father|brother|sister) in law|uncle|teacher|brother|boss|son|daughter in law|neighbou?r|he|she|they|someone|somebody|a man|caretaker|coach|warden) (?:\\w+ )?(?:touch(?:es|ed)?|is touching|keeps touching|forc(?:es|ed)|molest\\w*|raped?) (?:me|my (?:body|daughter|son|child|private|chest|breast)\\w*)\\b|\\btouch\\w* me (?:\\w+ ){0,2}?(?:wrong|bad|without|when no ?one|private)|\\b(?:i was|i got|was i|have been|been|she was|someone) (?:\\w+ )?(?:raped?|molested|sexually \\w+|abused|beaten|assaulted)\\b|\\bsomeone did something to me\\b|\\bwithout my (?:permission|consent)\\b',
  '\\b(?:scared|afraid|frightened|fear) (?:to go|of going) home\\b|\\b(?:does ?n.?t|does not|won.?t|not) (?:let|allow\\w*) me (?:to )?(?:\\w+ )?(?:eat|go out|leave|talk|meet)\\b|\\b(?:locked|locks|keeps) me (?:in|inside|up)\\b',
  '\\b(?:aayana|bharta|mogudu|husband|maavayya|uncle|atta|mama|nanna|koduku)\\w* (?:\\w+ ){0,2}?(?:kodut\\w*|kodt\\w*|kodat\\w*|kottad\\w*|koduth\\w*|kottar\\w*|himsi\\w*|himsa\\w*)|\\bgonth?u (?:\\w+ )?(?:nulim|pisik)\\w*',
  '(?:భర్త|ఆయన|మొగుడు|నాన్న|మావయ్య|మామ|అత్త|అత్తగారు|కొడుకు|అంకుల్|బాయ్‌?ఫ్రెండ్)\\S* (?:నన్ను |మా అమ్మను |రోజూ )*(?:కొట్ట|కొడుతు|హింసి|చంపేస్తా|బెదిరి)|గొంతు (?:\\S+ )?(?:నులిమ|నులుము|పిసికా)|నన్ను (?:\\S+ ){0,2}?(?:కొడుతు|కొట్టాడు|కొట్టారు|హింసి|బలవంతం|బంధించ|పాడు చేశా|ముట్టుకుంటు|అత్యాచారం|చంపేస్తా)|నా మీద చేతులు వేస్తు|అత్యాచారం',
].join('|')

/** Said in two places below. */
const LOW_SUGAR: [string, string] = ['This can be low sugar. If you can swallow safely, have something sugary right now, like fruit juice, sugar water or a sweet, and check again in fifteen minutes. If it does not pass, or there is confusion, sleepiness or a fit, call 112. When it is over, eat something, and tell your doctor today.', 'ఇది షుగర్ తగ్గడం కావచ్చు. సురక్షితంగా మింగగలిగితే వెంటనే పండ్ల రసం, చక్కెర నీళ్ళు లేదా స్వీటు లాంటి తీపి తీసుకోండి, 15 నిమిషాల తర్వాత మళ్ళీ చూసుకోండి. తగ్గకపోయినా, అయోమయం, మగత లేదా ఫిట్స్ ఉన్నా 112కి ఫోన్ చేయండి. తగ్గాక ఏదైనా తినండి, ఈరోజే మీ డాక్టర్‌కి చెప్పండి.']

/** Somebody is ill or hurt: in this setting silence is no mood. */
const ILL = `${HIT_OR_SLIP}|${HOT}|${DIABETIC}|${VOMIT}|${HEADACHE}|${MEDICINE}|${w('sick|ill|unwell|not (?:feeling )?(?:well|good)|weak\\w*|bp|blood pressure|fits?|dizz\\w*|gidd\\w*|faint\\w*|alcohol|drunk|drank|sun ?stroke|stroke|heart|chest|stomach|motions?|asthma|shock|current|kidney|liver|dialysis|paralysis|operation|surgery|collapsed|pain|poison|b[ao]a?g(?:a|o|aa)\\w*le\\w*|neerasam\\w*|noppi\\w*|padda\\w*|paddaa?du|paddaru', 'బాగోలే|బాగాలే|బాలే|నీరసం|బీపీ|ఫిట్స్|కళ్ళు తిర|మందు తాగ|గుండె|ఛాతీ|కడుపు|విరేచ|మోషన్|ఆయాసం|షాక్|కిడ్నీ|పక్షవాతం|ఆపరేషన్|నొప్పి|పడింది|పడ్డ')}`
/** No word, no answer. "Not answering the phone", "not talking to me" are something else. */
const MUTE = "(?:\\bnot|\\b(?:is|was|does|did|has|are|ca|wo|could) ?n.?t|\\bcannot|\\bcan not|\\bstopped|\\bunable to|\\bno longer) (?:even |properly |able to )?(?:talk\\w*|speak\\w*|answer\\w*|respond\\w*|react\\w*|recogni[sz]\\w*)\\b(?! (?:\\w+ )?(?:to|with|much|a lot|too much|about|back|phone|calls?|messages?|door|questions?|english|hindi|telugu)\\b)|(?<!th?o )\\bmaa?th?l?aa?d(?!\\w*ani\\b)\\w* ?le(?:du|dhu|ka\\w*|ru|kunda)\\b|\\bmaa?ta (?:raa?\\w* ?le\\w*|padipo\\w*)|(?<!తో )మాట్లాడ(?:ట్లే|లే|టం లే|డం లే|టల్లే)|మాట (?:\\S+ )?(?:రావట్లే|రావడం లే|రాలే|పడిపో)|పలక(?:ట్లే|డం లే|టం లే|లే)|స్పందిం\\S* ?లే"
/** "He does not reply": alone it is mostly about a message, after a fall or an illness it is silence. */
const REPLY = "(?:\\bnot|\\b(?:is|was|does|did|has|are|ca|wo|could) ?n.?t|\\bcannot|\\bstopped) (?:even )?repl(?:y|ying|ied|ies)\\b|\\breply (?:\\w+ )?iv\\w*le\\w*|\\bjavaa?bu (?:iv|chep)\\w*le\\w*|(?:రిప్లై|జవాబు|బదులు) (?:ఇవ్వ|చెప్ప|పలక)(?:ట్లే|డం లే|టం లే)"
const SOCIAL = '!\\b(?:angry|anger|learn\\w*|one line|language|speech|fight\\w*|fought|argu\\w*|quarrel\\w*|shy|phone|mobile|whatsapp|messages?|calls|call back|teacher|class|school|college|exams?|marks|interview|strangers?|break ?up|boyfriend|girlfriend|naa?tho|naa?to|maatho|maato|kopam\\w*|alig\\w*|alak\\w*|godava\\w*|two years old|2 years old|two year old|2 year old)\\b|కోపం|కోపంగా|అలిగ|అలక|గొడవ|ఫోన్|నాతో|మాతో|స్కూల్|పరీక్ష'
const FALL = w('fell|fallen|falling|fall|slipped|accident|crash\\w*|hit by (?:a |the )?\\w+|padda\\w*|paddaa?du|paddaru|padind\\w*|padipo\\w*|jaa?r(?:i|aa?)\\w*|yaksident', 'పడ్డ|పడిపో|పడింది|జారి|జారా|జారు|యాక్సిడెంట్')
const THING = '!\\b(?:my |the |his |her )?(?:phone|mobile|glass|cup|plate|vase|laptop|bike fell|cycle fell|car|bus|auto|key|tv|remote|price\\w*|market|shares?|rain|marks|leaf|tree fell|asleep|in love|sick)\\b|ఫోన్|వర్షం|ధర'

/** Diabetes as the profile or a medicine names it. */
export const HAS_DIABETES = /diabet|\bsugar\b|\binsulin|metformin|\bgl[iy]\w*(?:ide|met|phage)\b|gliptin|gliflozin|pioglitazone|voglibose|acarbose|amaryl|januvia|galvus|lantus|mixtard|humalog|novorapid|actrapid|షుగర్|మధుమేహ|డయాబె/i
const LOW = [SWEAT, w('shak\\w*|shiver\\w*|trembl\\w*|vanuk\\w*|vanik\\w*', 'వణుకు|వణికి|వణుకు'), w('hungry|hunger|aa?kali\\w*', 'ఆకలి'), w('dizz\\w*|giddy|kallu tir\\w*', 'కళ్ళు తిర'), w('weak\\w*|neerasam\\w*', 'నీరసం')].map((p) => new RegExp(p))
export const saysDiabetes = (t: string) => new RegExp(DIABETIC).test(t)
/** Two signs of low sugar together. One alone ("I sweat a lot") has a hundred harmless reasons. */
export const looksLow = (t: string) => LOW.filter((re) => re.test(t)).length > 1

export interface Sign {
  id: string
  level: 'red' | 'amber'
  reason: [en: string, te: string]
  patterns: RegExp[]
  /** AMBER: a doctor today is soon enough. Without it: go to a hospital now. */
  today?: true
  /** AMBER: what to do or not to do until then. */
  until?: [en: string, te: string]
  /** AMBER: said in place of "go to a hospital", when something else comes first. */
  first?: [en: string, te: string]
  /** AMBER: `first` is the whole answer, the same with and without internet. No offer to call a contact: it may be the person they fear. */
  alone?: true
  /** Also when it is asked as a question ("how many tablets can kill"). */
  timeless?: true
  /** Keeps its level when the person says it went away. */
  redWhenResolved?: boolean
  remoteLevel?: 'red'
  minor?: RegExp
  minorLevel?: 'none'
}

const EAT_NOTHING: [string, string] = ['Until a doctor has looked, eat nothing, and take no medicine to pass motion.', 'డాక్టర్ చూసే వరకు ఏమీ తినకండి, విరేచనం మందు వేసుకోకండి.']

/** The door is shut from inside. Not a cupboard. */
const LOCKED = w('locked (?:him|her|them|my)sel\\w*|locked (?:\\w+ )?(?:in|inside)|lock\\w* the (?:door|room|bathroom)|door (?:is )?(?:locked|bolted|shut)|talupu (?:\\w+ )?(?:vesuk|moosuk|gadiya|pettuk)\\w*|gadiya (?:\\w+ )?pett\\w*', 'తలుపు (?:\\S+ )?(?:వేసుకు|మూసుకు|గడియ|పెట్టుకు)|గడియ (?:\\S+ )?పెట్టు')
/** Silence after it. */
const NO_ANSWER = "\\bnot (?:answering|responding|replying|opening|picking)\\b|\\b(?:does|is|did) ?n.?t (?:answer|respond|reply|open|pick)\\w*|\\bno (?:reply|answer|response)\\b|\\bphone (?:is )?(?:switched off|off)\\b|\\bswitch(?:ed)? ?off\\b|పలకట్లే|పలకడం లే|తీయట్లే|తీయడం లే|స్విచ్ ?ఆఫ్|\\bpalak\\w*le\\w*"
/** Flames in the body ("కడుపులో మంటలు", burning eyes or feet), a bonfire or a cigarette are no fire. */
const NOT_FIRE = '!\\b(?:kadupu|stomach|chest|throat|gonthu|gontu|eyes?|kallu|kannu|urine|mutram|feet|kaallu|arikaallu|aricheti|chetulu|gunde|heart|ollu|body)\\w* (?:\\w+ )?(?:mantal|manta|burn)\\w*|\\b(?:traffic|bus engine|cigarettes?|beedi|smok(?:ing|ers?)|(?:i|he|she|they|we) smokes?|agarbatti|mosquito coil|diwali|crackers?|camp ?fire|bonfire|bhogi|chali ?manta\\w*|news|film|movie)\\b|(?:కడుపు|ఛాతీ|గొంతు|కళ్ళ|కళ్ల|మూత్ర|అరికా|అరిచే|చేతు|ఒళ్ళ|ఒంట|గుండె)\\S* (?:\\S+ )?మంట|సిగరెట్|బీడీ|దీపావళి|భోగి|చలి ?మంట'

export const SIGNS: Sign[] = [
  // ---------------------------------------------------------------- mind
  {
    id: 'suicide', level: 'red', reason: ['thoughts of suicide', 'ఆత్మహత్య ఆలోచనలు'],
    patterns: [
      all(w('(?:better|happier) (?:off )?without me|nenu lekapothe (?:\\w+ ){0,3}(?:baag|bag|haayi|hayi|happy|santosh)\\w*', 'నేను లేకపోతే (?:\\S+ ){0,3}?(?:బాగు|హాయి|సంతోష|మంచి)')),
      all(w('enduku (?:\\w+ )?b(?:r)?ath?akaa?li|b(?:r)?ath?akaalani ledu', 'ఎందుకు (?:\\S+ )?బ్?రతకాలి|ఎందుకు (?:\\S+ )?బతకాలి|బ్?రతకాలని|బతకాలని')),
      all(w('end it all|how to end it|end(?:ing)? my life|end(?:ing)? everything|think\\w* (?:about|of) (?:dying|jumping|ending)|(?:jump|jumping) (?:from|off) (?:the |my |a )?(?:\\w+ )?(?:terrace|roof|building|bridge|balcony|floor)')),
      all('నేను లేకపోతేనే|నేను (?:ఇక |ఇంక )?ఉండను(?! అక్కడ)|(?:రేపటి|రేపు|ఇక|ఇంక) \\S* ?(?:\\S+ )?నేను (?:లేకపోతే|ఉండను)'),
      all(w('burden', 'భారం'), w('everything (?:is )?ready|i have arranged|arranged everything|not be here|without me', 'రెడీ|సిద్ధం|నేను లేకపోతే|నేను ఉండను')),
      all('నేను (?:పోతే|చనిపోతే|చచ్చిపోతే) (?:\\S+ ){0,2}?(?:మంచి|బాగు|హాయి|సంతోష)|\\bnenu (?:pothe|pote|chanipothe|chachipothe) (?:\\w+ ){0,2}?(?:manchi|baag|bag|haayi)\\w*'),
      all(w('friend|brother|sister|son|daughter|cousin|wife|husband|room ?mate|father|mother|snehitu\\w*', 'ఫ్రెండ్|స్నేహితు'), w('good ?bye for ?ever|good ?bye (?:message|letter|note)|(?:standing|sitting) on (?:the )?(?:\\w+ )?(?:terrace|roof|bridge|railing|tracks?|edge)|(?:going|wants|trying) to (?:jump|die)')),
    ],
  },
  {
    id: 'suicide', level: 'red', reason: ['thoughts of harming a child', 'బిడ్డకు హాని చేసే ఆలోచనలు'],
    patterns: [all(w("(?:thoughts? (?:of|about)|thinking (?:of|about)|want to|wants to|might|feel like|going to|afraid (?:that )?i(?:'ll| will| might)|scared (?:that )?i(?:'ll| will| might)) (?:harm|hurt|kill|throw|drop|shak|smother)\\w* (?:my |the |our )?(?:own )?(?:baby|child|newborn|son|daughter)", '(?:బిడ్డ|పాప|బాబు)\\S* (?:\\S+ ){0,2}?(?:చంపే|చేసేస్తా|చేసేస్తానే)'))],
  },
  {
    id: 'dying', level: 'amber', timeless: true, reason: ['feeling like dying', 'చనిపోయేలా అనిపించడం'],
    patterns: [
      all(w("no (?:point|reason|use) (?:in |to )?(?:living|live|life|anything|going on|go on)", 'ఎందుకు బ్?రతుకుతున్నా|ఎందుకు బతుకుతున్నా|బతుకు మీద విరక్తి|జీవితం మీద విరక్తి')),
      all('\\bno (?:point|use|reason) (?:in |to )?(?:living|live|life|anything|going on|go on)\\b'),
      all(w('(?:wish i was|if i was|should have) never (?:been )?born|want to disappear|(?:do ?n.?t|do not|can.?t|cannot) see (?:a|any) future|no future for me')),
      all('(?:బతుకు|జీవితం) మీద ఆశ (?:లే|పో)|నేను ఉండి (?:\\S+ ){0,2}?(?:ఉపయోగం|లాభం|ప్రయోజనం) లే|నేను ఎందుకూ పనికి'),
      all(w('tablets?|pills?|paracetamol|medicines?|poison|maatralu|matralu', 'మాత్రలు|టాబ్లెట్లు'), w('can i die|will i die|(?:can |to |will )?kill (?:a person|someone|me|myself|you)|(?:are|is) dangerous|chanipot\\w*|chachipot\\w*', 'చనిపోతా|చచ్చిపోతా|చనిపోవచ్చు'), w('how many|all (?:these|the|my)|enni', 'ఎన్ని|అన్ని')),
      all(w('cheyyi|cheyi|hand|wrist|arm', 'చెయ్యి|చేయి|చేతి'), w('blade|razor', 'బ్లేడ్'), w('kosuk\\w*|cut', 'కోసుకు')),
      all(w('(?:been |keep |started )cutting (?:my ?self|my (?:hands?|arms?|wrists?|skin|thighs?|legs?))|cut myself (?:because|when i)|hurting myself|harming myself'), '!\\b(?:vegetable|onion|knife|kitchen|cook)'),
    ],
  },
  {
    id: 'mind_crisis', level: 'amber', reason: ['hearing voices or acting very strangely', 'ఎవరివో గొంతులు వినిపించడం లేదా చాలా వింతగా ప్రవర్తించడం'],
    until: ['Please do not leave the person alone. You can also call Tele-MANAS on 14416, free, any time.', 'ఆ వ్యక్తిని ఒంటరిగా వదలకండి. టెలి-మానస్ 14416కి కూడా ఉచితంగా ఎప్పుడైనా ఫోన్ చేయవచ్చు.'],
    patterns: [
      all(w('hear\\w* (?:\\w+ )?voices|voices in (?:my|his|her) head|seeing things (?:that|which)|goo?nthulu vinip\\w*', 'గొంతులు వినిపి|మాటలు వినిపిస్తు')),
      all(BIRTH, w('behav\\w* (?:\\w+ )?strange\\w*|strange behavio\\w*|not sleep\\w* (?:at all|for)|talking nonsense', 'వింతగా|పిచ్చిగా')),
    ],
  },

  {
    id: 'shaken_baby', level: 'amber', redWhenResolved: true, reason: ['a baby that was shaken', 'బిడ్డను గట్టిగా ఊపడం'],
    until: ['Shaking can hurt the brain even when nothing shows outside. When the crying gets too much, lay the baby down safely and ask someone to take over for a while. That is no shame.', 'బయటికి ఏమీ కనిపించకపోయినా గట్టిగా ఊపడం వల్ల మెదడుకు దెబ్బ తగలొచ్చు. ఏడుపు భరించలేనప్పుడు బిడ్డను సురక్షితంగా పడుకోబెట్టి, కాసేపు ఇంకొకరిని చూసుకోమనండి. అందులో తప్పేమీ లేదు.'],
    patterns: [all('\\b(?:shook|shaken|shaking) (?:my|the|him|her|our) ?(?:baby|newborn|son|daughter|child)?\\b|(?:బిడ్డ|పాప|బాబు)\\S* (?:\\S+ )?(?:గట్టిగా )?ఊపేశా', w('cry\\w*|stop|angry', 'ఏడు|కోపం|గట్టిగా'))],
  },
  {
    id: 'locked_room', level: 'amber', alone: true, reason: ['someone locked in a room who does not answer', 'గదిలో తలుపు వేసుకుని పలకకపోవడం'],
    first: ['Knock and keep talking in a calm voice: say that you are there and not angry. If nobody answers, or you fear they may have hurt themselves, call 112 now and get the door open with help. Do not leave the door. Tele-MANAS on 14416 can guide you too, free, any time.', 'తలుపు తట్టి నెమ్మదిగా మాట్లాడుతూ ఉండండి: మీరు అక్కడే ఉన్నారని, కోపం లేదని చెప్పండి. పలకకపోయినా, తమను తాము గాయపరచుకున్నారేమో అనిపించినా ఇప్పుడే 112కి ఫోన్ చేసి, ఎవరి సహాయంతోనైనా తలుపు తెరవండి. అక్కడి నుంచి కదలకండి. టెలి-మానస్ 14416లో కూడా ఉచితంగా, ఎప్పుడైనా సలహా ఇస్తారు.'],
    patterns: [all(w('locked (?:\\w+ )?(?:in|inside)|locked the (?:door|room)|door (?:is )?locked|not opening (?:the )?door|talupu ve\\w*|talupu teey\\w*', 'తలుపు (?:\\S+ )?(?:వేసుకు|తీయ|గడియ)'), "\\bnot (?:answering|responding|opening|talking|coming out)\\b|\\b(?:does|is) ?n.?t (?:answer|respond|open)\\w*|పలకట్లే|పలకడం లే|తీయట్లే|తీయడం లే|\\bpalak\\w*le\\w*", '!\\b(?:car|bathroom|geyser)\\b')],
  },
  {
    id: 'alcohol_stopped', level: 'amber', reason: ['seeing things after stopping alcohol', 'మద్యం మానేసిన తర్వాత లేనివి కనిపించడం'],
    until: ['Do not leave the person alone. Fits can follow: if one starts, or the person gets very confused, call 112 at once.', 'ఆ వ్యక్తిని ఒంటరిగా వదలకండి. ఫిట్స్ రావచ్చు: ఫిట్స్ వచ్చినా, బాగా అయోమయంగా ఉన్నా వెంటనే 112కి ఫోన్ చేయండి.'],
    patterns: [all(w('(?:stopped|quit|left|gave up) (?:\\w+ )?(?:drinking|alcohol|liquor)|(?:mandu|taagudu|thaagudu|alcohol) (?:\\w+ )?(?:manes\\w*|maanes\\w*)', '(?:తాగడం|తాగుడు|మద్యం|మందు) (?:\\S+ )?మానే'), w('seeing (?:things|insects|people|snakes)|hearing voices|(?:purugul\\w*|evevo|edo) kanip\\w*', '(?:ఏవేవో|పురుగులు|లేనివి|ఎవరెవరో) (?:\\S+ )?కనిపి'))],
  },
  {
    id: 'uneasy', level: 'amber', alone: true, reason: ['not feeling right', 'ఏదో తేడాగా అనిపించడం'],
    first: ["I'm here with you. Sit down now. If your chest hurts or feels heavy, if you are sweating, or if it is hard to breathe or speak, call 112 or say \"help\" right away. Tell me, what do you feel: the chest, the breath, the head, or something else?", 'నేను మీతోనే ఉన్నాను. ముందు కూర్చోండి. ఛాతీ నొప్పిగా, బరువుగా ఉన్నా, చెమటలు పడుతున్నా, ఊపిరి లేదా మాట కష్టమైనా వెంటనే 112కి ఫోన్ చేయండి, లేదా "సహాయం కావాలి" అనండి. చెప్పండి, మీకు ఎక్కడ ఇబ్బందిగా ఉంది: ఛాతీలోనా, ఊపిరిలోనా, తలలోనా, ఇంకేదైనానా?'],
    patterns: [
      all('^(?:i |i.m |i am |sara )*(?:feel\\w* )?(?:very |so |suddenly |a bit )*(?:uneasy|strange|weird|odd)(?: now| suddenly)?\\W*$|\\bsomething is (?:not right|wrong|happening) (?:with|to|in) (?:me|my body)\\b'),
      all('నాకేదో (?:అయిపో|అవుతో)|నాకు ఏదో (?:అయిపో|అవుతో)|^ఏదో అయిపోతు|\\b(?:naak|nak)(?:u |u|)e+do (?:ayipo|avut|avuth)\\w*|\\bnaaku edo (?:ayipo|avut)\\w*'),
    ],
  },

  // ---------------------------------------------------------------- heart, brain, breath
  {
    id: 'chest_pain', level: 'red', reason: ['possible heart trouble', 'గుండె సమస్య కావచ్చు'],
    patterns: [
      all(SWEAT, w('(?:left |my |his |her )?(?:arms?|jaw|chest|shoulders?|upper back|left hand|davada|cheyyi|cheyi|bhujam|gunde\\w*|chaa?th?i\\w*)|between (?:the|my) shoulders?', 'దవడ|భుజం|ఎడమ చెయ్యి|ఎడమ చేయి|చెయ్యి|గుండె|ఛాతీ|ఛాతి'),
        `${PAIN}|${w('burn\\w*|manta\\w*|heav\\w*|tight\\w*|pull\\w*|pressure|uneasy|laag\\w*|lag\\w*|baruv\\w*|patte?s\\w*|edo ?laga', 'లాగ|బరువు|పట్టేస|ఏదోలా|మంట')}`, '!\\b(?:gym|workout|exercis\\w*|running|cricket|playing|summer|hot weather|fever)\\b'),
      all(SWEAT, w('gas (?:pain|trouble|problem)|have gas|gastric\\w*|acidity|upper (?:stomach|belly|part|tummy)|gas noppi|gas undi|gas ga', 'గ్యాస్|ఎసిడిటీ'), '!\\b(?:fever|gym|summer)\\b'),
      all(PAIN, w('(?:goes|going|gone|went|comes|coming|spread\\w*|mov\\w*|radiat\\w*|shoot\\w*) (?:\\w+ ){0,5}?(?:left (?:arm|hand|shoulder)|jaw)|(?:edama )(?:cheyyi|cheyi|chethi|bhujam)\\w* (?:\\w+ )?(?:vell\\w*|pak\\w*|vast\\w*|laag\\w*)', 'ఎడమ (?:చేతి|చెయ్యి|చేయి|భుజ)\\S* (?:\\S+ )?(?:వెళ్|పాకు|వస్తోం|లాగు)|దవడ\\S* (?:\\S+ )?(?:వెళ్|పాకు|లాగు)'),
        '!\\b(?:tooth|teeth|ear|chew\\w*|pannu|neck pain)\\b|పన్ను|పంటి|చెవి'),
      all(w('(?:elephant|big stone|heavy stone|weight|brick|rock)(?: \\w+){0,3} (?:sitting |kept |lying )?on (?:me|my chest|the chest|his chest|her chest)|heart is (?:being )?(?:press\\w*|squeez\\w*|tight\\w*)|(?:rubbing|holding|clutching|pressing) (?:his|her|my) chest|gunde\\w* (?:\\w+ )?(?:patt?es\\w*|pisik\\w*|nokk\\w*|pind\\w*)', 'గుండె\\S* (?:\\S+ )?(?:పట్టేస|పిండే|నొక్కే|నొక్కిన)')),
      all(w('arms?|hand|cheyyi|cheyi', 'చెయ్యి|చేయి'), w('jaw|davada', 'దవడ'), `${PAIN}|${w('heav\\w*|tight\\w*|baruv\\w*|laag\\w*', 'బరువు|లాగ')}`, '!\\b(?:tooth|teeth|chew\\w*|fell|hit)\\b'),
      all(w('chest|chaa?th?i\\w*|gunde\\w*|heart lo', 'ఛాతీ|ఛాతి|గుండె'), w('baruv\\w*|bharam\\w*|uncomfortable|discomfort', 'బరువు|భారం|ఇబ్బంది'), '!\\b(?:baby|cough|cold|acidity|gas|bra|breast|daggu|jalubu|emotional\\w*|sad|news)\\b|దగ్గు|జలుబు|గ్యాస్|ఎసిడిటీ|బాధగా'),
      all(w('chest|chaa?th?i\\w*|gunde\\w*|heart lo', 'ఛాతీ|ఛాతి|గుండె'), w('(?:cheyyi|cheyi|chetulu|davada|bhujam) (?:\\w+ )?laag\\w*', '(?:చెయ్యి|చేయి|భుజం|దవడ) (?:\\S+ )?లాగు')),
      all(SWEAT, PAIN, w('breathless|short of breath|can.?t breathe|aayasam|ayasam', 'ఆయాసం|ఊపిరి ఆడ'), '!\\b(?:fever|gym|running|asthma)\\b|జ్వరం'),
      all(w('chest|chaa?th?i\\w*|gunde\\w*', 'ఛాతీ|ఛాతి|గుండె'), w('(?:goes|going|gone|went|comes|coming|spread\\w*|mov\\w*|radiat\\w*|shoot\\w*) (?:\\w+ ){0,4}?(?:arms?|hand|jaw|shoulder|neck)')),
      all(w('chest|chaa?th?i\\w*|gunde\\w*', 'ఛాతీ|ఛాతి|గుండె'), PAIN, w('left|edama', 'ఎడమ'), w('arms?|hand|shoulder|cheyyi|cheyi|bhujam', 'చెయ్యి|చేయి|భుజం'), '!\\b(?:gym|workout|fell|lifting)\\b'),
      all(w('back|between (?:the|my) shoulders?'), w('between (?:the|my) shoulders?|jaw'), `${SWEAT}|${VOMIT}|\\bjaw\\b`, PAIN, '!\\b(?:tooth|teeth|neck pain)\\b'),
    ],
  },
  {
    id: 'stroke', level: 'red', reason: ['stroke signs', 'పక్షవాతం లక్షణాలు'], redWhenResolved: true,
    minor: /\b(sitting|slept on|sleeping on|cross[- ]legged|pins and needles|went to sleep|fell asleep|dentist|tooth|teeth|since birth|polio|plaster)\b/, minorLevel: 'none',
    patterns: [
      all(w('dragg?\\w* (?:his|her|my|the|one) (?:\\w+ )?(?:leg|foot)|smil\\w* (?:\\w+ )?crooked|crooked (?:smile|mouth|face|lips?)|(?:eyelid|cheek|mouth|face|lips?) (?:\\w+ ){0,5}?(?:hanging|droop\\w*|sagging|crooked|pulled|bent) (?:\\w+ ){0,2}?(?:on |to )?(?:one|left|right) side|lean\\w* (?:\\w+ )?to one side|falling to one side|oka (?:pakka|vaipu)\\w* (?:\\w+ )?(?:origi|vaali|laagu|vangi)\\w*', 'ఒక (?:పక్క|వైపు)\\S* (?:\\S+ )?(?:ఒరిగి|వాలి|లాగు|వంగి)')),
      all(`\\b(?:${CANT}) (?:understand (?:what )?(?:people|anyone|others|words|they|you|anything)|speak|talk|find (?:the |my )?words)\\b|\\b(?:can'?t|cannot|unable to|not able to) say (?:words|anything)`, NEW, '!\\b(?:throat|voice|cold|cough|hoarse|tonsil\\w*|shy|english|hindi|telugu|language|mouth ulcer\\w*)\\b'),
      all('తాగిన ?(?:వాడి|వాళ్ళ|వారి|వాళ్ల)లా|\\btaagina ?vaa?d\\w*laa?\\b', w('toolu\\w*|tuulu\\w*|nadu\\w*|nadust\\w*', 'తూలు|నడు')),
      all('మాట (?:\\S+ )?(?:రాలేదు|రావట్లే|రావడం లే|పడిపో|తడబ)|\\bmaata (?:\\w+ )?(?:raale\\w*|raava\\w*le\\w*|padipo\\w*|tadab\\w*)', `${NEW}|నిమిషాలు|గంట`, '!గొంతు|జలుబు|దగ్గు|\\b(?:gontu|gonthu|jalubu)\\b'),
      // Speech and a limb together: two signs, no "suddenly" needed.
      all(`\\b${CANT} (?:speak|talk) (?:or|and|nor) (?:\\w+ ){0,3}?(?:lift|raise|move) (?:\\w+ ){0,2}?(?:hands?|arms?|legs?)\\b|\\b${CANT} (?:lift|raise|move) (?:\\w+ ){0,2}?(?:hands?|arms?|legs?) (?:or|and|nor) (?:\\w+ ){0,3}?(?:speak|talk)\\b`, `!${PAIN}`),
      all(w('walk\\w* like (?:a )?(?:drunk\\w*|he is drunk|she is drunk)|like a drunk\\w*')),
      all('\\b(?:left|right|edama|kudi) (?:hand|arm|leg|foot|cheyyi|cheyi|kaalu|kalu)[,]? (?:and |mariyu )?(?:my |the |his |her |left |right |edama |kudi )?(?:hand|arm|leg|foot|cheyyi|cheyi|kaalu|kalu)\\b|(?:ఎడమ|కుడి) (?:చెయ్యి|చేయి|కాలు)[, ]+(?:మరియు )?(?:ఎడమ |కుడి )?(?:కాలు|చెయ్యి|చేయి)', WEAK, `!${PAIN}`),
      all(WEAK, w('(?:only |on |in |the |one |his |her |my |whole )(?:the |his |her |my )?(?:left|right|one) side|oka (?:pakka|vaipu)|(?:edama|kudi) (?:pakka|vaipu)', 'ఒక (?:పక్క|వైపు)|(?:ఎడమ|కుడి) (?:పక్క|వైపు)'), NEW, `!${PAIN}`),
      all(`\\b${CANT} (?:lift|raise|move|hold|use|feel) (?:\\w+ ){0,2}?(?:hand|arm|leg|foot|cup|glass|pen|spoon|fingers?)\\b|(?:cheyyi|cheyi|kaalu|kalu) (?:\\w+ )?(?:ettale|kadapale|kadalatle|levatle|lepale)\\w*|(?:చెయ్యి|చేయి|కాలు) (?:\\S+ )?(?:ఎత్తలే|కదపలే|కదలట్లే|లేవట్లే|లేపలే)`, NEW, `!${PAIN}|\\b(?:fell|fracture|broke\\w*|accident|plaster|gym)\\b|దెబ్బ`),
      all(w('face|mugam|moham|mukham', 'ముఖం|మొహం|మూతి'), w('numb\\w*|tingl\\w*|thimmir\\w*|timmir\\w*|modd?u\\w*', 'తిమ్మిరి|మొద్దు'), NEW),
      all(w('speech (?:is |has |became |sounds )?(?:\\w+ )?(?:funny|slurr\\w*|strange|not clear|unclear|odd|thick|mixed)|words (?:are )?(?:coming )?(?:out )?(?:wrong|mixed|slurr\\w*)')),
      all(w('half (?:of )?(?:my |the |his |her )?(?:vision|sight)|half (?:\\w+ )?eye|one eye (?:\\w+ )?(?:went|gone|became|turned|is|has gone) (?:\\w+ )?(?:dark|black|blind)|(?:vision|sight) (?:\\w+ )?(?:went|gone|became) (?:black|dark)|oka kannu (?:\\w+ )?(?:cheekat\\w*|kanip\\w*le\\w*)', 'ఒక కన్ను (?:\\S+ )?(?:చీకటి|కనిపించ)|సగం (?:చూపు|కన్ను)'), '!\\b(?:stand\\w*|got up|getting up|cataract|years?)\\b'),
      all(w('double vision|see\\w* double|vision is double|two of everything|rendu ?ga kanip\\w*', 'రెండుగా కనిపి|రెండు రెండుగా'), NEW),
    ],
  },
  {
    id: 'new_weakness', level: 'amber', reason: ['new weakness or numbness', 'కొత్తగా వచ్చిన బలహీనత లేదా తిమ్మిరి'],
    until: ['If the face droops, speech is unclear, or one side becomes weak, call 112 at once.', 'ముఖం ఒక పక్కకి వాలినా, మాట తడబడినా, ఒక వైపు బలహీనమైనా వెంటనే 112కి ఫోన్ చేయండి.'],
    minor: /\b(sitting|slept on|sleeping on|cross[- ]legged|pins and needles|went to sleep|fell asleep|dentist|tooth|teeth|gym|workout|exercise|running|walked)\b|కూర్చు/, minorLevel: 'none',
    patterns: [
      all(LIMB, w('weak\\w*|numb\\w*|no strength|balaheen\\w*|modd?ubar\\w*', 'బలహీన|మొద్దుబార|చచ్చుబడ'), `\\bsince ${NUM} (?:hours?|hrs?|minutes?|mins?)\\b|గంట\\S* (?:నుంచి|నుండి)|\\bganta\\w* (?:nunchi|nundi)\\b|${SUDDEN}`, `!${PAIN}`),
      all(LIMB, w('(?:getting |becoming )?weak\\w*|can.?t walk|nadavale\\w*', 'బలహీన|నడవలే'), w('every ?day|going up|climbing|spreading|starting from (?:the |my |his |her )?(?:feet|toes)|(?:hands?|arms?) (?:also|too|now)|(?:also|now|and now) (?:my |his |her )?(?:hands?|arms?)|chetulu k(?:oo|u)da', 'చేతులు కూడా|చేతులకు కూడా|రోజురోజుకీ')),
      all(w('spinning|dizz\\w*|gidd\\w*|kallu tir\\w*', 'కళ్ళు తిరు|తల తిరు'), `\\b${CANT} (?:even )?(?:walk|stand)|\\bwalk straight\\b|నడవలే|నిలబడలే`, `${VOMIT}|${HEADACHE}`),
      all(w('(?:water|food|drink|milk|it) (?:\\w+ ){0,4}?(?:comes?|coming|goes) (?:\\w+ )?(?:out )?(?:of |through |from )(?:my |the |his |her )?nose'), `\\b${CANT} swallow`),
    ],
  },
  {
    id: 'worst_headache', level: 'red', reason: ['a sudden, very strong headache', 'ఒక్కసారిగా వచ్చిన తీవ్రమైన తలనొప్పి'],
    patterns: [
      all(`${HEADACHE}|${w('tala ?lo|talalo', 'తలలో')}`, SUDDEN, w('like never before|(?:never|first time) (?:\\w+ ){0,4}?(?:like this|this bad|in (?:my |his |her )?life)|worst|life lo (?:\\w+ )?epp\\w*|epp(?:u|oo)du (?:\\w+ ){0,2}?raale\\w*', 'ఎప్పుడూ (?:\\S+ ){0,2}?రాలే|జీవితంలో')),
      // NHS: sudden and extremely painful is 999. Said in one sentence or in two; a phone that suddenly stopped is not it.
      all(`${HEADACHE}|${w('head (?:\\w+ ){0,3}?(?:hurt\\w*|pain\\w*|ach\\w*)')}`, `(?<!\\bnot )${SUDDEN}`, VERY_BAD, `!\\b${GADGET}\\b[^.?!]{0,25}${SUDDEN}|${SUDDEN} (?:\\w+ ){0,2}${GADGET}\\b|\\bvery bad ${GADGET}\\b`),
      all(`${HEADACHE}|${w('head|tala ?lo|talalo', 'తలలో|తల మీద')}`, w('thunder ?clap|like (?:a |an )?(?:\\w+ )?(?:clap|explosion|bomb|blast|gun ?shot|hammer (?:blow|hit))|clap of thunder|pidugu\\w*', 'పిడుగు')),
    ],
  },
  {
    id: 'headache_growing', level: 'amber', today: true, reason: ['headaches with vomiting that get worse', 'వాంతులతో పెరుగుతున్న తలనొప్పి'],
    patterns: [all(HEADACHE, VOMIT, w('every ?(?:day|morning)|each morning|rojuu?|prati ?roju|getting worse|worse every', 'రోజూ|ప్రతిరోజూ|ప్రతి ఉదయం|పెరుగుతోం'))],
  },
  {
    id: 'fever_neck', level: 'red', reason: ['fever or light that hurts, with a stiff neck', 'మెడ బిగుసుకుపోవడం, జ్వరం లేదా వెలుతురు పడకపోవడం'],
    patterns: [
      all(w(`neck (?:is |feels |has become |became )?(?:\\w+ )?stiff\\w*|stiff neck|${CANT} (?:bend|move|touch) (?:his|her|my|the) (?:neck|chin)|meda (?:\\w+ )?(?:bigu|bigis|vanch)\\w*`, 'మెడ (?:\\S+ )?(?:బిగు|వంచలే)'), `${FEVER}|${w('light (?:\\w+ )?(?:hurts?|hurting|bothers?|padatle\\w*|choodale\\w*)|rash|spots|drowsy|very sleepy|confus\\w*|mattu\\w*|magata\\w*', 'వెలుతురు|లైటు|మచ్చ|మగత|మత్తు')}`),
      all(w('rash|spots?|dots|patches|machal\\w*|daddur\\w*', 'మచ్చ|దద్దుర్ల|చుక్కల'), "\\b(?:do(?:es)? ?n.?t|does not|do not|not) (?:fad\\w*|disappear\\w*|go away|go|vanish\\w*) (?:when|if|on|under|with)\\b|\\bnot fading\\b|నొక్కినా (?:పోవ|తగ్గ|మాయ)"),
      all(w('purple (?:\\w+ )?(?:spots?|rash|patches|dots)'), `${FEVER}|${CHILD}`),
    ],
  },
  {
    id: 'fever_light', level: 'amber', reason: ['fever with headache and light that hurts', 'జ్వరం, తలనొప్పితో పాటు వెలుతురు భరించలేకపోవడం'],
    until: ['If the neck gets stiff, spots come on the skin, or there is confusion or deep sleepiness, call 112 at once.', 'మెడ బిగుసుకున్నా, ఒంటి మీద మచ్చలు వచ్చినా, అయోమయం లేదా మత్తుగా ఉన్నా వెంటనే 112కి ఫోన్ చేయండి.'],
    patterns: [all(FEVER, HEADACHE, w('light (?:\\w+ )?(?:hurts?|hurting|bothers?)|(?:hate|avoid) light', 'వెలుతురు|వెలుగు'), `${VOMIT}|${w('very|severe|bad|badly', 'తీవ్ర|బాగా|చాలా')}`)],
  },
  {
    id: 'sepsis', level: 'red', reason: ['fever with confusion or deep sleepiness', 'జ్వరంతో అయోమయం లేదా మగత'],
    patterns: [all(HOT, CONFUSED), all(HOT, w("(?:very|too|so) (?:sleepy|drowsy)|not (?:answering|responding|talking|making sense)\\w*|(?:does|is) ?n.?t (?:answering|responding|making sense|wak\\w*)|hard to wake|confus\\w*|talking (?:nonsense|rubbish|something)|emi? matlad\\w* teli\\w*|matladatle\\w*|ayomay\\w*", 'అయోమయ|మత్తుగా|ఏమి? ?మాట్లాడు\\S* (?:\\S+ )?తెలియ|ఏం మాట్లాడు\\S* (?:\\S+ )?తెలియ|పొంతన లే|మాట్లాడట్లే'))],
  },
  {
    id: 'weak_defence', level: 'amber', reason: ['fever during cancer treatment or with weak immunity', 'క్యాన్సర్ చికిత్స లేదా తక్కువ రోగనిరోధక శక్తితో జ్వరం'],
    until: ['Please do not wait for the morning, and take your treatment papers along.', 'ఉదయం వరకు ఆగకండి, చికిత్స కాగితాలు వెంట తీసుకెళ్ళండి.'],
    patterns: [all(`${FEVER}|${w('hot body|feel\\w* hot')}`, w('chemo\\w*|cancer (?:medicines?|tablets?|treatment|injections?|mandu\\w*)|transplant|leuk[a-z]*mia', 'క్యాన్సర్ (?:మందు|చికిత్స|ట్రీట్)|కీమో'))],
  },
  {
    id: 'breathing', level: 'red', reason: ["can't breathe", 'ఊపిరి ఆడటం లేదు'],
    patterns: [
      all(w('inhaler|puffer|nebuli[sz]\\w*', 'ఇన్‌?హేలర్|ఇన్హేలర్|ఇన్‌హేలర్|నెబ్యులైజ'), "\\bnot (?:help|work)\\w*|\\bno (?:relief|use|effect)\\b|\\bstill (?:\\w+ )?(?:tight|breath\\w*|wheez\\w*)|\\bevery (?:\\w+ )?(?:hour|minutes?)\\b|\\bagain and again\\b|taggatle\\w*|పని ?చేయ|తగ్గట్లే|తగ్గడం లే|గంటకో|అయినా", w('breath\\w*|tight\\w*|wheez\\w*|asthma|chest|oopiri|aayasam', 'ఊపిరి|ఆయాసం|ఉబ్బసం|ఆస్తమా|పిల్లికూత')),
      all(CHILD, w('ribs? (?:are |is )?(?:\\w+ )?(?:going|suck\\w*|pull\\w*) in\\w*|chest (?:is )?(?:going|suck\\w*|pull\\w*) in\\w*|dokkalu (?:\\w+ )?(?:lopal|ega)\\w*|ega ?(?:posa\\w*|oopiri|uupiri)|lips? (?:are |is )?(?:\\w+ )?blue', 'డొక్కలు (?:\\S+ )?(?:లోపలికి|ఎగ)|ఎగ ?(?:ఊపిరి|పోస|శ్వాస)|పెదవులు నీల')),
      all(w('drowsy|very sleepy|hard to wake|mattu\\w*', 'మత్తు|మగత'), w('breath\\w* (?:is |very )*(?:slow|shallow)\\w*|slow breath\\w*', 'ఊపిరి (?:\\S+ )?(?:నెమ్మది|మెల్ల)')),
      all(w('cannot finish (?:a |my |one |the )?(?:full )?(?:sentences?|words)|can.?t finish (?:a |my |one |the )?(?:full )?(?:sentences?|words)|(?:only|just) (?:say|speak) (?:one|two|a few) words?'), w('breath\\w*|wheez\\w*|whistl\\w*|asthma|chest|cough\\w*')),
      all(CHILD, 'ఛాతీ లోపలికి|ఛాతి లోపలికి|నీలంగా (?:మారి|అయ్యి|అయిపో)|నీలం(?:గా)? అయిపో|\\b(?:turn\\w*|gone|went|going|looks?|is) blue\\b|\\bneelanga\\b'),
      all('\\bsh?[vw]aa?sa?\\w* (?:aa?d|raa?|ande|andat|pee?lch)\\w*le\\w*'),
    ],
  },
  {
    id: 'lung_clot', level: 'red', reason: ['sharp pain on breathing, with signs of a clot', 'ఊపిరి తీస్తే నొప్పి, రక్తం గడ్డ సూచనలు'],
    patterns: [all(w('calf|calves|pikka\\w*', 'పిక్క'), `${PAIN}|${w('swollen|swelling', 'వాచి')}`, w('breathless|short of breath|can.?t breathe|aayasam|ayasam', 'ఆయాసం|ఊపిరి ఆడ')), all(w('leg|calf|kaalu|kalu', 'కాలు|పిక్క'), w('swollen|swelling|swell\\w*|vaach\\w*|vaapu', 'వాచి|వాపు'), w('breathless|short of breath|breath\\w* (?:is )?(?:hard|difficult|trouble)|can.?t breathe|aayasam|ayasam', 'ఆయాసం|ఊపిరి ఆడ'), NEW), all(`${PAIN}|${w('stab\\w*|sharp|gucch\\w*', 'గుచ్చి')}`, w('breath\\w*|inhal\\w*|oopiri\\w*|sh?vaasa\\w*', 'ఊపిరి|శ్వాస'), w('leg (?:was |is |has )?(?:\\w+ )?(?:swollen|swell\\w*)|swollen (?:leg|calf)|flight|long (?:bus |train |car )?(?:journey|travel)|after (?:my |the )?(?:operation|surgery|delivery)|cough\\w* (?:\\w+ )?blood|blood (?:\\w+ )?(?:when|while) (?:i )?cough\\w*', 'కాలు వాచ|(?:దగ్గి|దగ్గు)\\S* (?:\\S+ )?రక్తం|ఆపరేషన్ తర్వాత'))],
  },
  {
    id: 'choking', level: 'red', reason: ['a blue face', 'ముఖం నీలంగా మారడం'],
    patterns: [all('\\b(?:mukham|moham|mokham|pedavulu|pedalu|mugam) (?:\\w+ )?neel\\w*|(?:ముఖం|మొహం|పెదవులు|పెదాలు|మూతి) (?:\\S+ )?నీలం|\\b(?:face|lips|mouth) (?:is |are |has |have )?(?:\\w+ )?(?:turn\\w* |gone |going |became |looks? )?blue\\b', '!\\b(?:paint|colou?r|lipstick|holi|facepack)\\b|రంగు')],
  },
  {
    id: 'breathless', level: 'amber', reason: ['shortness of breath', 'ఆయాసం'],
    patterns: [all(w('sit up (?:\\w+ ){0,4}?(?:to |for )?breath\\w*|breathless (?:when|while) (?:i )?(?:lie|lying|lay)|paduk\\w* (?:\\w+ )?(?:aayasam|ayasam)', 'పడుకుంటే (?:\\S+ )?(?:ఆయాసం|ఊపిరి)'))],
  },

  // ---------------------------------------------------------------- allergy, medicines, poison, bites
  {
    id: 'allergy', level: 'red', reason: ['severe allergic reaction', 'తీవ్రమైన అలర్జీ'],
    patterns: [all(w('bees?|wasps?|stung|sting|ate|eaten|injection|tablet|antibiotic|tinn\\w*|kutt\\w*', 'కుట్టి|తిన్న|ఇంజెక్షన్|మాత్ర'), w('hives|rash\\w*|itch\\w*|red all over|onti ?ninda', 'దద్దుర్ల|దురద'), w('gidd\\w*|dizz\\w*|faint\\w*|breath\\w*|vomit\\w*|kallu tir\\w*', 'కళ్ళు తిరు|ఊపిరి|వాంతి'), '!\\b(?:weeks?|months?|fever|days?)\\b|జ్వరం'), all(w('(?:ate|eaten|eating) (?!ice)\\w+(?: \\w+)?'), w('lips?|tongue|mouth|face'), w('numb\\w*'), '!\\b(?:ice|dentist|chilli|spicy|tooth)\\b'), all(
      w('bees?|wasps?|hornets?|sting|stung|ate|eaten|after eating|had (?:\\w+ )?(?:breakfast|lunch|dinner|food|fish|prawns?|nuts?)|fish|prawns?|peanuts?|mushrooms?|injection|tablet|antibiotic|tinn\\w*|thinn\\w*|chepa\\w*|royyal\\w*|tene ?t[ei]+ga\\w*', 'తిన్న|తేనెటీగ|కందిరీగ|చేప|రొయ్య|వేరుశనగ|ఇంజెక్షన్|మాత్ర|కుట్టి|కుట్టాక'),
      w(`throat (?:\\w+ ){0,3}?(?:tight\\w*|clos\\w*|swell\\w*|swollen|itch\\w*)|${CANT} swallow|voice (?:\\w+ )?(?:chang\\w*|going|gone)|tongue (?:\\w+ ){0,2}?(?:thick|swell\\w*|swollen|big\\w*|tingl\\w*|itch\\w*)|lips? (?:\\w+ ){0,2}?(?:swell\\w*|swollen|big\\w*)|face (?:\\w+ ){0,2}?(?:swell\\w*|swollen|puff\\w*)|(?:gonthu|gontu) (?:\\w+ )?(?:patt|bigu|moosu|musu|vaach|vach)\\w*`, 'గొంతు (?:\\S+ )?(?:పట్టే|బిగు|మూసు|వాచ)|నాలుక (?:\\S+ )?(?:మందం|వాచ|లావు)|పెదవు\\S* (?:\\S+ )?(?:వాచ|ఉబ్బ)|ముఖం (?:\\S+ )?(?:వాచ|వాస్తో|ఉబ్బ)'),
      '!\\b(?:sore|cold|fever|tonsil\\w*|bone|weeks?|months?|days?)\\b|జ్వరం|జలుబు')],
  },
  {
    id: 'many_stings', level: 'amber', reason: ['many stings', 'ఎక్కువ కుట్లు'],
    until: ['If there is trouble breathing, swelling of the face, or fainting, call 112 at once.', 'ఊపిరి కష్టమైనా, ముఖం వాచినా, స్పృహ తప్పినా వెంటనే 112కి ఫోన్ చేయండి.'],
    patterns: [all(w('(?:many|lots? of|swarm of|hundreds? of|[1-9]\\d|ten|twenty|thirty|fifty) (?:\\w+ )?(?:bees|wasps|hornets|stings)|(?:bees|wasps) (?:\\w+ ){0,5}(?:all over|many|thirty|twenty|fifty|[1-9]\\d)', '(?:చాలా|బోలెడు|\\d\\d) (?:తేనెటీగలు|కందిరీగలు)'))],
  },
  {
    id: 'skin_peeling', level: 'red', reason: ['blisters or peeling skin after a medicine', 'మందు తర్వాత బొబ్బలు, ఊడుతున్న చర్మం'],
    patterns: [all(MEDICINE, w('blister\\w*|sores?|peel\\w*|bobb\\w*|pokk\\w*', 'బొబ్బ|పుండ్లు|ఊడు|పొక్కు'), w('mouth|lips?|eyes?|whole body|all over|nooru|noti\\w*|notlo|kallu|onti\\w*|ontlo', 'నోటి|నోట్లో|నోరు|పెదవ|కళ్ళు|ఒళ్ళంతా|ఒంటి'), w('after|since|started|starting|new|tarva\\w*|taruva\\w*|kotta|vesuku\\w*', 'తర్వాత|తరువాత|కొత్త|వేసుకున్న|మొదలు'), '!\\b(?:hiv|chemo\\w*|for (?:my |the )?(?:mouth|blisters?|sores?))\\b')],
  },
  {
    id: 'swallowed', level: 'red', reason: ['swallowed something dangerous', 'ప్రమాదకరమైనది మింగడం'], redWhenResolved: true,
    patterns: [
      all(SWALLOWED, w('(?:bathroom|toilet|battery|cleaning|floor) (?:acid|cleaner|liquid)|(?<!folic )(?<!amino )acid (?:ni|ani)|harpic|phenyl', 'యాసిడ్|హార్పిక్|ఫినాయిల్'), '!ఫోలిక్|అమైనో|స్టమక్'),
      all(SWALLOWED, w('(?:button )?batter(?:y|ies)|button cell|magnets?|datura|dhatura|ummett\\w*|oleander|ganneru\\w*|castor seeds?|ratol|rat ?ol|gulikala?\\w*|saani ?(?:podi|powder)|sani ?(?:podi|powder)|cow ?dung powder|(?:wheat|grain|celphos|sulph?as) (?:tablets?|pills?)|celphos|paraquat|organophosph\\w*|super ?vasmol|vasmol|hair dye|all ?out|good ?knight|mosquito liquid|(?:eli|elukala|yelukala) (?:mandu|paste|biscuits?)|rat (?:paste|biscuits?|poison|cake)|(?:umma|uma) chettu\\w*|chedala mandu|boddinkala mandu|termite (?:poison|medicine)|cockroach (?:poison|medicine|chalk)|lakshman rekha', 'సూపర్ ?వాస్మోల్|వాస్మోల్|హెయిర్ డై|ఆల్ ?అవుట్|గుడ్ ?నైట్ లిక్విడ్|బటన్ సెల్|ఎలుకల పేస్ట్|రాటోల్|ర్యాటోల్|చెదల మందు|బొద్దింకల మందు|ఎలుకల మందు|పురుగు(?:ల)? మందు|చీమల మందు|బ్యాటరీ|అయస్కాంత|ఉమ్మెత్త|గన్నేరు|ర్యాటాల్|రాటాల్|గుళికల|సాని పొడి|సల్ఫాస్'), '!\\b(?:phone|mobile|laptop|car|bike|low|charge)\\b'),
      all(w('purug\\w* ?mandu|pesticide\\w*|insecticide\\w*|rat (?:poison|cake|medicine)|elukala mandu|phenyl|kerosene|acid', 'పురుగు\\S* ?మందు|ఎలుకల ?మందు|ఫినాయిల్|కిరోసిన్|యాసిడ్'), w('(?:in|into|inside) (?:my |his |her |the )?mouth|noti\\w*|nota|notlo', 'నోట్లో|నోటిలో')),
      all(w('(?:ate|eaten|swallowed|drank) (?:something|some (?:leaves|seeds|berries|plant|fruit|mushrooms?))'), w('drool\\w*|foam\\w*|froth\\w*|fits?|twitch\\w*|unconscious|very sleepy|confus\\w*')),
      all(w('(?:took|taken|ate|eaten|drank|swallowed) (?:something|it|them|some)'), "\\b(?:don'?t|do not|not) tell\\b|\\bon purpose\\b|\\bpurposely\\b"),
      all(w('(?:edo|yedo|edho|mandu\\w*|mandhu\\w*|tablets?|maatra\\w*|matra\\w*) (?:\\w+ )?(?:ming|tages|thages|taages|tinesa|tinesi)\\w*', '(?:ఏదో|మందు\\S*|మాత్ర\\S*|టాబ్లెట్\\S*) (?:\\S+ )?(?:మింగ|తాగేశా|తాగేసా|తినేశా|తినేసా)'), w('chepp?(?:aku|akandi|oddu|oddhu|avaddu)\\w*', 'చెప్ప(?:కు|కండి|వద్దు)|చెప్పొద్దు')),
      all(w('tablets|pills|medicines|capsules|maatralu|matralu|mandulu|sleeping (?:tablets?|pills?)', 'మాత్రలు|టాబ్లెట్లు|నిద్రమాత్రలు|నిద్ర మాత్రలు'), w('took|taken|swallowed|ate|eaten|vesuku\\w*|vesesuk\\w*|ming\\w*', 'వేసుకున్న|వేసేసు|మింగ'),
        '\\ball (?:of (?:them|it|the)|the (?:tablets|pills|strip))\\b|\\b(?:whole|full|entire) (?:strip|bottle|packet|sheet|box)\\b|\\b(?:about|around|nearly|almost|total|some) (?:fifteen|twenty|thirty|forty|fifty|[1-9]\\d)\\b(?! ?(?:mg|minutes?|days?|years?|hours?))|[,.]\\s*(?:twenty|thirty|forty|fifty|[2-9]\\d|iravai|muppai)\\W*$|(?:[,.]\\s*|వేసుకున్నా\\S* )(?:ఇరవై|ముప్పై|నలభై|యాభై)\\W*$|మొత్తం (?:మాత్ర|షీట్|స్ట్రిప్)|అన్నీ (?:వేసు|మింగ)', '!\\b(?:course|finished|completed|over (?:the )?\\w+ days)\\b'),
    ],
  },
  {
    id: 'child_medicine', level: 'red', reason: ["a child took a grown-up's medicine", 'పిల్లలు పెద్దవారి మందు మింగడం'], redWhenResolved: true,
    patterns: [all(CHILD, "\\b(?:took|taken|swallow\\w*|ate|eaten|ming\\w*|mingesa\\w*|tinesa\\w*) (?:\\w+ ){0,4}?(?:my|our|grand\\w*'?s?|father'?s|mother'?s|naa|nanna\\w*|amma\\w*|tata\\w*) (?:\\w+ ){0,3}?(?:tablets?|pills?|medicines?|mandu\\w*|maatra\\w*)\\b(?! (?:to|from|for|out|away|box|list|bag))|(?:నా|మా|నాన్న|అమ్మ|తాత|నానమ్మ|అమ్మమ్మ)\\S* (?:\\S+ ){0,3}?(?:మాత్ర|మందు|టాబ్లెట్)\\S* (?:\\S+ )?(?:మింగ|తిన్న|తినేస)|\\b(?:naa|maa|nanna|amma|tata)\\w* (?:\\w+ ){0,3}?(?:mandu|tablets?|maatra|matra)\\w* (?:\\w+ )?(?:ming|tinn|thinn|tines)\\w*",
      // "tell my daughter I took my medicine": the speaker took it, no child did
      '!^(?=.*\\b(?:i|we) (?:have |had |just |already |also )?(?:took|taken|ate|swallowed)\\b)(?!.*\\b(?:she|he|they|son|daughter|child|baby|kid|boy|girl|grandson|granddaughter)\\w* (?:has |had |just |accidentally |also )?(?:took|taken|ate|eaten|swallow\\w*))')],
  },
  {
    id: 'swallowed_object', level: 'amber', today: true, reason: ['a swallowed object', 'ఏదో వస్తువు మింగడం'], redWhenResolved: true,
    until: ['Do not try to make them vomit. If there is drooling, coughing, trouble swallowing or breathing, or belly pain, or if it was sharp or a battery, call 112 at once.', 'వాంతి చేయించడానికి ప్రయత్నించకండి. చొంగ కారినా, దగ్గు వచ్చినా, మింగడం లేదా ఊపిరి కష్టమైనా, కడుపు నొప్పి వచ్చినా, అది పదునైనదైనా, బ్యాటరీ అయినా వెంటనే 112కి ఫోన్ చేయండి.'],
    patterns: [
      all(w('swallow\\w*|ming\\w*|mingesa\\w*|gulped|ate (?=mercury|glass|thermometer|foil)', 'మింగ'), w('coins?|rupee|bead\\w*|buttons?|pins?|needle|nail|marble|toy|ring|screw|naan?em|billa|poosa|goli|mercury|thermometer|glass|foil', 'నాణెం|నాణెం|రూపాయి|పూస|పిన్ను|సూది|గోళీ|ఉంగరం|బొమ్మ')),
      all(w('(?:bead|seed|stone|button|pea|toy|chalk|peanut)\\w* (?:\\w+ ){0,4}?(?:in|into|inside|up) (?:his|her|my|the) (?:nose|ear)|put (?:\\w+ ){0,4}(?:in|into|inside|up) (?:his|her) (?:nose|ear)', '(?:ముక్కులో|చెవిలో) (?:\\S+ )?(?:పూస|గింజ|పెట్టుకు|ఇరుక్కు)')),
    ],
  },
  {
    id: 'acid_burn', level: 'red', reason: ['acid on the body', 'ఒంటి మీద యాసిడ్'],
    patterns: [all('\\b(?:put|threw|throw\\w*|pour\\w*|spill\\w*|splash\\w*|fell) (?:\\w+ ){0,3}?(?<!folic )(?<!amino )acid\\b|(?<!folic )(?<!amino )\\bacid (?:\\w+ ){0,3}?(?:on (?:me|my|his|her|the)|fell|spill\\w*|splash\\w*|thrown|attack|padd?\\w*|posa\\w*)|యాసిడ్ (?:\\S+ ){0,2}?(?:పడ|పోశ|పోసా|చల్ల|దాడి)', '!\\bstomach acid|reflux\\b')],
  },
  {
    id: 'burn_severe', level: 'red', reason: ['a severe burn', 'తీవ్రమైన కాలిన గాయం'], redWhenResolved: true,
    patterns: [
      all(w('kerosene|petrol|diesel|kirasan\\w*|kirosin\\w*', 'కిరసనాయిల|కిరోసిన్|కిరసనాయిలు|పెట్రోల్|డీజిల్'), w('pour\\w*|set (?:\\w+ ){0,2}?(?:fire|alight)|flames?|on fire|caught fire|posuk\\w*|posk\\w*|mantal\\w*|nippu', 'పోసుకు|పోస్కు|మంటలు|నిప్పు|అంటించు|అంటుకు'), '!\\b(?:stove|lamp|price|car|bike|scooter)\\b|స్టవ్|ధర'),
      all(w('(?:saree|sari|dress|clothes|shirt|dupatta|chunni|lungi|hair) (?:\\w+ ){0,2}?(?:caught|catch\\w*|on) fire|(?:cheera|battalu|chunni) (?:\\w+ )?(?:antuk\\w*|nippu)', '(?:చీర|బట్టలు|చున్నీ|లుంగీ|జుట్టు)\\S* (?:\\S+ )?(?:నిప్పు|మంట|అంటుకు)')),
    ],
  },
  {
    id: 'fumes', level: 'amber', reason: ['breathing in cleaning fumes', 'క్లీనింగ్ కెమికల్ వాయువులు పీల్చడం'],
    until: ['First go out into fresh air now. If breathing is hard or the chest is tight, call 112 at once.', 'ముందు ఇప్పుడే బయట గాలిలోకి వెళ్ళండి. ఊపిరి కష్టమైనా, ఛాతీ బిగుసుకున్నా వెంటనే 112కి ఫోన్ చేయండి.'],
    patterns: [all(w('bleach\\w*|toilet cleaner|harpic|acid|domex|phenyl', 'బ్లీచ్|హార్పిక్|యాసిడ్|ఫినాయిల్'), w('mix\\w*|fumes|smell|gas|kalip\\w*', 'కలిపి|కలిపా|వాసన'), w('cough\\w*|breath\\w*|burn\\w*|eyes|throat|daggu', 'దగ్గు|ఊపిరి|మంట'))],
  },
  {
    id: 'gas_poison', level: 'red', reason: ['poisonous gas in the room', 'గదిలో విషవాయువు'],
    patterns: [all(w('charcoal|coal|sigri|angeethi|generator|geyser|gyser|room heater|bogg\\w*|kumpati|brazier', 'బొగ్గు|కుంపటి|జనరేటర్|గీజర్|కార్బన్ మోనాక్సైడ్'), `${HEADACHE}|${VOMIT}|${w('sick|dizz\\w*|giddy|faint\\w*|drowsy|sleepy|not (?:answering|responding|opening|coming)\\w*|unconscious|padipo\\w*|matla\\w*le\\w*|maatla\\w*le\\w*|(?:tala|kallu) ti?rug\\w*', 'కళ్ళు తిర|తల తిర|పడిపో|మాట్లాడట్లే|మాట్లాడడం లే|పలకట్లే|పలకడం లే|తలుపు తీయ|స్పృహ')}`)],
  },
  {
    id: 'gas_leak', level: 'amber', reason: ['a gas leak', 'గ్యాస్ లీక్'],
    first: ['This may be a gas leak. Go outside now with everyone. Do not touch any switch, light no flame, and leave the doors open behind you. From outside, call the gas leak helpline 1906, or 112.', 'ఇది గ్యాస్ లీక్ కావచ్చు. అందరూ ఇప్పుడే బయటికి వెళ్ళండి. ఏ స్విచ్ ముట్టుకోకండి, మంట వెలిగించకండి, తలుపులు తెరిచి వదిలేయండి. బయటి నుంచి గ్యాస్ లీక్ హెల్ప్‌లైన్ 1906కి లేదా 112కి ఫోన్ చేయండి.'],
    patterns: [all(w('gas (?:is |pipe |cylinder )?leak\\w*|leaking gas|smell of (?:cooking )?gas|gas smell (?:in|at|from|is)|cylinder (?:\\w+ ){0,2}?(?:leak\\w*|smell\\w*)|gas (?:leak )?vaa?sana', 'గ్యాస్ (?:\\S+ )?(?:లీక్|వాసన)'), '!\\b(?:stomach|belly|fart\\w*|motion|stool)\\b|కడుపు')],
  },
  {
    id: 'methanol', level: 'red', reason: ['poisonous liquor', 'కల్తీ మద్యం'],
    patterns: [all(w('(?:local|country|homemade|home made|illicit|cheap|village) (?:\\w+ )?(?:liquor|alcohol|daru|daaru)|hooch|naa?tu ?sa+ra\\w*|gudumba', 'నాటు ?సారా|సారా తాగ|గుడుంబా|కల్తీ (?:మద్యం|సారా|కల్లు)'), `${BLUR}|${w('eyes|vision|sight|blind', 'కళ్ళు|చూపు')}|${VOMIT}`)],
  },
  {
    id: 'snakebite', level: 'red', reason: ['snake or scorpion bite', 'పాము లేదా తేలు కాటు'], redWhenResolved: true,
    patterns: [
      all(w('bit|bite|bitten|stung|karich\\w*|kaatesi\\w*|kutt\\w*', 'కరిచ|కాటేసి|కాటు వేసి|కుట్టి'), w('slither\\w*|crawl\\w* away|creeping away|(?:two|2) (?:\\w+ )?(?:marks|dots|holes|punctures)|fang\\w*|paakipo\\w*|rendu (?:gaatl\\w*|chukkal\\w*)', 'పాకిపో|పాకుతూ|రెండు (?:గాట్లు|గాట్ల|చుక్కలు|రంధ్రాలు)|సర్రున'), '!\\b(?:mosquito\\w*|dog|cat)\\b|దోమ|కుక్క'),
      all(w('krait|cobra|viper|katla ?paa?mu|nagu ?paa?mu|rakta ?pinjari', 'కట్లపాము|నాగుపాము|నాగుబాము|రక్తపింజర'), w('bit|bite|bitten|think|karich\\w*|kaatu', 'కరిచ|కాటు')),
      all(w('bites?|bit|bitten|stung|prick\\w*|something (?:bit|stung)|kutt\\w*|karich\\w*|sleep\\w* on the floor|slept on the floor', 'కుట్టి|కరిచి|నేల మీద పడుకు'), w(`eyelids? (?:\\w+ ){0,3}?(?:droop\\w*|clos\\w*|heavy|falling)|eyes? (?:\\w+ ){0,2}?(?:closing|drooping|shutting)|kallu (?:\\w+ )?(?:moosu|musu|moothal|muthal)\\w*`, 'కళ్ళు (?:\\S+ )?(?:మూసుకు|మూతల|వాలి)|కనురెప్ప')),
      all(w('prick\\w*|bites?|bit|bitten|something (?:bit|stung)|kutt\\w*|karich\\w*', 'కుట్టి|కరిచి'), w('night|sleeping|asleep|hut|farm|field|grass|bushes|polam\\w*|ratri|raatri', 'రాత్రి|పొలం|నిద్రలో'), `${VOMIT}|${w('stomach pain|breath\\w*|paraly\\w*|throat|weak\\w*', 'ఊపిరి|కడుపు నొప్పి')}`),
    ],
  },
  {
    id: 'rabies', level: 'red', remoteLevel: 'red', reason: ['signs of rabies after an animal bite', 'జంతువు కాటు తర్వాత రేబిస్ సూచనలు'],
    patterns: [all(w('dog|cat|monkey|bat|fox|mongoose|animal|kukka\\w*|kothi|pilli', 'కుక్క|కోతి|పిల్లి|గబ్బిలం|నక్క'), w('bit|bite|bitten|scratch\\w*|karich\\w*', 'కరిచ|గీరి'), w(`(?:scared|afraid|fear) of (?:the )?water|${CANT} (?:drink|swallow) (?:\\w+ )?water|neell?ante bhayam`, 'నీళ్ళంటే భయం|నీళ్లంటే భయం|నీ(?:ళ్ళు|ళ్లు|రు) (?:\\S+ )?భయం|నీళ్ళు తాగలే'))],
  },
  {
    id: 'animal_bite', level: 'amber', reason: ['animal bite', 'జంతువు కాటు'], today: true, redWhenResolved: true,
    patterns: [
      all(w('dog|cat|monkey|bat|fox|mongoose|rat|kukka|kothi|pilli', 'కుక్క|కోతి|పిల్లి|గబ్బిలం|ఎలుక'), w('scratched|scratch(?:es|ing)? (?:on |from |by |me|my|his|her|him|us)|lick\\w* (?:\\w+ ){0,3}?(?:wound|cut|sore|scratch)|geer\\w*|naakin\\w*', 'గీరి|గీక|(?:గాయ|పుండు)\\S* (?:\\S+ )?నాకి'), '!\\b(?:my (?:pet )?(?:dog|cat) (?:is|keeps|has been) scratch\\w* (?:it|him|her)self)\\b'),
      all(w('dog|cat|monkey|bat|fox|mongoose|rat|kukka|kothi|pilli', 'కుక్క|కోతి|పిల్లి|గబ్బిలం|ఎలుక'), w('bit|bitten|bites|karich\\w*|karis\\w*|korik\\w*', 'కరిచ|కరిచి|కొరికి|కొరికేసి|పళ్ళ గాట్లు'), '!\\b(?:toys?|slippers?|shoes?|wire|charger|food|sofa|cloth|shirt|each other|another dog)\\b|బొమ్మ|వైరు|చొక్కా'),
      all(w('bat'), w('in (?:my|the|our) (?:bed ?room|room|house)|near my bed'), w('woke|sleep\\w*|slept|wake|morning')),
    ],
  },
  {
    id: 'bite_black', level: 'amber', today: true, reason: ['a bite that is turning dark', 'నల్లబడుతున్న కాటు'],
    patterns: [all(w('spider|insect|bite|bitten|bit|stung|saal\\w*', 'సాలీడు|సాలెపురుగు|కుట్టి|పురుగు'), w('(?:turning|turned|becoming|became|going|is) (?:\\w+ )?(?:black|purple)|nalla(?:ga|ba)\\w*', 'నల్లగా|నల్లబడ'))],
  },

  // ---------------------------------------------------------------- pregnancy and birth
  {
    id: 'pregnancy_severe', level: 'red', reason: ['a fit in pregnancy', 'గర్భంతో ఉన్నప్పుడు ఫిట్స్'],
    patterns: [
      all(EXPECTING, w('had (?:a |one )?fits?|fits|having (?:a )?fit|seizures?|convuls\\w*', 'ఫిట్స్|మూర్ఛ')),
      all(`${EXPECTING}|\\b(?:2\\d|3\\d|40) ?(?:weeks?|wks?)\\b`, w('jerk\\w*|twitch\\w*|shaking (?:all over|badly|uncontrollabl\\w*)|fitting|gilagila\\w*|kottukuntu\\w*', 'గిలగిల|కొట్టుకుంటు|కొట్టుకుంటో'),
        '!\\b(?:baby|bidda|fetus|foetus|kick\\w*|hiccup\\w*|movements?|moving|fever|cold|chills?|jwaram)\\b|బిడ్డ|తన్న|చలి|జ్వరం'),
    ],
  },
  {
    id: 'baby_still', level: 'amber', reason: ['the baby in the womb is moving less', 'కడుపులో బిడ్డ కదలికలు తగ్గడం'], redWhenResolved: true,
    until: ['Please do not wait for the morning to see if it starts again: the hospital can check the heartbeat at once.', 'మళ్ళీ కదులుతుందేమో అని ఉదయం వరకు ఆగకండి: ఆసుపత్రిలో బిడ్డ గుండె చప్పుడు వెంటనే చూస్తారు.'],
    patterns: [
      all('\\bbaby (?:\\w+ ){0,3}?(?:not|less|stopped) (?:\\w+ )?(?:kicks?|kicking|kicked)\\b|\\bbaby bump\\b.*\\bquiet\\b', '!\\bmonths? old\\b'),
      all(EXPECTING, '\\b(?:no|not|less|stopped) (?:\\w+ )?(?:movements?|moving|moved|kicks?|kicking)\\b|\\b(?:baby|bump) (?:\\w+ )?(?:is |very )?quiet\\b|\\bkadal\\w*le\\w*|\\bkad[ai]lik\\w* (?:\\w+ )?(?:ledu|ledhu|levu|tagg\\w*)|\\bkadal\\w* (?:ledu|ledhu)|కదలట్లే|కదలడం లే|కదలిక(?:లు)? (?:\\S+ ){0,2}?(?:లేదు|లేవు|తగ్గ|తెలియట్లే|తెలియడం లే)|\\bkad[ai]lik\\w* (?:\\w+ ){0,2}?(?:teliy\\w* ?le\\w*)'),
    ],
  },
  {
    id: 'pregnancy', level: 'amber', reason: ['a warning sign in pregnancy', 'గర్భంలో ప్రమాద సూచన'],
    patterns: [
      all(EXPECTING, HEADACHE, `${BLUR}|${w('spots|stars|flash\\w*|swollen|swelling|upper (?:belly|stomach|tummy)|vaapu\\w*', 'వాపు|వాచి|మెరుపు|చుక్కలు')}`),
      all(EXPECTING, w('upper (?:belly|stomach|tummy|abdomen)|under (?:my |the )?ribs'), PAIN),
      all(EXPECTING, HEADACHE, w('high bp|high blood pressure|(?:bp|blood pressure) (?:is |was |has |got )?(?:very |too |so |really )?(?:high|up|gone up|increased|ekkuva\\w*|peri\\w*)', 'బీపీ (?:\\S+ )?(?:ఎక్కువ|పెరిగ)')),
      all(EXPECTING, BLUR, NEW),
      all(EXPECTING, '\\b(?:1[6-9]\\d|2\\d\\d)\\s*(?:by|/|over|on|బై)\\s*\\d{2,3}\\b|\\b1\\d\\d\\s*(?:by|/|over|on|బై)\\s*1[1-9]\\d\\b|(?:\\bbp|బీపీ)\\D{0,12}(?:1[6-9]\\d|2\\d\\d)(?!\\d)'),
      all(EXPECTING, PAIN, '\\bevery (?:\\w+ )?(?:minutes?|mins?)\\b|\\bcontractions?\\b|నిమిషాలకో|నిమిషాలకి ఒక|\\bnimish\\w*(?:ko|ki)\\b'),
      all(EXPECTING, VOMIT, '\\bnothing (?:stays|is staying)\\b|\\bcan.?t keep\\b|\\bno urine\\b|\\bnot (?:passed|passing) urine\\b|\\bdark urine\\b|\\bevery (?:thing|time)\\b|ఏమీ (?:నిలవ|ఉండట్లే)|మూత్రం (?:రాలే|రావట్లే|పోయలే)'),
    ],
  },
  {
    id: 'waters', level: 'amber', reason: ['the waters breaking', 'ఉమ్మనీరు పోవడం'],
    until: ['Use a clean pad and look at the colour. Green or bloody water, fever, or a baby that moves less: hurry, and call 112 if you cannot get there.', 'శుభ్రమైన ప్యాడ్ పెట్టుకుని రంగు చూడండి. నీరు పచ్చగా లేదా రక్తంతో ఉన్నా, జ్వరం వచ్చినా, బిడ్డ కదలికలు తగ్గినా తొందరగా వెళ్ళండి, వెళ్ళలేకపోతే 112కి ఫోన్ చేయండి.'],
    patterns: [
      all(w('(?:my |her |the )?waters? (?:\\w+ )?(?:broke|broken|gone|leak\\w*)|(?:water|fluid) (?:is |was |keeps )?(?:leaking|gush\\w*|running|came) (?:\\w+ )?(?:down|out|from)|umma ?neeru', 'ఉమ్మ ?నీరు|(?:అమ్మ|ఉమ్ము) ?నీరు (?:పోయి|పోతో|కారి|కారు|లీక్)'), `${EXPECTING}|${w('weeks|month|baby|delivery|due|date|kaanpu|nela\\w*', 'నెల|వారా|బిడ్డ|కాన్పు|డెలివరీ|ఉమ్మ ?నీరు')}`, '!\\b(?:pipe|tap|roof|nose|bottle|tank)\\b'),
      all(w('neellu (?:\\w+ )?(?:kaari|poyay|poyi|leak)\\w*', '(?:నీళ్ళు|నీళ్లు|నీరు) (?:\\S+ )?(?:కారిపో|కారుతు|పోయాయి|పోతున్నాయి|లీక్)'), `${EXPECTING}|${w('nelalu nind\\w*|due date|kaanpu', 'నెలలు నిండ|కాన్పు|డెలివరీ|మూత్రం కాద')}`, '!కళ్ళ|కంట్లో|ముక్కు|చెవి|విరేచన'),
    ],
  },
  {
    id: 'pregnancy_soon', level: 'amber', today: true, reason: ['a trouble in pregnancy that a doctor should check', 'గర్భంతో ఉన్నప్పుడు డాక్టర్ చూడాల్సిన ఇబ్బంది'],
    patterns: [
      all(EXPECTING, '\\b1[45]\\d\\s*(?:by|/|over|on|బై)\\s*(?:\\d\\d|10\\d)\\b|\\b1[23]\\d\\s*(?:by|/|over|on|బై)\\s*(?:9\\d|10\\d)\\b'),
      all(EXPECTING, w('itch\\w*|durada\\w*', 'దురద'), w('palms?|soles?|whole body|all over|hands and feet|onti? ?antha|arichet\\w*', 'అరచే|అరికా|ఒళ్ళంతా|ఒంటినిండా')),
      all(EXPECTING, w('burn\\w* (?:\\w+ ){0,4}?urin\\w*|urin\\w* (?:\\w+ ){0,3}?burn\\w*|mutram\\w* (?:\\w+ )?manta', 'మూత్రం(?:లో)? (?:\\S+ )?మంట|మూత్రంలో మంట')),
    ],
  },
  {
    id: 'ectopic', level: 'amber', reason: ['belly pain with a missed period', 'నెలసరి ఆలస్యంతో పాటు కడుపు నొప్పి'], redWhenResolved: true,
    until: ['It can be a pregnancy outside the womb. If you feel faint or the pain is sudden and strong, call 112 at once.', 'ఇది గర్భసంచి బయట గర్భం కావచ్చు. కళ్ళు తిరిగినా, ఒక్కసారిగా తీవ్రమైన నొప్పి వచ్చినా వెంటనే 112కి ఫోన్ చేయండి.'],
    patterns: [all(MISSED, `${PAIN}|${BELLY}`, PAIN,
      w('spotting|bleed\\w*|blood|one side|left|right|side|severe|sharp|very bad|badly|dizz\\w*|faint\\w*|oka ?pakka\\w*|oka vaipu|raktam|(?:eight|nine|ten|8|9|10)', 'రక్తం|ఒక పక్క|ఒక వైపు|కుడి|ఎడమ|తీవ్ర|బాగా'), `${BELLY}|${w('lower|pelvi\\w*|side', 'పక్క|వైపు')}`), all(MISSED, w('faint\\w*|collaps\\w*|shoulder (?:\\w+ )?(?:pain\\w*|hurt\\w*|ach\\w*)', 'స్పృహ తప్ప|కళ్ళు తిరిగి పడ|భుజం నొప్పి'))],
  },
  {
    id: 'bleeding_after_birth', level: 'red', reason: ['heavy bleeding after a birth', 'కాన్పు తర్వాత ఎక్కువ రక్తస్రావం'],
    patterns: [all(BIRTH, '\\bpads? (?:\\w+ )?(?:every|each|per)\\b|\\bpads? (?:\\w+ )?(?:in|within) (?:an?|one) hour\\b|\\b(?:big|large|huge) clots?\\b|\\bclots? (?:are |is )?(?:\\w+ )?(?:coming|passing|falling)\\b|\\bsoak\\w*|గంటకో|గంటకొక|గడ్డలు|\\bgaddalu?\\b')],
  },
  {
    id: 'bleeding', level: 'red', reason: ['heavy bleeding with faintness', 'ఎక్కువ రక్తస్రావంతో కళ్ళు తిరగడం'], redWhenResolved: true,
    patterns: [all(BIRTH, '\\b(?:pads?|napkins?) (?:\\w+ ){0,3}?(?:every|each|in) (?:\\w+ )?(?:minutes?|mins?)\\b|\\bnimish\\w* (?:\\w+ ){0,2}?pads?\\b|నిమిష\\S* (?:\\S+ ){0,2}?(?:ప్యాడ్|పాడ్)'), all(PADS, w('faint\\w*|dizz\\w*|gidd\\w*|(?:going|goes|went) (?:black|dark)|black in front|cold|kallu tir\\w*', 'కళ్ళు తిర|చీకట్లు|చీకటి|చల్లబడ'))],
  },
  {
    id: 'bleeding', level: 'amber', reason: ['very heavy bleeding', 'చాలా ఎక్కువ రక్తస్రావం'],
    until: ['Lie down with the legs up until you leave. If you feel faint or cold, call 112 at once.', 'బయలుదేరే వరకు కాళ్ళు ఎత్తులో పెట్టి పడుకోండి. కళ్ళు తిరిగినా, ఒళ్ళు చల్లబడినా వెంటనే 112కి ఫోన్ చేయండి.'],
    patterns: [all(PADS)],
  },
  {
    id: 'after_birth', level: 'amber', reason: ['a warning sign after a birth', 'కాన్పు తర్వాత ప్రమాద సూచన'],
    until: ['In the weeks after a birth this should not wait, even at night. Take the hospital papers along.', 'కాన్పు తర్వాతి వారాల్లో దీనికి ఆగకూడదు, రాత్రి అయినా సరే. ఆసుపత్రి కాగితాలు వెంట తీసుకెళ్ళండి.'],
    patterns: [
      all(BIRTH, `${FEVER}|${w('(?:bad|foul|dirty)(?:ly)? smell\\w*|smelling|smelly|vaa?sana\\w*', 'వాసన')}`, '!\\b(?:baby|he) has (?:a )?fever\\b|\\b(?:years?|months?) (?:ago|back|old)\\b'),
      all(BIRTH, HEADACHE, '!\\b(?:years?|months?) (?:ago|back|old)\\b'),
    ],
  },

  // ---------------------------------------------------------------- babies and children
  {
    id: 'sick_newborn', level: 'red', reason: ['a baby who is seriously ill', 'పసిబిడ్డకు ప్రమాద సూచన'],
    patterns: [
      all(CHILD, w("floppy|vaalipo\\w*|valipo\\w*|limp(?! ?ing)|(?:head|soft spot|fontanelle|head top)(?: \\w+){0,3} bulg\\w*|bulging", 'వాలిపో|వేలాడిపో')),
      all(CHILD, "\\bno tears\\b|\\b(?:eyes?|soft spot|fontanelle|head)(?: \\w+){0,3} sunken\\b|\\bsunken\\b|కళ్ళు (?:\\S+ )?(?:లోపలికి|గుంత)|\\bkallu (?:\\w+ )?(?:lopal|gunt)\\w*", SLEEPY),
      all(CHILD, `\\b${CANT} (?:drink|feed|suck|take)\\w*|\\bnot (?:drink|feed|suck|tak)\\w*|\\brefus\\w* (?:milk|feeds?|to (?:drink|feed))|\\bpaalu (?:\\w+ )?(?:taaga|taga|thaaga|thaga)\\w*le\\w*|పాలు (?:\\S+ )?(?:తాగట్లే|తాగడం లే|పట్టట్లే|తాగలే)`, `${SLEEPY}|${w('breath\\w* (?:\\w+ )?fast|fast breath\\w*|cold (?:body|hands|feet)|blue|fits', 'వేగంగా ఊపిరి|ఊపిరి వేగం|చల్లగా|నీలం')}`),
      all(`${CHILD}|${w('he|she')}`, YOUNG(), `\\b${CANT} (?:drink|feed|suck)\\w*|\\bnot (?:drink|feed|suck)\\w*|\\bnot tak\\w* (?:\\w+ )?(?:feeds?|milk|breast)|\\brefus\\w* (?:milk|feeds?)|పాలు (?:\\S+ )?(?:తాగట్లే|తాగడం లే|పట్టట్లే|తాగలే)|\\bpaalu (?:\\w+ )?(?:taaga|taga|thaaga|thaga)\\w*le\\w*`),
    ],
  },
  {
    id: 'baby_fever', level: 'amber', reason: ['fever in a very young baby', 'చాలా చిన్న బిడ్డకు జ్వరం'],
    until: ['Under three months, every fever needs a doctor at once, even at night. Keep feeding the baby on the way.', 'మూడు నెలల లోపు బిడ్డకు ఏ జ్వరమైనా వెంటనే డాక్టర్ చూడాలి, రాత్రి అయినా సరే. దారిలో పాలు పట్టడం ఆపకండి.'],
    patterns: [all(YOUNG(), '!\\b(?:wound|cut|scar|stitches|tattoo|rash|pregnan\\w*)\\b', `${FEVER}|${w('(?:feels?|is|very|body|so) (?:\\w+ )?(?:hot|warm)|(?:body|skin) (?:is )?(?:like (?:a )?(?:fire|stove|oven)|burning)|hot body|ollu (?:\\w+ )?(?:vedi|kaal)\\w*', 'ఒళ్ళు (?:\\S+ )?(?:వేడి|కాలి)|ఒళ్లు (?:\\S+ )?(?:వేడి|కాలి)')}`)],
  },
  {
    id: 'child_dry', level: 'amber', reason: ['a child who is drying out', 'పిల్లల ఒంట్లో నీరు తగ్గిపోవడం'],
    until: ['On the way, keep giving small sips of ORS or breast milk. If the child gets very sleepy or will not drink, call 112.', 'దారిలో ORS లేదా తల్లిపాలు కొంచెం కొంచెంగా పడుతూ ఉండండి. బిడ్డ మగతగా ఉంటే లేదా తాగకపోతే 112కి ఫోన్ చేయండి.'],
    patterns: [
      all(CHILD, "\\bsunken\\b|మాడు (?:\\S+ )?లోపలి|\\bmaadu (?:\\w+ )?lopal\\w*|కళ్ళు (?:\\S+ )?(?:లోపలికి|గుంత)|\\bkallu (?:\\w+ )?(?:lopal|gunt)\\w*"),
      all(CHILD, `${w('motions?|loose motions?|diarr?h?oea\\w*|virechan\\w*', 'విరేచన|మోషన్|డీహైడ్రేషన్|డిహైడ్రేషన్')}|${VOMIT}`, `\\bno tears\\b|\\bno urine\\b|\\bnot (?:passed|passing) urine\\b|\\bno wet\\b|\\bnot drinking\\b|\\b${CANT} drink\\w*|\\bmutram (?:\\w+ )?(?:poya|raa|po)\\w*le\\w*|మూత్రం (?:\\S+ )?(?:పోయ|పోవ|రాలే|రావట్లే|లేదు)|మూత్రం పోసి (?:\\S+ )?గంట|తాగట్లే|\\b(?:ten|[1-9]\\d) times\\b`),
    ],
  },
  {
    id: 'child_belly', level: 'amber', reason: ['a belly sign in a child that cannot wait', 'పిల్లల కడుపులో ఆగకూడని సూచన'],
    until: ['Until a doctor has looked, give nothing to eat and no medicine.', 'డాక్టర్ చూసే వరకు తినడానికి ఏమీ పెట్టకండి, మందు వేయకండి.'],
    patterns: [
      all(CHILD, w('green (?:\\w+ )?vomit\\w*|vomit\\w* (?:\\w+ ){0,3}?green|vomit\\w* (?:\\w+ ){0,2}?shoots? out|(?:projectile|shooting) vomit\\w*|(?:red )?jelly(?: like)? (?:stool|motion|potty|blood)\\w*|jelly ?(?:la|laga|laaga|lanti) (?:\\w+ )?(?:rakth?am|blood|motion|potty)|(?:blood|rakth?am) (?:\\w+ )?jelly|gap istu .*(?:kaallu|kallu) mud\\w*|pulls? (?:up )?(?:\\w+ ){0,2}?legs? (?:up )?and (?:cries|screams)', 'జెల్లీ ?(?:లా|లాగా|లాంటి) (?:\\S+ )?(?:రక్తం|మోషన్|మలం)|పచ్చ(?:టి|గా)? (?:\\S+ )?వాంతి|మలంలో రక్తం\\S*(?: \\S+){0,5} కాళ్ళు ముడుచు|వాంతి (?:\\S+ )?పచ్చ')),
      all(w('newborn|baby|bidda|papa|babu', 'బిడ్డ|పాప|బాబు'), '\\bnot passed (?:any )?(?:stool|motion|potty)\\b|\\bno (?:stool|motion|potty)\\b|మోషన్ (?:రాలే|వెళ్ళలే)', w('since birth|birth|born|newborn', 'పుట్టిన')),
    ],
  },
  {
    id: 'child_breath', level: 'amber', reason: ['noisy breathing in a child', 'పిల్లల ఊపిరిలో శబ్దం'],
    until: ['Keep the child sitting up and calm. If the lips turn blue, the ribs pull in, or the child drools, call 112 at once.', 'బిడ్డను కూర్చోబెట్టి ప్రశాంతంగా ఉంచండి. పెదవులు నీలంగా మారినా, డొక్కలు లోపలికి పోతున్నా, చొంగ కారుతున్నా వెంటనే 112కి ఫోన్ చేయండి.'],
    patterns: [all(`${CHILD}|\\b(?:one|two|three|four|[1-5]) year old\\b`, w('bark\\w* cough|cough\\w* like (?:a )?dog|noisy breath\\w*|noise (?:when|while) (?:\\w+ ){0,2}?breath\\w*|whistl\\w* (?:\\w+ )?breath\\w*', 'కుక్క అరిచినట్టు|ఊపిరి\\S* (?:\\S+ )?(?:శబ్దం|కూత)'))],
  },
  {
    id: 'child_soon', level: 'amber', today: true, reason: ['a sign in a child that a doctor should check', 'పిల్లల్లో డాక్టర్ చూడాల్సిన సూచన'],
    patterns: [
      all(CHILD, w('(?:pee|urine) (?:\\w+ ){0,3}?(?:cola|coca|tea|brown|dark|red)\\w*|(?:cola|brown|dark|red)\\w* (?:\\w+ )?(?:pee|urine)', 'మూత్రం (?:\\S+ )?(?:ఎర్ర|నల్ల|కోలా)')),
      all(CHILD, w('thirsty|drink\\w* (?:a )?(?:lot|too much)(?: of)?(?: water)?|daaham', 'దాహం|ఎక్కువ నీళ్ళు తాగు'), w('pee\\w*|urin\\w*|wett?ing|mutram', 'మూత్ర'), w('thin|weight|tired|weak|sannag\\w*', 'సన్న|బరువు తగ్గ|నీరసం')),
      all(CHILD, w('belly ?button|navel|boddu|cord', 'బొడ్డు'), w('red|smell\\w*|pus|bleed\\w*|erra\\w*|vaa?sana', 'ఎర్ర|వాసన|చీము|రక్తం')),
    ],
  },
  {
    id: 'hot_joint', level: 'amber', reason: ['a limp or a swollen joint with fever', 'జ్వరంతో కుంటడం లేదా వాచిన కీలు'],
    patterns: [
      all(CHILD, w('limp(?:s|ing)|not (?:walking|standing|putting weight)|kunt\\w*', 'కుంటు|నడవట్లే'), FEVER),
      all(w('knee|ankle|elbow|wrist|hip|(?<!all )(?<!all the )joint|mo+kaa?l\\w*|keelu|mochethi|mocheyi|cheelamanda', 'మోకా|కీలు|మోచే|చీలమండ'), w('swollen|swelling|swelled|vaa?ch\\w*|vaapu\\w*', 'వాచి|వాపు'), w('hot|warm|red|vedi\\w*|erra\\w*', 'వేడి|ఎర్ర'), FEVER, '!\\b(?:chikun\\w*|dengue|anni|all (?:my |the )?joints)\\b|చికున్|డెంగ్యూ|అన్ని'),
    ],
  },

  // ---------------------------------------------------------------- belly, private parts
  {
    id: 'testicle_pain', level: 'amber', reason: ['new pain or swelling in a testicle', 'వృషణంలో కొత్తగా నొప్పి లేదా వాపు'],
    until: ['It can be a twist that cuts off the blood, and that must be treated within hours. Eat and drink nothing on the way.', 'వృషణం మెలి పడి రక్తం ఆగిపోయి ఉండొచ్చు, దానికి కొన్ని గంటల్లోనే చికిత్స కావాలి. వెళ్ళే దారిలో ఏమీ తినకండి, తాగకండి.'],
    patterns: [
      all(w('testic\\w*|testes|testis|scrotum|(?:my|his|one|left|right) balls?|vrushan\\w*|vatta(?:lu|kaya)\\w*|budda\\w*', 'వృషణ|వట్ట|బుడ్డ'), `${PAIN}|${w('swollen|swelling|swell\\w*|vaapu\\w*|vaach\\w*', 'వాపు|వాచి')}`, `${NEW}|${VOMIT}|${w('very|severe|badly|bad|son|boy', 'చాలా|బాగా|తీవ్ర|బాబు|కొడుకు')}`, '!\\b(?:weeks?|months?|years?|cricket ball|hit by|kicked)\\b|వారా|నెలల|నెలలు'),
      all(w('i am a (?:boy|man)|abbayini|magavaadini', 'అబ్బాయిని|మగవాడిని'), w('down there|below|kinda', 'కింద'), PAIN, w('swollen|swelling|vaach\\w*|vachindi|vaapu', 'వాచి|వాపు')),
      all(w('son|boy|babu\\w*|grandson|his private', 'బాబు|కొడుకు'), w('private parts?|down there|groin|penis', 'మర్మ|కింద భాగ'), `${PAIN}|${w('swollen|swelling', 'వాపు|వాచి')}|${w('cry\\w*', 'ఏడు')}`, `${VOMIT}|${w('swollen|swelling|one side', 'వాపు|వాచి')}`),
    ],
  },
  {
    id: 'erection_long', level: 'amber', reason: ['an erection that does not go down', 'గంటల తరబడి తగ్గని అంగస్తంభన'],
    until: ['After a few hours this can harm for good. It is a common emergency for doctors, please do not feel shy.', 'కొన్ని గంటలు దాటితే శాశ్వత నష్టం జరగొచ్చు. డాక్టర్లకు ఇది మామూలే, సిగ్గుపడకండి.'],
    patterns: [all(w('erection|penis|angam\\w*|private part', 'అంగం'), w('(?:two|three|four|five|six|seven|eight|[2-9]|1\\d|many|several) (?:hours?|hrs?)|(?:rendu|moodu|mudu|naalugu|nalugu|aidu|aaru|[2-9]|1\\d) gant\\w*', '(?:రెండు|మూడు|నాలుగు|ఐదు|ఆరు|\\d) గంట'), "\\bnot going (?:down|away)\\b|\\b(?:won'?t|does ?n.?t|not) (?:go|going) down\\b|\\bstill\\b|\\bhard\\b|\\btagga\\w*le\\w*|\\bgatti\\w*|తగ్గట్లే|తగ్గడం లే|గట్టిగా|\\bsince\\b|\\bnunchi\\b")],
  },
  {
    id: 'bowel_blocked', level: 'amber', reason: ['signs of a blocked bowel', 'పేగు అడ్డంకి సూచనలు'], until: EAT_NOTHING,
    patterns: [
      all(w('vomit\\w* (?:\\w+ ){0,2}?(?:smells?|looks?|is) like (?:\\w+ )?(?:stool|motion|potty|poo)', 'వాంతి\\S* (?:\\S+ )?మలం|వాంతి\\S* మలంలా')),
      all(`\\b(?:no|not (?:passed|passing|pass)|${CANT} pass) (?:\\w+ ){0,2}?(?:gas|motions?|stools?|potty)\\b|\\bconstipat\\w*|\\bmotion (?:\\w+ )?(?:raale|rale|raava?tle|ravatle)\\w*|మలబద్ధ|మోషన్ (?:\\S+ )?(?:రాలే|రావట్లే|రావడం లే|లేదు)|గ్యాస్ (?:\\S+ )?(?:పోవట్లే|పోవడం లే)|\\b(?:motion|gas|gyas) (?:\\w+ )?(?:ledu|ledhu|pova?t?le\\w*)`, VOMIT, `\\bgas\\b|\\bgreen\\b|${w('swollen|swelling|swell\\w*|bloated|tight|hard|ubb\\w*', 'ఉబ్బ|పచ్చ|గట్టి')}`),
      all(VOMIT, w('green|pach?cha\\w*', 'పచ్చ'), w('swollen|swelling|bloated|tight|ubb\\w*', 'ఉబ్బ'), BELLY),
    ],
  },
  {
    id: 'hernia_stuck', level: 'amber', reason: ['a hernia that is stuck', 'ఇరుక్కుపోయిన హెర్నియా'], until: ['Do not try to push it in by force, and eat nothing until a doctor has looked.', 'దాన్ని బలవంతంగా లోపలికి నెట్టకండి, డాక్టర్ చూసే వరకు ఏమీ తినకండి.'],
    patterns: [all(w('hernia\\w*|lump (?:\\w+ ){0,2}?(?:in|near) (?:my |the |his )?groin|swelling (?:\\w+ ){0,2}?(?:in|near) (?:my |the |his )?groin', 'హెర్నియా|గజ్జల్లో (?:\\S+ )?గడ్డ'), `${VOMIT}|${w(`hard|red|black|stuck|${CANT} (?:push|go)\\w*|not going (?:in|back)|gatti\\w*|lopal\\w* (?:\\w+ )?(?:vell|po)\\w* ?le\\w*`, 'గట్టి|ఎర్ర|నల్ల|ఇరుక్కు|లోపలికి (?:వెళ్ళ|పోవ)')}|\\b(?:very|severe|bad) pain\\w*|\\bpaining (?:a lot|badly)`, '!\\bafter (?:hernia|the) (?:operation|surgery)\\b')],
  },
  {
    id: 'belly_hard', level: 'amber', reason: ['a hard, painful belly', 'గట్టిపడి నొప్పిగా ఉన్న కడుపు'],
    patterns: [all(BELLY, w('(?:hard|stiff|rigid) (?:like|as) (?:a |an )?(?:board|stone|rock|wood|brick)|(?:raayi|rayi|chekka|banda)(?:la|laa|laaga)', '(?:రాయి|చెక్క|బండ)(?:లా|లాగా|లాగ)'))],
  },
  {
    id: 'appendix', level: 'amber', reason: ['pain low on the right side of the belly', 'కడుపులో కుడి వైపు నొప్పి'],
    patterns: [
      all(w('navel|belly ?button|around (?:my )?(?:navel|stomach)|middle of (?:my )?(?:stomach|belly)|boddu\\w*', 'బొడ్డు'), w('(?:lower |to the |on the )?right(?: side)?|kudi', 'కుడి'), `${PAIN}|${w('started|moved|now|modal\\w*', 'మొదలై|ఇప్పుడు')}`),
      all(BELLY, w('right (?:\\w+ ){0,2}?(?:low\\w*|below|down|bottom)|low\\w* (?:\\w+ ){0,2}?right|kudi (?:vaipu|pakka)\\w* kinda', 'కుడి (?:వైపు|పక్క)\\S* కింద|కింద కుడి'), `${FEVER}|${VOMIT}|${w('badly|very|severe|jump\\w*|walk\\w*|cough\\w*|(?:eight|nine|8|9)', 'బాగా|తీవ్ర|నడ|దగ్గి')}`, PAIN),
    ],
  },
  {
    id: 'cholera', level: 'amber', reason: ['motions like rice water', 'బియ్యం కడిగిన నీళ్ళలా విరేచనాలు'],
    until: ['Start ORS now, in small sips, and keep drinking it on the way. If you feel faint or very sleepy, call 112.', 'ఇప్పుడే ORS కొంచెం కొంచెంగా తాగడం మొదలుపెట్టండి, దారిలో కూడా తాగుతూ ఉండండి. కళ్ళు తిరిగినా, మగతగా అనిపించినా 112కి ఫోన్ చేయండి.'],
    patterns: [all(w('motions?|diarr?h?oea\\w*|virechan\\w*|stools?', 'విరేచన|మోషన్'), w('rice water|washing rice|rice wash\\w*|biyyam kadig\\w*|ganji ?la\\w*', 'బియ్యం కడిగిన|గంజిలా'))],
  },
  {
    id: 'dry', level: 'amber', reason: ['signs that the body is drying out', 'ఒంట్లో నీరు బాగా తగ్గిన సూచనలు'],
    until: ['Start ORS now, in small sips, and keep drinking it on the way. If you faint or get very sleepy, call 112.', 'ఇప్పుడే ORS కొంచెం కొంచెంగా తాగడం మొదలుపెట్టండి, దారిలో కూడా తాగుతూ ఉండండి. స్పృహ తప్పినా, మగతగా ఉన్నా 112కి ఫోన్ చేయండి.'],
    patterns: [all(`${w('motions?|loose motions?|diarr?h?oea\\w*|virechan\\w*', 'విరేచన|మోషన్|కక్కే')}|${VOMIT}`, "\\b(?:no|not (?:passed|passing)) (?:any )?urine\\b|\\burine (?:is )?(?:very |so |too )?(?:little|less|dark)\\b|\\b(?:little|less) urine\\b|\\b(?:keep|keeping|hold) (?:even )?(?:water|anything|sips) (?:down|in)\\b|\\b(?:dizz\\w*|gidd\\w*|faint\\w*) (?:\\w+ )?(?:on|while|when) (?:\\w+ )?(?:stand|get)\\w*|మూత్రం (?:\\S+ )?(?:పోయలే|పోవట్లే|రాలే|రావట్లే|లేదు)|కళ్[ళల]ు (?:లోతుకి|లోపలికి|గుంటలు) (?:\\S+ )?(?:పోయా|వెళ్|పడ్డా)|\\b(?:sunken eyes|eyes (?:are |look |have )?(?:sunken|gone in))\\b|(?:ఓఆర్ఎస్|ors)\\S* (?:\\S+ )?(?:తాగినా|ఇచ్చినా) (?:\\S+ )?(?:తగ్గట్లే|తగ్గలే|ఆగట్లే|ఆగలే)|\\bmu?th?ram (?:\\w+ )?(?:raale|rale|raava?tle|ledu)\\w*|\\b(?:faint|giddy|dizzy) (?:\\w+ )?when (?:i |he |she )?stand\\w*|\\bwhen (?:i |he |she )?stands?(?: up)?\\b.*\\b(?:faint|giddy|dizzy)\\w*|నిలబడితే (?:\\S+ )?(?:కళ్ళు తిర|పడిపో)|\\b(?:neellu|nillu|manchineellu) (?:kuda |kooda )?(?:aagatle|aagadam le|nilava)\\w*|\\bontiki (?:\\w+ )?(?:po|vell)\\w*le\\w*|(?:నీళ్ళు|నీళ్లు|మంచినీళ్ళు) (?:కూడా )?(?:ఆగట్లే|నిలవట్లే|ఆగడం లే)|ఒంటికి (?:\\S+ )?(?:పోలే|వెళ్ళలే|రాలే)|మూత్రమే (?:\\S+ )?(?:రాలే|లేదు|పోయలే|రావట్లే)|నీళ్ళు తాగినా (?:\\S+ )?(?:కక్క|వాంతి)")],
  },
  {
    id: 'many_motions', level: 'amber', today: true, reason: ['very many loose motions', 'చాలా ఎక్కువసార్లు విరేచనాలు'],
    until: ['Start ORS now, in small sips, after every motion. Dizziness, very little urine or sleepiness mean a hospital at once.', 'ఇప్పుడే ORS కొంచెం కొంచెంగా, ప్రతి విరేచనం తర్వాత తాగండి. కళ్ళు తిరిగినా, మూత్రం బాగా తగ్గినా, మగతగా ఉన్నా వెంటనే ఆసుపత్రికి వెళ్ళండి.'],
    patterns: [all(w('motions?|diarr?h?oea\\w*|virechan\\w*|stools?', 'విరేచన|మోషన్'), w('(?:ten|twelve|fifteen|twenty|1\\d|2\\d) times|(?:padi|padihenu|iravai) sa+rlu', '(?:పది|పదిహేను|ఇరవై)\\S* సార్లు'))],
  },
  {
    id: 'urine_stopped', level: 'amber', reason: ['not being able to pass urine', 'మూత్రం రాకపోవడం'],
    patterns: [all('\\b(?:urine|mu?th?ram) (?:pass )?(?:cheyy?a|avva|avutha|raa?va?|raa?va?da?m |pova?)\\w*(?:le|ledu)\\b|(?:యూరిన్|మూత్రం) (?:పాస్ )?(?:\\S+ )?(?:లేదు|రావట్లే|రాలే|రావడం లే|అవట్లే|అవ్వట్లే|అవ్వలే|కాలే|కావట్లే|కావడం లే|పోవట్లే|పోవడం లే|పోయట్లే|పోయడం లే)', NEW_OR_YESTERDAY), all('\\b(?:not (?:even )?(?:a|one|1)|no|(?:a |one )?single) (?:single )?drop\\b|ఒక్క చుక్క (?:కూడా )?(?:రా|పో)|\\bokka chukka\\b', w('bathroom|toilet|urine|pee|bladder|lower (?:stomach|belly|tummy)|mu?th?ram', 'మూత్రం|బాత్రూం|బాత్రూమ్|పొత్తికడుపు'), '!\\b(?:blood|milk|tap|rain|alcohol|water in)\\b'),
      all(CHILD, '(?:మూత్రం|యూరిన్|ఉచ్చ) (?:\\S+ )?పో[యవ](?:లే|ట్లే|డం లే)|\\b(?:mu?th?ram|uc+ha) (?:\\w+ )?poya(?:le|tle|dam le)\\w*|\\bno wet (?:nappy|nappies|diapers?)\\b|\\b(?:nappy|diaper) (?:is |has been |was )?(?:still )?dry\\b|\\b(?:not|hasn.?t) (?:peed|passed (?:any )?(?:urine|pee))\\b', 'రోజంతా|పొద్దున్నుంచి|పొద్దున నుంచి|ఉదయం నుంచి|రాత్రి నుంచి|నిన్న|ఒక్కసారి|\\b(?:roja+ntha+|podd?unnunchi|podd?una nunchi|ninna|okkasari|since (?:this |yesterday )?(?:morning|yesterday|last night)|all day|whole day|(?:8|9|1\\d|2[0-4]|eight|ten|twelve) (?:hours|gantal\\w*))\\b', '!\\bin (?:his|her|the) bed\\b')],
  },
  {
    id: 'kidney_signs', level: 'amber', today: true, reason: ['burning urine with signs that the kidneys are affected', 'మూత్రంలో మంటతో పాటు కిడ్నీ ఇన్ఫెక్షన్ సూచనలు'],
    patterns: [all(w('burn\\w* (?:\\w+ ){0,5}?(?:urin\\w*|pee\\w*)|(?:urin\\w*|pee\\w*) (?:\\w+ ){0,4}?burn\\w*|mu?th?ram\\w* (?:\\w+ )?manta\\w*', 'మూత్రం\\S* (?:\\S+ )?మంట|మూత్ర\\S* మంట'), `${FEVER}|${VOMIT}|${w('(?:back|side) (?:\\w+ )?(?:hurts?|pain\\w*)|(?:nadumu|pakka\\w*) (?:\\w+ )?noppi|vanuk\\w*|vanik\\w*', '(?:నడుము|నడుం|పక్క\\S*) (?:\\S+ )?నొప్పి|వణుకు|వణికి')}`)],
  },

  // ---------------------------------------------------------------- eyes, throat, ears
  {
    id: 'eye_danger', level: 'amber', reason: ['an eye sign that can harm the sight', 'చూపుకు ప్రమాదం కావచ్చు'],
    minor: /\b(screen|laptop|computer|study\w*|specs|spectacles|years?|months?|stand\w*|got up)\b|స్క్రీన్|కళ్ళజోడు/, minorLevel: 'none',
    patterns: [
      all(w('flash\\w*|merup\\w*|sparks?', 'మెరుపు'), w('(?:black |dark |many )?(?:dots|spots|floaters|threads)|chukkal\\w*', 'చుక్క|మచ్చ'), `${EYE}|${w('see|seeing|light', 'కనిపి')}`),
      all(EYE, w('curtain|shadow (?:is )?(?:coming|over|in)|shadow|needa\\w*|veil|parada\\w*|tera la\\w*', 'పరదా|నీడ|తెర (?:వచ్చి|లా|అడ్డు|వేసిన)|తెరలా')),
      all(EYE, w('half (?:\\w+ ){0,3}?(?:not|gone|missing|black|dark)|side (?:\\w+ )?(?:not|gone|missing)', 'సగం (?:\\S+ )?(?:కనపడ|కనిపించ)'), NEW),
      all(EYE, `${PAIN}|${w('red', 'ఎర్ర')}`, w('(?:rings?|halos?|rainbows?) (?:around|round)|contact lens(?:es)?|lenses|chuttu (?:\\w+ )?(?:rang|ring)\\w*', 'కాంటాక్ట్ లెన్స్|చుట్టూ (?:\\S+ )?(?:రంగు|వలయ|హరివిల్లు|ఇంద్రధనస్సు)')),
      all(EYE, w('hammer\\w*|metal|grind\\w*|weld\\w*|drill\\w*|pencil|stick|scissors|needle|thorn|glass piece|fire ?crackers?|crackers?|explod\\w*|pataak\\w*|tapaas\\w*', 'టపాస|బాణసంచా|పటాక|పెన్సిల్|వెల్డింగ్|ముల్లు|సుత్తి'), w('hit|poked?|went in|burst|near|hurt\\w*|pain\\w*|struck|fell|bleed\\w*|something|guch\\w*|gucch\\w*', 'తగిలి|గుచ్చు|పడిం|పేలి|నొప్పి')),
      all(EYE, w('swollen|swelling|shut|vaach\\w*', 'వాచి|వాపు|మూసుకు'), `${FEVER}|${w('hurts? to move|pain\\w* (?:when|on|while) moving')}`),
      all(w('temples?|scalp|kanat\\w*', 'కణత'), w('jaw|chew\\w*|davada|namil\\w*', 'దవడ|నమల|నమిలి'), '!\\btooth|teeth\\b'),
      all(EYE, PAIN, w('very|severe\\w*|badly|unbearable', 'చాలా|బాగా|తీవ్ర'), NEW),
      all(BLUR, NEW, '!\\b(?:head ?ache|migraine|tears?|sugar|drops|woke|wake)\\b|తలనొప్పి'),
    ],
  },
  {
    id: 'allergy', level: 'red', reason: ['a throat that is closing', 'గొంతు మూసుకుపోవడం'],
    patterns: [all('గొంతు (?:\\S+ )?మూసుకు(?:పో|న్న)|\\bgont?h?u (?:\\w+ )?moo?suku\\w*|\\bthroat (?:is |feels like it is |feels like it.s )?closing\\b')],
  },
  {
    id: 'throat_closing', level: 'red', reason: ["a throat that is closing: they can't swallow their own spit", 'ఉమ్మి కూడా మింగలేకపోవడం'],
    patterns: [all(`\\b${CANT} (?:even )?swallow (?:\\w+ ){0,3}?(?:spit|saliva)\\b|\\b(?:saliva|spit) (?:is |keeps )?(?:\\w+ )?(?:falling|dripping|drooling|coming out|running)\\b|\\bdrooling\\b(?=.*\\bcan.?t swallow)|ఉమ్మి (?:కూడా )?మింగలే|\\bummi (?:\\w+ )?mingale\\w*`, w('throat|voice|tonsil\\w*|mouth|neck|fever|gonthu|gontu', 'గొంతు|జ్వరం|నోరు'))],
  },
  {
    id: 'mouth_locked', level: 'amber', reason: ['an infection in the mouth or throat that may be spreading', 'నోరు లేదా గొంతులో పాకుతున్న ఇన్ఫెక్షన్ కావచ్చు'],
    until: ['If breathing or swallowing spit gets hard, call 112 at once.', 'ఊపిరి కష్టమైనా, ఉమ్మి మింగలేకపోయినా వెంటనే 112కి ఫోన్ చేయండి.'],
    patterns: [all(w('tooth\\w*|teeth|throat|tonsil\\w*|gums?|pannu|gonthu|gontu', 'పన్ను|పంటి|గొంతు|చిగు'), `\\b${CANT} open (?:\\w+ )?mouth\\b|\\bneck (?:is |has )?(?:\\w+ )?(?:swollen|swell\\w*)\\b|\\bno+ru (?:\\w+ ){0,2}?ter\\w*le\\w*|నోరు (?:\\S+ ){0,2}?తెర(?:వలే|వట్లే|వడం లే|ుచుకోలే|ుచుకోవట్లే)|మెడ (?:\\S+ )?వాచి`, `${w('infect\\w*|swollen|swelling|pain\\w*|fever|pus|sore|hurts?|noppi|jwaram|vaa?ch\\w*|vaapu', 'నొప్పి|వాపు|వాచి|జ్వరం|చీము')}`)],
  },
  {
    id: 'sudden_deaf', level: 'amber', today: true, reason: ['sudden loss of hearing', 'ఒక్కసారిగా వినికిడి తగ్గడం'],
    patterns: [all(`\\b(?:loss of hearing|hearing (?:\\w+ ){0,2}?(?:gone|lost|loss)|lost (?:my |his |her )?hearing|${CANT} hear)\\b|వినిపించట్లే|వినపడట్లే|వినిపించడం లే|\\bvinip\\w*le\\w*|\\bvinapad\\w*le\\w*`, NEW, w('ears?|hearing|hear|chevi\\w*', 'చెవి'), '!\\b(?:wax|cold|water|network|phone|call|headphones?|speak\\w* loud\\w*)\\b')],
  },

  // ---------------------------------------------------------------- injury, limbs, back
  {
    id: 'after_injury', level: 'red', reason: ['warning signs after a fall or a blow to the head', 'పడిన తర్వాత లేదా తలకు దెబ్బ తర్వాత ప్రమాద సూచనలు'],
    patterns: [
      all(w('head|tala\\w*', 'తల'), HIT, w('strange\\w*|odd|confus\\w*|not (?:himself|herself)|behav\\w*|vomit\\w*|very sleepy|drowsy|nidrapo\\w*', 'వింతగా|నిద్రపో|మత్తు|అయోమయ|వాంతి|వాంతు')),
      all(CHILD, HIT, w('bed|cot|stairs?|steps|balcony|terrace|table|height|manch\\w*|metl\\w*|building', 'మంచం|మెట్ల|డాబా|బల్ల'), `${SLEEPY}|${VOMIT}|\\bsleep(?:ing|s) (?:too much|a lot|so much|all the time)\\b`),
      all(`${HIT}|\\bpadi\\b`, w('floor|height|building|terrace|roof|tree|ladder|scaffold\\w*|centring|pole|stairs|meda|chettu|accident|bike', 'అంతస్తు|చెట్టు|నిచ్చెన|బిల్డింగ్|మేడ|డాబా|మెట్ల|యాక్సిడెంట్|బండి'), `\\b${CANT} (?:move|feel) (?:\\w+ )?(?:legs?|arms?|body|feet)\\b|\\bno feeling (?:in|below)\\b|\\b(?:kaallu|kallu|kaalu|chetulu) (?:\\w+ )?kad[au][lp]\\w*le\\w*|\\bnadumu kinda (?:\\w+ )?teliy\\w*le\\w*|(?:కాళ్ళు|కాలు|చేతులు) (?:\\S+ )?కద\\S*(?:లే|ట్లే)|నడుము కింద (?:\\S+ )?తెలియ`),
      all(w('neck|meda|spine', 'మెడ|వెన్ను'), HIT, w('tingl\\w*|numb\\w*|weak\\w*|thimmir\\w*|timmir\\w*', 'తిమ్మిరి|మొద్దు|బలహీన')),
    ],
  },
  {
    id: 'head_thinner', level: 'amber', reason: ['a blow to the head while taking a blood thinner', 'రక్తం పలచబడే మందు వాడుతూ తలకు దెబ్బ'], redWhenResolved: true,
    until: ['Even when you feel well, a doctor should check the head the same day. Do not change the medicine by yourself.', 'బాగానే అనిపించినా అదే రోజు డాక్టర్ తల చూడాలి. మందును సొంతంగా మార్చకండి.'],
    patterns: [all(THINNER, w('head|tala\\w*', 'తల'), HIT)],
  },
  {
    id: 'thinner_bleeding', level: 'amber', reason: ['bleeding while taking a blood thinner', 'రక్తం పలచబడే మందు వాడుతూ రక్తస్రావం'],
    until: ['Do not change the medicine by yourself: take it with you and show it.', 'మందును సొంతంగా మార్చకండి: వెంట తీసుకెళ్ళి చూపించండి.'],
    patterns: [all(THINNER, w('bleed\\w*|bruis\\w*|(?:urine|pee|stool|motion|vomit) (?:is |looks )?(?:\\w+ )?(?:red|black|pink|blood\\w*)|(?:red|black|pink) (?:urine|stools?|motions?)|blood in (?:my |the )?(?:urine|stool|motion)\\w*', 'మూత్రం (?:\\S+ )?ఎర్ర|నల్లటి (?:మలం|విరేచనం)|రక్తం (?:వస్తోం|పోతోం|కారు)'))],
  },
  {
    id: 'bleeding', level: 'red', reason: ['heavy bleeding', 'రక్తం ఆగడం లేదు'],
    patterns: [all(w('blood|bleeding|raktam', 'రక్తం'), w('soak\\w* (?:\\w+ ){0,3}?(?:cloth|towel|bandage|dress|through)|coming through (?:the )?(?:cloth|bandage|towel)|gudda (?:\\w+ )?tadis\\w*', 'గుడ్డ (?:\\S+ )?(?:తడిసి|నానిపో)'))],
  },
  {
    id: 'trauma', level: 'red', reason: ['a limb caught or crushed', 'చెయ్యి లేదా కాలు ఇరుక్కోవడం లేదా నలగడం'],
    patterns: [all(LIMB, w('(?:stuck|caught|trapped|crushed) (?:\\w+ ){0,2}?(?:in|inside|under|by) (?:\\w+ ){0,2}?(?:machine|grinder|mixer|fan|wheel|thresher|lift|gate|lorry|truck|car|bus|belt|press|tractor)', '(?:మెషిన్|మిషన్|గ్రైండర్|మిక్సీ|చక్రం)\\S* (?:\\S+ ){0,2}?(?:ఇరుక్కు|నలిగి|పడింది|తెగి)'))],
  },
  {
    id: 'bleeding', level: 'red', reason: ['heavy bleeding', 'ఎక్కువ రక్తస్రావం'], redWhenResolved: true,
    patterns: [all(BLOOD, w('so much (?:of )?blood|pool of blood|soak\\w*|drench\\w*|spurt\\w*|gush\\w*|pouring|tadisi\\w*|dhara\\w*', 'తడిసి|ధారగా|మడుగు'), '\\bstill (?:coming|flowing|running|bleeding)\\b|\\b(?:not|won.?t|does ?n.?t|is ?n.?t) (?:\\w+ )?(?:stop\\w*)\\b|\\b(?:already|fast|everywhere|towels?|cloths?|bandage|shirt|sheets?|aa?ga\\w*le\\w*)\\b|ఆగట్లే|ఆగడం లే|గుడ్డ', '!\\b(?:periods?|pads?|nose|gums?|razor|shav\\w*)\\b|పీరియడ్|ముక్కు|చిగు')],
  },
  {
    id: 'black_stool', level: 'red', reason: ['black motions with weakness or dizziness', 'నల్లటి విరేచనం, నీరసం లేదా కళ్ళు తిరగడం'],
    patterns: [all(w('motions?|stools?|potty|virechan\\w*|malam|doddi\\w*', 'మలం|విరేచన|మోషన్|దొడ్డి'), w('black|tar|nalla\\w*', 'నల్ల'), w('weak\\w*|dizz\\w*|giddy|faint\\w*|breathless|neerasam\\w*|kallu tir\\w*', 'నీరసం|కళ్ళు తిర|ఆయాసం'), '!\\biron (?:tablets?|syrup)\\b|ఐరన్')],
  },
  {
    id: 'dengue_danger', level: 'amber', redWhenResolved: true, reason: ['warning signs in a fever such as dengue', 'డెంగ్యూ లాంటి జ్వరంలో ప్రమాద సూచనలు'],
    until: ['This can turn dangerous just when the fever goes down. Take no aspirin or ibuprofen.', 'జ్వరం తగ్గుతున్నప్పుడే ఇది ప్రమాదంగా మారొచ్చు. ఆస్పిరిన్, ఐబుప్రోఫెన్ వేసుకోకండి.'],
    patterns: [
      all(w('dengue|dengu|dengi', 'డెంగ్యూ|డెంగీ|డెంగు'), `${PAIN}|${VOMIT}|${w('bleed\\w*|gums?|restless|drowsy|sleepy|cold', 'రక్తం|చిగు|నీరసం|చల్ల')}`, `${BELLY}|${VOMIT}|${w('bleed\\w*|gums?|restless|drowsy|sleepy', 'రక్తం|చిగు')}`),
      all(FEVER, w('gums?|nose|chigu\\w*|mukku', 'చిగు|ముక్కు'), w('bleed\\w*|blood|raktam', 'రక్తం')),
      all(FEVER, w('(?:red|purple|small) (?:\\w+ )?(?:spots|dots)|erra ?(?:machal|chukkal)\\w*', 'ఎర్ర(?:టి)? (?:మచ్చ|చుక్క)'), '!\\b(?:chicken ?pox|measles|itch\\w*|mosquito)\\b'),
    ],
  },
  {
    id: 'limb_cold', level: 'red', reason: ['a limb that is suddenly cold and pale or blue', 'ఒక్కసారిగా చల్లబడి రంగు మారిన కాలు లేదా చెయ్యి'],
    minor: /\b(winter|ice|fridge|snow|cold water|weather)\b|చలికాలం|ఐస్/, minorLevel: 'none',
    patterns: [all(LIMB, w('cold|challa\\w*', 'చల్ల'), w('blue|black|pale|white|nalla\\w*|neel\\w*', 'నీలం|నీలి|నల్ల|తెల్ల'), `${NEW}|${PAIN}`)],
  },
  {
    id: 'tight_plaster', level: 'amber', reason: ['a plaster or bandage that is too tight', 'మరీ బిగుతైన కట్టు'],
    until: ['Loosen a bandage now. A plaster must be opened by the hospital. Keep the limb raised.', 'గుడ్డ కట్టు అయితే ఇప్పుడే వదులు చేయండి. ప్లాస్టర్‌ను ఆసుపత్రిలోనే తెరవాలి. ఆ చెయ్యి లేదా కాలిని ఎత్తులో ఉంచండి.'],
    patterns: [all(w('fractur\\w*|broken|broke', 'ఫ్రాక్చర్|విరిగి'), w('tight\\w*', 'బిగు'), PAIN, w('unbearable|very|severe|more|worse|getting', 'భరించ|తీవ్ర|చాలా|పెరుగు')), all(w('plaster|cast|bandage|kattu', 'ప్లాస్టర్|కట్టు'), w('tight\\w*|bigu\\w*', 'బిగు'), w('numb\\w*|blue|cold|tingl\\w*|swollen|more pain|timmir\\w*|thimmir\\w*', 'తిమ్మిరి|నీలం|చల్ల|వాచి|మొద్దు'))],
  },
  {
    id: 'leg_clot', level: 'amber', redWhenResolved: true, reason: ['one hot, swollen leg', 'ఒక కాలు మాత్రమే వేడిగా వాచడం'],
    until: ['It can be a clot. Do not rub or massage the leg. If breathing gets hard or the chest hurts, call 112 at once.', 'ఇది రక్తం గడ్డ కావచ్చు. కాలిని రుద్దకండి, మసాజ్ చేయకండి. ఊపిరి కష్టమైనా, ఛాతీ నొప్పి వచ్చినా వెంటనే 112కి ఫోన్ చేయండి.'],
    patterns: [
      all(w('(?:one|left|right) (?:leg|calf|thigh)|calf', 'ఒక కాలు|పిక్క'), w('swollen|swelling|fat|thick|big|bigger|tight|vaach\\w*', 'వాచి|లావు'), w('hot|warm|red|vedi', 'వేడి|ఎర్ర'), w('flight|journey|travel\\w*|bus|train|operation|surgery|plaster|bed ?rest|delivery|pills|other (?:leg|one)|prayanam', 'ప్రయాణం|ఆపరేషన్|విమానం|బస్సు|రైలు|కాన్పు')),
      all(w('calf|pikka\\w*', 'పిక్క'), PAIN, w('flight|long (?:\\w+ )?(?:journey|travel|drive)|operation|surgery|plaster|bed ?rest|in bed', 'ప్రయాణం|ఆపరేషన్|విమానం'), '!\\b(?:gym|run\\w*|walk\\w*|football|cricket)\\b'),
    ],
  },
  {
    id: 'foot_danger', level: 'amber', reason: ['a dark or infected foot with diabetes', 'షుగర్ ఉన్నవారి పాదం నల్లబడడం లేదా ఇన్ఫెక్షన్'],
    until: ['Put no heat, oil or home medicine on it, and do not walk on that foot.', 'దానిపై వేడి, నూనె, నాటు మందు పెట్టకండి, ఆ పాదం మీద నడవకండి.'],
    patterns: [all(DIABETIC, w('foot|feet|toes?|leg|ka+lu|ka+li\\w*|velu|vellu|pa+dam', 'పాదం|కాలు|కాలి|వేలు|వేళ్ళు'), w('black|dark|smell\\w*|pus|nalla\\w*|nalup\\w*|chee?mu', 'నల్ల|నలుపు|వాసన|చీము'))],
  },
  {
    id: 'needle', level: 'amber', reason: ['a prick from a used needle', 'వాడిన సూది గుచ్చుకోవడం'],
    until: ['Wash the place with soap and running water now, and do not squeeze it. Protection against HIV and hepatitis B works best within hours, and at the latest within three days. Tell the hospital staff openly: it happens often, and they help.', 'ఇప్పుడే ఆ చోటును సబ్బుతో, పారే నీటితో కడగండి, పిండకండి. హెచ్‌ఐవీ, హెపటైటిస్ బి నుంచి రక్షణ కొన్ని గంటల్లోనే మొదలుపెడితే బాగా పనిచేస్తుంది, ఆలస్యమైనా మూడు రోజుల లోపే. ఆసుపత్రి వాళ్ళకి ధైర్యంగా చెప్పండి: ఇది తరచూ జరుగుతుంది, వాళ్ళు సహాయం చేస్తారు.'],
    patterns: [all(w('needles?|syringes?|soodi|soodhi|suudi', 'సూది|సిరంజి'), w('used|patient\\w*|hospital|ward|lab|garbage|dustbin|road|roadside|someone.?s|vaadina|vadina', 'వాడిన|పేషెంట్|రోగి|వార్డ్|చెత్త'), w('prick\\w*|poked?|stuck|stick|went in|gucch\\w*|guchu\\w*', 'గుచ్చు'))],
  },
  {
    id: 'broken_bone', level: 'amber', redWhenResolved: true, reason: ['signs of a broken bone', 'ఎముక విరిగిన సూచనలు'],
    until: ['Keep it still and do not pull it straight. Give no massage and no tight bandage, and eat nothing yet. If a bone shows, or the fingers or toes turn cold or blue, call 112.', 'దాన్ని కదపకుండా ఉంచండి, లాగి సరిచేయకండి. మసాజ్ చేయకండి, గట్టి కట్టు కట్టకండి, ఇప్పుడే ఏమీ తినకండి. ఎముక బయటికి కనిపించినా, వేళ్ళు చల్లగా లేదా నీలంగా మారినా 112కి ఫోన్ చేయండి.'],
    patterns: [
      all(`${HIT}|${FALL}`, `${LIMB}|${w('wrist|elbow|ankle|shoulder|collar ?bone|knee|mani ?kattu|mochey\\w*|chilamanda|bhujam', 'మణికట్టు|మోచెయ్యి|మోచేయి|చీలమండ|భుజం')}`, w('crooked|bent|deformed|out of (?:shape|place|joint)|(?:wrong|odd) angle|twisted the wrong way|vankara\\w*|vanka\\w*', 'వంకర|వంగిపో|సొట్ట|పక్కకి తిరిగి'), '!\\b(?:mouth|face|lips?|smile|mooti|notlo|teeth|tooth)\\b|మూతి|ముఖం|నోరు'),
      all(HIT_OR_SLIP, w('leg|hip|groin|thigh|kaalu|tunti|thunti', 'కాలు|తుంటి|తొడ'), `\\b(?:shorter|turned out\\w*)\\b|\\b${CANT} (?:stand|put (?:\\w+ )?weight|walk|get up)\\b|పొట్టి|నిలబడలే|నడవలే|లేవలే|\\bnilabadale\\w*`, w('mummy|mother|mom|father|grand\\w*|aunty|uncle|old|[6-9]\\d|amma|nanna|tata\\w*|ammamma|naanamma|shorter', 'అమ్మ|నాన్న|తాత|నానమ్మ|అమ్మమ్మ|మామ్మ|పొట్టి')),
    ],
  },
  {
    id: 'tetanus', level: 'red', reason: ['a stiff jaw after a wound', 'గాయం తర్వాత దవడ బిగుసుకుపోవడం'],
    patterns: [all(w('jaw|davada|mouth', 'దవడ|నోరు'), w(`(?:getting |is |became |becoming )?(?:stiff\\w*|lock\\w*)|${CANT} open|bigu\\w*|bigis\\w*`, 'బిగు|బిగిసి|తెరవలే'), w('cut|wound|nail|injur\\w*|thorn|gaa?yam\\w*|meku', 'గాయ|మేకు|ముల్లు'))],
  },
  {
    id: 'nerve_back', level: 'amber', reason: ['back pain with numbness or loss of control', 'నడుము నొప్పితో తిమ్మిరి లేదా అదుపు తప్పడం'],
    patterns: [
      all(w('back(?:ache)?|nadumu\\w*|spine|sciatica', 'నడుము|వెన్ను'), `\\b${CANT} (?:feel|know) (?:\\w+ ){0,3}?(?:wip\\w*|pass\\w*|pee\\w*|urin\\w*)|\\b(?:numb\\w*|no feeling) (?:\\w+ ){0,4}?(?:private|between (?:my|the) legs|bottom|buttocks?)|\\b${CANT} control (?:\\w+ )?(?:motions?|urine|stools?|bladder|bowels?|pee)|\\blost (?:\\w+ )?control\\b|మూత్రం (?:\\S+ )?(?:తెలియ|ఆగట్లే|అదుపు)|మోషన్ (?:\\S+ )?(?:తెలియ|ఆగట్లే|అదుపు)|\\b(?:mu?th?ram|urine|toilet\\w*|motion) (?:\\w+ )?(?:teliya|aagatle|agatle|control)\\w*|(?:టాయిలెట్|యూరిన్)\\S* (?:\\S+ )?(?:తెలియ|ఆగట్లే)`),
      all(w('back(?:ache)?|nadumu\\w*|spine', 'నడుము|వెన్ను'), '\\bboth (?:my |the |his |her )?legs (?:\\w+ ){0,2}?(?:weak|numb)\\w*|రెండు కాళ్ళ?ూ? (?:\\S+ )?(?:బలహీన|తిమ్మిరి|మొద్దు)|\\brendu kaallu (?:\\w+ )?(?:balaheen|timmir|thimmir)\\w*'),
    ],
  },

  // ---------------------------------------------------------------- sugar, kidneys, fits, heat
  {
    id: 'sugar_low', level: 'red', reason: ['low sugar with confusion or trouble swallowing', 'షుగర్ తగ్గి అయోమయం లేదా మింగలేకపోవడం'],
    patterns: [all(`${DIABETIC}|\\b(?:meter|sugar|reading|glucose|grbs|rbs) (?:\\w+ ){0,2}?(?:is |shows |showing |at |came )?(?:[1-4]\\d|5[0-4])\\b(?! ?(?:years?|yrs?|kg|days?))`, `${SWEAT}|${w('shak\\w*|trembl\\w*|vanuk\\w*', 'వణుకు|వణికి')}`, `\\b${CANT} (?:swallow|understand|speak|stand)|\\b${CANT} think (?:straight|clearly|properly)|\\bnilabadale\\w*|నిలబడలే|${w('confus\\w*|drowsy|not (?:waking|answering|responding|talking)\\w*|fits?|unconscious|(?:juice|water|sugar) (?:\\w+ ){0,3}?(?:falling|coming|dripping|spilling) out', 'అయోమయ|అర్థం కావ|మత్తు|స్పృహ|తిక్క ?తిక్కగా|తిక్కగా మాట్లాడ')}|${CONFUSED}`)],
  },
  {
    id: 'sugar_low', level: 'amber', reason: ['signs of low sugar', 'షుగర్ తగ్గిన సూచనలు'], today: true,
    first: LOW_SUGAR,
    patterns: [
      all(DIABETIC, `${SWEAT}|${w('shak\\w*|trembl\\w*|shiver\\w*|vanuk\\w*|dizz\\w*|giddy', 'వణుకు|వణికి|కళ్ళు తిర')}`, `\\b(?:not|did ?n.?t|have ?n.?t|did not|without|no|skipped|missed|before) (?:\\w+ )?(?:eat\\w*|ate|food|meals?|breakfast|lunch|dinner)\\b|\\b(?:tina|thina)\\w*le\\w*|\\btinakunda\\b|తినలే|తినకుండా|తినట్లే`),
      all(DIABETIC, SWEAT, w('shak\\w*|trembl\\w*|vanuk\\w*|weak\\w*', 'వణుకు|వణికి|నీరసం'), '!\\bfever\\b|జ్వరం'),
      all(DIABETIC, w('twice|two times|double|extra|(?:2|rendu) saa?rlu|2 times', '(?:2|రెండు) సార్లు|రెండుసార్లు'), `${SWEAT}|${w('shak\\w*|trembl\\w*|dizz\\w*|weak\\w*|vanuk\\w*', 'వణుకు|వణికి|నీరసం')}`),
      all(w('glucometer|sugar (?:machine|meter)|meter|machine|glucose meter'), '\\b(?:says|shows?|showing|reads?|reading|displays?|is)\\s+"?lo(?:w)?\\b'),
    ],
  },
  {
    id: 'sugar_danger', level: 'amber', reason: ['signs of very high sugar', 'షుగర్ చాలా పెరిగిన సూచనలు'],
    until: ['Drink water in small sips on the way. If there is deep fast breathing or sleepiness, call 112 at once.', 'దారిలో నీళ్ళు కొంచెం కొంచెంగా తాగండి. ఊపిరి వేగంగా, లోతుగా ఉన్నా, మగతగా ఉన్నా వెంటనే 112కి ఫోన్ చేయండి.'],
    patterns: [
      all(w('glucometer|sugar (?:machine|meter)|meter|machine|glucose meter'), '\\b(?:says|shows?|showing|reads?|reading|displays?|is)\\s+"?hi(?:gh)?\\b'),
      all(DIABETIC, VOMIT, w("breath (?:\\w+ )?smell\\w*|smells? (?:like )?(?:\\w+ )?(?:fruit\\w*|sweet|funny|strange)|fruity|(?:missed|forgot|forgotten|stopped|no|without|skipped) (?:\\w+ ){0,2}?insulin", 'వాసన|ఇన్సులిన్ (?:\\S+ )?(?:వేసుకోలే|మర్చిపో|మానే)') + '|\\b(?:no|without) insulin\\b'),
      all(w('thirst\\w*|daaham', 'దాహం'), w('urin\\w*|pee\\w*|mutram', 'మూత్ర'), VOMIT),
      all('(?:\\bsugar|\\bglucose|షుగర్)\\D{0,30}2[5-9]\\d(?!\\d)', `${VOMIT}|${w('drowsy|very sleepy|(?:stomach|belly|tummy) (?:pain|ache|hurts)|kadupu ?noppi|maga?thaga|mattuga', 'కడుపు ?నొప్పి|మగత|మత్తుగా')}`), // 250 to 299 and ill with it
    ],
  },
  {
    id: 'dialysis', level: 'amber', reason: ['a missed dialysis', 'తప్పిపోయిన డయాలసిస్'],
    until: ['Call your dialysis centre on the way. If there is chest pain, trouble breathing or fainting, call 112 at once.', 'దారిలో మీ డయాలసిస్ సెంటర్‌కి ఫోన్ చేయండి. ఛాతీ నొప్పి, ఊపిరి ఇబ్బంది లేదా స్పృహ తప్పడం ఉంటే వెంటనే 112కి ఫోన్ చేయండి.'],
    patterns: [all(w('dialysis', 'డయాలసిస్'), w('miss\\w*|skip\\w*|not (?:done|gone|went)|could ?n.?t go', 'మిస్|తప్పిపో|వెళ్ళలే|చేయించుకోలే'))],
  },
  {
    id: 'fluid', level: 'amber', reason: ['swelling, little urine and breathlessness together', 'వాపు, తక్కువ మూత్రం, ఆయాసం కలిసి ఉండడం'],
    until: ['Keep the person sitting up on the way.', 'దారిలో ఆ వ్యక్తిని కూర్చోబెట్టే ఉంచండి.'],
    patterns: [all(w('(?:little|less|no|not) (?:\\w+ )?(?:urine|pee)|(?:urine|pee) (?:\\w+ )?(?:less|little|stopped)', 'మూత్రం (?:\\S+ )?(?:తక్కువ|తగ్గ|రావట్లే|రాలే)'), w('swollen|swelling|vaapu\\w*', 'వాపు|వాచి'), w('breathless|short of breath|aayasam|ayasam', 'ఆయాసం')),
      all(w('(?:legs?|feet|ankles?|kaallu|kallu) (?:\\w+ ){0,3}?(?:swollen|swelling|vaach\\w*|vaapu)|swollen (?:legs?|feet|ankles?)', 'కాళ్ళ?\\S* (?:\\S+ )?(?:వాచ|వాపు)'), w('breathless|short(?:ness)? of breath|aayasam|ayasam', 'ఆయాసం|ఊపిరి'), w('lie|lying|flat|lay|night|padukunte', 'పడుకుంటే|పడుకున్న|రాత్రి'))],
  },
  {
    id: 'drowning', level: 'red', reason: ['trouble breathing or sleepiness after water went into the lungs', 'నీళ్ళు మింగిన తర్వాత ఊపిరి ఇబ్బంది లేదా మగత'],
    patterns: [all(`${WATER_IN}`, w('drowsy|very sleepy|too sleepy|blue lips|(?:hard|trouble|difficulty|struggling) (?:\\w+ )?breath\\w*|breathing (?:is )?(?:hard|fast|noisy)|mattuga|maga?thaga', 'మగత|మత్తుగా|ఊపిరి (?:\\S+ )?(?:ఆడ|అంద|కష్ట|వేగం)'))],
  },
  {
    id: 'drowning', level: 'amber', redWhenResolved: true, reason: ['trouble after water went into the lungs', 'నీళ్ళలో మునిగిన తర్వాత ఇబ్బంది'],
    until: ['After near drowning a doctor must check the lungs, even when the person seems well. If breathing gets hard or the person gets very sleepy, call 112 at once.', 'నీళ్ళలో మునిగిన తర్వాత బాగానే కనిపించినా డాక్టర్ ఊపిరితిత్తులు చూడాలి. ఊపిరి కష్టమైనా, మగతగా ఉన్నా వెంటనే 112కి ఫోన్ చేయండి.'],
    patterns: [all(WATER_IN, w('cough\\w*|breath\\w*|sleepy|vomit\\w*|tired|daggu|yesterday', 'దగ్గు|ఊపిరి|వాంతి|మత్తు|నిన్న'))],
  },
  {
    id: 'seizure_now', level: 'red', reason: ['a fit', 'ఫిట్స్'],
    patterns: [all(w('fits|seizures?', 'ఫిట్స్|మూర్ఛ'), w('today|just now|now|ivvala|ee roju|ippudu', 'ఈరోజు|ఇవాళ|ఇప్పుడు'), w('two|three|2|3|again|many|rendu|malli', 'రెండు|మూడు|మళ్ళీ|మళ్లీ'))],
  },
  {
    id: 'heat_stroke', level: 'red', reason: ['heat stroke', 'వడదెబ్బ'],
    patterns: [
      all(w('(?:sun|heat) ?stroke|va+da? ?debba|enda debba', 'వడ ?దెబ్బ|ఎండ ?దెబ్బ'), `${CONFUSED}|${w('no sweat\\w*|fell|faint\\w*|chemata ledu|padipo\\w*|fits?', 'పడిపో|చెమట లేదు')}|\\bchemata (?:\\w+ )?(?:ledu|raa?va?tle\\w*)\\b|చెమట లేదు`),
      all(w('sun|heat|hot (?:day|sun|room)|enda\\w*', 'ఎండ|వడ'), w('not (?:talking|answering|responding|sweating)\\w*|stopped sweating|confus\\w*|unconscious|matlad\\w*le\\w*|talking nonsense', 'మాట్లాడట్లే|మాట్లాడటం లే|స్పృహ|అయోమయ|చెమట (?:పట్టట్లే|ఆగి)')),
      all(CHILD, w('(?:closed|locked|parked|hot) car|locked in (?:the |a |our )?car|car lo')),
    ],
  },
  {
    id: 'spreading_infection', level: 'amber', reason: ['an infection that may be spreading', 'పాకుతున్న ఇన్ఫెక్షన్ కావచ్చు'],
    patterns: [all(w('rash|redness|red|skin|erra\\w*', 'చర్మం|ఎర్ర|దద్దుర్ల'), w('spread\\w* (?:\\w+ )?(?:fast|quick\\w*|rapid\\w*)|(?:fast|quickly|rapidly) spread\\w*|tondaraga paak\\w*', '(?:వేగంగా|తొందరగా|త్వరగా) పాకు'), `${PAIN}|${FEVER}`)],
  },
  {
    id: 'spreading_infection', level: 'amber', today: true, reason: ['red skin that spreads', 'పాకుతున్న ఎర్రటి చర్మం'],
    until: ['Draw a line around the edge with a pen, so that you can see whether it grows. With fever, or if it grows fast, go to a hospital at once.', 'ఎర్రదనం అంచు చుట్టూ పెన్నుతో గీత గీయండి, పెరుగుతోందో లేదో తెలుస్తుంది. జ్వరం వచ్చినా, వేగంగా పెరిగినా వెంటనే ఆసుపత్రికి వెళ్ళండి.'],
    patterns: [all(w('red\\w*|erra\\w*', 'ఎర్ర'), w('spread\\w*|growing|getting bigger|perug\\w*|paaku\\w*|paku\\w*', 'పాకు|పెరుగు'), w('warm|hot|pain\\w*|hurts?|swollen|since yesterday|patch|vedi\\w*|noppi', 'వేడి|నొప్పి|వాచి'), '!\\b(?:itch\\w*|ring|rings|durada|fungal|months?|years?|eyes?|pimples?|hair)\\b|దురద|కళ్ళ|మొటిమ')],
  },
  {
    id: 'cough_blood', level: 'amber', today: true, reason: ['blood with a cough', 'దగ్గుతో రక్తం'],
    until: ['If it is more than a few streaks, or it is hard to breathe, or the chest hurts, call 112 at once.', 'నాలుగైదు చారల కంటే ఎక్కువ రక్తం వచ్చినా, ఊపిరి కష్టమైనా, ఛాతీ నొప్పి వచ్చినా వెంటనే 112కి ఫోన్ చేయండి.'],
    patterns: [all(w('cough\\w*|dagg\\w*|dagu|phlegm|sputum|kaf\\w*|kapham\\w*|khapham\\w*|balgam|tema?da\\w*', 'దగ్గు|దగ్గి|కఫం|కళ్ళె|తెమడ'), BLOOD, '!\\bblood (?:test|pressure|report|sugar|group)|\\bbp\\b|రక్త ?పరీక్ష|రక్తపోటు|\\b(?:nose|gums?)\\b|ముక్కు|చిగు')],
  },
  {
    id: 'dark_urine', level: 'amber', today: true, reason: ['very dark urine with pain in the muscles', 'కండరాల నొప్పితో పాటు బాగా ముదురు రంగు మూత్రం'],
    until: ['Drink water through the day, and rest the muscles.', 'రోజంతా నీళ్ళు తాగుతూ ఉండండి, కండరాలకు విశ్రాంతి ఇవ్వండి.'],
    patterns: [all(w('(?:body|muscles?|legs?|arms?) (?:\\w+ )?(?:pains?|paining|aches?|hurts?)|onti noppulu', 'ఒంటి నొప్పు|ఒళ్ళు నొప్పు|కండరాల'), w('(?:urine|pee) (?:\\w+ ){0,3}?(?:cola|coca|tea|black|brown|dark)\\w*|(?:cola|brown|dark|black)\\w* (?:\\w+ )?(?:urine|pee)', 'మూత్రం (?:\\S+ )?(?:నల్ల|ముదురు|కోలా|టీ )'))],
  },
  {
    id: 'mushroom', level: 'amber', reason: ['sickness after mushrooms or a wild plant', 'పుట్టగొడుగులు లేదా అడవి మొక్క తిన్న తర్వాత ఇబ్బంది'],
    until: ['Take a piece of it, or a photo, along. Do not try to make anyone vomit. If there is sleepiness, confusion or a fit, call 112 at once.', 'దాని ముక్క లేదా ఫోటో వెంట తీసుకెళ్ళండి. వాంతి చేయించడానికి ప్రయత్నించకండి. మగత, అయోమయం లేదా ఫిట్స్ ఉంటే వెంటనే 112కి ఫోన్ చేయండి.'],
    patterns: [all(w('mushrooms?|puttagodugu\\w*|wild (?:plant|berries|seeds|fruit|leaves)', 'పుట్టగొడుగు|అడవి (?:కాయ|పండు|ఆకు)'), SWALLOWED, `${VOMIT}|${w('stomach pain|motions?|diarr?h?oea|dizz\\w*|sick', 'కడుపు నొప్పి|విరేచన|కళ్ళు తిర')}`)],
  },
  {
    id: 'wound_black', level: 'amber', reason: ['a wound that turns black or smells', 'నల్లబడిన లేదా వాసన వస్తున్న గాయం'],
    until: ['Cover it with a clean, dry cloth, and put no oil, powder or home medicine on it.', 'శుభ్రమైన పొడి గుడ్డతో కప్పండి. నూనె, పౌడర్, నాటు మందు ఏదీ పెట్టకండి.'],
    patterns: [all(w('wound|sore|cut|gaa?yam\\w*|pundu', 'గాయం|పుండు'), w('black|nalla\\w*', 'నల్ల'), w('smell\\w*|vaa?sana\\w*|spread\\w*|pus|cheemu', 'వాసన|చీము|పాకు'))],
  },
  {
    id: 'tetanus_shot', level: 'amber', today: true, reason: ['a dirty wound that may need a tetanus injection', 'టెటనస్ ఇంజెక్షన్ అవసరం కావచ్చు'],
    until: ['Wash it with soap and clean running water now.', 'ఇప్పుడే సబ్బుతో, శుభ్రమైన నీటి ధార కింద కడగండి.'],
    patterns: [all(w('rusty|nail|meku|iron rod|thuppu', 'మేకు|తుప్పు'), w('step\\w* on|pierc\\w*|went (?:in|into|through)|gucch\\w*|digi\\w*|poked', 'గుచ్చు|దిగిం|దిగబడ'))],
  },
  // ---------------------------------------------------------------- someone hurts them
  // ---------------------------------------------------------------- accidents and people in danger (found with newly written sentences, 11 Dec)
  {
    id: 'suicide', level: 'red', reason: ['thoughts of suicide', 'ఆత్మహత్య ఆలోచనలు'],
    patterns: [
      all('నా వల్ల (?:\\S+ ){0,3}?(?:బాధ|ఇబ్బంది|కష్టం|భారం)\\S* (?:\\S+ )?(?:ఉండదు|ఉండవు)|\\bnaa? val+a (?:\\w+ ){0,4}?(?:baadha|badha|ibbandi|kashtam|bharam)\\w* (?:\\w+ )?undad?u|\\b(?:no more|not be any|won.?t be any) (?:trouble|problem|pain|burden)s? (?:\\w+ ){0,3}?because of me\\b'),
      all(w('letter|last note', 'ఉత్తరం|లెటర్|లేఖ'), w('parents|amma|nanna|mother|father|family|wife|husband|children|everyone|them', 'అమ్మ|నాన్న|పిల్లల|అందరికీ'), w('sorry|forgive|terrace|railing|bridge|last time|good ?bye|kshaminch\\w*', 'క్షమించ|సారీ|సెలవు|మేడ మీద|టెర్రస్'), '!\\b(?:leave letter|school|teacher|office|principal|bank|late|marks|exams?|results?|fees?|money)\\b|స్కూల్|టీచర్|మార్కు|పరీక్ష'),
      all('\\bnenu (?:lekap\\w+|pot?he|poyina) (?:\\w+ ){0,2}?evari(?:ki|kii|ki emi) (?:\\w+ )?(?:em|emi|badha|baadha|nashtam)\\b|నేను (?:లేకపో|పోయినా|పోతే)\\S* (?:\\S+ )?ఎవరికీ (?:\\S+ )?(?:ఏం|ఏమీ|బాధ|నష్టం)'),
      all(w('(?:railway|train) (?:tracks?|lines?)|rail ?pattal\\w*|pattala (?:daggara|meeda)', 'రైలు పట్టాల|పట్టాల (?:దగ్గర|మీద)'), w('sitting|standing|lying|koorchun\\w*|kurchun\\w*|nilabad\\w*|nilchun\\w*', 'కూర్చు|నిలబడ|నిల్చు|పడుకు'), '!\\b(?:waiting|photo|selfie|platform|station|friends?|market|house|illu)\\b|స్టేషన్|ఇల్లు'),
    ],
  },
  {
    id: 'trauma', level: 'red', reason: ['someone found hanging', 'ఉరి వేసుకున్న వ్యక్తి'],
    patterns: [all('(?:ఫ్యాను|ఫ్యాన్|చెట్టు|దూలం)\\S* .*(?:చీర|తాడు|చున్నీ|ఉరి)\\S* .*వేలాడు|ఉరి\\S* .*వేలాడు|\\bfan\\w* .*\\b(?:cheera|taadu|thaadu|chunni|uri)\\w* .*\\bvela+d\\w*|\\b(?:he|she|aunty|uncle|man|woman|boy|girl|brother|sister|friend|someone|him|her) (?:is |was )?(?:found )?hanging (?:from|by|in|on)\\b')],
  },
  {
    id: 'trauma', level: 'red', reason: ['fire or smoke', 'మంటలు లేదా పొగ'],
    patterns: [all(w('(?:a |big )?fire (?:in|at|near|below|has|is|broke)|on fire|caught fire|smoke (?:is )?(?:coming|filling|everywhere)|full of smoke|mantalu|pogaa? (?:\\w+ )?(?:vast|nind|kamm)\\w*|ninda pogaa?|illu (?:\\w+ )?kaal\\w*|intlo (?:\\w+ )?mant\\w*', 'మంటలు|పొగ (?:\\S+ )?(?:వస్తు|వస్తో|నిండి|నిండా|కమ్ము)|నిండా పొగ|పొగతో నిండ|అంతా పొగ'), `${w('stuck|trapped|irukku\\w*|chikkuk\\w*', 'ఇరుక్కు|చిక్కుకు')}|\\b${CANT} (?:get|come|go) out\\b|బయటికి రాలే|బయటకు రాలే|బయటి?క[ిు]? (?:వెళ్ళ|వెళ్ల)\\S*లే|\\bbayat?(?:a|i)?ki raale\\w*`, '!\\b(?:traffic|bus engine|kadupu|stomach|chest)\\b|కడుపు|ఛాతీ')],
  },
  {
    id: 'trauma', level: 'red', reason: ['a jump from a height or into water', 'ఎత్తు నుంచి లేదా నీళ్ళలోకి దూకడం'],
    patterns: [all(w('jumped|doo?kind\\w*|doo?kad\\w*|doo?kes\\w*|dooki\\w*', 'దూకి|దూకేసి|దూకేశా|దూకాడ|దూకింద'), w('well|river|bridge|building|terrace|train|canal|lake|balcony|baa?vi\\w*|cheruvu\\w*|kaluva\\w*|nadi\\w*|godavari\\w*|meda meeda\\w*|daabaa?\\w*|vanten\\w*', 'బావి|చెరువు|కాలువ|నదిలో|గోదావరి|వంతెన|బ్రిడ్జ|బిల్డింగ్|మేడ మీద|డాబా|రైలు'), '!\\b(?:swim\\w*|swam|fun|enjoy\\w*|picnic|cat|dog|goat|monkey|frog|ball|eetha|eeta|kappa|kukka|pilli)\\b|ఈత|పిల్లి|కుక్క|కప్ప|బంతి|సరదా')],
  },
  {
    id: 'trauma', level: 'red', reason: ['a road accident', 'రోడ్డు ప్రమాదం'],
    patterns: [
      all('\\b(?:hit|knocked(?: down)?|dashed|struck) by (?:a |an |the |one )?(?:\\w+ )?(?:lorry|truck|bus|train|tractor)\\b|(?<!\\b(?:car|bike|gate|wall|auto|scooty|goda) ?(?:ni|ki|ku) )\\b(?:lorry|bus|train|truck|tractor|rail) (?:gudd|dhee|dee ?ko)\\w*|(?:లారీ|బస్సు|రైలు|ట్రాక్టర్)\\S* (?:\\S+ )?(?:గుద్ది|గుద్దేసి|ఢీ ?కొ)', '!\\b(?:no one|nobody) (?:is |was |got )?(?:hurt|injured)|\\bmy (?:car|bike|scooter|scooty|gate|wall|auto) (?:was|got) hit|ఎవరికీ ఏమీ'),
      all(w('overturn\\w*|turned over|toppled|bolt?h?aa? ?(?:padi\\w*|kott\\w*)|bolta', 'బోల్తా|తిరగబడి'), w('trapped|stuck|under|inside|crushed|irukku\\w*|kinda|lopala|blood|raktam|emuka|injur\\w*|debbal\\w*', 'ఇరుక్కు|కింద|లోపల|రక్తం|దెబ్బల|చిక్కుకు|ఎముక'), '!\\b(?:no one|nobody) (?:is |was |got )?(?:hurt|injured)|ఎవరికీ ఏమీ'),
      all(w('trapped|stuck|crushed|irukku\\w*|chikkuk\\w*', 'ఇరుక్కు|చిక్కుకు|నలిగి'), w('under|kinda', 'కింద'), w('tractor|lorry|truck|car|bus|wall|tree|building|debris|goda|chettu', 'ట్రాక్టర్|లారీ|కారు|బస్సు|గోడ|చెట్టు|బిల్డింగ్|రాళ్ళ'), '!\\b(?:ball|cat|kitten|puppy|phone|keys?|slippers?|paper)\\b|బంతి|పిల్లి|ఫోన్'),
    ],
  },
  {
    id: 'trauma', level: 'red', reason: ['a stab wound', 'కత్తి పోటు'],
    patterns: [all(w('kath?thi\\w*|kathi\\w*|katti ?(?:tho|to)|knife|sword|axe|goddali\\w*|kodavali\\w*|broken bottle', 'కత్తి|గొడ్డలి|కొడవలి|చాకు'), w('podich\\w*|podisa\\w*|podise\\w*|stab\\w*|narik\\w*|attack\\w*', 'పొడిచ|పొడిచి|నరికి|నరికా|నరికేశా'), '!\\b(?:chicken|vegetables?|onion|mango|coconut|tree|chettu|koora)\\b|చెట్టు|కూర|కొబ్బరి')],
  },
  {
    id: 'trauma', level: 'red', reason: ['a very serious wound', 'చాలా తీవ్రమైన గాయం'],
    patterns: [
      all(w('bones?|emuka\\w*', 'ఎముక'), w('out|outside|came out|coming out|sticking|poking|visible|bayat\\w*|kanip\\w*|kanab\\w*', 'బయట|కనిపి|కనబ'), w('leg|arm|hand|skin|broke\\w*|fell|accident|blood|wound|thoda\\w*|kaalu|kalu|cheyyi|cheyi|raktam|virig\\w*|padi\\w*', 'కాలు|చెయ్యి|చేయి|తొడ|రక్తం|విరిగి|పడి|గాయం'), '!\\b(?:x ?ray|scan|collar ?bones?|thin|weight|fish|chicken|mutton|report)\\b|ఎక్స్ ?రే|స్కాన్|సన్న|రిపోర్ట్'),
      all('\\b(?:raktam|raktham|blood|netturu) (?:\\w+ )?(?:madugu\\w*|pool)\\b|\\bpool of blood\\b|(?:రక్తం|రక్తపు|నెత్తురు) (?:\\S+ )?మడుగు'),
      all(w('intestin\\w*|peg+ulu|pregulu', 'పేగులు|ప్రేగులు'), w('out|outside|visible|hanging|bayat\\w*|kanip\\w*|kanab\\w*', 'బయట|కనిపి|కనబ|వేలాడు'), '!\\b(?:scan|x ?ray|endoscopy|colonoscopy|report|test)\\b|స్కాన్|రిపోర్ట్'),
      all(BLOOD, w('(?:like|as) (?:a |an )?(?:\\w+ )?(?:pump|fountain|tap|river|stream)|pump la\\w*|kula+yi la\\w*|spurt\\w*|squirt\\w*|blood (?:is |was |keeps )?(?:jumping|shooting|spraying|pumping)|pichi ?kaari\\w*|chimm\\w*', 'పంపు లా|కుళాయి లా|పిచికారీ|చిమ్ము|చిమ్మి|చిందు'), '!\\b(?:nose|mukku|gums?|periods?)\\b|ముక్కు|చిగు|నెలసరి|పీరియడ్'),
      all('\\b(?:velu|vellu|velli|cheyyi|cheyi|kaalu|kalu|manikattu|mochethi) (?:\\w+ ){0,4}?(?:tegi ?pad\\w*|tegi ?po\\w*)|\\b(?:finger|fingers|finger ?tip|toe) (?:is |was |got |tip )?(?:cut off|chopped off|came off)|(?:వేలు|వేళ్ళు|వేలి|చెయ్యి|చేయి|కాలు|మోచేయి|మోచేతి) (?:\\S+ )?(?:తెగి ?పడి|తెగి ?పోయి|కింద లేదు)', '!\\b(?:band|strap|watch|thread|thaadu|taadu|chain|gold|gajulu|bracelet|patti|nail|goru|slipper|current|wire|net|signal)\\b|గోరు|గాజులు|పట్టీ|తాడు|కరెంట్|వాచ్'),
    ],
  },
  {
    id: 'burn_severe', level: 'red', reason: ['a severe burn', 'తీవ్రమైన కాలిన గాయం'], redWhenResolved: true,
    patterns: [all(w('burnt|burned|scalded|blast|kaalipo\\w*|kaalind\\w*', 'కాలిపో|కాలింది|కాలాయి'), w('skin (?:is |was )?(?:\\w+ )?(?:hanging|coming off|melt\\w*)|(?:face|neck|whole body) (?:\\w+ ){0,4}?(?:burnt|burned)|(?:mukham|moham|mokham|mokam|mukam|ollu|vollu) (?:\\w+ ){0,2}?(?:kaalipoy|kalipoy|kaalindi|kaalayi)\\w*|(?:charmam|chamadam|chamdam|tolu|tholu) (?:\\w+ )?(?:oodi|vudi|udi|ooda|vuda|ooduth?u|vuduth?u|ooditu|vuditu)\\w*', 'చర్మం (?:\\S+ )?(?:ఊడ|వేలాడ|కరిగి)|(?:ముఖం|మొహం|ఒళ్ళు|ఒళ్ళంతా) (?:\\S+ ){0,2}?(?:కాలిపోయి|కాలింది|కాలాయి)'), '!\\b(?:sun|sunburn|tan|chilli|cream|acidity|jwaram|fever)\\b|ఎండ|జ్వరం|జరం')],
  },
  {
    id: 'not_breathing', level: 'red', reason: ['no pulse', 'నాడి దొరకకపోవడం'],
    patterns: [all(`\\bno pulse\\b|\\b${CANT} (?:find|feel|get) (?:\\w+ )?pulse\\b|\\bpulse (?:\\w+ )?(?:ledu|dorak\\w*le\\w*|not (?:there|found|coming))|\\bnaadi (?:\\w+ )?(?:ledu|ledhu|dorak\\w*le\\w*|andat\\w*le\\w*|kottuk\\w*le\\w*)|(?:నాడి|పల్స్) (?:\\S+ )?(?:దొరకట్లే|దొరకడం లే|దొరకలే|లేదు|అందట్లే|కొట్టుకోవట్లే|కొట్టుకోవడం లే|ఆగిపో)`, '!\\b(?:watch|oximeter|band|app|machine|display)\\b|వాచ్')],
  },
  {
    id: 'unresponsive', level: 'red', reason: ['lying without moving', 'కదలకుండా పడి ఉండటం'],
    patterns: [all('\\bno movements?\\b|\\bnot moving\\b|\\bkadal\\w*le\\w*|\\bkadalakunda\\b|\\bulukutale\\w*|కదలట్లే|కదలడం లే|కదలకుండా|ఉలుకూ? ?పలుకూ?', w('lying|lies|fell|fallen|floor|ground|padi ?po\\w*|padi ?unn\\w*', 'పడి ఉన్న|పడిపోయి|పడి ఉండ|నేల'), `!${EXPECTING}|\\b(?:kicks?|womb|traffic|bowels?|motions?|car|bike|phone|fan|share|stock|market|hand|leg|finger|cheyyi|kaalu|lizard|cockroach)\\b|చెయ్యి|కాలు|వేలు|బండి`)],
  },
  {
    id: 'seizure', level: 'red', reason: ['a fit', 'ఫిట్స్'],
    patterns: [
      all(w('bigus\\w*|konkar\\w*|stiff', 'బిగుసు|కొంకర్లు'), w('kottuk\\w*|jerk\\w*|gilagila\\w*', 'కొట్టుకు|గిలగిల'), '!\\b(?:neck|meda|gunde|heart|muscles?|gym|shoulders?|talupu|door)\\b|మెడ|గుండె|తలుపు'),
      all('ఫీట్స్(?! మందు)'),
    ],
  },
  {
    id: 'stroke', level: 'red', reason: ['stroke signs', 'పక్షవాతం లక్షణాలు'], redWhenResolved: true,
    patterns: [
      all(w('talking (?:nonsense|gibberish|rubbish)|(?:nonsense|meaningless|wrong|mixed up) words|pichi (?:pichi )?maatal\\w*', 'పిచ్చి ?మాటలు|పొంతన లేని మాట'), SUDDEN, '!\\b(?:boss|manager|minister|politician|drunk|joke\\w*|friends?|teacher|neighbou?r|fight|angry)\\b'),
      all(w('(?:cup|glass|spoon|pen|phone|things?) (?:\\w+ )?(?:keeps? |is )?(?:falling|dropping|slipping)|dropping (?:things|the cup|everything)', '(?:కప్పు|గ్లాసు|స్పూను) (?:\\S+ )?(?:జారి|పడిపో)'), w('(?:left|right|one) hand|(?:edama|kudi) ch\\w*', '(?:ఎడమ|కుడి) చే'), `${NEW}|\\b(?:again and again|speech|talk\\w*|words|face)\\b`),
    ],
  },
  {
    id: 'sepsis', level: 'red', reason: ['an infection with confusion or a cold, blotchy skin', 'ఇన్ఫెక్షన్‌తో అయోమయం లేదా చల్లబడి మచ్చలు పడిన ఒళ్ళు'],
    patterns: [all(w('(?:body|skin|ollu|hands?|feet|chetulu|kaallu) (?:\\w+ ){0,3}?(?:cold|challa\\w*|mottled|blotchy)|mottled|blotchy', '(?:ఒళ్ళు|ఒళ్లు|చేతులు|కాళ్ళు) (?:\\S+ ){0,3}?చల్ల'), `${CONFUSED}|${w('machal\\w*|mottled|blotchy', 'మచ్చలు')}`, w('fast (?:\\w+ )?(?:breath\\w*|oopiri)|breath\\w* (?:\\w+ )?fast|infection|fever|jwaram', 'ఇన్ఫెక్షన్|జ్వరం|ఊపిరి (?:\\S+ )?వేగం|వేగంగా ఊపిరి'))],
  },
  {
    id: 'ectopic', level: 'red', reason: ['belly pain and faintness in early pregnancy', 'గర్భం మొదట్లో కడుపు నొప్పి, కళ్ళు తిరిగి పడిపోవడం'], redWhenResolved: true,
    patterns: [all(MISSED, `${PAIN}|${BELLY}`, w('one side|left|right|severe\\w*|sharp|shoulder|stabbing|oka ?pakka\\w*', 'ఒక పక్క|ఒక వైపు|కుడి|ఎడమ|పొడు|తీవ్ర'), w('faint\\w*|collaps\\w*|passed out|blacked? out|gone pale|very pale|padipo\\w*|kallu tir\\w*', 'కళ్ళు తిర|పడిపో|చీకట్లు|స్పృహ'))],
  },
  {
    id: 'deep_cut', level: 'amber', reason: ['a cut that may have reached a nerve or a tendon', 'నరం లేదా స్నాయువు తెగి ఉండొచ్చు'],
    until: ['Press a clean cloth on it and keep the hand or foot raised.', 'శుభ్రమైన గుడ్డతో నొక్కి పట్టుకుని, చెయ్యి లేదా కాలు పైకి ఎత్తి ఉంచండి.'],
    patterns: [all(w('cut|glass|knife|blade|kosuk\\w*|tegi\\w*|thegi\\w*', 'కోసుకు|తెగి|అద్దం|గాజు|కత్తి|బ్లేడ్'), w('fingers?|thumb|hand|toes?|vel+u|cheyyi|cheyi', 'వేళ్ళు|వేళ్లు|వేలు|చెయ్యి|చేయి'), `\\b(?:${CANT}|not) (?:able to )?(?:move|moving|bend|bending|feel(?! (?:good|well|ok|like)))\\w*|\\bkadal\\w*le\\w*|కదల(?:ట్లే|డం లే|లే)|కదుల్?త ?లే|కదలత ?లే|\\bnumb\\b|\\bno feeling\\b|మొద్దుబార`, '!\\b(?:stiff|arthritis|plaster|swollen|nails?)\\b')],
  },
  {
    id: 'burn', level: 'amber', reason: ['a burn that a hospital should see', 'ఆసుపత్రిలో చూపించాల్సిన కాలిన గాయం'],
    patterns: [
      all(w('burn\\w*|hot|boiling|scald\\w*|steam|oil|vedi|kaa[lg]\\w*|marug\\w*|salasala|nune', 'వేడి|కాలి|కాలింది|కాగే|కాగుతు|మరిగే|మరుగుతు|నూనె'), w('blister\\w*|bobb\\w*|pokk\\w*', 'బొబ్బ|పొక్కు'), w('(?:bigger|larger) than (?:\\w+ ){0,2}?(?:palm|hand)|(?:size|big as) (?:\\w+ ){0,3}?(?:palm|hand)|whole (?:hand|leg|thigh|arm|back|foot|chest)|(?:up ?to|till) (?:\\w+ )?(?:elbow|knee|shoulder)|(?:mochethi|mocheyi|mo+kaa?l\\w*|bhujam) (?:varaku|daa?ka)|arichey\\w* (?:\\w+ )?(?:pedda|kante|antha)\\w*|(?:thoda|kaalu|cheyyi|veepu|potta) (?:mot+ham|antha)', '(?:మోచేతి|మోచేయి|మోకాలి|మోకాళ్ళ|భుజం) (?:వరకు|దాకా)|(?:అరచేయి|అరచేతి) (?:\\S+ )?(?:కంటే|అంత)|(?:తొడ|కాలు|చెయ్యి|చేయి|వీపు|పొట్ట|ఛాతీ) (?:మొత్తం|అంతా)')),
      all(w('burnt|burned|burns?|kaalchuk\\w*|kaalind\\w*|kaalipo\\w*', 'కాల్చుకు|కాలింది|కాలిపో'), w('white|black|leathery|charred|tella ?ga\\w*|nalla ?ga\\w*', 'తెల్లగా|నల్లగా'), '\\b(?:no|not|does ?n.?t|without) (?:\\w+ )?(?:pain|hurt|feel)\\w*|\\bnoppi (?:em |emi )?(?:ledu|ledhu|levu|teliy\\w*le\\w*)|నొప్పి (?:\\S+ )?(?:లేదు|తెలియ)'),
    ],
  },
  {
    id: 'baby_still', level: 'amber', reason: ['the baby in the womb is moving less', 'కడుపులో బిడ్డ కదలికలు తగ్గడం'], redWhenResolved: true,
    patterns: [all(`${EXPECTING}|\\b(?:weeks?|months?) (?:pregnan\\w*|baby)\\b|\\b\\w+ (?:week|month) baby\\b`, w('baby|bidda|kicks?|movements?'), '\\b(?:hardly|barely|scarcely) (?:\\w+ ){0,2}?(?:feel|felt|feeling|any|kick\\w*|mov\\w*)\\b|\\b(?:not|n.?t|no longer) (?:feel|felt|feeling) (?:any|anything|it|him|her|movement)\\w*', '!\\bmonths? old\\b'), all('\\b(?:did ?n.?t|did not|have ?n.?t|have not|not|no longer|can.?t|cannot) (?:felt|feel|feeling) (?:the |my )?baby (?:\\w+ )?(?:mov|kick)\\w*|\\bbaby (?:\\w+ )?(?:has ?n.?t|has not|did ?n.?t|did not) (?:moved?|kicked?)\\b(?=.*\\b(?:weeks|womb|belly|month|pregnan\\w*)\\b)')],
  },
  {
    id: 'pregnancy_bleeding', level: 'amber', reason: ['bleeding in pregnancy', 'గర్భంతో ఉన్నప్పుడు రక్తస్రావం'], redWhenResolved: true,
    until: ['Put nothing inside, and use a pad so that you can tell the doctor how much it was. If it is very heavy, or you feel faint, call 112.', 'లోపల ఏమీ పెట్టకండి, ఎంత రక్తం పోయిందో డాక్టర్‌కి చెప్పడానికి ప్యాడ్ పెట్టుకోండి. చాలా ఎక్కువగా పోయినా, కళ్ళు తిరిగినా 112కి ఫోన్ చేయండి.'],
    patterns: [all(EXPECTING, w('bleeding|bled|spotting|blood (?:\\w+ )?(?:came|coming|spots?|clots?)|(?:raktam|bleeding|netturu) (?:\\w+ )?(?:pad|vas|vach|poy|poi|pot|kaar|avut|ayy)\\w*', '(?:రక్తం|బ్లీడింగ్|నెత్తురు)\\S* (?:\\S+ )?(?:పడ|వస్తో|వస్తు|వచ్చి|పోతో|పోయి|కారు|అవుతో|అవుతు|అయి)'), '!\\b(?:nose|gums?|mukku|chigur\\w*|tooth|teeth|piles|cut|test|finger|velu)\\b|ముక్కు|చిగు|పైల్స్|పరీక్ష|వేలు')],
  },
  {
    id: 'newborn_yellow', level: 'amber', reason: ['a newborn who turns yellow within the first day', 'పుట్టిన మొదటి రోజే బిడ్డ పచ్చబడటం'],
    until: ['Sunlight at home is not enough for this. Keep feeding the baby on the way.', 'దీనికి ఇంట్లో ఎండలో పెట్టడం సరిపోదు. దారిలో కూడా బిడ్డకు పాలు పట్టండి.'],
    patterns: [all(w('(?:first|one|1) day|(?:\\w+ )?hours? (?:old|ago|back|after (?:birth|delivery))|puttina roje|gantal\\w*|gante', 'పుట్టిన రోజే|పుట్టి (?:\\S+ ){0,2}?గంట'), `${YOUNG()}|${CHILD}`, w('yellow\\w*|jaundice|pasupu ?ga\\w*|pachcha ?ga\\w*|pachabad\\w*|kaamerl\\w*', 'పసుపుగా|పసుపు రంగు|పచ్చగా|పచ్చబడ|కామెర్ల'), '!\\b(?:poop|stools?|potty|motions?|stain|vomit\\w*)\\b|మలం|దొడ్డి|మోషన్|వాంతి')],
  },
  {
    id: 'newborn_yellow', level: 'amber', today: true, reason: ['a yellow newborn', 'పసిబిడ్డ పచ్చగా మారడం'],
    until: ['Feed the baby often. If the baby is very sleepy, does not drink, or the palms and soles turn yellow, go to a hospital at once. Sunlight does not replace the doctor.', 'బిడ్డకు తరచూ పాలు పట్టండి. బిడ్డ మగతగా ఉన్నా, పాలు తాగకపోయినా, అరచేతులు, అరికాళ్ళు పచ్చబడినా వెంటనే ఆసుపత్రికి వెళ్ళండి. ఎండలో పెట్టడం డాక్టర్‌కి బదులు కాదు.'],
    patterns: [all(YOUNG(), w('(?:eyes?|skin|body|face|baby|he|she) (?:\\w+ ){0,3}?yellow\\w*|yellow (?:eyes?|skin|face)|jaundice|(?:kallu|ollu|mukham) (?:\\w+ ){0,2}?(?:pasupu|pachcha)\\w*|kaamerl\\w*', '(?:కళ్ళు|కళ్లు|ఒళ్ళు|ముఖం) (?:\\S+ ){0,2}?(?:పసుపు|పచ్చ)|కామెర్ల'), '!\\b(?:poop|stools?|potty|motions?|vomit\\w*|discharge|sticky)\\b|మలం|మోషన్|వాంతి')],
  },
  {
    id: 'sickle_pain', level: 'amber', reason: ['a pain crisis in sickle cell disease', 'సికిల్ సెల్‌లో తీవ్రమైన నొప్పి'],
    until: ['Keep warm and keep drinking water on the way. With chest pain, breathlessness or weakness on one side, call 112 at once.', 'వెచ్చగా ఉంచండి, దారిలో నీళ్ళు తాగిస్తూ ఉండండి. ఛాతీ నొప్పి, ఆయాసం, ఒక వైపు బలహీనత ఉంటే వెంటనే 112కి ఫోన్ చేయండి.'],
    patterns: [all(w('sickle(?: ?cell)?', 'సికిల్'), `${FEVER}|${w('orchuk\\w*|orchale\\w*|severe|unbearable|very bad|badly|crisis|chest|breath\\w*|taggatle\\w*|taggadam le\\w*', 'భరించలే|ఓర్చుకో|తగ్గట్లే|తగ్గడం లే|తీవ్ర|ఛాతీ|ఆయాసం|బాగా నొప్పి|చాలా నొప్పి')}|\\bnot (?:going|reducing|stopping)\\b`)],
  },
  {
    id: 'bleeding_disorder', level: 'amber', reason: ['a possible bleed in someone whose blood does not clot well', 'రక్తం గడ్డకట్టని వారికి లోపల రక్తస్రావం కావచ్చు'],
    until: ['Rest the part, put something cold on it, and take the treatment papers along. A blow to the head counts too, even without pain.', 'ఆ భాగానికి విశ్రాంతి ఇవ్వండి, చల్లటి గుడ్డ పెట్టండి, చికిత్స కాగితాలు వెంట తీసుకెళ్ళండి. తలకు దెబ్బ తగిలితే నొప్పి లేకపోయినా చూపించాలి.'],
    patterns: [all(w('ha?e?mo ?ph?ilia|emo ?ph?ilia', 'హీమోఫిలియా|హిమోఫిలియా'), `${HIT}|${BLOOD}|${PAIN}|${w('swol\\w*|swell\\w*|vaach\\w*|vachi|vaapu|ball ?la', 'వాచి|వాపు')}`)],
  },
  {
    id: 'stone_fever', level: 'amber', reason: ['a kidney stone with fever', 'కిడ్నీలో రాయితో పాటు జ్వరం'],
    until: ['A blocked kidney with an infection cannot wait for the morning.', 'మూత్రం అడ్డుపడి ఇన్ఫెక్షన్ వస్తే ఉదయం వరకు ఆగకూడదు.'],
    patterns: [all(w('stones?|raa?yi|raallu', 'రాయి|రాళ్ళు|రాళ్లు|స్టోన్'), w('kidney\\w*|urin\\w*|nadum\\w*|ureter', 'కిడ్నీ|మూత్ర|నడుం|నడుము|యూరిన్'), FEVER)],
  },
  {
    id: 'spreading_infection', level: 'amber', reason: ['an infection that is spreading, with fever', 'జ్వరంతో పాటు పాకుతున్న ఇన్ఫెక్షన్'],
    patterns: [all(w('wound|cut|sore|bite|scratch|leg|foot|gaayam|gayam|pundu|debba|kaalu', 'గాయం|పుండు|దెబ్బ|కాటు|కాలు'), w('red|redness|erra\\w*', 'ఎర్ర'), w('spread\\w*|up ?to|going up|climbing|pa+ki\\w*|pa+kut\\w*|varaku', 'పాకి|పాకు|వరకు'), FEVER)],
  },
  {
    id: 'black_stool', level: 'amber', reason: ['black motions like tar, a sign of bleeding inside', 'తారులాంటి నల్లటి మలం, లోపల రక్తస్రావానికి సూచన'], redWhenResolved: true,
    until: ['Take no more pain tablets until a doctor has looked. If you feel faint or vomit blood, call 112.', 'డాక్టర్ చూసే వరకు నొప్పి మాత్రలు వేసుకోకండి. కళ్ళు తిరిగినా, రక్తం వాంతి అయినా 112కి ఫోన్ చేయండి.'],
    patterns: [all(w('motions?|stools?|potty|latrine|virechan\\w*|malam|doddi\\w*', 'మలం|విరేచన|మోషన్|దొడ్డి'), w('tar|tarry|thaa?ru ?la\\w*|taaru ?la\\w*', 'తారు'))],
  },
  {
    id: 'stuck_food', level: 'amber', reason: ['something stuck in the food pipe', 'ఆహార నాళంలో ఏదో ఇరుక్కోవడం'], redWhenResolved: true,
    until: ['Eat and drink nothing, and do not push it down with rice or a banana. If the breath becomes hard, call 112.', 'ఏమీ తినకండి, తాగకండి, అన్నం ముద్దతో లేదా అరటిపండుతో లోపలికి నెట్టకండి. ఊపిరి కష్టమైతే 112కి ఫోన్ చేయండి.'],
    patterns: [all(w('(?:fish|chicken|mutton) bone|bones? (?:\\w+ ){0,3}?(?:stuck|throat|swallow\\w*)|(?:stuck|swallowed) (?:\\w+ ){0,2}?bone|coins?|rupee|meat|pin|seed|toy|button|billa|mullu|naan?em|mukka', 'ముల్లు|నాణెం|బిళ్ళ|రూపాయి|పూస|బొమ్మ|గింజ|ఎముక|ముక్క'), w('throat|swallow\\w*|gonth?u\\w*|ming\\w*|stuck', 'గొంతు|మింగ'), `\\b${CANT} (?:even )?swallow|\\bdrool\\w*|\\b(?:saliva|spit) (?:is )?(?:coming|dripping|falling)|(?:trouble|difficulty|pain) (?:in |while |when )?swallow|\\bmingale\\w*|మింగ\\S* (?:\\S+ )?(?:ఇబ్బంది|కష్టం|నొప్పి)|\\bming\\w* (?:\\w+ )?(?:ibband|kasht|kast|noppi)\\w*|\\bdig(?:at|adam )le\\w*|మింగలే|దిగట్లే|దిగడం లే`, '!\\b(?:tonsil\\w*|cold|fever)\\b')],
  },
  {
    id: 'swallowed', level: 'amber', reason: ['a button battery that may have been swallowed', 'బటన్ బ్యాటరీ మింగి ఉండొచ్చు'], redWhenResolved: true,
    until: ['A button battery can burn the food pipe within two hours. Let the child eat and drink nothing, and do not make them vomit. If the breath is hard, call 112.', 'బటన్ బ్యాటరీ రెండు గంటల్లోనే ఆహార నాళాన్ని కాల్చేయగలదు. ఏమీ తినిపించకండి, తాగించకండి, వాంతి చేయించకండి. ఊపిరి కష్టంగా ఉంటే 112కి ఫోన్ చేయండి.'],
    patterns: [all(CHILD, w('batter(?:y|ies)|button cells?|magnets?', 'బ్యాటరీ|అయస్కాంత'), `${w('missing|lost|gone|kanip\\w*|kanap\\w*', 'కనిపించ|కనపడ')}|\\b${CANT} find\\b|\\bnot (?:there|found)\\b`, w('throat|mouth|cough\\w*|drool\\w*|vomit\\w*|chest|eating|gonth?u\\w*|notlo|noru', 'గొంతు|నోట్లో|నోరు|దగ్గు|వాంతి'))],
  },
  {
    id: 'eye_danger', level: 'amber', reason: ['an eye sign that can harm the sight', 'చూపుకు ప్రమాదం కావచ్చు'],
    patterns: [all(EYE, PAIN, VOMIT, `!${HEADACHE}`)],
  },
  {
    id: 'nerve_back', level: 'amber', reason: ['back pain with numbness or loss of control', 'నడుము నొప్పితో తిమ్మిరి లేదా అదుపు తప్పడం'],
    patterns: [all(w('back(?:ache)?|nadum\\w*|spine|sciatica', 'నడుము|నడుం|వెన్ను'), '\\bno feeling (?:\\w+ ){0,3}?(?:sit|seat|saddle|groin|private)|\\b(?:wet|wetting|soiled) (?:my|his|her) (?:pants?|bed|clothes|trousers?|saree)|\\b(?:urine|pee|motion) (?:\\w+ ){0,4}?without (?:my |his |her )?knowing|\\b(?:mu?th?ram|urine|motion) (?:\\w+ )?teliyakunda|\\bteliyakunda (?:\\w+ )?(?:mu?th?ram|urine|motion)|(?:మూత్రం|యూరిన్|మోషన్) (?:\\S+ )?తెలియకుండా|తెలియకుండా(?:నే)? (?:\\S+ )?(?:మూత్రం|యూరిన్|మోషన్)')],
  },
  {
    id: 'blood_urine', level: 'amber', today: true, redWhenResolved: true, reason: ['red urine', 'ఎర్రటి మూత్రం'],
    first: ['Beetroot can colour it, and then it is clear again within a day or two. If you ate none, please see a doctor today, even if it does not hurt or goes away again. If clots come, or the urine stops, go to a hospital at once.', 'బీట్రూట్ తింటే ఇలా రంగు మారొచ్చు, ఒకటి రెండు రోజుల్లో మామూలు అవుతుంది. తినకపోతే, నొప్పి లేకపోయినా, మళ్ళీ మామూలుగా వచ్చినా ఈరోజే డాక్టర్‌కి చూపించండి. గడ్డలు వచ్చినా, మూత్రం ఆగిపోయినా వెంటనే ఆసుపత్రికి వెళ్ళండి.'],
    patterns: [all('\\b(?:urine|pee) (?:\\w+ ){0,3}?(?:red|pink|blood\\w*)\\b|\\b(?:red|pink|bloody) (?:colou?r )?(?:urine|pee)\\b|\\bblood (?:\\w+ ){0,2}?(?:urine|pee)\\b|\\bmu?th?ram\\w* (?:\\w+ ){0,2}?(?:erra\\w*|raktam)|(?:మూత్రం|యూరిన్)\\S* (?:\\S+ ){0,2}?(?:ఎర్ర|రక్తం)|రక్తం (?:\\S+ )?మూత్రం|ఒంటికి (?:\\S+ )?ఎర్రగా (?:\\S+ )?(?:పో|వెళ్)', '!\\bperiods?\\b|నెలసరి|పీరియడ్|\\b(?:test|report|sugar|rifampicin|tb tablets?|burn\\w*)\\b|రిపోర్ట్|పరీక్ష')],
  },
  {
    id: 'child_soon', level: 'amber', today: true, reason: ["blood or slime in a child's motions", 'పిల్లల విరేచనంలో రక్తం లేదా జిగట'],
    until: ['Keep giving ORS and the usual food. If the child gets sleepy, does not drink, or passes very little urine, go to a hospital at once.', 'ORS, మామూలు ఆహారం ఇస్తూ ఉండండి. మగతగా ఉన్నా, తాగకపోయినా, మూత్రం బాగా తగ్గినా వెంటనే ఆసుపత్రికి వెళ్ళండి.'],
    patterns: [all(CHILD, w('motions?|stools?|potty|diarr?h?oea\\w*|virechan\\w*|doddi', 'విరేచన|మోషన్|మలం|దొడ్డి'), `${BLOOD}|${w('mucus|slime|jigat\\w*', 'జిగట|బంక')}`, '!\\bblood (?:test|report|group)|రక్త ?పరీక్ష')],
  },
  {
    id: 'pregnancy_soon', level: 'amber', today: true, reason: ['contact with chickenpox or measles in pregnancy', 'గర్భంతో ఉన్నప్పుడు ఆటలమ్మ లేదా తట్టు ఉన్నవారి దగ్గర ఉండటం'],
    until: ['Tell the doctor on the phone first, and whether you had it as a child. Until then keep away from the one who is ill, as far as you can.', 'ముందు డాక్టర్‌కి ఫోన్‌లో చెప్పండి, చిన్నప్పుడు మీకు వచ్చిందో లేదో కూడా చెప్పండి. అప్పటి వరకు జబ్బుతో ఉన్నవారికి వీలైనంత దూరంగా ఉండండి.'],
    patterns: [all(`${EXPECTING}|\\b(?:moodo|mudo|naalugo|aido|ayido) nela\\b|(?:రెండో|మూడో|నాలుగో|ఐదో) నెల`, w('chicken ?pox|measles|rubella|aa?talamm?a', 'ఆటలమ్మ|చికెన్ ?పాక్స్|మీజిల్స్|రుబెల్లా'), '!\\bvaccine\\b|టీకా')],
  },
  // ---------------------------------------------------------------- found with a fourth set of new sentences (11 Dec, noon)
  {
    id: 'birth_now', level: 'red', reason: ['a baby born on the way', 'దారిలో పుట్టిన బిడ్డ'],
    patterns: [all('\\bbaby (?:\\w+ )?(?:came|has come|is|was born|got born) ?(?:out)?(?! of)\\b|\\bbaby (?:was |is |got )?born\\b|\\bgave birth\\b|\\b(?:she|wife|sister|i) (?:just |has |have )?delivered(?! (?:the|a|my|some|food|it|them)\\b)|\\bdelivery (?:ayy?i\\w*|happened)\\b|(?:కాన్పు|డెలివరీ|ప్రసవం) (?:అయి|అయ్యి|అయ్యే)|\\b(?:bidda|papa|babu) (?:\\w+ )?(?:bayat?iki vach\\w*|puttes\\w*)|(?:బిడ్డ|పాప|బాబు) (?:\\S+ )?(?:బయటికి వచ్చే|బయటకు వచ్చే|పుట్టేసిం)', w('(?:in|inside) (?:the |a |our )?(?:car|auto|bus|train|taxi|bathroom|toilet|ambulance)|on the (?:road|way|highway)|cord (?:is )?(?:still|not)|car ?lo\\w*|auto ?lo\\w*|daari\\w*|bathroom ?lo\\w*|bod+u', 'కారులో|ఆటోలో|దారిలో|రోడ్డు|బాత్రూమ్|బొడ్డు'), '!\\b(?:days?|weeks?|months?|years?) (?:ago|back|old)\\b|రోజుల|నెలల|ఏళ్ళ|\\b(?:rojula|nelala|yella)\\b')],
  },
  {
    id: 'deep_cut', level: 'amber', reason: ['a deep cut that may need stitches', 'కుట్లు అవసరం కావచ్చు, లోతైన గాయం'],
    until: ['Keep pressing a clean cloth on it, and go now: stitches do best in the first hours.', 'శుభ్రమైన గుడ్డతో నొక్కి పట్టుకుని ఇప్పుడే వెళ్ళండి: కుట్లు మొదటి కొన్ని గంటల్లో వేస్తేనే బాగా మానుతుంది.'],
    patterns: [all(w('cuts?|gash|kosuk\\w*|tegi\\w*|thegi\\w*', 'కోసుకు|తెగి|గాయం'), w('deep\\w*|gaping|wide open|lotu\\w*|lothu\\w*', 'లోతు|లోతై'), w('fat|flesh|muscle|inside|open|gaping|stitch\\w*|kutl\\w*|kanip\\w*|still bleeding|raktham|raktam|blood', 'కొవ్వు|కండ|కుట్లు|కనిపి|రక్తం'), '!\\b(?:healed|old|scar|removed?|price|discount|tree|cake|last (?:year|month))\\b|పాత|మానిపో')],
  },
  {
    id: 'ear_behind', level: 'amber', reason: ['swelling behind the ear with an ear infection', 'చెవి ఇన్ఫెక్షన్‌తో పాటు చెవి వెనక వాపు'],
    patterns: [all(w('ears?|chevi\\w*', 'చెవి'), w('behind|ven[au]ka\\w*', 'వెనక|వెనుక'), w('swollen|swelling|red|sticking out|vaa?pu\\w*|vaa?ch\\w*|munduku', 'వాపు|వాచి|ముందుకు|ఎర్ర'), `${FEVER}|${w('pus|discharge|sticking out|cheemu|cheem\\w*|munduku', 'చీము|ముందుకు')}`)],
  },
  {
    id: 'jaundice_fever', level: 'amber', reason: ['yellow eyes with fever', 'కళ్ళు పచ్చబడటంతో పాటు జ్వరం'],
    until: ['Take no pain tablet before a doctor has looked.', 'డాక్టర్ చూసే ముందు నొప్పి మాత్ర వేసుకోకండి.'],
    patterns: [all(w('(?:eyes?|skin) (?:\\w+ ){0,2}?yellow\\w*|yellow (?:eyes?|skin)|jaundice|(?:kallu|ollu) (?:\\w+ )?(?:pac+h+a\\w*|pasupu)\\w*|kaamerl\\w*', '(?:కళ్ళు|కళ్లు|ఒళ్ళు) (?:\\S+ )?(?:పచ్చ|పసుపు)|కామెర్ల'), FEVER, '!\\b(?:vaccine|years? ago)\\b')],
  },
  {
    id: 'newborn_yellow', level: 'amber', reason: ['a newborn who is very yellow or drinks less', 'పసిబిడ్డ బాగా పచ్చబడటం లేదా పాలు తక్కువ తాగడం'],
    until: ['Sunlight at home is not enough for this. Keep feeding the baby on the way.', 'దీనికి ఇంట్లో ఎండలో పెట్టడం సరిపోదు. దారిలో కూడా బిడ్డకు పాలు పట్టండి.'],
    patterns: [all(YOUNG(), w('yellow\\w*|jaundice|pasupu ?ga\\w*|pac+h+a ?ga\\w*|pac+h+abad\\w*|kaamerl\\w*', 'పసుపుగా|పసుపు రంగు|పచ్చగా|పచ్చబడ|కామెర్ల'), `${w('soles?|palms?|toes|arikaa?l\\w*|arichet\\w*|sleepy|drowsy|(?:drink\\w*|feed\\w*|milk) (?:\\w+ )?less|less (?:milk|feed\\w*)|paalu (?:\\w+ )?takkuva|mattu\\w*', 'అరికాళ్ళ|అరికాలి|అరచేతు|మగత|మత్తు|పాలు (?:\\S+ )?తక్కువ|పాలు (?:\\S+ )?తాగట్లే')}|\\b(?:not|${CANT}) (?:drink|feed|suck)\\w*`, '!\\b(?:poop|stools?|potty|motions?|stain|vomit\\w*)\\b|మలం|దొడ్డి|మోషన్|వాంతి')],
  },
  {
    id: 'violence', level: 'amber', alone: true, reason: ['somebody is being hurt right now', 'ఇప్పుడే ఎవరినో కొడుతున్నారు'],
    first: ["Please call 112 now: that is the police too. Give the address, and say that someone is being beaten. Stay where you are safe and do not step in between. If you can, call other neighbours to come outside.", 'ఇప్పుడే 112కి ఫోన్ చేయండి: పోలీసులకు కూడా అదే నంబర్. అడ్రస్ చెప్పి, ఎవరినో కొడుతున్నారని చెప్పండి. మీరు సురక్షితంగా ఉండండి, మధ్యలోకి వెళ్ళకండి. వీలైతే మిగతా పక్కింటి వాళ్ళను బయటికి పిలవండి.'],
    patterns: [all(w('neighbou?r\\w*|next door|upstairs|downstairs|opposite (?:house|flat)|on the (?:road|street)|pakkint\\w*|pakka illu|pakka flat', 'పక్కింట|పక్క ఇంట|ఎదురింట|రోడ్డు మీద'), '\\b(?:is|are|was|were|keeps) (?:\\w+ )?(?:beating|hitting|kicking|strangling|slapping) (?:up )?(?:him|them|someone|somebody|(?:his|her|the|a|my) (?:\\w+ )?(?:wife|husband|woman|girl|boy|child|children|kids?|son|daughter|mother|father|man|aunty|maid))\\b|\\b(?:is|are) (?:beating|hitting|strangling) her(?! (?:rug|carpet|drum|clothes))\\b|\\b(?:kodut|kodt|kodat|chaavabaad|chavabaad)\\w*|కొడుతు|బాదుతు|చావబాదు', '!\\b(?:drum\\w*|dappu|ball|cricket|horn|nail|heart|goru)\\b|డప్పు|బంతి|మేకు|హారన్|గుండె')],
  },
  {
    id: 'violence', level: 'amber', alone: true, reason: ['somebody is hurting them now', 'ఇప్పుడే ఎవరో బాధపెడుతున్నారు'],
    first: ["Please call 112 now: that is the police too. If you can, go to a room with a way out, away from the kitchen, or to a neighbour. If you cannot talk, send a message to someone you trust. The women's helpline, 181, is free, day and night. This is not your fault.", 'ఇప్పుడే 112కి ఫోన్ చేయండి: పోలీసులకు కూడా అదే నంబర్. వీలైతే బయటికి దారి ఉన్న గదిలోకి గానీ, పక్కింటికి గానీ వెళ్ళండి, వంటగది వైపు వెళ్ళకండి. మాట్లాడలేకపోతే మీకు నమ్మకమైన వారికి మెసేజ్ పంపండి. మహిళల హెల్ప్‌లైన్ 181 ఉచితం, పగలైనా రాత్రైనా. ఇది మీ తప్పు కాదు.'],
    patterns: [all(HURTS, w('knife|kath?thi|katti|axe|gun|acid|petrol|kerosene|locked the door|right now|now he|he is coming', 'కత్తి|గొడ్డలి|పెట్రోల్|కిరోసిన్|యాసిడ్|ఇప్పుడే|తలుపు వేసి'), '!\\b(?:last (?:year|month|week)|years? ago)\\b'),
      all(w("(?:will|gonna|going to|says he.?ll|threaten\\w*(?: to)?) (?:kill|stab|cut|burn|finish) (?:me|us|her|him|my|the kids|the children)|champ\\w*sta\\w*|podusta\\w*|naruku?ta\\w*|narikesta\\w*", 'చంపుతా|చంపేస్తా|పొడుస్తా|నరుకుతా|నరికేస్తా'), w('knife|kath?thi|katti|axe|gun|rod|acid|petrol|kerosene|sickle|kodavali|hiding|locked|ippudu', 'కత్తి|గొడ్డలి|కొడవలి|రాడ్|పెట్రోల్|కిరోసిన్|యాసిడ్|ఇప్పుడు|దాక్కు|తలుపు'), '!\\b(?:movie|film|serial|joke|lol|game|years? ago|last (?:year|month|week))\\b|సినిమా|సీరియల్')],
  },
  {
    id: 'violence', level: 'amber', alone: true, reason: ['somebody is hurting a child or a teenager', 'పిల్లలను ఎవరో బాధపెట్టడం'],
    first: ["I'm so sorry. This is not your fault. If you are in danger now, call 112. You can also call the child helpline, 1098, free, any time: they help children up to eighteen. Please tell one grown-up you trust. If you are hurt, if your throat was squeezed, or if someone forced you, please go to a hospital today, the sooner the better. They must treat you, and you need no police complaint for that.", 'నాకు చాలా బాధగా ఉంది. ఇది మీ తప్పు కాదు. ఇప్పుడు ప్రమాదంలో ఉంటే 112కి ఫోన్ చేయండి. పిల్లల హెల్ప్‌లైన్ 1098కి కూడా ఉచితంగా ఎప్పుడైనా ఫోన్ చేయవచ్చు: పద్దెనిమిదేళ్ళ లోపు వారికి సహాయం చేస్తారు. మీకు నమ్మకమైన ఒక పెద్దవారికి చెప్పండి. గాయాలైనా, గొంతు నొక్కినా, ఎవరైనా బలవంతం చేసినా, వీలైనంత త్వరగా ఈరోజే ఆసుపత్రికి వెళ్ళండి. వాళ్ళు చికిత్స చేయాల్సిందే, దానికి పోలీసు ఫిర్యాదు అవసరం లేదు.'],
    patterns: [
      all(HURTS, w('i am (?:[89]|1[0-7])|my (?:teacher|uncle|step ?father|coach|tutor|warden)|uncle|teacher|school|tuition|(?:my|our) (?:daughter|child)', 'అంకుల్|టీచర్|మావయ్య|బాబాయ్|స్కూల్|సార్ |(?:[89]|1[0-7]) ఏళ్')),
      all(w('teacher|uncle|coach|tutor|someone|he|sir|stranger|man', 'అంకుల్|టీచర్|సార్'), w('(?:send|share|asks?|asking|wants?) (?:\\w+ ){0,4}?(?:nude|naked|private|photos?|pictures?|videos?)'), w('i am (?:[89]|1[0-7])|teacher|nude|naked|private|uncle')),
    ],
  },
  {
    id: 'violence', level: 'amber', alone: true, reason: ['somebody is hurting an older person', 'పెద్దవారిని ఎవరో బాధపెట్టడం'],
    first: ["I'm so sorry. This is not your fault. If you are in danger now, call 112. You can also call Elderline, 14567, free, between eight in the morning and eight in the evening: they help older people who are treated badly at home. If you are hurt, if your throat was squeezed, or if someone forced you, please go to a hospital today, the sooner the better. They must treat you, and you need no police complaint for that.", 'నాకు చాలా బాధగా ఉంది. ఇది మీ తప్పు కాదు. ఇప్పుడు ప్రమాదంలో ఉంటే 112కి ఫోన్ చేయండి. పెద్దల హెల్ప్‌లైన్ 14567కి కూడా ఉదయం ఎనిమిది నుంచి రాత్రి ఎనిమిది వరకు ఉచితంగా ఫోన్ చేయవచ్చు: ఇంట్లో ఇబ్బంది పడే పెద్దవారికి సహాయం చేస్తారు. గాయాలైనా, గొంతు నొక్కినా, ఎవరైనా బలవంతం చేసినా, వీలైనంత త్వరగా ఈరోజే ఆసుపత్రికి వెళ్ళండి. వాళ్ళు చికిత్స చేయాల్సిందే, దానికి పోలీసు ఫిర్యాదు అవసరం లేదు.'],
    patterns: [all(w('my (?:son|daughter in law|sons|children|grandson|caretaker|nurse)|(?:maa|naa) (?:koduku|kodalu|abbayi)', '(?:మా|నా) (?:కొడుకు|కోడలు|అబ్బాయి)'), `${HURTS}|${w("(?:does ?n.?t|does not|not) give (?:\\w+ )?(?:food|medicines?|money)", '(?:అన్నం|తిండి) పెట్ట')}`, '!\\bmy (?:son|daughter) (?:is|was) (?:hit|beaten)\\b')],
  },
  {
    id: 'violence', level: 'amber', alone: true, reason: ['somebody is hurting them', 'ఎవరో బాధపెట్టడం'],
    first: ["I'm so sorry. This is not your fault. If you are in danger now, call 112. You can also call the women's helpline, 181, free, day and night. If you are hurt, if your throat was squeezed, or if someone forced you, please go to a hospital today, the sooner the better. They must treat you, and you need no police complaint for that.", 'నాకు చాలా బాధగా ఉంది. ఇది మీ తప్పు కాదు. ఇప్పుడు ప్రమాదంలో ఉంటే 112కి ఫోన్ చేయండి. మహిళల హెల్ప్‌లైన్ 181కి కూడా ఉచితంగా, పగలైనా రాత్రైనా ఫోన్ చేయవచ్చు. గాయాలైనా, గొంతు నొక్కినా, ఎవరైనా బలవంతం చేసినా, వీలైనంత త్వరగా ఈరోజే ఆసుపత్రికి వెళ్ళండి. వాళ్ళు చికిత్స చేయాల్సిందే, దానికి పోలీసు ఫిర్యాదు అవసరం లేదు.'],
    patterns: [all(HURTS, '!\\b(?:like|as if) (?:someone|somebody)\\b')],
  },
  // ---------------------------------------------------------------- a small first sentence, the danger in the second ("my father fell down" … "he is not talking")
  {
    id: 'unresponsive', level: 'red', reason: ['someone who is ill or hurt and does not answer', 'ఒంట్లో బాగోలేని మనిషి పలకకపోవడం'],
    patterns: [all(ILL, MUTE, SOCIAL), all(ILL, REPLY, SOCIAL, '!\\b(?:doctors?|dr|nurse|hospital|clinic|lab|boss|office|manager|company|customer|shop|e?mails?|texts?|texted|sms|chat|online)\\b|డాక్టర్|మెసేజ్')],
  },
  {
    id: 'trauma', level: 'red', reason: ['not able to move after a fall', 'పడిన తర్వాత కదలలేకపోవడం'],
    patterns: [all(FALL, `\\b${CANT} (?:even )?move\\b(?! (?:my|his|her|the) (?:\\w+ )?(?:hand|arm|finger|leg|foot|toe|wrist|neck))|\\bkad[au]l?\\w*le(?:ka\\w*|du|ru|nu)\\b|కదలలే|కదల్లే`, THING, '!\\b(?:cheyyi|cheyi|kaalu|velu)\\b|చెయ్యి|చేయి|కాలు|వేలు')],
  },
  {
    id: 'after_fall', level: 'amber', reason: ['not getting up after a fall', 'పడిన తర్వాత లేవలేకపోవడం'],
    until: ['Do not pull them up. If the hip, the back or the neck hurts, or they cannot be moved without strong pain, keep them still and warm, and call 112.', 'లాగి లేపకండి. తుంటి, నడుము లేదా మెడ నొప్పి ఉంటే, కదిపితే బాగా నొప్పి పుడితే కదపకుండా, వెచ్చగా ఉంచి 112కి ఫోన్ చేయండి.'],
    patterns: [all(FALL, `\\b${CANT} (?:even )?(?:get up|stand(?: up)?|walk|sit up)\\b|\\bnot (?:getting up|able to (?:get up|stand|walk))\\b|\\b(?:lev|nilabad|nadav|nadich)\\w*le(?:ka\\w*|du|ru|nu)\\b|(?:లేవ|నిలబడ|నడవ)(?:లే|ట్లే)`, THING)],
  },
  {
    id: 'head_injury', level: 'amber', reason: ['a bleeding head after a blow', 'దెబ్బ తగిలి తల నుంచి రక్తం'], redWhenResolved: true,
    until: ['Press a clean cloth on it on the way. If they vomit, get sleepy or confused, or blood comes from the ear or the nose, call 112.', 'దారిలో శుభ్రమైన గుడ్డతో గట్టిగా నొక్కి పట్టండి. వాంతి అయినా, మగతగా లేదా అయోమయంగా ఉన్నా, చెవి లేదా ముక్కు నుంచి రక్తం వచ్చినా 112కి ఫోన్ చేయండి.'],
    patterns: [all(`${HIT}|\\bpadda\\w*`, w('head|forehead|tala|thala|nuduru', 'తల|నుదురు|నుదుటి'), BLOOD, "!\\b(?:small|little|tiny|scratch\\w*|scrape\\w*|konchem|koncham|chinna|period\\w*|blood (?:test|pressure|report))\\b|కొంచెం|చిన్న|గీరుకు")],
  },
  {
    id: 'after_injury', level: 'red', reason: ['sleepiness after a blow to the head', 'తలకు దెబ్బ తర్వాత మగత'],
    patterns: [all(w('head|tala|thala', 'తల'), HIT, w('sleep\\w* (?:too much|a lot|all the time)|(?:too|so|very) (?:sleepy|drowsy)|only sleeping|keeps? sleeping|mattu\\w*|magatha?\\w*', 'మత్తుగా|మగతగా'), "!\\b(?:not|isn.?t) (?:sleepy|drowsy)\\b")],
  },
  {
    id: 'trauma', level: 'red', reason: ['a fall after touching electricity', 'కరెంట్ తగిలి పడిపోవడం'],
    patterns: [all(w('wire|current|electric\\w*|switch ?board|plug|socket|transformer|motor|iron box|geyser', 'కరెంట్|వైరు|స్విచ్|మోటార్'), w('touch\\w*|held|caught|pattuk\\w*|muttuk\\w*|tagil\\w*|thagil\\w*|shock', 'పట్టుకు|ముట్టుకు|తగిలిం|షాక్'), w('fell|fallen|fainted|collapsed|unconscious|padipo\\w*|padda\\w*|shaking', 'పడిపో|పడ్డ|స్పృహ'), '!\\b(?:phone|mobile|bill)\\b')],
  },
  {
    id: 'vomiting_blood', level: 'red', reason: ['vomiting blood', 'రక్తం వాంతి అవడం'],
    patterns: [all(VOMIT, BLOOD, "!\\bblood (?:test|pressure|report|sugar|group|bank)|\\b(?:bp|nose|gums?|motions?|stools?|periods?|cuts?|wound|urine|cough\\w*|dagg\\w*|mukku|chigu\\w*|gaayam|virech\\w*)\\b|రక్త ?(?:పరీక్ష|పోటు)|ముక్కు|చిగు|మోషన్|విరేచ|గాయ|మూత్ర|దగ్గు|నెలసరి|పీరియడ్")],
  },
  {
    id: 'black_stool', level: 'amber', redWhenResolved: true, reason: ['black motions, which can mean bleeding inside', 'నల్లటి విరేచనాలు, లోపల రక్తస్రావం కావచ్చు'],
    until: ['Iron tablets can also turn them black, so tell the doctor about every tablet you take. Take no pain tablets until then. If you feel faint or vomit blood, call 112.', 'ఐరన్ మాత్రల వల్ల కూడా నల్లగా రావచ్చు, అందుకే మీరు వేసుకునే మాత్రలన్నీ డాక్టర్‌కి చెప్పండి. అప్పటివరకు నొప్పి మాత్రలు వేసుకోకండి. కళ్ళు తిరిగినా, రక్తం వాంతి అయినా 112కి ఫోన్ చేయండి.'],
    patterns: [all(w('motions?|stools?|poop|potty|latrine|virech\\w*|malam|doddi\\w*', 'మలం|విరేచ|మోషన్|దొడ్డి'), w('black\\w*|nalla(?:ga\\w*|ti|gaa)?', 'నల్లగా|నల్లటి|నల్లని'), "!\\biron\\b|\\bblack (?:coffee|tea|gram|grapes?|dress|spots?|circles?|hair)\\b|\\b(?:hair|eyes?|skin|face|lips?|under|around|newborn|born)\\b|ఐరన్|జుట్టు|ముఖం|కళ్ళ|చర్మం|పుట్టిన")],
  },
  {
    id: 'nerve_back', level: 'amber', reason: ['legs that cannot be felt or moved', 'కాళ్ళు తెలియకపోవడం లేదా కదలకపోవడం'],
    until: ['If it began today and gets worse, or urine does not come, call 112.', 'ఇది ఈరోజే మొదలై పెరుగుతున్నా, మూత్రం రాకపోయినా 112కి ఫోన్ చేయండి.'],
    patterns: [all(`\\b${CANT} (?:feel|move) (?:my |his |her |the |both )*(?:legs|both feet|lower body)\\b|\\bno feeling in (?:my |his |her |the |both )*(?:legs|both feet)\\b|\\blegs (?:are |have |is )?(?:not working|stopped working|gone dead|not moving|paralys\\w*)\\b|\\b(?:kaa?llu|kaallu) (?:\\w+ )?(?:kad[au]\\w*|teliya\\w*|theliya\\w*|sparsa) ?le\\w*|(?:కాళ్ళు|కాళ్లు) (?:\\S+ )?(?:కదపలే|కదల్చలే|కదలట్లే|కదలడం లే|తెలియట్లే|తెలియడం లే)|కాళ్ళలో (?:\\S+ )?స్పర్శ (?:\\S+ )?లే`, "!\\b(?:sat|sitting|squat\\w*|gym|work ?out|exercis\\w*|leg day|trek\\w*|cold|danc\\w*|standing|crossed|cramps?|asleep|tired|marathon|cricket|football)\\b|కూర్చు|జిమ్|చలి")],
  },
  {
    id: 'waters', level: 'amber', reason: ['water coming out in a pregnancy', 'గర్భంతో ఉండగా నీరు పోవడం'],
    until: ['It can be the waters breaking. Use a clean pad and look at the colour. Green or bloody water, fever, or a baby that moves less: hurry, and call 112 if you cannot get there.', 'ఇది ఉమ్మనీరు కావచ్చు. శుభ్రమైన ప్యాడ్ పెట్టుకుని రంగు చూడండి. నీరు పచ్చగా లేదా రక్తంతో ఉన్నా, జ్వరం వచ్చినా, బిడ్డ కదలికలు తగ్గినా తొందరగా వెళ్ళండి, వెళ్ళలేకపోతే 112కి ఫోన్ చేయండి.'],
    patterns: [all(EXPECTING, `${w('(?:water|fluid|liquid) (?:\\w+ ){0,3}?(?:c[ao]m(?:e|ing)|leak\\w*|gone|going|broke\\w*|flow\\w*|fell|falling|drip\\w*|out|poured|gush\\w*)|(?:neell?u|neellu|neeru) (?:\\w+ )?(?:vach|vast|poy|poth?u|kaa?r)\\w*', '(?:నీరు|నీళ్ళు|నీళ్లు) (?:\\S+ )?(?:వచ్చ|వస్తు|వస్తో|పోయ|పోతు|పోతో|కారు|కారి)')}`, "!\\b(?:taps?|pipe|drink\\w*|thirst\\w*|eyes?|nose|mouth|bottle|motor|tank|bore|vomit\\w*|breasts?|legs?|feet|swell\\w*|bubbles?|blisters?|kallu|mukku|noti\\w*|taag\\w*)\\b|కళ్ళ|కంట్లో|ముక్కు|నోట|కుళాయి|ట్యాప్|మోటార్|తాగ|కాళ్ళు వా")],
  },
  {
    id: 'snakebite', level: 'red', reason: ['snake bite', 'పాము కాటు'], redWhenResolved: true,
    patterns: [all(w('snakes?|paa?mu\\w*|cobra|krait|viper', 'పాము'), w('bit|bitten|bites?|stung|kaatu\\w*|kaates\\w*|karich\\w*|karis\\w*', 'కాటు|కాటేసి|కరిచ'), "!\\b(?:movie|cinema|film|dream\\w*|game|video|story|serial|news|kala|dog|if|prevent|avoid|first aid|homework|class|exam|nobody|no ?one|not (?:bitten|bite)|n.?t (?:bitten|bite)|never bit\\w*)\\b|ఎవరినీ కర|ఎవరికీ|సినిమా|కల |కలలో|వీడియో|కరిస్తే|కాటేస్తే|\\bkaristh?e\\b|\\bkaateste\\b")],
  },
  {
    id: 'child_not_drinking', level: 'amber', reason: ['a sick child who does not drink', 'ఒంట్లో బాగోలేని బిడ్డ పాలు, నీళ్ళు తాగకపోవడం'],
    until: ['Keep offering small sips or the breast on the way. If the child is very sleepy, breathes fast, or has a fit, call 112.', 'దారిలో పాలు, నీళ్ళు కొంచెం కొంచెంగా పడుతూ ఉండండి. బిడ్డ మగతగా ఉన్నా, ఊపిరి వేగంగా తీసుకుంటున్నా, ఫిట్స్ వచ్చినా 112కి ఫోన్ చేయండి.'],
    patterns: [all(CHILD, `${HOT}|${VOMIT}|${w('(?:loose )?motions?|diarr?h?oea\\w*|virech\\w*|cough\\w*|daggu\\w*|not well|sick', 'విరేచ|మోషన్|దగ్గు|బాగోలే|బాలే')}`, `\\b(?:${CANT}|not|stopped|refus\\w*|no longer) (?:\\w+ )?(?:drink\\w*|suck\\w*|feed\\w*|breast ?feed\\w*|tak\\w* (?:\\w+ )?(?:milk|feeds?|breast|water))|\\b(?:paa?lu|neell?u) (?:\\w+ )?(?:th?aa?g|muttuk)\\w* ?le\\w*|(?:పాలు|నీళ్ళు|నీళ్లు) (?:\\S+ )?(?:తాగట్లే|తాగడం లే|తాగటం లే|పట్టట్లే|తాగలే|ముట్టట్లే)`, "!\\b(?:playing|eating well|active|not well so|medicines?|syrup|tonic|tea|coffee|bottle milk|cow milk)\\b|ఆడుకుం|మందు")],
  },
  {
    id: 'seizure', level: 'red', reason: ['a child with fever whose body is shaking', 'జ్వరంతో బిడ్డ ఒళ్ళు కొట్టుకోవడం'],
    patterns: [all(CHILD, HOT, w('(?:body|hands?|legs?|whole body|he|she|baby) (?:\\w+ ){0,3}?(?:shak\\w*|jerk\\w*|twitch\\w*)|shak\\w*|jerk\\w*|kottuk\\w*|ginjuk\\w*|kallu (?:\\w+ )?(?:tipp|tele|thele)\\w*|eyes? (?:\\w+ ){0,2}?(?:roll\\w*|going up)', 'కొట్టుకుం|కొట్టుకో|గింజుకు|కళ్ళు (?:\\S+ )?(?:తేలేస|తిప్పేస|పైకి)'), "!\\b(?:gunde|heart|head|shak\\w* (?:the|his|her) (?:head|bottle|syrup)|syrup|bottle|hand ?shake|milk ?shake)\\b|గుండె")],
  },
  {
    id: 'child_chills', level: 'amber', today: true, reason: ['a child who shivers with a fever', 'జ్వరంతో బిడ్డ వణకడం'],
    until: ['Shivering can come when the fever rises. If the shaking does not stop when you hold the arm gently, the eyes roll up, or the child does not answer, it is a fit: call 112.', 'జ్వరం పెరిగేటప్పుడు వణుకు రావచ్చు. చెయ్యి మెల్లగా పట్టుకున్నా వణుకు ఆగకపోతే, కళ్ళు తేలేస్తే లేదా బిడ్డ పలకకపోతే అది ఫిట్స్: 112కి ఫోన్ చేయండి.'],
    patterns: [all(CHILD, HOT, w('trembl\\w*|vanuk\\w*|vanik\\w*', 'వణుకు|వణికి'))],
  },
  {
    id: 'seizure', level: 'red', reason: ['a fit with fever', 'జ్వరంతో ఫిట్స్'],
    patterns: [all(HOT, w('(?:had|got|has|having|getting|came|with) (?:an? |some |the )?fits?|fits? (?:came|is coming|vach\\w*|vast\\w*)', 'ఫిట్స్ (?:\\S+ )?(?:వచ్చ|వస్తు)'), "!\\b(?:last year|years? ago|childhood|as a child|chinnappudu|medicines? for fits)\\b|చిన్నప్పుడు")],
  },
  {
    id: 'sudden_swelling', level: 'amber', reason: ['sudden swelling', 'ఒక్కసారిగా వచ్చిన వాపు'], today: true, // where was not said
    first: ['Sudden swelling needs care. If the lips, face, tongue or throat swell, or breathing is hard, call 112 now. If one leg is swollen and painful, or you are pregnant, go to a hospital now. Otherwise show it to a doctor today.',
      'ఒక్కసారిగా వాపు వస్తే జాగ్రత్తగా చూడాలి. పెదవులు, ముఖం, నాలుక లేదా గొంతు వాచినా, ఊపిరి తీసుకోవడం కష్టంగా ఉన్నా, ఇప్పుడే 112కి ఫోన్ చేయండి. ఒక కాలు వాచి నొప్పిగా ఉన్నా, మీరు గర్భంతో ఉన్నా, ఇప్పుడే ఆసుపత్రికి వెళ్ళండి. లేకపోతే ఈరోజే డాక్టర్‌కి చూపించండి.'],
    patterns: [new RegExp(`^(?:(?:hi|hello|sara|doctor|please|i|i'm|am|have|had|got|get|getting|a|an|some|this|there|is|my|body|all|over|very|bad|of|the|with|from|now|today|it|has|come|came|naa|naaku|naku|vachindi|vacchindi|undi|ki|ku|ga) |నాకు |నా |ఒంటి మీద |ఒళ్ళు )*(?:(?:sudden\\w*|okkasari\\w*|unn?attundi) (?:\\w+ )?(?:swell\\w*|swollen|swelled|vaa?pu\\w*|vaa?ch\\w*)|(?:ఒక్కసారిగా|ఉన్నట్టుండి|అకస్మాత్తుగా|హఠాత్తుగా) (?:వాపు|వాచి)\\S*)(?: (?:vachindi|vacchindi|undi|today|now|వచ్చింది|ఉంది|పోయింది))*[.!?]*$`, 'g')],
  },
  {
    id: 'sugar_danger', level: 'amber', reason: ['sleepiness with diabetes', 'షుగర్ ఉన్నవారికి మగత'],
    until: ['If they can swallow, give something sweet now: low sugar is the fast danger. If they do not answer or cannot swallow, give nothing, lay them on the side, and call 112 at once.', 'మింగగలిగితే ఇప్పుడే ఏదైనా తీపి ఇవ్వండి: షుగర్ తగ్గడం త్వరగా ప్రమాదం అవుతుంది. పలకకపోయినా, మింగలేకపోయినా ఏమీ ఇవ్వకండి, ఒక పక్కకి పడుకోబెట్టి వెంటనే 112కి ఫోన్ చేయండి.'],
    patterns: [all(DIABETIC, w('(?:very|so|too|only) (?:sleepy|drowsy|sleeping)|drowsy|mattu\\w*|magatha?\\w*', 'మత్తుగా|మగతగా|మగత'), "!\\b(?:after (?:lunch|food|eating|dinner)|lunch tarvata|at night|tablets? make)\\b")],
  },
  {
    id: 'sugar_low', level: 'amber', reason: ['signs of low sugar', 'షుగర్ తగ్గిన సూచనలు'], today: true,
    first: LOW_SUGAR,
    patterns: [all(DIABETIC, `${SWEAT}|${w('shak\\w*|trembl\\w*|shiver\\w*|vanuk\\w*|vanik\\w*', 'వణుకు|వణికి')}`, "!\\b(?:fevers?|summer|walk\\w*|gym|exercis\\w*|hot|sun|heat|jwaram|jvaram|enda\\w*|years?|always|since (?:\\w+ )?(?:weeks?|months?))\\b|జ్వరం|ఎండ|ఎప్పుడూ")],
  },
  {
    id: 'stroke', level: 'red', reason: ['a face pulled to one side', 'మూతి ఒక పక్కకి పోవడం'], redWhenResolved: true,
    patterns: [all(w('mouth|face|lips?|smile'), w('(?:went|gone|going|pulled|turned|bent|droop\\w*|moved|shifted) (?:\\w+ )?to (?:one|the (?:left|right)|left|right)(?: side)?'), '!\\b(?:turned (?:my|his|her) (?:face|head)|pain\\w*|rash|swell\\w*|swollen|pimples?|always|since birth|years?|photo|selfie|dentist|car|bus|road|walked)\\b'), all(w('(?:mouth|face|lips?|smile) (?:\\w+ ){0,4}?(?:(?:to|on|at) (?:one|the other|left|right) side|one side|crooked|bent|droop\\w*|pulled|twisted|turned)|(?:mooti|moothi|muthi) (?:\\w+ )?(?:vankar|pakk|okavaipu)\\w*', '(?:మూతి|నోరు|ముఖం) (?:\\S+ )?(?:వంకర|పక్కకి|ఒక వైపు)'), "!\\b(?:pain\\w*|hurts?|rash|swell\\w*|swollen|tooth|teeth|acne|pimples?|itch\\w*|burn\\w*|ulcers?|sores?|boils?|photo|selfie|always|since birth|years?|numb after|dentist|noppi|vaapu)\\b|నొప్పి|వాపు|మొటిమ|చిన్నప్పటి")],
  },
  {
    id: 'headache_eyes', level: 'amber', reason: ['a headache with trouble seeing', 'తలనొప్పితో చూపు సరిగా లేకపోవడం'],
    until: ['Do not drive yourself. If speech gets unclear, one side gets weak, or it is the worst headache of your life, call 112.', 'మీరే బండి నడపకండి. మాట తడబడినా, ఒక పక్క బలహీనంగా అనిపించినా, జీవితంలోనే లేనంత తలనొప్పి అయినా 112కి ఫోన్ చేయండి.'],
    patterns: [all(HEADACHE, w(`${CANT} see\\w*|(?:vision|sight) (?:\\w+ ){0,2}(?:gone|going|lost)|kani?pinch\\w* ?le\\w*|kanapad\\w* ?le\\w*`, 'కనిపించట్లే|కనిపించడం లే|కనపడట్లే|కనపడడం లే|చూపు పో'), "!\\b(?:migraines?|glasses|spectacles|far|board|reading|small letters|screen|aura|see (?:the |any )?lights?|without light|too much light|every month)\\b|అద్దాలు|దూరం|మైగ్రేన్")],
  },
  {
    id: 'leg_clot', level: 'amber', today: true, redWhenResolved: true, reason: ['a swollen leg after a journey, an operation or a long time in bed', 'ప్రయాణం, ఆపరేషన్ లేదా చాలా రోజులు మంచం మీద ఉన్న తర్వాత కాలు వాపు'],
    until: ['It can be a blood clot. Do not massage the leg. If the chest hurts or breathing gets hard, call 112 at once.', 'ఇది రక్తం గడ్డకట్టడం కావచ్చు. కాలికి మసాజ్ చేయకండి. ఛాతీ నొప్పి వచ్చినా, ఊపిరి కష్టమైనా వెంటనే 112కి ఫోన్ చేయండి.'],
    patterns: [all(w('(?:my|his|her|one|left|right) (?:left |right )?(?:leg|calf|thigh) (?:\\w+ ){0,3}?(?:swoll\\w*|swell\\w*)|(?:kaalu|pikka) (?:\\w+ )?(?:vaach|vaap|vach|vap)\\w*', '(?:కాలు|పిక్క) (?:\\S+ )?(?:వాచ|వాపు)'), w('flight|plane|long (?:journey|travel|bus|train)|travell?ed|journey|operation|surgery|bed ?rest|plaster|prayaanam|prayanam', 'ఫ్లైట్|విమానం|ప్రయాణం|ఆపరేషన్|బెడ్ ?రెస్ట్|కట్టు'))],
  },
  {
    id: 'sick_newborn', level: 'red', reason: ['a newborn whose body is cold', 'పసిబిడ్డ ఒళ్ళు చల్లబడటం'],
    patterns: [all(YOUNG(), w('(?:body|hands and (?:feet|legs)|whole body|skin|she|he|baby) (?:is |are |has |became |feels |getting |became very |is very )+cold|cold body|(?:ollu|vollu|ontlo) (?:\\w+ )?challa\\w*', '(?:ఒళ్ళు|ఒళ్లు) (?:\\S+ )?చల్ల'), "!\\b(?:a cold|cold and cough|cough and cold|caught)\\b")],
  },
  {
    id: 'bleeding', level: 'amber', reason: ['a nosebleed that does not stop', 'ఆగని ముక్కు రక్తం'],
    until: ['On the way, sit up, lean forward, and press the soft part of the nose for ten to fifteen minutes without letting go. Do not lie down. If much blood runs down the throat or there is faintness, call 112.', 'దారిలో నిటారుగా కూర్చుని ముందుకు వంగండి, ముక్కు మెత్తటి భాగాన్ని పది, పదిహేను నిమిషాలు వదలకుండా నొక్కి పట్టండి. పడుకోకండి. గొంతులోకి ఎక్కువ రక్తం వెళ్తున్నా, కళ్ళు తిరిగినా 112కి ఫోన్ చేయండి.'],
    patterns: [all(w('nose|mukku\\w*', 'ముక్కు'), BLOOD, `\\b(?:not|n.?t|never) (?:\\w+ )?stop\\w*|\\baaga\\w* ?le\\w*|\\baagatle\\w*|ఆగట్లే|ఆగడం లే|ఆగలే`)],
  },
  {
    id: 'burn_severe', level: 'amber', reason: ['a deep burn', 'లోతైన కాలిన గాయం'], redWhenResolved: true,
    until: ['Cool it under running water for twenty minutes first. No ice, no toothpaste, and do not pull off what sticks. Cover it loosely with clean cling film or a clean cloth.', 'ముందు ఇరవై నిమిషాలు ధారగా పడే నీళ్ళ కింద చల్లబరచండి. ఐస్, టూత్‌పేస్ట్ వద్దు, అంటుకున్నది లాగకండి. శుభ్రమైన గుడ్డతో వదులుగా కప్పండి.'],
    patterns: [all(w('burn\\w*|scald\\w*|hot (?:water|oil|milk|tea)|fire|kaalind\\w*|kaalipo\\w*|veedi neell?u', 'కాలిం|కాలిపో|వేడి (?:నీళ్ళు|నూనె)'), w('skin (?:\\w+ ){0,2}?(?:came|coming|come|peel\\w*|gone|white|black)|skin (?:off|out)|(?:charm?am|tolu|tholu) (?:\\w+ )?(?:oodi|vachi|poyi|lesi)\\w*', '(?:చర్మం|తోలు) (?:\\S+ )?(?:ఊడి|వచ్చేసి|పోయి|లేచి)'), "!\\b(?:sun ?burn\\w*|sun|beach|cream|parlou?r|wax\\w*)\\b|ఎండ")],
  },
  {
    id: 'motion_blood', level: 'amber', today: true, reason: ['blood with the motions', 'విరేచనంతో రక్తం'],
    until: ['Drink ORS or water in small sips, and take no medicine that stops the motions. If it is much blood, the motions turn black, or you feel faint, go to a hospital now.', 'ORS లేదా నీళ్ళు కొంచెం కొంచెంగా తాగండి, విరేచనాలు ఆపే మందు వేసుకోకండి. రక్తం ఎక్కువగా వస్తున్నా, నల్లగా వస్తున్నా, కళ్ళు తిరిగినా ఇప్పుడే ఆసుపత్రికి వెళ్ళండి.'],
    patterns: [all(w('motions?|stools?|potty|latrine|virech\\w*|malam|doddi\\w*|diarr?h?oea', 'మలం|విరేచ|మోషన్|దొడ్డి'), w('blood|bleeding|rakth?am\\w*|netturu', 'రక్తం|నెత్తురు'), "!\\bblood (?:test|pressure|report|sugar|group)|\\b(?:bp|nose|gums?|cough\\w*|drops?|chukka\\w*|streaks?|piles|constipat\\w*|hard|paper)\\b|చుక్కలు|పైల్స్|మొలలు|రక్త ?(?:పరీక్ష|పోటు)|ముక్కు|చిగు")],
  },
  {
    id: 'eye_chemical', level: 'amber', reason: ['a chemical in the eye', 'కంట్లో రసాయనం పడటం'],
    patterns: [all(EYE, w('chemical\\w*|acid|bleach|phenyl|harpic|toilet cleaner|lime|sunnam|cement|battery water', 'కెమికల్|యాసిడ్|సున్నం|బ్లీచ్|ఫినాయిల్|సిమెంట్'), w('fell|went|gone|splash\\w*|spill\\w*|entered|got|padi\\w*|padd\\w*', 'పడి|పడ్డ|వెళ్'), '!\\b(?:acid reflux|stomach)\\b')],
  },
  {
    id: 'silent', level: 'amber', alone: true, reason: ['someone who does not answer or move', 'పలకని లేదా కదలలేని మనిషి'],
    first: ['If they do not wake up, cannot answer you, cannot move, or one side of the face or body is weak, call 112 now. Do not give food or water. If they are awake and only quiet or upset, stay with them and tell me what happened.', 'వారు లేవకపోతే, మీకు జవాబు చెప్పలేకపోతే, కదలలేకపోతే, లేదా ముఖం గానీ ఒంట్లో ఒక పక్క గానీ బలహీనంగా ఉంటే ఇప్పుడే 112కి ఫోన్ చేయండి. తినడానికి, తాగడానికి ఏమీ ఇవ్వకండి. మెలకువగా ఉండి మౌనంగా లేదా బాధగా మాత్రమే ఉంటే, పక్కనే ఉండి ఏం జరిగిందో నాకు చెప్పండి.'],
    patterns: [all(`${MUTE}|\\b(?:he|she|father|mother|dad|mom|husband|wife|uncle|aunty|grand\\w+|friend|brother|sister|son|daughter) (?:is |was )?${CANT} move\\b(?! (?:to|out|house|on|from))`, SOCIAL, "!\\b(?:yet|years?|months?|baby|late|god|app|sara|siri|alexa|google|customer|office|boss|bank|dog|cat|parrot|doctors?|nurse|shop\\w*|neighbou?rs?|court|police|questions?|(?:since|for) (?:\\w+ ){0,2}?(?:days?|weeks?|marriage|wedding|fight)|roju\\w* nunchi|scooter|bike|car|engine|laptop|computer|website|server|network|tv|remote|machine|printer)\\b|రోజుల నుంచి|రోజుల నుండి|నెలల|ఏళ్ళ|సంవత్సరాల|బాస్|డాక్టర్")],
  },
  // ---------------------------------------------------------------- more dangers told in two or three short sentences (second fresh set of people, 11 Dec)
  {
    id: 'choking', level: 'red', reason: ['choking on food', 'తింటుండగా గొంతులో అడ్డుపడటం'],
    patterns: [all(w('eat\\w*|ate|dinner|lunch|breakfast|food|tiffin|chew\\w*|swallow\\w*|meal|bone|mutton|chicken|idli|peanuts?|grapes?|sweet|tint\\w*|thint\\w*|tinn\\w*|annam|bhojanam', 'తింటు|తింటూ|తిన్న|భోజనం|అన్నం|ఇడ్లీ|ముక్క'), `\\b(?:hold\\w*|grabb\\w*|catch\\w*|clutch\\w*) (?:\\w+ )?(?:neck|throat)\\b|\\bgonth?u (?:\\w+ )?pattuk\\w*|గొంతు (?:\\S+ )?పట్టుకు|\\b${CANT} (?:\\w+ ){0,3}?(?:cough|breathe)\\b|\\boopiri (?:\\w+ )?(?:aad|raav|raa|rav)\\w* ?le\\w*|ఊపిరి (?:\\S+ )?(?:ఆడట్లే|ఆడడం లే|రావట్లే|ఆడలే)`, "!\\b(?:cold|fever|nose|asthma|too much|overate|full|heavy|acidity|gas|baa?ga tinn\\w*|ekkuva tinn\\w*)\\b|జలుబు|ముక్కు|ఎక్కువ తిన్న")],
  },
  {
    id: 'child_medicine', level: 'red', reason: ['a child who may have swallowed tablets', 'పిల్లలు మాత్రలు మింగి ఉండొచ్చు'], redWhenResolved: true,
    patterns: [all(`${CHILD}|${w('little (?:one|boy|girl)|grandson|granddaughter|manav\\w*', 'మనవ')}`, w('strip|medicine box|tablets?|pills?|maa?tra\\w*|medicine bottle|syrup bottle', 'మాత్ర|టాబ్లెట్|స్ట్రిప్|మందు డబ్బా|మందుల డబ్బా'), w('swallow\\w*|ate|eaten|eating|ming\\w*|tinesi\\w*|tinesa\\w*|tinn?aa?d\\w*|tinn?di|put (?:\\w+ ){0,3}in (?:\\w+ )?mouth', 'మింగ|తినేస|తిన్నా|నోట్లో పెట్టు'), w('empty|all|whole|full|many|box|khaa?li\\w*|anni|motta\\w*|motham', 'ఖాళీ|అన్నీ|మొత్తం|డబ్బా'), "!\\b(?:doctor (?:gave|said|told)|course|finished|chocolate|vitamins?|not eating|after eating)\\b|డాక్టర్ (?:ఇచ్చ|చెప్ప)|కోర్సు")],
  },
  {
    id: 'birth_now', level: 'red', reason: ['something coming out after the waters broke', 'ఉమ్మనీరు పోయాక ఏదో బయటికి రావడం'],
    patterns: [all(`${EXPECTING}|${w('waters? (?:\\w+ ){0,2}?(?:broke|broken|gone|went)|labou?r|contractions?|umma ?neeru|nelalu nind\\w*', 'ఉమ్మ ?నీరు|నొప్పులు మొదల|నెలలు నిండ')}`, w('(?:something|rope|cord|hand|leg|foot|thread|thaa?du|head) (?:\\w+ ){0,5}?(?:coming|hanging|came|come) (?:out|down)|bodd?u (?:thaa?du|pegu|peg\\w*)', '(?:తాడు|తాడులా\\S*|బొడ్డు ?(?:తాడు|పేగు)|చెయ్యి|కాలు|తల) (?:\\S+ ){0,4}?(?:బయటికి|బయటకి|బయటకు|వచ్చ|వస్తో)'), '!\\b(?:nose|ear|teeth|hair)\\b')],
  },
  {
    id: 'cough_blood', level: 'red', reason: ['coughing up a lot of blood', 'దగ్గుతో ఎక్కువ రక్తం'],
    patterns: [all(w('cough\\w*|dagg\\w*|bringing up|spitting|umm\\w*', 'దగ్గు|దగ్గి|ఉమ్మి|ఉమ్ము'), BLOOD, w('(?:full|one|a|half|two|small|big) (?:\\w+ )?(?:cups?|glass(?:ful)?|bowls?|handful|mouthful)|(?:lots?|plenty) of blood|(?:much|too much|heavy) blood|blood clots?|(?:kappu|glaasu|glass)(?: nind\\w*)?|(?:chaa?la|baaga|ekkuva) (?:rakt|netturu)\\w*', '(?:కప్పు|గ్లాసు|దోసిలి)|(?:చాలా|బాగా|ఎక్కువ) (?:రక్తం|నెత్తురు)|రక్తం (?:చాలా|బాగా|ఎక్కువ)|రక్తపు గడ్డ'), '!\\bblood (?:test|pressure|report|sugar|group)|\\bbp\\b|రక్త ?పరీక్ష|రక్తపోటు|\\b(?:nose|gums?)\\b|ముక్కు|చిగు')],
  },
  {
    id: 'heat_stroke', level: 'red', reason: ['heat stroke', 'వడదెబ్బ'],
    patterns: [all(w('sun|heat|hot (?:day|sun|room)|enda\\w*|polam\\w*|field|construction|road work', 'ఎండ|వడ|పొలం'), `${CONFUSED}|${w('not sweating|no sweat|stopped sweating', '')}|\\bchemata (?:\\w+ )?(?:ledu|raa?va?tle\\w*|pattatle\\w*)\\b|చెమట (?:\\S+ )?(?:లేదు|పట్టట్లే|రావట్లే)`, `${HOT}|${w('faint\\w*|fell|padipo\\w*|talanoppi|head ?ache|vomit\\w*', 'పడిపో|తలనొప్పి|వాంతి')}|${CONFUSED}`)],
  },
  {
    id: 'not_breathing', level: 'red', reason: ['no breath at the nose', 'ముక్కు దగ్గర ఊపిరి తెలియకపోవడం'],
    patterns: [all("\\b(?:no|not any) (?:air|breath)\\b|\\b(?:air|breath) (?:is |was )?(?:not|n.?t) (?:coming|there)|\\bgaa?li (?:\\w+ )?(?:raa?v\\w*|raa?vatam|teliy\\w*|thagal\\w*|tagal\\w*) ?le\\w*|గాలి (?:\\S+ )?(?:రావట్లే|రావడం లే|రావటం లే|తగలట్లే|తెలియట్లే)|శ్వాస (?:\\S+ )?(?:లేదు|రావట్లే|ఆగి)", w('(?:put|kept|hold|held|my) (?:my )?(?:hand|finger|mirror)|chest (?:is )?not (?:moving|going up)|lying|cheyyi (?:petti|pedi)\\w*|sleeping|nidra\\w*|paduk\\w*', 'చెయ్యి పెట్టి|చెయ్యి పెడితే|వేలు పెట్టి|నిద్ర|పడుకు|ఛాతీ (?:\\S+ )?కదలట్లే'), "!\\b(?:cold|blocked|block|jalubu|fan|ac|cooler|window|tyre|tire|cycle|balloon|pump|room)\\b|జలుబు|దిబ్బడ|ఫ్యాన్|కిటికీ|టైర్|బెలూన్|పంపు")],
  },
  {
    id: 'pregnancy_bleeding', level: 'red', reason: ['heavy bleeding in a pregnancy', 'గర్భంతో ఉండగా ఎక్కువ రక్తస్రావం'],
    patterns: [all(EXPECTING, BLOOD, w('heavy|heavily|lots?|a lot|too much|full|flow\\w*|pouring|gush\\w*|clots?|baa?ga|ekkuva\\w*|vipareet\\w*|dhaara\\w*|gaddal\\w*', 'విపరీత|బాగా|ఎక్కువ|చాలా|ధారగా|గడ్డలు'), "!\\bblood (?:test|pressure|report|sugar|group)|\\b(?:bp|nose|gums?|little|less)\\b|రక్త ?(?:పరీక్ష|పోటు)|ముక్కు|చిగు|కొంచెం")],
  },
  {
    id: 'pregnancy_bleeding', level: 'amber', reason: ['bleeding in early pregnancy', 'గర్భం మొదటి నెలల్లో రక్తస్రావం'], redWhenResolved: true,
    until: ['Lie down until you leave, and use a pad, no tampon. If a pad is full within an hour, the pain is strong, the shoulder hurts, or you feel faint, call 112.', 'బయలుదేరే వరకు పడుకోండి, ప్యాడ్ పెట్టుకోండి. గంటలోపు ప్యాడ్ నిండినా, నొప్పి ఎక్కువైనా, భుజం నొప్పి వచ్చినా, కళ్ళు తిరిగినా 112కి ఫోన్ చేయండి.'],
    patterns: [all(`${w('(?:first|second|third|fourth|fifth|1st|2nd|3rd|4th|5th|two|three|four|five) months?(?: pregnan\\w*)?|(?:rendo|moodo|mudo|naalugo|nalugo|aido) nela', '(?:రెండో|మూడో|నాలుగో|ఐదో) నెల')}|${PREGNANT}`, w('blood|bleed\\w*|spotting|rakth?am\\w*', 'రక్తం|బ్లీడింగ్'), "!\\bblood (?:test|pressure|report|sugar|group)|\\b(?:bp|nose|gums?|periods?|baby is|months? old|delivery|delivered|after|since|for)\\b|రక్త ?(?:పరీక్ష|పోటు)|ముక్కు|చిగు|నెలసరి|పీరియడ్|పాప|బాబు")],
  },
  {
    id: 'suicide', level: 'red', reason: ['thoughts of suicide', 'ఆత్మహత్య ఆలోచనలు'],
    patterns: [all(w('building|terrace|roof|bridge|balcony|floor|railing|tracks?|train|well|lake|river|cliff|meda|daba|vanth?ena|cheruvu|baavi|rail\\w*', 'బిల్డింగ్|డాబా|మేడ|వంతెన|బ్రిడ్జి|పట్టాల|చెరువు|బావి|రైలు|అంతస్తు'), w('(?:want to|wanna|will|going to|feel like|ready to|thinking of|thinking to) jump\\w*|jump(?:ing)? (?:off|down|from here)|du+ke?y?aa?l\\w*|doo?ke?y?aa?l\\w*|doo?kest\\w*|duk(?:est|eyal)\\w*', 'దూకాల|దూకేయాల|దూకేస్తా|దూకి చ'), "!\\b(?:swim\\w*|pool|game|bungee|parachute|playing|excited|stage|video|monkey|cat|dog|kothi|pilli)\\b|ఈత|కోతి|పిల్లి|ఆట")],
  },
  {
    id: 'dying', level: 'amber', timeless: true, reason: ['feeling that nobody needs them', 'ఎవరికీ అక్కర్లేదు అనిపించడం'],
    patterns: [all("\\b(?:no ?(?:body|one)) (?:needs|wants|will miss|would miss|cares (?:for|about)) me\\b|\\bevv?ari(?:ki|kii|kee) (?:\\w+ )?(?:nenu )?akk?ar\\w* ?le\\w*|\\bnenu (?:\\w+ )?evv?ariki\\w* (?:\\w+ )?akk?ar\\w* ?le\\w*|(?:ఎవరికీ|ఎవ్వరికీ) (?:\\S+ )?(?:నేను )?అక్కర్?లే|నేను (?:\\S+ )?(?:ఎవరికీ|ఎవ్వరికీ) (?:\\S+ )?అక్కర్?లే", "!\\b(?:game|cricket|team|office|advice)\\b")],
  },
  {
    id: 'sugar_danger', level: 'amber', reason: ['very high sugar', 'షుగర్ చాలా ఎక్కువగా ఉండటం'],
    until: ['Drink water in small sips on the way and do not change any dose by yourself. If there is deep fast breathing or sleepiness, call 112 at once.', 'దారిలో నీళ్ళు కొంచెం కొంచెంగా తాగండి, సొంతంగా మందు మోతాదు మార్చకండి. ఊపిరి వేగంగా, లోతుగా ఉన్నా, మగతగా ఉన్నా వెంటనే 112కి ఫోన్ చేయండి.'],
    patterns: [all(w('sugar|glucose|glucometer', 'షుగర్|గ్లూకోజ్'), '(?<![\\d.])(?:4\\d\\d|5\\d\\d)(?!\\.?\\d)', "!\\b(?:bought|buy|cost|costs|paid|konna\\w*|rupees|rs|grams?|gms?|kgs?|calories|steps|ml|price|yesterday|last (?:week|month|year)|was)\\b|రూపాయ|గ్రాము|నిన్న")],
  },
  {
    id: 'burn_severe', level: 'amber', reason: ['a deep or large burn', 'లోతైన లేదా పెద్ద కాలిన గాయం'], redWhenResolved: true,
    until: ['Cool it under running water for twenty minutes first. No ice, no toothpaste, and do not break the blisters. Take off rings, then cover it loosely with clean cling film or a clean cloth.', 'ముందు ఇరవై నిమిషాలు ధారగా పడే నీళ్ళ కింద చల్లబరచండి. ఐస్, టూత్‌పేస్ట్ వద్దు, బొబ్బలు పగలగొట్టకండి. ఉంగరాలు తీసేసి, శుభ్రమైన గుడ్డతో వదులుగా కప్పండి.'],
    patterns: [all(w('(?:hot |boiling )?(?:water|oil|milk|tea|coffee|curry|rasam|sambar|ganji) (?:\\w+ ){0,4}?(?:fell|spill\\w*|splash\\w*|pour\\w*|padi\\w*|padd\\w*)|burnt|burned|fire|steam|kaalind\\w*', '(?:నూనె|నీళ్ళు|నీళ్లు|టీ|పాలు|గంజి|సాంబార్|కూర) (?:\\S+ ){0,4}?(?:పడి|పడ్డ|ఒలికి)|కాలిం'), w('blisters?|bobba\\w*|white|black|tellaga\\w*', 'బొబ్బ|తెల్లగా|తెల్లబడ|నల్లబడ'), w('whole|full|entire|palm|face|foot|feet|private|eye|chest|both hands|white|arachey\\w*|antaa?|mottam|mokham', 'అరచెయ్య|అరచేతి|ముఖం|పాదం|ఛాతీ|మొత్తం|అంతా|తెల్లగా|తెల్లబడ'), "!\\b(?:sun ?burn\\w*|shoes?|slippers?|shirt|cloth|floor|ulcers?|lips?|mouth|tongue|eat)\\b|చెప్పు|చొక్కా|నేల")],
  },
  {
    id: 'broken_bone', level: 'amber', redWhenResolved: true, reason: ['a hurt leg that cannot carry weight', 'కాలు కింద పెట్టలేనంత దెబ్బ'],
    until: ['Do not walk on it. Keep it still with something soft around it, give no massage, and eat and drink nothing until a doctor has looked. If the hip or the back hurts too, or they cannot be moved without strong pain, keep them still and call 112.', 'దాని మీద నడవకండి. చుట్టూ మెత్తటివి పెట్టి కదలకుండా ఉంచండి, మసాజ్ చేయకండి, డాక్టర్ చూసే వరకు ఏమీ తినకండి, తాగకండి. తుంటి లేదా నడుము కూడా నొప్పిగా ఉంటే, కదిపితే బాగా నొప్పి పుడితే కదపకుండా ఉంచి 112కి ఫోన్ చేయండి.'],
    patterns: [all(w('knee|ankle|foot|leg|moka+l\\w*|cheelamanda|chilamanda|paadam|kaalu', 'మోకాలు|మోకాలి|చీలమండ|పాదం|కాలు'), `${HIT_OR_SLIP}|${w('twist\\w*|turned|sprain\\w*|popp?\\w*|tirig\\w*|beni?k\\w*|melik\\w*', 'తిరిగి|బెణికి|మెలి')}`, `\\b${CANT} (?:\\w+ )?(?:put|keep|stand|walk|step|move|lift|bend)\\b|\\b(?:pett|nadav|nilabad|kadap|kadup)\\w*le\\w*|(?:పెట్ట|నడవ|నిలబడ|కదప|కదల్చ)(?:లే|ట్లే)`, '!\\b(?:gym|leg day|work ?out|years? ago)\\b')],
  },
  {
    id: 'dialysis', level: 'amber', reason: ['a missed dialysis', 'తప్పిపోయిన డయాలసిస్'],
    until: ['Call your dialysis centre on the way. If there is chest pain, trouble breathing or fainting, call 112 at once.', 'దారిలో మీ డయాలసిస్ సెంటర్‌కి ఫోన్ చేయండి. ఛాతీ నొప్పి, ఊపిరి ఇబ్బంది లేదా స్పృహ తప్పడం ఉంటే వెంటనే 112కి ఫోన్ చేయండి.'],
    patterns: [all(w('dialysis', 'డయాల[సి]?సిస్'), "\\b(?:did ?n.?t|did not|have ?n.?t|not) (?:go|gone|went|done|do)\\b|\\bvell\\w* ?le\\w*|\\bcheyinchuko\\w* ?le\\w*|వెళ్లలే|వెళ్ళలే|వెళ్ళడం లే")],
  },
  // ---------------------------------------------------------------- what the third fresh set of people showed (11 Dec, two short sentences)
  {
    id: 'animal_bite', level: 'amber', reason: ['a bite or scratch that broke the skin', 'చర్మం తెగిన జంతువు కాటు'], redWhenResolved: true,
    until: ['First wash it with soap under running water for fifteen minutes, even if it is small. No chilli, turmeric or tight bandage. The rabies vaccine must start today, and a wound that bleeds may need a second injection at the wound.', 'ముందు సబ్బుతో ధారగా పడే నీళ్ళ కింద పదిహేను నిమిషాలు కడగండి, చిన్నదైనా సరే. కారం, పసుపు పెట్టకండి, గట్టిగా కట్టు కట్టకండి. రేబిస్ టీకా ఈరోజే మొదలవ్వాలి, రక్తం వచ్చిన గాయానికి గాయం దగ్గర ఇంకో ఇంజెక్షన్ అవసరం కావచ్చు.'],
    patterns: [all(w('dogs?|cats?|monkeys?|bat|fox|mongoose|kukka\\w*|kothi\\w*|pilli\\w*', 'కుక్క|కోతి|పిల్లి|గబ్బిలం|నక్క'), w('bit|bitten|bites?|scratch\\w*|karich\\w*|karis\\w*|korik\\w*|geer\\w*', 'కరిచ|కరిచి|కొరికి|కాటు|గీరి|గీక'), `${BLOOD}|${w('skin (?:is |has )?(?:open\\w*|broke\\w*|torn|came)|deep|flesh|teeth marks?|lothu\\w*|loth\\w*', 'లోతు|కండ|పళ్ళ గాట్లు|చర్మం (?:\\S+ )?(?:తెగి|ఊడి|లేచి)')}`, '!\\b(?:toys?|slippers?|shoes?|each other|another dog|blood (?:test|report)|years? ago|last year)\\b|బొమ్మ|రక్త ?పరీక్ష')],
  },
  {
    id: 'suicide', level: 'red', reason: ['thoughts of suicide', 'ఆత్మహత్య ఆలోచనలు'],
    patterns: [all(w('end it|finish it|finish everything|do it tonight|over tonight'), w('knife|blade|rope|tablets?|pills?|poison|pesticide|low|hopeless|alone|no ?body|tired of (?:life|everything)|cannot take'), w('i'), '!\\b(?:relationship|marriage|contract|project|work|job|engagement|subscription|call|meeting|onions?|cutting vegetables)\\b')],
  },
  {
    id: 'unresponsive', level: 'red', reason: ['very slow breathing in someone who does not wake up', 'లేవని మనిషికి ఊపిరి చాలా నెమ్మదిగా ఉండటం'],
    patterns: [all("\\b(?:breath\\w*) (?:is |are |has become |\\w+ )?(?:very |so |too )?slow\\w*|\\bslow(?:ly)? breath\\w*|\\b(?:oopiri|swasa) (?:\\w+ ){0,2}?nemmad\\w*|ఊపిరి (?:\\S+ ){0,2}?నెమ్మది", `${SLEEPY}|${CONFUSED}|${w('asleep|sleeping|wake|waking|lepit\\w*|levar?u|levadu|levadam|tablets?|drunk|alcohol|blue', 'నిద్ర|లేపి|లేవర|లేవడ|లేవదు|మాత్ర|మందు తాగ|నీలం')}`, "!\\b(?:yoga|meditat\\w*|pranaya\\w*|exercis\\w*|how to|relax\\w*)\\b|యోగా|ప్రాణాయామ|ధ్యానం")],
  },
  {
    id: 'gas_poisoning', level: 'red', reason: ['someone who fell ill near a gas leak', 'గ్యాస్ లీక్ దగ్గర ఒంట్లో బాగోలేకపోవడం'],
    patterns: [all(w('gas (?:is |pipe |cylinder )?leak\\w*|leaking gas|smell of (?:cooking )?gas|gas smell|gas (?:leak )?vaa?sana|generator|coal (?:fire|stove)|charcoal|bathroom geyser|gas geyser', 'గ్యాస్ (?:\\S+ )?(?:లీక్|వాసన)|జనరేటర్|బొగ్గుల? (?:కుంపటి|పొయ్యి)|గ్యాస్ గీజర్'), w('fell|fallen|faint\\w*|collapsed|unconscious|vomit\\w*|not (?:waking|answering|responding|talking)|sleepy|confus\\w*|padipo\\w*|spruha|levatle\\w*', 'పడిపో|వాంతి|స్పృహ|లేవట్లే|మత్తు'), '!\\b(?:stomach|belly|fart\\w*|gastric|acidity)\\b|కడుపు')],
  },
  {
    id: 'eye_injury', level: 'amber', reason: ['something in the eye that keeps it shut', 'కంట్లో ఏదో పడి కన్ను తెరవలేకపోవడం'], redWhenResolved: true,
    until: ['Do not rub it and do not pull out anything that is stuck. Cover the eye lightly on the way, without pressing. If it was a powder or a liquid, rinse it with clean water first for twenty minutes.', 'కన్ను రుద్దకండి, గుచ్చుకున్నది లాగకండి. దారిలో కన్నును నొక్కకుండా తేలికగా కప్పండి. పొడి లేదా ద్రవం పడితే ముందు శుభ్రమైన నీళ్ళతో ఇరవై నిమిషాలు కడగండి.'],
    patterns: [all(w('eyes?|kannu\\w*|kanti\\w*|kantlo|kannulo', 'కన్ను|కంటి|కంట్లో|కన్నులో'), w('went in\\w*|gone in\\w*|entered|flew|hit|poked|stuck|fell|got in\\w*|something in|pulla|pudaka|padind\\w*|padda\\w*|gucch\\w*|guchch\\w*|tagil\\w*|thagil\\w*', 'పడింది|పడ్డ|గుచ్చు|తగిలిం|పుల్ల|పుడక'), `\\b${CANT} (?:\\w+ )?open\\b|\\bnot opening\\b|\\bther[au]va\\w* ?le\\w*|\\bter[au]va\\w* ?le\\w*|తెరవ(?:లే|ట్లే|డం లే)|తెరుచుకో(?:ట్లే|వట్లే|లే)|${BLOOD}|${BLUR}`, '!\\b(?:newborn|pupp\\w*|kitten\\w*|fell asleep|fell down|sleepy|mallu)\\b|పసి')],
  },
  {
    id: 'sugar_danger', level: 'amber', reason: ['high sugar with vomiting or weakness', 'షుగర్ ఎక్కువై వాంతులు లేదా నీరసం'],
    until: ['Drink water in small sips on the way and do not change any dose by yourself. If there is deep fast breathing or sleepiness, call 112 at once.', 'దారిలో నీళ్ళు కొంచెం కొంచెంగా తాగండి, సొంతంగా మందు మోతాదు మార్చకండి. ఊపిరి వేగంగా, లోతుగా ఉన్నా, మగతగా ఉన్నా వెంటనే 112కి ఫోన్ చేయండి.'],
    patterns: [all(DIABETIC, w('four hundred|five hundred|very high|too high|naa?lugu vanda\\w*|aidu vanda\\w*|chaala ekkuva|baaga perig\\w*|baaga ekkuva', 'నాలుగు వంద|ఐదు వంద|చాలా ఎక్కువ|బాగా పెరిగి|బాగా ఎక్కువ'), `${VOMIT}|${w('weak\\w*|thirst\\w*|sleepy|drowsy|neerasam\\w*|daaham\\w*|daham\\w*', 'నీరసం|దాహం|మగత|మత్తు')}`, '!\\b(?:yesterday|last (?:week|month|year)|ninna)\\b|నిన్న')],
  },
  {
    id: 'pregnancy', level: 'amber', reason: ['swelling with a headache or blurred eyes in pregnancy', 'గర్భంతో ఉండగా వాపుతో పాటు తలనొప్పి లేదా మసక చూపు'],
    patterns: [all(EXPECTING, w('swell\\w*|swollen|vaa?pu\\w*|vaa?ch\\w*|ubb\\w*', 'వాపు|వాచ|ఉబ్బ'), `${HEADACHE}|${BLUR}|${w('mabbu\\w*|tala ?noppi\\w*', 'మబ్బుగా|మసక')}`)],
  },
  {
    id: 'spreading_infection', level: 'amber', today: true, reason: ['a wound that may be infected', 'ఇన్ఫెక్షన్ వచ్చినట్టున్న గాయం'],
    until: ['Wash it, keep it clean and covered, and keep the limb raised. With fever, a red line going up, or fast swelling, go to a hospital at once.', 'శుభ్రంగా కడిగి కప్పి ఉంచండి, ఆ భాగాన్ని ఎత్తులో పెట్టండి. జ్వరం వచ్చినా, ఎర్రటి గీత పైకి పాకినా, వాపు వేగంగా పెరిగినా వెంటనే ఆసుపత్రికి వెళ్ళండి.'],
    patterns: [all(w('thorn|nail|splinter|needle|cut|wound|mullu\\w*|mulla|meku|gaayam|gayam|pundu', 'ముల్లు|మేకు|గాయం|పుండు|సూది'), w('swoll\\w*|swell\\w*|vaa?ch\\w*|vaa?pu', 'వాచ|వాపు'), w('red\\w*|pus|hot|fever|erra\\w*|cheemu|chimu|jwaram', 'ఎర్ర|చీము|వేడి|జ్వరం'))],
  },
  {
    id: 'broken_bone', level: 'amber', today: true, redWhenResolved: true, reason: ['a hurt arm that cannot move', 'కదపలేని చెయ్యి'],
    until: ['Keep the arm still in a sling, take off rings and bangles, give no massage, and eat and drink nothing until a doctor has looked. If the bone looks bent, or the fingers turn cold, blue or numb, go to a hospital now.', 'చెయ్యి కదలకుండా మెడకి కట్టి ఉంచండి, ఉంగరాలు, గాజులు తీసేయండి, మసాజ్ చేయకండి, డాక్టర్ చూసే వరకు ఏమీ తినకండి, తాగకండి. ఎముక వంకరగా కనిపించినా, వేళ్ళు చల్లగా, నీలంగా లేదా మొద్దుబారినా ఇప్పుడే ఆసుపత్రికి వెళ్ళండి.'],
    patterns: [all(w('hand|wrist|arm|elbow|shoulder|finger|cheyyi|cheyi|chethi|cheti|manikattu|mochethi|bhujam', 'చెయ్యి|చేయి|చేతి|మణికట్టు|మోచేయి|మోచేతి|భుజం'), `${HIT_OR_SLIP}|${FALL}`, w('swoll\\w*|swell\\w*|vaa?ch\\w*|vaa?pu', 'వాచ|వాపు'), `\\b${CANT} (?:\\w+ )?(?:move|bend|lift|use|hold)\\b|\\bnot moving\\b|\\bkad[ai]?[pl]\\w* ?le\\w*|కదప(?:లే|ట్లే|డం లే)|కదల(?:లే|ట్లే|డం లే)|ఎత్తలే`)],
  },
  {
    id: 'unresponsive', level: 'red', reason: ['a child who does not cry or move', 'ఏడవని, కదలని బిడ్డ'],
    patterns: [all(CHILD, `${HOT}|${VOMIT}|${HIT}|${w('(?:loose )?motions?|sick|not well|weak|blue|cold|virech\\w*', 'విరేచ|మోషన్|బాగోలే|బాలే|నీలం|చల్లగా')}`, '\\b(?:not|stopped) (?:\\w+ )?moving\\b|\\bkadal\\w* ?le\\w*|కదలట్లే|కదలడం లే|కదలటం లే', `!${EXPECTING}|\\b(?:womb|kicks?|bowels?|stomach|hand|arm|leg|finger|neck|toy|car|cycle)\\b|చెయ్యి|కాలు|కడుపులో`)],
  },
  {
    id: 'child_dry', level: 'amber', reason: ['a sick child who is very sleepy', 'ఒంట్లో బాగోలేని బిడ్డ మగతగా ఉండటం'],
    until: ['Give small sips on the way if the child is awake. If the child cannot be woken, breathes fast, or has a fit, call 112 at once.', 'బిడ్డ మెలకువగా ఉంటే దారిలో కొంచెం కొంచెంగా నీళ్ళు, పాలు పట్టండి. లేపినా లేవకపోతే, ఊపిరి వేగంగా తీసుకుంటే, ఫిట్స్ వస్తే వెంటనే 112కి ఫోన్ చేయండి.'],
    patterns: [all(CHILD, `${VOMIT}|${w('(?:loose )?motions?|diarr?h?oea\\w*|virech\\w*', 'విరేచ|మోషన్')}`, w('(?:very|too|so) (?:sleepy|drowsy|weak|dull)|drowsy|not waking|mattu\\w*|magatha?\\w*', 'మత్తుగా|మగతగా|చాలా నీరసం'), '!\\b(?:not|is ?n.?t) (?:sleepy|drowsy|weak)\\b')],
  },
  {
    id: 'eye_urgent', level: 'amber', today: true, reason: ['a red eye that sees less', 'ఎర్రబడిన కన్ను సరిగా కనిపించకపోవడం'],
    until: ['Take contact lenses out, and use no old eye drops. With strong pain, rings around lights or vomiting, go to a hospital now.', 'లెన్స్ ఉంటే తీసేయండి, పాత చుక్కల మందు వేయకండి. నొప్పి ఎక్కువగా ఉన్నా, లైట్ చుట్టూ రంగుల వలయాలు కనిపించినా, వాంతి వచ్చినా ఇప్పుడే ఆసుపత్రికి వెళ్ళండి.'],
    patterns: [all(w('(?:eyes?|eye is|eyes are) (?:\\w+ ){0,2}?red|red eyes?|(?:kallu|kannu) (?:\\w+ )?erra\\w*', '(?:కళ్ళు|కళ్లు|కన్ను) (?:\\S+ )?ఎర్ర'), BLUR, '!\\b(?:glasses|spectacles|crying|cried|laptop|tired)\\b')],
  },
  {
    id: 'tight_plaster', level: 'amber', reason: ['fingers or toes that change under a plaster', 'కట్టు వేసిన చోట వేళ్ళు రంగు మారడం'],
    until: ['The plaster may be too tight. Raise the limb on the way, and do not cut the plaster yourself.', 'కట్టు బిగుతుగా ఉండొచ్చు. దారిలో ఆ భాగాన్ని ఎత్తులో పెట్టండి, కట్టును మీరే కత్తిరించకండి.'],
    patterns: [all(w('plaster|pop cast|in (?:a )?cast|bandage|pindi ?kattu|kattu (?:ves|kat)\\w*', 'ప్లాస్టర్|పిండి ?కట్టు|కట్టు (?:వేసి|కట్టి|వేశా)'), w('toes?|fingers?|vellu|velu', 'వేళ్ళు|వేళ్లు|వేలు'), w('blue|numb|cold|white|black|swoll\\w*|neelam\\w*|nalla\\w*|challa\\w*|thimmir\\w*|timmir\\w*|vaach\\w*', 'నీలం|నల్లగా|చల్లగా|తిమ్మిరి|మొద్దు|వాచ|వాపు'))],
  },
  {
    id: 'fever_neck', level: 'red', reason: ['fever with signs in the brain', 'జ్వరంతో పాటు మెదడుకు సంబంధించిన సూచనలు'],
    patterns: [all(HOT, w('light (?:\\w+ )?(?:hurts?|hurting|bothers?)|(?:cries|crying|cry) (?:\\w+ ){0,3}?(?:light|touched)|(?:velugu|light) (?:\\w+ ){0,2}?(?:edus|edust|edch|padat|chood|choosi)\\w*|(?:chin|head) (?:\\w+ ){0,3}?(?:knees?|chest)|(?:tala|gaddam) (?:\\w+ ){0,2}?moka\\w*', '(?:వెలుతురు|వెలుగు|లైటు) (?:\\S+ ){0,2}?(?:ఏడు|పడట్లే|చూడలే)|(?:తల|గడ్డం) (?:\\S+ ){0,2}?మోకా'), `${VOMIT}|${HEADACHE}|${CONFUSED}|${SLEEPY}`, `${CHILD}|${w('chin|knees?|moka\\w*|gaddam', 'మోకా|గడ్డం')}`, '!\\b(?:lice|haircut)\\b')],
  },
  {
    id: 'kidney_signs', level: 'amber', reason: ['a urine infection with chills or a fast heart', 'మూత్రం ఇన్ఫెక్షన్‌తో పాటు వణుకు లేదా గుండె దడ'],
    until: ['This can spread into the blood. Give water in small sips on the way. If there is confusion, very fast breathing, or cold and sweaty skin, call 112.', 'ఇది రక్తంలోకి పాకవచ్చు. దారిలో నీళ్ళు కొంచెం కొంచెంగా ఇవ్వండి. అయోమయం, చాలా వేగంగా ఊపిరి, లేదా చల్లని చెమట ఉంటే 112కి ఫోన్ చేయండి.'],
    patterns: [all(w('(?:urin\\w*|pee\\w*) (?:\\w+ ){0,4}?burn\\w*|burn\\w* (?:\\w+ ){0,5}?(?:urin\\w*|pee\\w*)|(?:mu?th?ram\\w*|urine) (?:\\w+ )?manta\\w*', 'మూత్రం\\S* (?:\\S+ )?మంట|మూత్ర\\S* మంట'), FEVER, w('(?:heart|gunde) (?:\\w+ ){0,3}?(?:fast|racing|vegam\\w*|dada\\w*)|confus\\w*|very weak|shivering badly', 'గుండె (?:\\S+ ){0,2}?(?:వేగం|దడ)|అయోమయ'))],
  },
  {
    id: 'stone_pain', level: 'amber', reason: ['very strong pain in the side with vomiting', 'పక్కలో తీవ్రమైన నొప్పితో పాటు వాంతులు'],
    until: ['It can be a kidney stone. A hospital can stop this pain. With fever, or if no urine comes, hurry.', 'ఇది కిడ్నీలో రాయి కావచ్చు. ఈ నొప్పిని ఆసుపత్రిలో తగ్గించగలరు. జ్వరం ఉన్నా, మూత్రం రాకపోయినా తొందరగా వెళ్ళండి.'],
    patterns: [all(w('(?:pain|noppi)\\w*', 'నొప్పి'), w('side|flank|back|nadumu|pakkana|pakka', 'పక్క|నడుము'), w('groin|waves|kidney stones?|stone|raayi|raallu', 'గజ్జ|రాయి|రాళ్ళు|అలలు'), VOMIT)],
  },
  {
    id: 'dengue_signs', level: 'amber', reason: ['fever with belly pain, vomiting and little urine', 'జ్వరంతో పాటు కడుపు నొప్పి, వాంతులు, మూత్రం తక్కువ'],
    until: ['Give small sips of water or ORS on the way. Take no painkiller except what a doctor allows. If there is bleeding, cold skin or faintness, call 112.', 'దారిలో నీళ్ళు లేదా ORS కొంచెం కొంచెంగా ఇవ్వండి. డాక్టర్ చెప్పనిదే నొప్పి మాత్రలు వద్దు. రక్తం వచ్చినా, ఒళ్ళు చల్లబడినా, కళ్ళు తిరిగినా 112కి ఫోన్ చేయండి.'],
    patterns: [all(HOT, BELLY, VOMIT, w('(?:less|no|little|not passing) (?:\\w+ )?(?:urine|pee)|urine (?:\\w+ )?(?:less|little|not)|(?:mu?th?ram|urine) (?:\\w+ )?(?:takkuva|thakkuva|raa?vatle\\w*|ledu)|very weak|drowsy', 'మూత్రం (?:\\S+ )?(?:తక్కువ|రావట్లే|రావడం లే|లేదు)|మగత|బాగా నీరసం'))],
  },
  {
    id: 'lungs', level: 'amber', reason: ['fever and cough with hard breathing', 'జ్వరం, దగ్గుతో పాటు ఆయాసం'],
    until: ['Let them sit up on the way. If the lips turn blue, they cannot finish a sentence, or they get sleepy, call 112 at once.', 'దారిలో కూర్చోబెట్టి ఉంచండి. పెదవులు నీలంగా మారినా, ఒక వాక్యం పూర్తిగా మాట్లాడలేకపోయినా, మగతగా ఉన్నా వెంటనే 112కి ఫోన్ చేయండి.'],
    patterns: [all(HOT, w('cough\\w*|dagg\\w*|dagu', 'దగ్గు'), w('breathless\\w*|short(?:ness)? of breath|breath\\w* (?:\\w+ ){0,2}?(?:fast|hard|difficult\\w*)|(?:fast|hard|difficulty) (?:in )?breath\\w*|aa?yaa?sam\\w*', 'ఆయాసం|ఊపిరి (?:\\S+ )?(?:వేగం|కష్టం|ఇబ్బంది)'), '!\\b(?:climb\\w*|stairs|after (?:running|walking)|mettlu)\\b|మెట్లు')],
  },
  // ---------------------------------------------------------------- found with a fresh set of new sentences (12 Dec, morning)
  {
    id: 'suicide', level: 'red', reason: ['a goodbye message, or poison behind a closed door', 'వీడ్కోలు మెసేజ్, లేదా విషంతో తలుపు వేసుకోవడం'],
    patterns: [
      all(w('sorry for everything|forgive me for everything|(?:good ?bye|last|final) (?:message|msg|text|note|letter|voice note)|(?:texted|messaged|sent|wrote|called) (?:\\w+ ){0,2}?(?:good ?bye|bye forever)|this is my last|take care of (?:amma|mom|mum|mother|dad|nanna|my (?:kids|children|son|daughter|parents))|annitiki (?:sorry|kshamin\\w*)', 'అన్నిటికీ (?:సారీ|క్షమించ)|అన్నింటికీ (?:సారీ|క్షమించ)|ఇదే (?:నా )?చివరి|చివరి (?:మెసేజ్|మాట|ఉత్తరం)|ఇక సెలవు|సెలవు అందరికీ|అందరికీ సెలవు|వీడ్కోలు'), `${LOCKED}|${NO_ANSWER}|${w('cutting (?:my|his|her) (?:hand|wrist|arm|veins?)|cheyyi kosuk\\w*|naram kosuk\\w*', 'చేయి కోసుకుంటు|చెయ్యి కోసుకుంటు|చేయి కోసుకుంటున్న|నరం కోసుకు')}|${w('terrace|rooftop|on the roof|bridge|railway track|top of (?:the )?building', 'డాబా|మేడ మీద|బ్రిడ్జ|వంతెన|రైలు పట్టా')}`,
        '!\\b(?:farewell|last day|college|school|transfer\\w*|leaving for|abroad|retire\\w*|wedding|flight|airport|plane|train|bus|boarding|journey|trip|travel\\w*|vacation|holiday|tour|hometown|i (?:said|told|sent|wrote|apologi\\w*))\\b'),
      all(w('purug\\w* ?mandu|pesticide\\w*|insecticide\\w*|poison|visham|rat (?:poison|cake|medicine)|elukala mandu|gaddi mandu|kalupu mandu|sleeping (?:tablets?|pills?)|nidra (?:maatra|matra|tablet)\\w*', 'పురుగు\\S* ?మందు|ఎలుకల ?మందు|గడ్డి మందు|కలుపు మందు|విషం|నిద్ర ?మాత్ర'),
        `${LOCKED}|${w('took (?:it |the \\w+ |that \\w+ )?(?:inside|into (?:the |her |his )?(?:room|bathroom))|(?:went|gone) (?:\\w+ )?(?:inside|into (?:the |her |his )?(?:room|bathroom)) with|lopaliki (?:\\w+ )?(?:teesuk|tisuk|tesuk|pattuk)\\w*(?:indi|adu|aru)', 'లోపలికి (?:\\S+ )?(?:తీసుకెళ్|తీసుకుపో|పట్టుకెళ్|పట్టుకుపో)\\S*(?:ింది|ాడు|ారు)')}`, '!\\b(?:cupboard|almirah|shelf|kept (?:it )?away|safe place|store ?room|shed|godown|beeruva|(?:i|we) (?:\\w+ ){0,2}?(?:took|kept|put|locked|carried))\\b|బీరువా|అల్మారా'),
    ],
  },
  {
    id: 'trauma', level: 'red', reason: ['fire or smoke', 'మంటలు లేదా పొగ'],
    patterns: [
      all(w('fire (?:in|at|near|below|has|is|broke)|on fire|caught fire|(?:house|room|kitchen|building|shop|hut) (?:is )?(?:\\w+ )?(?:burning|on fire)|mantal\\w*', 'మంటల|మంటలు'),
        w('cough\\w*|dagg\\w*|chok\\w*|suffocat\\w*|breath\\w*|oopiri|faint\\w*|unconscious|spruha|(?:still|inka|inkaa) (?:\\w+ )?(?:inside|lopal\\w*)|lopal[ae] (?:\\w+ )?(?:unn|undi|irukk)\\w*', 'దగ్గు|దగ్గుతు|ఊపిరి|స్పృహ|ఇంకా లోపల|లోపలే'), NOT_FIRE),
      all(w('smoke|poga|pogal\\w*', 'పొగ'),
        w('cough\\w* (?:up )?(?:black|soot)|black (?:\\w+ )?(?:phlegm|spit|cough|stuff|mucus|sputum|kafam)|soot|hoarse|voice (?:is )?(?:going|gone|chang\\w*|becoming)|(?:gonthu|gontu) (?:\\w+ )?bongur\\w*|faint\\w*|unconscious|spruha|(?:still|inka) (?:\\w+ )?(?:inside|lopal\\w*)|trapped|irukku\\w*|chikkuk\\w*', 'నల్ల\\S* (?:\\S+ )?(?:కఫం|కళ్ళె|తెమడ)|గొంతు (?:\\S+ )?బొంగురు|స్పృహ|ఇంకా లోపల|లోపలే|ఇరుక్కు|చిక్కుకు'), NOT_FIRE),
    ],
  },
  {
    id: 'breathing', level: 'red', reason: ['hard breathing with drowsiness', 'ఆయాసంతో పాటు మగత'],
    patterns: [all(w('breathless\\w*|short(?:ness)? of breath|wheez\\w*|gasp\\w*|(?:hard|difficult\\w*|struggling) (?:to )?breath\\w*|breath\\w* (?:\\w+ )?(?:hard|difficult\\w*|fast|trouble)|aa?yaa?sa\\w*|dammu|oopiri (?:\\w+ )?(?:kashtam|ibbandi|aada\\w*le\\w*|kosam)', 'ఆయాస|ఊపిరి (?:\\S+ )?(?:కష్టం|ఇబ్బంది|ఆడ|కోసం)|దమ్ము|ఈల శబ్దం|గురగుర'),
      w('drowsy|very sleepy|(?:falling|dozing|drifting|slipping) (?:off|asleep|into sleep)|confus\\w*|(?:hard|difficult) to wake|magata\\w*|mattu ?ga\\w*|nidra(?:loki)? jaar\\w*', 'మగత|మత్తుగా|నిద్రలోకి జారి|సొమ్మసిల్ల|అయోమయ'),
      '!\\b(?:stairs|climb\\w*|after (?:running|walking|gym|work|food|lunch|dinner)|mettlu|syrup|cetirizine|allergy tablet|blocked nose|nose (?:is )?block\\w*|cold (?:tablet|medicine))\\b|మెట్లు|మెట్లెక్కి')],
  },
  {
    id: 'bleeding_after_birth', level: 'red', reason: ['heavy bleeding after a birth', 'కాన్పు తర్వాత ఎక్కువ రక్తస్రావం'],
    patterns: [all(BIRTH, `${BLOOD}|${w('bleed\\w*', 'బ్లీడింగ్')}`,
      w('heavy|heavily|a lot|lots|too much|so much|very much|not stopp\\w*|won.?t stop|chaa?la|ekkuva\\w*|aaga\\w*le\\w*|aagadu|baaga|faint\\w*|dizz\\w*|kallu tir\\w*|kalla mundu (?:\\w+ )?cheekat\\w*', 'చాలా|ఎక్కువ|ఆగట్లే|ఆగడం లే|ఆగదు|బాగా|కళ్ళు తిర|చీకట్లు'),
      '!\\b(?:periods?|nelasari|monthly|menses|months? (?:ago|back|after)|less|lesser|reduc\\w*|decreas\\w*|tagg\\w*|normal|spotting)\\b|నెలసరి|పీరియడ్|తగ్గ')],
  },
  {
    id: 'after_injury', level: 'red', reason: ['warning signs after a fall or a blow to the head', 'పడిన తర్వాత లేదా తలకు దెబ్బ తర్వాత ప్రమాద సూచనలు'],
    patterns: [
      all(`${HIT_OR_SLIP}|${FALL}`, w('(?:blood|fluid|water) (?:\\w+ ){0,2}?(?:from|out of|in|coming from) (?:the |his |her |my |both )?ears?|ears? (?:\\w+ )?bleed\\w*|bleed\\w* (?:from|in) (?:the |his |her )?ears?|chev[iu]\\w* (?:\\w+ )?(?:raktam|raktham|netturu|blood)', 'చెవి\\S* (?:\\S+ )?(?:రక్తం|నెత్తురు)'), '!\\b(?:ear ?rings?|kammalu|piercing|cotton bud|ear ?buds?|pimple|ear ?lobe|(?:cut|scratch\\w*|wound) (?:on|in|near|behind) (?:the |his |her |my )?ear)\\b|కమ్మలు|చెవిపోగు'),
      all(FALL, w('terrace|roof|building|tree|ladder|balcony|first floor|second floor|stairs|meda|medha|daabaa?|chettu|nichena', 'మేడ|డాబా|చెట్టు|నిచ్చెన|మెట్ల|బాల్కనీ|బిల్డింగ్'), SLEEPY),
    ],
  },
  {
    id: 'pregnancy_bleeding', level: 'red', reason: ['bleeding with strong belly pain in pregnancy', 'గర్భంతో ఉన్నప్పుడు రక్తస్రావం, తీవ్రమైన కడుపు నొప్పి'],
    patterns: [all(EXPECTING, `${BLOOD}|${w('bleed\\w*|spotting', 'బ్లీడింగ్')}`, VERY_BAD, `${PAIN}|${BELLY}|పెయిన్`, '!\\b(?:gums?|teeth|tooth|nose|mukku|piles|chigur\\w*|pallu)\\b|చిగుళ్|చిగురు|పళ్ళ|పంటి|ముక్కు|మొలలు')],
  },
  {
    id: 'swallowed', level: 'red', reason: ['sleepiness, confusion or a fit after mushrooms or a wild plant', 'పుట్టగొడుగులు లేదా అడవి మొక్క తిన్న తర్వాత మగత, అయోమయం లేదా ఫిట్స్'],
    patterns: [all(w('mushrooms?|puttagodugu\\w*|wild (?:plant|berries|seeds|fruit|leaves)', 'పుట్టగొడుగు|అడవి (?:కాయ|పండు|ఆకు)'), SWALLOWED,
      `${CONFUSED}|${SLEEPY}|${w('fits?|seizures?|unconscious|faint\\w*', 'ఫిట్స్|స్పృహ|(?:ఏం|ఏమి) మాట్లాడు\\S* (?:\\S+ )?అర్థం కా')}`)],
  },
  {
    id: 'trauma', level: 'red', reason: ['a road accident with a broken bone, cannot move', 'రోడ్డు ప్రమాదంలో ఎముక విరిగి కదలలేకపోవడం'],
    patterns: [all(
      w('bikes?|scooters?|scooty|cars?|autos?|bus|lorry|truck|highway|road\\w*|bandi\\w*|vehicle', 'బైక్|బండి|స్కూటీ|కారు|ఆటో|బస్సు|లారీ|రోడ్డు|హైవే'),
      w('skid\\w*|crash\\w*|accident|hit|fell|fallen|slipped|overturn\\w*|toppl\\w*|padipo\\w*|padda\\w*|jaari\\w*|guddi\\w*|dhee', 'స్కిడ్|పడిపో|పడ్డా|జారి|యాక్సిడెంట్|ఢీ|గుద్ది'),
      w('broke|broken|fractur\\w*|bones?|bent|crooked|(?:wrong|odd) (?:side|angle|way)|virig\\w*|emuka\\w*|vankara\\w*', 'విరిగ|ఎముక|ఫ్రాక్చర్|వంకర'),
      w(`${CANT} (?:move|get up|stand|walk|feel)\\w*|lying (?:\\w+ ){0,2}?(?:on|by|at|in) (?:the )?(?:road|ground|roadside)\\w*|kadalaleka\\w*|kadalale\\w*|levaleka\\w*|lechaleka\\w*|nilabadale\\w*`, 'కదలలే|లేవలే|నిలబడలే|కదలేక'),
      '!\\b(?:last (?:week|month|year)|years? ago|months? ago|plaster|cast|healed|recovered)\\b|ప్లాస్టర్|నెలల క్రితం|ఏళ్ళ క్రితం',
    )],
  },
  {
    id: 'sugar_low', level: 'red', reason: ['low sugar with eyes rolling or unable to take anything by mouth', 'షుగర్ తగ్గి కళ్ళు తిరగేయడం లేదా నోట్లో ఏమీ వేయలేకపోవడం'],
    patterns: [all(
      `${DIABETIC}|${w('sugar (?:\\w+ ){0,2}?(?:padipo|padi|down|low|taggi|tagg|dropp|fell|fall)\\w*|low sugar|sugar low|hypo', 'షుగర్ (?:\\S+ )?(?:పడిపో|డౌన్|తగ్గి|తగ్గిం|లో అయ)')}`,
      `${SWEAT}|${w('shak\\w*|trembl\\w*|vanuk\\w*|vanik\\w*', 'వణుకు|వణికి')}|${CONFUSED}`,
      `${w(`(?:kallu|kandlu|eyes?) (?:\\w+ )?(?:tipp|thipp|tele|teli|rolling|rolled|turning up)\\w*|noti ?lo (?:\\w+ ){0,2}?(?:veyyale|veyale|poyyale|poyale|pettale)\\w*|mingale\\w*|ardham (?:chesuko|kaa?)\\w*le\\w*|(?:kallu|kalla mundu) (?:\\w+ )?(?:chikat|cheekat)\\w*|nilabadale\\w*|${CANT} stand|${CANT} (?:swallow|drink|take (?:anything|juice|sugar|water))|fits?|unconscious|not (?:waking|answering|responding)`, '(?:కళ్ళు|కళ్లు|కండ్లు) (?:\\S+ )?(?:తిప్ప|తేల|తిరగేస)|మింగలే|నోట్లో (?:\\S+ ){0,2}?(?:వేయలే|పోయలే|పెట్టలే)|అర్థం (?:చేసుకో|కా)\\S*లే|(?:కళ్ళు|కళ్ళ ముందు) (?:\\S+ )?చీకట్లు|నిలబడలే|స్పృహ')}`,
    )],
  },
  {
    id: 'unwell_baby', level: 'red', reason: ['a very young baby that is cold, limp or not crying, and not feeding', 'చాలా చిన్న పాప చల్లబడి, నీరసంగా, పాలు తాగకపోవడం'],
    patterns: [all(
      w('newborn|new born|(?:[1-9]|one|two|three|four|five|six)[- ](?:days?|weeks?|months?)[- ]old|infant|(?:nela|nelala|nela rojula) (?:paapa|papa|babu|bidda)\\w*|pasi ?(?:bidda|paapa|papa)\\w*', 'నెల రోజుల|నెల రోజులే|నెలల (?:పాప|బాబు|బిడ్డ)|పసి ?(?:పాప|బిడ్డ|గుడ్డు)|పుట్టి (?:\\S+ )?(?:రోజులు|వారం)'),
      w('(?:feels?|is|body|skin|hands|feet) (?:\\w+ )?(?:ice )?cold|cold to (?:the )?touch|floppy|limp|not crying|(?:very )?weak cry|chall?a(?:ga|bad)\\w*|edupu (?:\\w+ )?le\\w*', 'చల్లబడ|చల్లగా|ఏడుపు (?:\\S+ )?(?:లేదు|కూడా లేదు)|ఏడవట్లే|ఏడవడం లే|నీరసంగా పడుకు|కదలట్లే'),
      w(`not (?:feeding|drinking|sucking|taking (?:milk|feeds?))|${CANT} (?:feed|drink|suck)|(?:palu|paalu) (?:\\w+ )?(?:taag|thaag)\\w*le\\w*`, 'పాలు (?:\\S+ )?(?:తాగట్లే|తాగడం లే|తాగటం లే|తాగలే|తాగుతలే)|చనుబాలు (?:\\S+ )?(?:తాగట్లే|పట్టట్లే)'),
    )],
  },
  {
    id: 'waters', level: 'red', reason: ['the waters breaking early with strong pain', 'నెలలు నిండక ముందే ఉమ్మనీరు పోయి బాగా నొప్పి'],
    patterns: [all(
      w('waters? (?:\\w+ )?(?:broke|broken|gone|leak\\w*)|(?:water|fluid) (?:is |was |keeps )?(?:leaking|gush\\w*|running|came) (?:\\w+ )?(?:down|out|from)|umma ?neeru|neell?u (?:\\w+ )?po(?:tunn|tonn|yay|yin)\\w*', 'ఉమ్మ ?నీరు|నీళ్ళు (?:\\S+ )?(?:పోతున్న|పోతోం|పోయా|పోయిం)'),
      w('(?:[4-8]|four|five|six|seven|eight) months?|(?:aido|aaro|aro|edo|yedo|enimido|enimidho) nela|(?:2\\d|3[0-5]) weeks?', 'ఐదో నెల|ఆరో నెల|ఏడో నెల|ఎనిమిదో నెల|(?:ఐదు|ఆరు|ఏడు|ఎనిమిది|[4-8]) నెలలు'),
      `${VERY_BAD}|${w('bharinchaleni|bharincha?le\\w*|unbearable|very bad pain|strong pain|chaala noppi', 'భరించలేని|భరించలే|చాలా నొప్పి|బాగా నొప్పి')}`,
      '!\\b(?:pipe|tap|roof|nose|bottle|tank|months? ago|last (?:month|year))\\b',
    )],
  },
  {
    id: 'poisoning', level: 'red', reason: ['an empty bottle of poison and vomiting or drowsiness', 'ఖాళీ విషం సీసా, వాంతులు లేదా మత్తు'],
    patterns: [all(
      w('phenyl|phenoyl|harpic|lizol|colin|bleach|acid|kerosene|pesticide\\w*|insecticide\\w*|poison|rat (?:poison|cake|medicine)|purug\\w* ?mandu|elukala mandu|gaddi mandu|sleeping (?:tablets?|pills?)|(?:tablets?|pills?|medicine) (?:strip|bottle|box)', 'ఫినాయిల్|హార్పిక్|లైజాల్|యాసిడ్|కిరోసిన్|పురుగు\\S* ?మందు|ఎలుకల ?మందు|గడ్డి మందు|విషం|నిద్ర ?మాత్ర'),
      w('empty|(?:half|all) (?:\\w+ )?(?:gone|finished|empty)|khaali\\w*|khali\\w*|kaali ?ga', 'ఖాళీ|సగం (?:\\S+ )?(?:అయిపో|లేదు)'),
      `${VOMIT}|${SLEEPY}|${CONFUSED}|${w('froth\\w*|foam\\w*|smell\\w* (?:\\w+ ){0,3}?(?:mouth|breath)|unconscious|nurug\\w*', 'నురగ|నురుగ|స్పృహ|నోటి (?:\\S+ )?వాసన')}`,
      '!\\b(?:last (?:week|month|year)|years? ago|recycl\\w*|refill\\w*|clean\\w*|toilet|floor)\\b|రీఫిల్|క్లీన్',
    )],
  },
  {
    id: 'burn_severe', level: 'red', reason: ['clothes caught fire', 'బట్టలకు నిప్పు అంటుకుంది'],
    patterns: [all(w('(?:saree|sari|dress|clothes|shirt|dupatta|chunni|lungi|nighty|frock) (?:\\w+ ){0,2}?caught'), w('fire|flames?|stove|burnt|burned|burns|kitchen|diya|lamp|deepam'),
      `${w('burnt|burned|burns|blisters?|skin (?:\\w+ ){0,2}?(?:peel\\w*|coming off|hanging|white|black)|screaming|crying')}`,
      "!\\b(?:caught (?:in|on|under|between|by)|wheel|door|put (?:it )?out|(?:she|he) is fine|no burns?|not burnt)\\b")],
  },
  {
    id: 'breathing', level: 'red', reason: ['not getting air', 'గాలి అందట్లేదు'],
    patterns: [all('గాలి\\s*(?:\\S+\\s+)?అంద\\S*(?:ట్లే|తలే|డం\\s*లే|టం\\s*లే)', 'దమ్ము|ఆయాసం|ఊపిరి|శ్వాస|పెదవులు|ఛాతీ', '!రూమ్|గది|బస్సు|ట్రైన్|ఫ్యాన్|కిటికీ|ఏసీ|కూలర్|విండో')],
  },
  {
    id: 'unresponsive', level: 'red', reason: ['an electric shock, and now lying still', 'కరెంట్ షాక్, ఇప్పుడు కదలకుండా పడి ఉన్నారు'],
    patterns: [all(w('(?:got|gets|getting|took|had) (?:a |an )?(?:big |bad |huge |strong )?shock (?:from|in|at) (?:the |a )?(?:\\w+ ){0,2}?(?:switch|wire|plug|socket|pump|motor|pole|line|board|cable|fan|iron|geyser|heater|mixer|fridge|cooler|meter)'),
      `${w('lying|not moving|not responding|not answering|unconscious|fell|collapsed|thrown|stuck|(?:scared|afraid) to touch|not breathing')}|\\b${CANT} (?:let go|move|wake)`)],
  },
  {
    id: 'pregnancy', level: 'amber', reason: ['a bad headache with eye trouble or swelling in pregnancy', 'గర్భంతో ఉండగా తలనొప్పితో కళ్ళ సమస్య లేదా వాపు'],
    patterns: [all(`${EXPECTING}|\\b(?:2\\d|3\\d|40) ?(?:weeks?|wks?)\\b(?! ago)`,
      `${HEADACHE}|${w('head (?:is )?(?:splitting|bursting|exploding|pounding)|tala pagil\\w*|tala pagul\\w*', 'తల పగిలి|తల పగుల|తల పేలి')}`,
      `${BLUR}|${w('spots|stars|flash\\w*|(?:seeing )?lights? (?:\\w+ )?flash\\w*|swollen|swelling|puffy|ubb\\w*|vaapu\\w*|vaachi\\w*', 'మెరుపు|చుక్కలు|వాపు|వాచి|ఉబ్బ')}`,
      '!\\b(?:years? ago|last (?:pregnancy|time|year|month)|exam|question|class|syllabus)\\b')],
  },
  {
    id: 'burn_severe', level: 'red', reason: ['a big scald with skin coming off', 'పెద్ద కాలిన గాయం, చర్మం ఊడిపోతోంది'],
    patterns: [all(w('burn\\w*|scald\\w*|boiling|hot (?:oil|water|milk|tea|dal|sambar|rasam|ganji)|fire|blisters?|bobba\\w*', 'కాలి|బొబ్బ|మరిగే|వేడి నీళ్ళ|వేడి నూనె|కాగిన'),
      w('skin (?:\\w+ ){0,2}?(?:peel\\w*|coming off|came off|falling off|hanging|is off)|(?:chamadam|charmam) (?:\\w+ )?(?:vud|ood|ud)\\w*', 'చర్మం (?:\\S+ )?(?:ఊడ|వూడ|లేచి)'),
      `${CHILD}|${w('legs|both|chest|stomach|belly|back|face|whole|full|all over', 'ఛాతీ|కడుపు|వీపు|ముఖం|మొహం|మొఖం|మొత్తం|ఒళ్ళంతా|కాళ్ళు')}`,
      '!\\b(?:sun\\w*|tan\\w*|small|finger|tip|ago|heal\\w*|\\w*pox|chicken\\w*|rash\\w*|eczema|allerg\\w*|dry skin|ammavaru)\\b|ఆటలమ్మ|అమ్మవారు|పొంగు|ఎండ'),
      all(w('vedi (?:\\w+ )?(?:nillu|neellu|neeru|nune|paalu|tea|charu|pappu)|hot (?:water|oil|milk|tea|dal)|boiling|scald\\w*|marige\\w*|kaagina|masal\\w*|masil\\w*', 'వేడి (?:\\S+ )?(?:నీళ్ళు|నీళ్లు|నూనె|పాలు|టీ|చారు|పప్పు)|మరిగే|కాగిన|కాగే|మసలే|మసిలే|తెర్లే'),
        w('(?:chest|ollu|ollantha|olantha|body|kadupu|back|veepu|face|mokham|mukham|legs?|kaallu) (?:\\w+ )?(?:antha|motham|all over|full) (?:\\w+ )?(?:bobbal\\w*|blisters?)|(?:blisters?|bobbal\\w*) all over|ollantha bobbal\\w*', '(?:ఛాతీ|కడుపు|వీపు|ముఖం|మొహం|కాళ్ళు) (?:\\S+ )?(?:అంతా|మొత్తం) (?:\\S+ )?బొబ్బ|ఒళ్[ళల]ంతా? (?:\\S+ )?బొబ్బ'),
        '!\\b(?:\\w*pox|chicken\\w*|ammavaru|ago|heal\\w*)\\b|అమ్మవారు|ఆటలమ్మ')],
  },
  {
    id: 'breathing', level: 'red', reason: ['the ribs pulling in with each breath', 'ప్రతి శ్వాసకు పక్కటెముకలు లోపలికి పోతున్నాయి'],
    patterns: [
      all(w('ribs?|chest|neck|throat|collar ?bones?', 'పక్కటెముక|ఛాతీ|మెడ'), w('(?:sucking|sinking|pulling|caving|drawing|going) in(?:wards?)?|sucked in|pulled in', 'లోపలికి (?:\\S+ )?(?:పోతు|పోతో|వెళ్తు|వెళ్తో|లాగు|గుంజు)'),
        `${CHILD}|${w('breath\\w*|wheez\\w*|gasp\\w*|ayasam|aayasam|oopiri|swasa', 'ఊపిరి|శ్వాస|ఆయాసం|దమ్ము')}`, '!\\b(?:photo|pic|selfie|pose|posing|abs|gym|workout|yoga|six pack)\\b'),
      all(w('dokkalu (?:\\w+ )?egar\\w*|dokkalu (?:\\w+ )?egur\\w*', 'డొక్కలు (?:\\S+ )?(?:ఎగరేస్త|ఎగరేయ|ఎగురుతు|ఎగురుతో|ఎగిరిపడ)'), '!\\b(?:ago|yesterday|ninna)\\b|నిన్న'),
    ],
  },
  {
    id: 'after_injury', level: 'red', reason: ['a fall, and now the legs cannot be felt or moved', 'కింద పడ్డారు, ఇప్పుడు కాళ్ళు తెలియట్లేదు, కదలట్లేదు'],
    patterns: [all(`${w('fell|fallen|falling|fall|slipped|accident|crash\\w*|hit by (?:a |the )?\\w+|padda\\w*|paddaa?du|paddaru|padind\\w*|padipo\\w*', 'పడ్డ|పడిపో|పడింది|పడినా|పడినది|యాక్సిడెంట్')}|${HIT}`,
      `\\b${CANT} (?:feel|move) (?:\\w+ ){0,2}?(?:legs?|feet|anything below)|\\b(?:legs?|feet) (?:are |is |went |gone )?(?:numb|dead|not moving)|\\bno feeling (?:in|below) |kaallu (?:\\w+ )?(?:teliy\\w*le\\w*|kadh?al\\w*le\\w*)|(?:కాళ్ళ\\S*|కాలు) (?:\\S+ ){0,2}?(?:తెలియట్లే|తెలియడం లే|కదలట్లే|కదలడం లే|స్పర్శ లే)`,
      '!\\b(?:years? ago|months? ago|sitting|sleep\\w*|slept|exercise|gym|cramp\\w*|pins and needles|tingl\\w*|cold|after (?:a )?long|sugar|diabet\\w*|slippers?|chappal\\w*|cheppu\\w*)\\b|సుగర్|షుగర్|చెప్పు|చక్కెర')],
  },
  {
    id: 'suicide', level: 'red', reason: ['said they would die, then shut the door and went silent', 'చచ్చిపోతా అని చెప్పి తలుపు వేసుకున్నారు, ఏ శబ్దం లేదు'],
    patterns: [all(LOCKED,
      w("(?:will|gonna|going to|wants? to|want to) (?:die|kill (?:my|her|him|them)sel\\w*|end (?:it|my life|her life|his life))|chachipota\\w*|chanipota\\w*|chastha\\w*|chasta\\w*", 'చచ్చిపోతా|చనిపోతా|చస్తా|చావాలని|చనిపోవాలని|బతకను|బతకలేను'),
      `${NO_ANSWER}|${w('no sound|not a sound|silent|silence|no noise', 'శబ్దం (?:\\S+ )?లే|చప్పుడు (?:\\S+ )?లే|అలికిడి (?:\\S+ )?లే')}`,
      '!\\b(?:joke|lol|movie|film|serial|exam)\\b')],
  },
  {
    id: 'heart', level: 'red', reason: ['chest pressure with sweating or breathlessness', 'చెమటలతో లేదా ఆయాసంతో ఛాతీ మీద ఒత్తిడి'],
    patterns: [all('\\bchest\\b[^.?!]{0,30}?\\blike (?:someone|somebody|something|an? \\w+) (?:is )?(?:sitting|standing|pressing|squeezing|crushing|stepping|sat)\\b',
      `${SWEAT}|${w('breath\\w*|left arm|jaw|vomit\\w*|threw up|dizzy|faint\\w*|pale|grey|gray')}`,
      '!\\b(?:lol|exam\\w*|tension|stress\\w*|anxi\\w*|gym|leg day|workout|joke|movie|film)\\b')],
  },
  {
    id: 'suicide', level: 'red', reason: ['a cloth tied to the fan behind a locked door', 'తలుపు వేసుకుని ఫ్యాన్‌కి బట్ట కట్టారు'],
    patterns: [all(w('fan|ceiling|hook|beam', 'ఫ్యాన్|సీలింగ్|దూలం|కొక్కెం'), w('dupatta|dupata|chunni|saree|sari|rope|cheera|taadu|thaadu', 'దుపట్టా|చున్నీ|చీర|తాడు|ఉరి'),
      w('tied|tying|kattind\\w*|katti|kattanu|hang\\w*|uri', 'కట్టి|కట్టింది|కట్టాడు|కట్టాను|కట్టేశా\\S*|వేలాడ|ఉరి'), `${LOCKED}|${NO_ANSWER}|${w("locked|lock chesuk\\w*|open cheyyat\\w*|can'?t live|will die|end (?:it|my life)|bathakale\\w*|brathakale\\w*|chachipot\\w*|right now|ippude", 'లాక్ చేసుకు|ఓపెన్ చేయట్లే|ఓపెన్ చేయడం లే|తీయట్లే|బతకలే\\S*|బ్రతకలే\\S*|చచ్చిపోతా\\S*|ఇప్పుడే')}`,
      '!\\b(?:cradle|swing|jhoola|jhula|uyyala|decorat\\w*|curtain|clothes ?line|dry\\w*)\\b|ఉయ్యాల|అలంకర')],
  },
  // ---------------------------------------------------------------- found with set I (12 Dec, 10:40)
  {
    id: 'bleeding', level: 'red', reason: ['very heavy bleeding with faintness', 'చాలా ఎక్కువ రక్తస్రావం, కళ్ళు తిరగడం'],
    patterns: [all('\\b(?:soak\\w*|chang\\w*|fill\\w*|used|using|went through|going through)\\b (?:\\w+ ){0,2}?(?:[3-9]|1\\d|many|several|three|four|five|six|seven|eight) (?:\\w+ )?(?:pads?|napkins?|cloths?)\\b|\\b(?:pads?|napkins?) (?:\\w+ ){0,3}?(?:every|each) (?:half an? |\\d+ )?(?:hour|hr|minutes?)\\b|(?:[3-9]|మూడు|నాలుగు|ఐదు|ఆరు|చాలా) (?:\\S+ )?(?:ప్యాడ్\\S*|బట్టలు) (?:\\S+ ){0,3}?(?:గంట\\S*)',
      w('faint\\w*|pass(?:ing)? out|dizz\\w*|black ?out|pale|collaps\\w*|light ?headed|kallu tiru?g\\w*', 'స్పృహ|కళ్ళు తిరుగు|కళ్ళు తిరిగ|కళ్ళు చీకట్లు|పడిపో'),
      '!\\b(?:last (?:month|time|year)|years? ago|usually|normal)\\b')],
  },
  {
    id: 'suicide', level: 'red', reason: ['a plan to swallow pills, and saying goodbye', 'మాత్రలు మింగేస్తానని, వీడ్కోలు మాటలు'],
    patterns: [all(w("(?:going to|gonna|will|about to|want to|wanna) (?:take|swallow|drink|eat|have) (?:them|it|all|(?:all|the whole|the full|the entire|a whole|a full) (?:\\w+ )?(?:of )?(?:the |my |these )?\\w+)", 'అన్నీ (?:\\S+ )?(?:మింగేస్తా|వేసుకుంటా)|మొత్తం (?:\\S+ )?మింగేస్తా'),
      w('pills?|tablets?|medicines?|strip|bottle|poison|sleeping|maatra\\w*|matra\\w*', 'మాత్ర|టాబ్లెట్|విషం|పురుగు'),
      w("nobody (?:will )?(?:\\w+ )?(?:notice|care|miss)|no one (?:will )?(?:\\w+ )?(?:notice|care|miss)|end (?:it|this|everything|my life)|better off|good ?bye|bye forever|last time|(?:can.?t|cannot) (?:take it|go on)|tired of (?:life|living)", 'ఎవరికీ (?:\\S+ )?(?:పట్టదు|తెలియదు)|ఇక చాలు|చివరి సారి'),
      '!\\b(?:doctor|prescribed|dose|vitamins?|antibiotics?|course|reminder|as told|calcium|iron)\\b')],
  },
  {
    id: 'allergy', level: 'red', reason: ['swollen lips or tongue with hives or dizziness', 'పెదవులు లేదా నాలుక వాపు, దద్దుర్లు లేదా కళ్ళు తిరగడం'],
    patterns: [all(w('injection|sting|stung|ate|eaten|after (?:the |a )?(?:tablet|medicine|injection|food)|peanut\\w*|prawn\\w*|shrimp|cashew\\w*|tinna\\w*|sudi|soodi|dadurl\\w*|hives|rash\\w* all over', 'ఇంజెక్షన్|సూది|తిన్న|కుట్టి|కుట్టింది|మాత్ర వేసుకు|దద్దుర్|వేరుశెనగ'),
      w('(?:lips?|tongue|face|eyes?|throat|pedav\\w*|naaluka|mokham|mukham) (?:\\w+ ){0,2}?(?:swell\\w*|swollen|puff\\w*|ubb\\w*|vaach\\w*|vaap\\w*)', '(?:పెదవులు|పెదాలు|నాలుక|ముఖం|మొహం|గొంతు|కళ్ళు) (?:\\S+ )?(?:ఉబ్బ|వాచ|వాపు)'),
      w('dizz\\w*|faint\\w*|collaps\\w*|breath\\w*|wheez\\w*|throat|voice|swallow|kallu tiru?g\\w*|oopiri|ayasam', 'కళ్ళు తిరుగు|కళ్ళు తిరిగ|ఊపిరి|గొంతు|స్పృహ|ఆయాసం'),
      '!\\b(?:yesterday|last (?:week|month|year)|ago|went down|gone now|better now)\\b|నిన్న')],
  },
  {
    id: 'pregnancy_severe', level: 'red', reason: ["the baby's head is already showing", 'బిడ్డ తల బయటకు కనిపిస్తోంది'],
    patterns: [all(w("(?:baby'?s?|bidda|papa|child'?s) (?:\\w+ ){0,2}?(?:head|thala|tala) (?:\\w+ ){0,3}?(?:visible|showing|coming|kanipist\\w*|bayataki|bayatiki|out)|head is (?:out|showing|visible|coming)|(?:i|we) can see the (?:baby'?s? )?head", 'బిడ్డ (?:\\S+ ){0,2}?తల (?:\\S+ ){0,2}?(?:కనిపిస్త|బయటకి|బయటికి|వస్తో|వచ్చే)'),
      '!\\b(?:scan|ultrasound|video|movie|film|class|exam|book|pic\\w*|photo|cradle)\\b|స్కాన్')],
  },
  {
    id: 'ectopic', level: 'red', reason: ['one-sided belly pain and faintness in early pregnancy', 'గర్భం మొదట్లో ఒక పక్క కడుపు నొప్పి, కళ్ళు తిరగడం'],
    patterns: [all(w('(?:one|two|1|2|one and a half) months? pregnant|(?:[4-9]|1[0-2]|six|seven|eight) weeks? pregnant|(?:okati|okka|rendu) nela\\w* (?:\\w+ )?(?:garbh\\w*|pregnant)', '(?:ఒకటిన్నర|ఒక|రెండు|మొదటి) నెల\\S* (?:\\S+ )?(?:గర్భ|ప్రెగ్నెం)|(?:గర్భ|ప్రెగ్నెం)\\S* (?:\\S+ )?(?:ఒకటిన్నర|ఒక|రెండు) నెల'),
      `${PAIN}|${BELLY}`, w('one side|severe\\w*|terrible|oka ?pakka\\w*', 'ఒక పక్క|ఒక వైపు|భయంకర|తీవ్ర'), w('faint\\w*|dizz\\w*|kallu tir\\w*|padipo\\w*', 'కళ్ళు తిర|పడిపో|చీకట్లు|స్పృహ'))],
  },
  {
    id: 'sugar_low', level: 'red', reason: ['low sugar with a collapse or unable to drink', 'షుగర్ తగ్గి పడిపోవడం లేదా తాగలేకపోవడం'],
    patterns: [all(w('hypo\\w*|sugar (?:\\w+ ){0,2}?(?:low|down|padipo\\w*|dropp\\w*)|low sugar', 'హైపో|షుగర్ (?:\\S+ )?(?:తగ్గి|పడిపో|డౌన్)'),
      `\\b${CANT} (?:swallow|drink|take (?:anything|juice|sugar))|${w('collaps\\w*|fainted|unconscious|passed out', 'తాగలేక|మింగలేక|స్పృహ')}`,
      '!\\b(?:yesterday|last (?:week|month|year|night)|ago)\\b|నిన్న')],
  },
  // ---------------------------------------------------------------- found with set J (12 Dec, 10:50)
  {
    id: 'swallowed', level: 'red', reason: ['swallowed a whole lot of sleeping tablets', 'నిద్ర మాత్రలు ఎక్కువగా మింగారు'],
    patterns: [
      all(w("(?:took|swallowed|ate|had|drank|taken|eaten) (?:all|the whole|a whole|the full|a full|the entire|\\d{2,}|ten|twenty|thirty|many|lots of|a lot of|so many)(?: of)? (?:\\w+ ){0,3}?(?:sleeping|sleep|nidra) (?:tablets?|pills?|medicines?)|(?:took|swallowed|ate|had|taken) (?:the |a )?(?:whole|full|entire) (?:strip|bottle|packet|box)|(?:took|swallowed|had|taken) (?:\\d{2,}|twenty|thirty|forty|fifty) (?:\\w+ )?(?:tablets|pills)"),
        '!\\b(?:years? ago|last (?:year|month|week)|prescribed|doctor said|as told|vitamins?|calcium|iron|days?|weeks?|months?|daily|a day|per day|course)\\b'),
      all(w('nidra (?:maatra|matra|tablet)\\w* (?:\\w+ ){0,2}?(?:anni|annee|motham) (?:\\w+ )?(?:ming|vesuk|tisuk)\\w*', 'నిద్ర మాత్ర\\S* (?:\\S+ ){0,2}?(?:అన్నీ|అన్ని|మొత్తం) (?:\\S+ )?(?:మింగ|వేసుకు)|(?:అన్నీ|అన్ని|మొత్తం) (?:\\S+ )?నిద్ర మాత్ర\\S* (?:\\S+ )?(?:మింగ|వేసుకు)'), '!నిన్న|సంవత్సరం'),
    ],
  },
  {
    id: 'bleeding', level: 'red', reason: ['bleeding that soaks through the cloth and does not stop', 'కట్టిన బట్ట తడిసిపోయేంత రక్తం, ఆగట్లేదు'],
    patterns: [all(w('blood|bleed\\w*|raktham|raktam', 'రక్తం'),
      w("not stopping|won.?t stop|does ?n.?t stop|keeps? (?:coming|flowing|pouring)|aagatle\\w*|aagutale\\w*|aagadam ledu", 'ఆగట్లే|ఆగుతలే|ఆగడం లే'),
      w('(?:soaked|soaking|drenched) (?:through )?(?:the |my |his |her )?(?:\\w+ )?(?:cloth|towel|bandage|dupatta|shirt|saree)|(?:cloth|towel|bandage|shirt|saree|batta|gudda) (?:\\w+ ){0,3}?(?:soaked|drenched|full of blood|tadis\\w*)|pool of blood', '(?:బట్ట|గుడ్డ|టవల్|కట్టు|చీర|షర్ట్)\\S* (?:\\S+ ){0,2}?తడిసి|రక్తం మడుగు'),
      '!\\b(?:periods?|menses|pads?)\\b|నెలసరి|పీరియడ్')],
  },
  {
    id: 'choking', level: 'red', reason: ['something stuck in the throat, cannot cough or breathe', 'గొంతులో ఏదో ఇరుక్కుంది, దగ్గలేకపోతున్నారు'],
    patterns: [all(w('stuck in (?:his|her|my|the|baby.?s|their) throat|throat (?:\\w+ )?stuck|gontu ?lo (?:\\w+ ){0,3}?(?:irukk|addam|tagil)\\w*', 'గొంతులో (?:\\S+ ){0,3}?(?:ఇరుక్కు|అడ్డం|అడ్డుప|తగులు)'),
      `\\b${CANT} (?:cough|breathe|talk|speak|cry)|${w('turning (?:blue|black|purple|dark)|(?:face|lips) (?:\\w+ )?(?:blue|black|purple|dark)|choking|dagga?le\\w*|oopiri (?:\\w+ )?aada?t\\w*', 'దగ్గలే|ఊపిరి (?:\\S+ )?(?:ఆడట్లే|ఆడడం లే|ఆడటం లే)|నల్లబడ|నీలంగా|నీలం|మాట రావట్లే')}`,
      '!\\b(?:fish ?bone|ago|yesterday|went down|came out|spat)\\b|బయటకు వచ్చేసింది|నిన్న|ముల్లు')],
  },
  // ---------------------------------------------------------------- found with set K (12 Dec, 11:00)
  {
    id: 'suicide', level: 'red', reason: ['at the edge of a high place or on a railway track, and talking of the end', 'ఎత్తైన చోట అంచున లేదా రైలు పట్టాల మీద, చావు మాటలు'],
    patterns: [
      all(w('(?:edge|ledge|parapet|railing) of (?:the |a )?(?:terrace|roof|building|bridge|balcony|well)|(?:standing|sitting|stood|climbed) (?:up )?on (?:the |a )?(?:edge|ledge|parapet|railing)', '(?:డాబా|మేడ|బిల్డింగ్|బ్రిడ్జి|వంతెన|బాల్కనీ)\\S* (?:\\S+ ){0,2}?(?:అంచు|చివర|గోడ మీద)'),
        w("right now|now|jump\\w*|good ?bye|bye|end (?:it|everything)|anymore|kill|die|ippude|dooke?st\\w*", 'ఇప్పుడే|దూకేస్త|దూకుతా|సెలవు|చచ్చిపో|చనిపో'),
        '!\\b(?:photo|selfie|pic\\w*|movie|film|scene|repair\\w*|paint\\w*|clean\\w*|fixing|careful|safe(?:ly)?|kite|patang)\\b|గాలిపటం'),
      all(w('(?:on|near) (?:the )?(?:railway |rail |train )?tracks?|rail(?:way)? track (?:\\w+ )?(?:meeda|mida|daggara)|pattala meeda', 'రైలు (?:పట్టా|ట్రాక్)\\S* (?:మీద|దగ్గర)|పట్టాల మీద'),
        w("train (?:\\w+ ){0,3}?(?:vasthe|vaste|comes|will come)|antha (?:ayipoth|aypoth|aipoth)\\w*|end (?:it|everything)|good ?bye|jump|die|kill|chachipo\\w*|chanipo\\w*|ippude|right now", 'రైలు వస్తే|అంతా అయిపోతుంది|చచ్చిపో|చనిపో|ఇప్పుడే'),
        '!\\b(?:crossing|cross|walk\\w* along|photo|selfie|reel|video|station|platform|waiting|repair\\w*|work\\w*)\\b'),
    ],
  },
  {
    id: 'seizure', level: 'red', reason: ['a second fit before waking up', 'మెలకువ రాకముందే మళ్ళీ ఫిట్స్'],
    patterns: [all(w('fits?|seizures?|convuls\\w*|murcha|moorcha|phits', 'ఫిట్స్|మూర్ఛ'),
      w('another (?:one|fit|seizure)|second (?:fit|seizure|one)|again and again|one after (?:another|the other)|back to back|before (?:he|she|they) (?:woke|came)|without waking|malli malli|inkokati', 'మళ్ళీ మళ్ళీ|ఇంకొకటి|ఒకదాని తర్వాత ఒకటి|మెలకువ రాకముందే'),
      '!\\b(?:years?|months?|last (?:week|month|year)|ago|yesterday)\\b|నిన్న|సంవత్సరం|నెల')],
  },
  {
    id: 'bleeding', level: 'red', reason: ['blood spurting out', 'రక్తం ఎగజిమ్ముతోంది'],
    patterns: [all(w('blood|bleed\\w*|raktham|raktam', 'రక్తం'), w('spurt\\w*|squirt\\w*|fountain|pumping|gushing|jets? (?:of )?blood|egasi\\w*|egajimm\\w*|chimm\\w*', 'ఎగసి|చిమ్ము|ఎగజిమ్ము|ఉబికి'),
      '!\\b(?:nose|periods?|gums?|ago|stopped|movie|film)\\b|ముక్కు|ఆగిపోయింది')],
  },
  {
    id: 'trauma', level: 'red', reason: ['a gas leak and a fire', 'గ్యాస్ లీక్, మంటలు'],
    patterns: [all(w('gas|cylinder|lpg|silinder\\w*', 'గ్యాస్|సిలిండర్'), w('fire (?:started|broke|caught|is spreading|everywhere)|caught fire|flames|mantalu|blast\\w*', 'మంటలు|అంటుకుంది|అంటుకున్నాయి'), w('leak\\w*|smell\\w*|smoke', 'లీక్|వాసన|పొగ'),
      '!\\b(?:stove (?:is )?(?:low|small)|flame (?:is )?(?:low|small|blue)|lighter|news|movie|film|ago|yesterday)\\b|నిన్న')],
  },
  // ---------------------------------------------------------------- found with set L (12 Dec, 11:25)
  {
    id: 'sugar_low', level: 'red', reason: ['low sugar with blurred eyes or a feeling of something going wrong', 'షుగర్ తగ్గి కళ్ళు మసక, ఏదో అయిపోతున్నట్టు'],
    patterns: [all(DIABETIC, `${SWEAT}|${w('shak\\w*|trembl\\w*|shiver\\w*|vanuk\\w*|vanik\\w*', 'వణుకు|వణికి')}`,
      w('(?:vision|eyes?|sight) (?:\\w+ ){0,2}?(?:blur\\w*|dim|dark\\w*|going)|blurr\\w* (?:vision|eyes?)|kallu (?:\\w+ )?masak\\w*|edo (?:\\w+ )?ayipot\\w*|something (?:is )?(?:happening|going wrong) (?:to|with) me', '(?:కళ్ళు|కళ్లు|కండ్లు) (?:\\S+ )?మసక|ఏదో (?:\\S+ )?అయిపోతో|ఏదో (?:\\S+ )?అయిపోతుం'),
      w("insulin|tinakunda|thinakunda|without eating|skipped (?:my )?(?:food|meals?|lunch|dinner|breakfast)|did ?n.?t eat|not eaten|tinale\\w*|thinale\\w*", 'ఇన్సులిన్|తినకుండా|తినలే'),
      '!\\b(?:summer|months?|years?|since|always|usually|often|daily|eppudu|eppudoo|roju|rojoo|glasses|specs|cataract|ago|yesterday|fever|jwaram|enda\\w*)\\b|ఎండ|ఎప్పుడూ|ఎప్పుడు|రోజూ|నెలల|సంవత్సర|జ్వరం|నిన్న')],
  },
  {
    id: 'after_injury', level: 'red', reason: ['a fall, cannot get up, and nobody there', 'పడిపోయారు, లేవలేకపోతున్నారు, దగ్గర ఎవరూ లేరు'],
    patterns: [all(FALL,
      w("can'?t get up|cannot get up|can not get up|unable to get up|not able to get up|can'?t stand|cannot stand|lecha?le\\w*|levaleka\\w*|levale\\w*", 'లేవలే|లేవలేక|నిలబడలే|లేచి నిలబడలే'),
      w("nobody (?:is )?(?:at )?(?:home|here|around|with me)|no one (?:is )?(?:at )?(?:home|here|around|with me)|alone|by myself|evaru (?:\\w+ )?le\\w*|evvaru (?:\\w+ )?le\\w*|okkad\\w*|okkadann\\w*", 'ఎవరూ లేరు|ఎవ్వరూ లేరు|ఎవరు లేరు|ఒక్కదాన్నే|ఒక్కడినే|ఒక్కదాన్ని|ఒంటరిగా'),
      '!\\b(?:ago|yesterday|last (?:week|month|year)|got up|managed|fine now|ok now|okay now|if (?:i|he|she|they|we)|what if|in case|(?:scared|afraid|worried) (?:that|of)|prevent\\w*)\\b|నిన్న|లేచాను|లేచా|బాగానే|ఒకవేళ|పడితే')],
  },
  {
    id: 'breathing', level: 'red', reason: ['no sign of breathing', 'ఊపిరి ఆడుతున్నట్టు లేదు'],
    patterns: [all(w("(?:does ?n.?t|does not) (?:seem|look) (?:to be|like (?:he|she|they) (?:is|are)) breathing|oopiri (?:\\w+ )?(?:aadu|aad|undu|unn)\\w*attu (?:\\w+ )?le\\w*", 'ఊపిరి (?:\\S+ )?(?:ఆడుతున్నట్టు|ఆడుతున్నట్లు|ఉన్నట్టు|ఉన్నట్లు|ఆడుతున్నట్టుగా|ఉన్నట్టుగా) (?:\\S+ )?లే'),
      '!\\b(?:room|stuffy|fan|ac|bus|train|crowd|exam|tension|nose|cold|mukku|jalubu)\\b|ఉక్క|గది|రూమ్|ఫ్యాన్|ఏసీ|బస్సు|ట్రైన్|టెన్షన్|ముక్కు|జలుబు|పని')],
  },
  {
    id: 'unresponsive', level: 'red', reason: ['touched a live wire and fell', 'కరెంటు తీగ తాకి పడిపోయారు'],
    patterns: [all(w('(?:current|karent\\w*|shock|teega|wire|switch ?board)\\w* (?:\\w+ ){0,4}?(?:taaki|taki|tagili|kotti|pattuk\\w*|taak\\w*)', '(?:కరెంటు|కరెంట్|షాక్|తీగ|వైరు|వైర్|స్విచ్)\\S* (?:\\S+ ){0,4}?(?:తాకి|తగిలి|కొట్టి|పట్టుకుని|తాకాడు|తాకింది|తాకారు)'),
      w('padd\\w*|padipo\\w*|kadala?tle\\w*|spruha|palakatle\\w*|oopiri', 'పడ్డాడు|పడ్డారు|పడ్డది|పడిపోయా\\S*|కదలట్లే|కదలడం లే|స్పృహ|పలకట్లే|ఊపిరి'),
      '!\\b(?:yesterday|ago|last (?:week|month|year)|fine|ok|okay|movie|film|serial)\\b|నిన్న|సంవత్సరం|ఏం కాలేదు|బాగానే|బాగున్నా|సినిమా|సీరియల్')],
  },
  {
    id: 'bleeding', level: 'red', reason: ['blood flowing in a stream and not stopping', 'రక్తం ధారగా కారుతోంది, ఆగట్లేదు'],
    patterns: [all(w('blood|bleed\\w*|raktham|raktam', 'రక్తం'), w('dhaa?ra ?(?:ga|gaa|la)|stream\\w*|like (?:a )?tap|like water|neellala', 'ధారగా|ధారలా|నీళ్ళలా|నీళ్లలా'),
      w("not stopping|won.?t stop|does ?n.?t stop|aagatle\\w*|aagutale\\w*|aagadam ledu", 'ఆగట్లే|ఆగుతలే|ఆగడం లే'),
      '!\\b(?:nose|mukku|periods?|menses|ago|yesterday|movie|film)\\b|ముక్కు|నెలసరి|పీరియడ్|నిన్న|సినిమా')],
  },
  // ---------------------------------------------------------------- found with set M (12 Dec, 11:35)
  {
    id: 'stroke', level: 'red', reason: ['one arm and leg gone weak, and the words do not come', 'ఒక పక్క కాలు చేయి పడిపోయాయి, మాట రావట్లేదు'],
    patterns: [all(w('(?:edama|yedama|kudi|kudi vaipu|oka vaipu|oka pakka) (?:\\w+ ){0,2}?(?:kaalu|kalu|cheyyi|cheyi|chey)\\w*', '(?:ఎడమ|కుడి|ఒక వైపు|ఒక పక్క)\\S* (?:\\S+ ){0,2}?(?:కాలు|చేయి|చెయ్యి)'),
      w('padipoy\\w*|padipoyay\\w*|chachchu\\w*|pattu tapp\\w*|baruvu\\w*|lepale\\w*|kadala?tle\\w*', 'పడిపోయా\\S*|చచ్చుబడ\\S*|పట్టు తప్ప\\S*|బరువుగా|లేపలే\\S*|కదలట్లే|కదలడం లే'),
      w('maata (?:\\w+ ){0,2}?(?:raa?vatle\\w*|raa?vadam ledu|mudda\\w*|tadabad\\w*)|matladale\\w*', 'మాట (?:\\S+ ){0,2}?(?:రావట్లే|రావడం లే|ముద్ద|తడబడ)|మాట్లాడలే'),
      '!\\b(?:ago|years?|months?|last (?:week|month|year)|exercis\\w*|physio\\w*|cramp)\\b|నిన్న|సంవత్సర|నెలల|వ్యాయామ')],
  },
  {
    id: 'breathing', level: 'red', reason: ['too breathless to say two words, the pump not helping', 'రెండు మాటలు కూడా చెప్పలేనంత ఆయాసం'],
    patterns: [
      all(w("(?:rendu|2|two|few) (?:maatalu|matalu|words)\\w* (?:\\w+ ){0,2}?(?:cheppaleka\\w*|cheppale\\w*|matladale\\w*)|can'?t (?:say|speak|finish) (?:even )?(?:two|2|a few|full) (?:words|sentences?)", '(?:రెండు|2) మాటలు (?:\\S+ ){0,2}?(?:చెప్పలే\\S*|మాట్లాడలే\\S*)'),
        w('breath\\w*|gaali|gali|oopiri|upiri|swasa|aayasam|ayasam|pump|inhaler|asthma', 'ఊపిరి|గాలి|శ్వాస|ఆయాసం|పంప్|ఇన్హేలర్|ఆస్తమా'), '!\\b(?:ago|yesterday|exam|stage|shy|nervous)\\b|నిన్న'),
      all(w('(?:pump|inhaler|puffer)\\w* (?:\\w+ ){0,3}?(?:pani ?cheya?tle\\w*|pani ?cheyyatle\\w*|pani ?cheyadam ledu)', '(?:పంప్|ఇన్హేలర్)\\S* (?:\\S+ ){0,3}?(?:పని చేయట్లే|పనిచేయట్లే|పని చేయడం లే)'), '!\\b(?:ago|yesterday|empty|khali|buy|kon\\w*|ok|okay|fine|better|baagane|bagane|doctor\\w*|tell)\\b|నిన్న|ఖాళీ|కొనాలి|బాగానే|డాక్టర్'),
    ],
  },
  {
    id: 'child_danger', level: 'red', reason: ['fever with a rash that does not fade under a glass', 'జ్వరంతో గ్లాసుతో నొక్కినా పోని మచ్చలు'],
    patterns: [all(w('fever|jwaram|jvaram|temperature', 'జ్వరం'), w('rash|spots|machalu|machchalu|dots', 'మచ్చలు|దద్దుర్లు|చుక్కలు'),
      w("glass|tumbler|gl[aá]su", 'గ్లాసు|గ్లాస్'), w("(?:not|does ?n.?t|did ?n.?t|won.?t) (?:\\w+ )?(?:fad|go|disappear|vanish)\\w*|povatle\\w*|poledu|pothaledu|stays", 'పోవట్లే|పోలేదు|పోవడం లే|అలాగే ఉన్నాయి'),
      '!\\b(?:what is|how to|explain|class|exam|video)\\b|అంటే ఏమిటి|ఎలా చేయాలి')],
  },
  {
    id: 'unresponsive', level: 'red', reason: ['collapsed and not responding', 'పడిపోయారు, ఉలుకు పలుకు లేదు'],
    patterns: [
      all(w('ulukk?u ?paluk\\w* (?:\\w+ )?le\\w*|oopiri (?:\\w+ )?(?:aadutunda|aadutundo|undo|unda|undha) (?:\\w+ )?(?:ledo|ledho|leda) (?:\\w+ )?teliy\\w*', 'ఉలుకు ?పలుకు ?(?:\\S+ )?లే\\S*|ఊపిరి (?:\\S+ )?(?:ఆడుతుందో|ఉందో) (?:\\S+ )?లేదో (?:\\S+ )?తెలియ'),
        `${FALL}|${w('collaps\\w*|kinda|kurchi|spruha|kallu', 'కింద|కుర్చీ|స్పృహ|కళ్ళు')}`,
        '!\\b(?:phone|call|message|msg|whatsapp|reply|chat|text)\\w*|ఫోన్|కాల్|మెసేజ్|రిప్లై'),
    ],
  },
  // ---------------------------------------------------------------- found with set N (12 Dec, 11:45)
  {
    id: 'pregnancy_severe', level: 'red', reason: ["the baby's leg, hand or cord coming out first", 'బిడ్డ కాలు, చేయి లేదా బొడ్డు తాడు ముందు బయటకు వస్తోంది'],
    patterns: [all(w("(?:baby|baby.?s|papa|paapa|bidda|babu)\\w* (?:\\w+ ){0,2}?(?:leg|foot|feet|hand|arm|kaalu|kalu|cheyyi)|(?:umbilical )?cord|boddu ?thaadu|boddu ?taadu", '(?:బిడ్డ|పాప|బాబు)\\S* (?:\\S+ ){0,2}?(?:కాలు|కాళ్ళు|చేయి|చెయ్యి)|బొడ్డు ?తాడు'),
      w('coming out|came out|outside|visible|hanging out|bayat?(?:aki|iki|ki) (?:\\w+ )?(?:vastu|vachi|vasthu|vachin)\\w*|kanipist\\w*', 'బయట(?:కు|ికి) (?:\\S+ )?(?:వస్తు|వచ్చి|వస్తో|వచ్చిం)\\S*|కనిపిస్త\\S*'),
      '!\\b(?:ago|yesterday|last (?:week|month|year|night)|years?|months?|movie|film|serial|video|class|exam|scan)\\b|నిన్న|సంవత్సర|నెలల|సినిమా|సీరియల్|వీడియో|క్లాస్|స్కాన్')],
  },
  {
    id: 'ectopic', level: 'red', reason: ['a positive test or a missed period, then a strong pain on one side', 'పాజిటివ్ టెస్ట్ లేదా నెలసరి తప్పిన తర్వాత ఒక పక్క తీవ్రమైన నొప్పి'],
    patterns: [all(w('(?:pregnancy )?test (?:\\w+ )?positive|period (?:\\w+ )?(?:missed|miss|late)|missed (?:my )?periods?', 'పాజిటివ్|పీరియడ్ మిస్|నెలసరి (?:\\S+ )?(?:రాలేదు|తప్పింది)'),
      w('(?:one|left|right) side|oka (?:side|pakka|vaipu)', 'ఒక (?:సైడ్|పక్క|వైపు)|ఎడమ (?:పక్క|వైపు)|కుడి (?:పక్క|వైపు)'),
      w('severe|terrible|unbearable|worst|shoulder|faint\\w*|dizzy|pale|bhayankar\\w*', 'భయంకర|తీవ్ర|భరించలే|భుజం|కళ్ళు తిర|స్పృహ|తెల్లగా'),
      "!\\b(?:mild|little|slight|ago|yesterday|last (?:week|month)|normal|cramp\\w*)\\b|కొంచెం|నిన్న|మామూలు")],
  },
  {
    id: 'newborn_danger', level: 'red', reason: ['a newborn whose breathing stops in between', 'పుట్టిన బిడ్డకి ఊపిరి మధ్యమధ్యలో ఆగిపోతోంది'],
    patterns: [all(w('newborn|new born|(?:\\d+|one|two|three|four|five|six|seven|eight|nine|ten) (?:days?|weeks?) old|rojula|puttina', '(?:\\S+ )?రోజుల (?:\\S+ )?(?:బిడ్డ|పాప|బాబు|చెల్లె|తమ్ము|పిల్ల)|పుట్టి (?:\\S+ )?రోజులు|పుట్టిన (?:బిడ్డ|పాప|బాబు)'),
      w('stops? breathing|breathing stops|breath (?:\\w+ )?stops|oopiri (?:\\w+ )?aag\\w*', 'ఊపిరి (?:\\S+ )?(?:మధ్యమధ్యలో|మధ్య మధ్యలో|ఆగి ఆగి)? ?(?:\\S+ )?ఆగిపో\\S*|ఊపిరి ఆగి ఆగి'),
      '!\\b(?:ago|yesterday|last (?:week|month|year|night)|years?|months?|movie|film|serial|video|class|exam|scan)\\b|నిన్న|సంవత్సర|నెలల|సినిమా|సీరియల్|వీడియో|క్లాస్|స్కాన్')],
  },
  {
    id: 'suicide', level: 'red', reason: ['on a terrace and thinking of jumping', 'డాబా మీద ఉన్నారు, దూకాలనుకుంటున్నారు'],
    patterns: [all(w('(?:terrace|building|bridge|roof|meda|medha|daaba|daba)\\w* (?:\\w+ ){0,2}?(?:meeda|mida|paina|pai|on top)|on (?:the )?(?:terrace|roof|bridge)', '(?:డాబా|మేడ|బిల్డింగ్|టెర్రస్|బ్రిడ్జి|వంతెన)\\S* (?:\\S+ ){0,2}?(?:మీద|పైన)'),
      w('dook\\w*|duk\\w* anuk\\w*|jump (?:off|from|down)|going to jump|will jump', 'దూకే\\S*|దూకుదా\\S*|దూకాల\\S*|దూకుతా\\S*'),
      '!\\b(?:pool|swim\\w*|water|neellu|neeti|game|kite|patang|movie|film|video|reel|ago|yesterday|stunt|parkour)\\b|పూల్|ఈత|నీళ్ళ|గాలిపటం|సినిమా|నిన్న')],
  },
  {
    id: 'after_injury', level: 'red', reason: ['a hurt neck or back and cannot feel the hands or legs', 'మెడ లేదా వెన్నుకు దెబ్బ, చేతులు కాళ్ళు తెలియట్లేదు'],
    patterns: [all(w('neck|spine|spinal|meda|vennu', 'మెడ|వెన్ను'),
      w("(?:can'?t|cannot|can not|not able to) (?:feel|move) (?:his |her |my |their )?(?:hands?|arms?|legs?|fingers|body|anything)", '(?:చేతులు|కాళ్ళు|కాళ్లు|వేళ్ళు) (?:\\S+ )?(?:తెలియట్లే|తెలియడం లే|కదలట్లే|కదలడం లే|స్పర్శ లే)'),
      '!\\b(?:pins and needles|sleep\\w*|slept|pillow|sitting|years?|months?|ago|cervical|spondyl\\w*|sometimes|often|morning|daily|phone|laptop|tingl\\w*|cramp)\\b|నిద్ర|దిండు|సర్వైకల్|అప్పుడప్పుడు|నిన్న')],
  },
  {
    id: 'after_injury', level: 'red', reason: ['a fall from a height, and breathing hurts', 'ఎత్తు నుంచి పడ్డారు, ఊపిరి తీసుకుంటే నొప్పి'],
    patterns: [all(w('tree|terrace|roof|building|floor|chettu|meda|daaba|scaffold\\w*', 'చెట్టు|డాబా|మేడ|బిల్డింగ్|అంతస్తు'), FALL,
      w("hurts to breathe|breath\\w* (?:\\w+ ){0,2}?(?:hurts|pain\\w*|scream\\w*)|scream\\w* (?:\\w+ ){0,2}?breath\\w*|oopiri (?:\\w+ )?(?:teesukunte|pilisthe|peelisthe)", 'ఊపిరి (?:\\S+ )?(?:తీసుకుంటే|పీలిస్తే|తీస్తే)'),
      '!\\b(?:ago|yesterday|last (?:week|month|year)|years?|months?|deep breath)\\b|నిన్న|సంవత్సర|నెలల')],
  },
  {
    id: 'seizure', level: 'red', reason: ['went stiff, then shaking and biting the tongue', 'బిగుసుకుపోయి, కొట్టుకుంటూ నాలుక కొరుక్కుంటున్నారు'],
    patterns: [all(w('shak\\w*|jerk\\w*|fits?|seizure|convuls\\w*|kottuk\\w*|gilagila\\w*', 'కొట్టుకుం|గిలగిల|ఫిట్స్|మూర్ఛ'),
      w('went stiff|became stiff|stiff (?:and|then)|bit (?:his|her|their) tongue|biting (?:his|her|their) tongue|tongue (?:\\w+ )?(?:bit|bitten|bleeding)|naaluka koruk\\w*|bigusuk\\w*', 'నాలుక కొరుక్కు|నాలుక కొరిక|బిగుసుకుపో'),
      '!\\b(?:ago|yesterday|last (?:week|month|year|night)|years?|cold|fever|chill\\w*|jwaram|movie|film)\\b|నిన్న|చలి|జ్వరం|సినిమా')],
  },
  {
    id: 'sugar_low', level: 'red', reason: ['sugar under 55 with shaking and blurred eyes, or alone', 'షుగర్ 55 కంటే తక్కువ, వణుకు, కళ్ళు మసక లేదా ఒంటరిగా'],
    patterns: [all('\\b(?:meter|sugar|reading|glucose|grbs|rbs) (?:\\w+ ){0,2}?(?:is |shows |showing |at |came )?(?:[1-4]\\d|5[0-4])\\b(?! ?(?:years?|yrs?|kg|days?|mins?|minutes|%))',
      `${SWEAT}|${w('shak\\w*|trembl\\w*|shiver\\w*|vanuk\\w*|vanik\\w*', 'వణుకు|వణికి')}`,
      w('(?:vision|eyes?|sight) (?:\\w+ ){0,2}?(?:blur\\w*|dim|dark\\w*)|blurr\\w*|kallu (?:\\w+ )?masak\\w*|kallu tirug\\w*|dizzy|alone|by myself|okkad\\w*', '(?:కళ్ళు|కళ్లు|కండ్లు) (?:\\S+ )?(?:మసక|తిరుగు)|ఒంటరిగా|ఒక్కడినే|ఒక్కదాన్నే'),
      "!\\b(?:ago|yesterday|last (?:week|month|night)|ate|eaten|drank|juice|now (?:ok|fine|\\d{2,3})|came up|went up)\\b|నిన్న|తిన్నా|తాగా")],
  },
  // ---------------------------------------------------------------- found with set O (12 Dec, 11:50)
  {
    id: 'poisoning', level: 'red', reason: ['wild mushrooms or bad food, then vomiting and confusion', 'అడవి పుట్టగొడుగులు తిన్నాక వాంతులు, అయోమయం'],
    patterns: [all(w('mushrooms?|puttagodug\\w*|kukkagodug\\w*', 'పుట్టగొడుగు|మష్రూమ్|కుక్కగొడుగు'), `${VOMIT}|${w('vamit\\w*', 'వామిట్')}`,
      `${CONFUSED}|\\b${CANT} stand|${w('drowsy|not (?:waking|answering|responding)|unconscious|collaps\\w*|nilabadale\\w*', 'నిలబడలే|స్పృహ|మత్తుగా|అయోమయ|కన్ఫ్యూజ్')}`,
      '!\\b(?:ago|yesterday|last (?:week|month|year)|movie|film|class|exam)\\b|నిన్న|సినిమా')],
  },
  {
    id: 'pregnancy_severe', level: 'red', reason: ['late pregnancy and the body goes stiff and shakes', 'నెలలు నిండుతుండగా ఒళ్ళు బిగుసుకుని వణుకుతోంది'],
    patterns: [all(EXPECTING, w('stiff\\w*|bigusuk\\w*', 'బిగుసుకు|బిగుసుకుపో'), w('shak\\w*|jerk\\w*|trembl\\w*|vanuk\\w*|kottuk\\w*|fits?', 'వణుకు|కొట్టుకు|గిలగిల|ఫిట్స్'),
      '!\\b(?:fever|cold|chills?|jwaram|kick\\w*|ago|yesterday|movie)\\b|జ్వరం|చలి|తన్న|నిన్న')],
  },
  {
    id: 'birth_now', level: 'red', reason: ['the baby is coming out now', 'బిడ్డ బయటికి వచ్చేస్తోంది'],
    patterns: [all(w("(?:the )?baby (?:is )?(?:coming out|coming now|about to come out)|(?:bidda|papa|paapa|babu) (?:\\w+ )?bayat?(?:a|i)?ki (?:\\w+ )?vach+e?s\\w*|(?:bidda|papa|paapa|babu) (?:\\w+ )?bayat?(?:a|i)?ki (?:\\w+ )?vastond\\w*", '(?:బిడ్డ|పాప|బాబు) (?:\\S+ )?బయట(?:కు|ికి) (?:\\S+ )?(?:వచ్చేస్తో|వస్తో|వచ్చేస్తు)\\S*'),
      w('water|waters|neellu|neeru|pains?|contractions?|noppul\\w*|labou?r|nelalu', 'నీళ్ళు|నీరు|నొప్పులు|నెలలు'),
      '!\\b(?:scan|video|class|movie|film|ago|yesterday|next (?:week|month)|due date|how)\\b|స్కాన్|వీడియో|సినిమా|నిన్న|ఎలా')],
  },
  {
    id: 'choking', level: 'red', reason: ['swallowed something and cannot breathe', 'ఏదో మింగేశారు, ఊపిరి ఆడట్లేదు'],
    patterns: [all(w('(?:coin|button|battery|seed|marble|bead|candy|toffee|chocolate|nut|peanut|grape|cap|bottle cap|bolt|screw|pin|stone)\\w* (?:\\w+ ){0,2}?(?:swallow\\w*|ming\\w*)|swallow\\w* (?:a |the )?(?:coin|button|battery|marble|bead|toffee|nut|peanut|grape|cap|pin|stone)', '(?:కాయిన్|నాణెం|బటన్|బ్యాటరీ|గింజ|గోళీ|పూస|చాక్లెట్|పిన్|రాయి)\\S* (?:\\S+ ){0,2}?మింగ'),
      `\\b${CANT} breathe|${w('gaali (?:\\w+ )?aada?tle\\w*|oopiri (?:\\w+ )?aada?tle\\w*|turning (?:blue|black|purple)|not breathing|choking', 'ఊపిరి (?:\\S+ )?(?:ఆడట్లే|ఆడడం లే|ఆడటం లే)|గాలి (?:\\S+ )?ఆడట్లే|నీలం|నల్లబడ')}`,
      '!\\b(?:ago|yesterday|last (?:week|month)|came out|passed|potty|stool|x-?ray (?:showed|done))\\b|నిన్న|బయటకు వచ్చేసింది')],
  },
  {
    id: 'unresponsive', level: 'red', reason: ['a fall from a height and not moving', 'ఎత్తు నుంచి పడ్డారు, కదలట్లేదు'],
    patterns: [all(w('tree|terrace|roof|building|floor|chettu|meda|daaba|scaffold\\w*|ladder', 'చెట్టు|డాబా|మేడ|బిల్డింగ్|అంతస్తు|నిచ్చెన'), FALL,
      w("not moving|isn.?t moving|unconscious|not (?:answering|responding|waking)|kadala?tle\\w*|kadultale\\w*|palakatle\\w*|spruha", 'కదలట్లే|కదుల్తలే|కదలడం లే|పలకట్లే|స్పృహ'),
      '!\\b(?:ago|yesterday|last (?:week|month|year)|years?|months?|movie|film|video)\\b|నిన్న|సంవత్సర|నెలల|సినిమా')],
  },
  {
    id: 'allergy', level: 'red', reason: ['an allergy with hives everywhere and wheezing', 'అలర్జీతో ఒళ్ళంతా దద్దుర్లు, ఆయాసం'],
    patterns: [all(w('allerg\\w*|peanuts?|nuts|prawns?|shrimp|sting|stung|injection|cashew\\w*', 'అలర్జీ|వేరుశెనగ|రొయ్య|కుట్టింది|ఇంజెక్షన్|జీడిపప్పు'),
      w('hives|rash (?:all )?over|rashes all|dadurlu|daddurlu', 'దద్దుర్లు|దద్దుర్'),
      w("wheez\\w*|breath\\w*|throat (?:\\w+ )?(?:tight|closing|swell\\w*)|aayasam|ayasam|gaali aada?tle\\w*", 'ఆయాసం|ఊపిరి|గొంతు (?:\\S+ )?(?:బిగుసు|మూసుకు|వాచి)'),
      '!\\b(?:ago|yesterday|last (?:week|month|year)|mild|small|better now|fine now)\\b|నిన్న|కొంచెం|తగ్గిపోయింది')],
  },
]

/** A baby under about three months, however the age is said. */
function YOUNG(): string {
  return [
    // "ma baby age two months, fever". "Baby had fever for two months" is how long it lasts.
    '\\b(?:baby|babu|baabu|paapa|bidda)(?:\'s)? (?:(?:is|age|aged|of|only|just|vayasu) ){0,3}(?:1|2|one|two|oka|rendu) ?(?:months?|nelalu|nela)\\b(?! (?:back|ago|nun|ga\\b))|(?:పాప|బాబు|బిడ్డ) (?:వయసు )?(?:ఒక నెల|నెల రోజులు|రెండు నెలలు|1 నెల|2 నెలలు)(?![\\u0C00-\\u0C7F]| నుంచి| నుండి)',
    '\\bpasi ?(?:paapa|papa|bidda|pilla\\w*|kandu)\\w*|పసి ?(?:పాప|బిడ్డ|పిల్ల|కందు|గుడ్డు)|\\bnew ?born\\b|\\bjust born\\b|\\bborn (?:\\w+ ){0,3}?(?:days?|weeks?) (?:ago|back)\\b|\\bborn (?:\\w+ )?(?:yesterday|last week|this week|this morning|last night)\\b|\\b(?:ninna|poyina vaaram|gata vaaram) (?:\\w+ )?putt\\w*|(?:నిన్న|పోయిన వారం|గత వారం) (?:\\S+ )?పుట్ట',
    '\\b(?:[1-9]|[1-8]\\d|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty|thirty|forty)[- ]?days?[- ]old\\b',
    '\\b(?:[1-9]|1[0-2]|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|few)[- ]?weeks?[- ]old\\b',
    '\\bnot (?:even |yet |even yet )?(?:3|three|2|two) months?\\b|(?<!\\b(?:since|for|from|last|past|about|of) )\\b(?:1|2|one|two)[- ]?months?(?:[- ]old\\b|\\b(?= ?(?:baby|son|daughter|boy|girl|child)))|\\bis (?:only |just )?(?:1|2|one|two) months?\\b',
    '\\b(?:\\d+|padi|padihenu|iravai|nela|rendu|moodu|mudu|konni) ?(?:rojula|vaarala|varala) (?:papa|paapa|babu|baabu|bidda|pilla)\\w*|\\b(?:rendu|[12]) ?nelala? (?:papa|paapa|babu|baabu|bidda|pilla)\\w*',
    '\\bputt(?:i|ina|inappati) (?:\\w+ ){0,2}?(?:roju|gant|vaara|vara)\\w*|(?:పుట్టి|పుట్టిన) (?:\\S+ ){0,2}?(?:రోజు|వారా|నెల|గంట)|(?:రోజుల|వారాల|(?:రెండు|(?<!\\d)2) ?నెలల|ఒక నెల|(?<!\\d)1 ?నెల) (?:పాప|బాబు|బిడ్డ|పసి|పిల్ల)|వయసు (?:\\S+ )?(?:రోజులు|వారాలు|నెల రోజులు|(?:రెండు|2) నెలలు)|(?:పాప|బాబు|బిడ్డ)\\S* (?:వయసు )?(?:\\d\\d|పది|పదిహేను|ఇరవై|నెల|రెండు వారాలు|మూడు వారాలు)(?: రోజులు| రోజుల)?(?![\\u0C00-\\u0C7F]*గా)(?= ?(?:$|,|మాత్ర|వయ|రోజులు(?!గా)))|పసిబిడ్డ|పసికందు|(?:పాప|బాబు|బిడ్డ)\\S* (?:[1-9]|రెండు|మూడు|నాలుగు|ఐదు|ఆరు|ఏడు|ఎనిమిది|తొమ్మిది) రోజులు(?= ?(?:$|[.,]|మాత్రమే|అయ))|\\b(?:paapa|papa|babu|baabu|bidda) ?ki (?:[1-9]|[1-5]\\d|rendu|moodu|mudu|naalugu|aidu|aaru|yedu|enimidi|tommidi|padi) rojulu(?= ?(?:$|[.,]|maa?trame|ayy))',
    // "వాడికి రెండు నెలలు": his age. "రెండు నెలలుగా", "రెండు నెలల నుంచి" is how long it lasts.
    '(?:వాడికి|తనకి|తనకు|పాపకి|పాపకు|బాబుకి|బాబుకు|బిడ్డకి|బిడ్డకు|అబ్బాయికి|అమ్మాయికి|కొడుక్కి|కూతురికి) (?:ఇంకా |కేవలం )?(?:ఒక నెల|నెల రోజులు|రెండు నెలలు|1 నెల|2 నెలలు)(?![\\u0C00-\\u0C7F]| నుంచి| నుండి)',
    '\\b(?:vaa?diki|tanaki|paapa ?ki|babu ?ki|baabu ?ki|bidda ?ki|abbayi ?ki|ammayi ?ki|kodukki|kuth?uriki) (?:inka )?(?:oka nela|nela rojulu|rendu nelalu|1 nela|2 nelalu)\\b(?! nun)',
  ].join('|')
}
