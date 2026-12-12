// The same health text for somebody who cannot be pregnant, and for somebody who may not drink much (person.ts decides for whom).
// The two tables hold exact pieces of data/*.json, signs.ts and numbers.ts; person.test.ts checks that each piece is still there.
import type { Topic } from './topic'

type Swap = [from: string, to: string]
/** What is said to somebody who may be pregnant or have periods, and the same without it. Shingles keeps "away from pregnant women": that protects others. */
export const PREGNANCY: Swap[] = [
  [', but ask your doctor first if you are pregnant', ''], ['if you are pregnant or take regular', 'if you take regular'], ['if you are pregnant or on regular', 'if you are on regular'],
  ['; ask your doctor first if you are pregnant or breastfeeding', ''], ['; ask your doctor first if you are pregnant', ''], [', and ask your doctor first if you are pregnant', ''],
  [' If you are pregnant, see your doctor first.', ''], ['over 60, pregnant, or have', 'over 60, or have'], [', and in pregnancy, and after', ', and after'],
  [', or sooner if you are pregnant', ''], ['bleeding, severe stomach pain with fever, or if you are pregnant', 'bleeding, or severe stomach pain with fever'],
  [', blood in vomit or stool, or strong pain in pregnancy or when your period is late', ', or blood in vomit or stool'], ['travel sickness, migraine or early pregnancy', 'travel sickness or migraine'],
  ['if you are a man, pregnant or diabetic', 'if you are a man or diabetic'], ['extra salt, pregnancy, or', 'extra salt, or'],
  [' In pregnancy, sudden face and hand swelling with headache needs a hospital at once.', ''], [', or at 140 over 90 in pregnancy', ''], ['for 160 over 110 in pregnancy, or if a high', 'if a high'],
  ['standing up too fast, pregnancy and some', 'standing up too fast and some'], [', or early if you are pregnant', ''], ['heavy periods, pregnancy or worms', 'heavy periods or worms'],
  ['if you are pregnant or pass black', 'if you pass black'], ['hormone changes such as pregnancy', 'hormone changes'], ['safe for children and in pregnancy', 'safe for children'],
  ['BP or heart disease, or are pregnant', 'BP or heart disease'], ['period are pregnancy, stress', 'period are stress'],
  [' If you have had sex and your period is a week late, do a home pregnancy test.', ''], [', feel faint, or are bleeding and could be pregnant,', ' or feel faint,'],
  ['middle of the month, before periods and in pregnancy', 'middle of the month and before periods'], ['do a pregnancy test and see a doctor', 'see a doctor'],
  ['a fall, long sitting or riding, or pregnancy and childbirth,', 'a fall or long sitting or riding,'], [' In pregnancy, sudden swelling with headache or blurred sight needs a hospital at once.', ''],
  ['if you are pregnant, keep vomiting, or pass', 'if you keep vomiting or pass'], [' In pregnancy hepatitis E is very dangerous.', ''], ['If you are pregnant, confused', 'If you are confused'],
  ['child under two or in pregnancy', 'child under two'], ['With fever, vomiting or a possible pregnancy', 'With fever or vomiting'], [', belly pain or trouble getting pregnant', ' or belly pain'],
  ['If severe, or you may be pregnant, go', 'If severe, go'], ['If you are pregnant or have fever', 'If you have fever'], ['A newborn, pregnancy, weak', 'A newborn, weak'],
  ['turns weak, or in pregnancy or weak immunity', 'turns weak, or with weak immunity'], ['small children and pregnancy', 'small children'], ['swollen and painful, or you are pregnant, go', 'swollen and painful, go'],

  [', కానీ మీరు గర్భవతి అయితే ముందు మీ డాక్టర్‌ని అడగండి', ''], [' మీరు గర్భవతి అయితే ముందు మీ డాక్టర్‌కి చూపించుకోండి.', ''], [', లేదా మీరు గర్భవతి అయినా వెంటనే', ' వెంటనే'],
  ['మీరు గర్భవతి అయినా, మలం నల్లగా వస్తున్నా', 'మలం నల్లగా వస్తుంటే'], ['మీరు గర్భవతి అయినా, ', ''], ['గర్భవతి అయినా, రోజూ వేరే మందులు వాడుతున్నా', 'రోజూ వేరే మందులు వాడుతుంటే'],
  ['గర్భవతి అయినా, ', ''], [', గర్భిణుల్లో ఇది', ' ఇది'], [', మీరు గర్భవతి అయితే ఇంకా ముందే చూపించుకోండి', ''],
  [', గర్భంతో ఉన్నప్పుడు లేదా పీరియడ్ ఆలస్యమైనప్పుడు నొప్పి ఎక్కువగా ఉన్నా', ''], ['మైగ్రేన్ లేదా గర్భం మొదటి నెలలు', 'మైగ్రేన్'], ['; గర్భవతి అయితే ముందు డాక్టరును అడగండి', ''],
  [', గర్భవతి అయితే ముందు డాక్టరును అడగండి', ''], ['గర్భం, కొన్ని', 'కొన్ని'], [' గర్భంతో ఉన్నప్పుడు ముఖం, చేతులు ఒక్కసారిగా వాచి తలనొప్పి కూడా ఉంటే వెంటనే ఆసుపత్రికి వెళ్ళండి.', ''],
  [', గర్భంతో ఉన్నప్పుడు 140 బై 90 దాటినా', ''], ['గర్భంతో ఉన్నప్పుడు 160 బై 110 ఉన్నా, లేదా ', ''], [', గర్భవతి అయితే మొదట్లోనే కలవండి', ''], ['గర్భం, కడుపులో', 'కడుపులో'],
  ['గర్భం లాంటి సమయాల్లో హార్మోన్ల', 'హార్మోన్ల'], ['పిల్లలకు, గర్భిణులకు కూడా', 'పిల్లలకు కూడా'], ['ఉన్నవారు, గర్భిణులు మొదలు', 'ఉన్నవారు మొదలు'], ['గర్భం రావడం, ఒత్తిడి', 'ఒత్తిడి'],
  [' మీరు లైంగికంగా కలిసి ఉండి, నెలసరి వారం రోజులు ఆలస్యమైతే, ఇంట్లోనే ప్రెగ్నెన్సీ టెస్ట్ చేసుకోండి.', ''], [', గర్భం ఉండే అవకాశం ఉండి రక్తస్రావం అవుతున్నా', ''],
  [', గర్భంతో ఉన్నప్పుడు ఇది', ' ఇది'], ['; గర్భంతో ఉంటే ముందు మీ డాక్టరును అడగండి', ''], ['ప్రెగ్నెన్సీ టెస్ట్ చేసుకుని డాక్టరును', 'డాక్టరును'],
  ['; కానీ మీరు గర్భంతో ఉన్నా, బిడ్డకు పాలిస్తున్నా ముందు మీ డాక్టరును అడగండి', ''], ['నడపడం, గర్భం లేదా కాన్పు వల్ల', 'నడపడం వల్ల'],
  [' గర్భంతో ఉన్నప్పుడు ఒక్కసారిగా వాపు వచ్చి తలనొప్పి లేదా చూపు మసక ఉంటే వెంటనే ఆసుపత్రికి వెళ్ళండి.', ''], [' గర్భంతో ఉన్నప్పుడు హెపటైటిస్ ఇ చాలా ప్రమాదం.', ''],
  ['పిల్లలకు, గర్భవతులకు ముందు', 'పిల్లలకు ముందు'], ['వాంతులు ఉన్నా, గర్భం ఉండొచ్చని అనిపించినా', 'వాంతులు ఉంటే'], ['తీవ్రంగా ఉన్నా, గర్భం ఉండొచ్చని అనిపించినా', 'తీవ్రంగా ఉంటే'],
  ['గర్భంతో ఉన్నా, జ్వరం ఉన్నా', 'జ్వరం ఉంటే'], ['బిడ్డకు, గర్భిణికి, ', 'బిడ్డకు, '], ['చిన్న పిల్లలకు, గర్భిణులకు, ', 'చిన్న పిల్లలకు, '], [', మీరు గర్భంతో ఉన్నా, ఇప్పుడే', ' ఇప్పుడే'],
  // and the periods, in the answers that are not about them
  ['strong sun, strong smells, and periods.', 'strong sun and strong smells.'],
  ['ఘాటైన వాసనలు, నెలసరి సమయం దీన్ని', 'ఘాటైన వాసనలు దీన్ని'],
  ['weight loss, breathlessness, heavy periods, or great thirst', 'weight loss, breathlessness or great thirst'],
  ['ఆయాసం, నెలసరిలో ఎక్కువ రక్తస్రావం లేదా', 'ఆయాసం లేదా'],
  ['constipation, an infection from outside food, and period cramps', 'constipation, and an infection from outside food'],
  ['ఇన్ఫెక్షన్, నెలసరి నొప్పి దీనికి', 'ఇన్ఫెక్షన్ దీనికి'],
  ['gain weight, lose hair or have irregular periods', 'gain weight or lose hair'],
  ['జుట్టు రాలడం, నెలసరి సరిగ్గా రాకపోవడం ఉంటాయి', 'జుట్టు రాలడం ఉంటాయి'],
  ['and heavy periods or worms add to it', 'and worms can add to it'],
  ['నెలసరిలో ఎక్కువ రక్తం పోవడం, కడుపులో నులిపురుగులు', 'కడుపులో నులిపురుగులు'],
  ['leave scars, do not improve in two months, or come with irregular periods', 'leave scars, or do not improve in two months'],
  ['రెండు నెలల్లో తగ్గకపోతే, లేదా నెలసరి క్రమం తప్పుతుంటే', 'లేదా రెండు నెలల్లో తగ్గకపోతే'],
  ['comes with tiredness, swelling or irregular periods, and', 'comes with tiredness or swelling, and'],
  ['అలసట, వాపులు, నెలసరి క్రమం తప్పడం ఉంటే', 'అలసట, వాపులు ఉంటే'],
  ['stress, menopause, thyroid trouble', 'stress, thyroid trouble'],
  ['ఒత్తిడి, మెనోపాజ్, థైరాయిడ్', 'ఒత్తిడి, థైరాయిడ్'],
  ['Fever, sun, stress or periods can', 'Fever, sun or stress can'],
  ['ఒత్తిడి, నెలసరి వల్ల', 'ఒత్తిడి వల్ల'],
]

const ONLY = 'only the amount your doctor gave you', ASK_TODAY = 'and call your doctor today about how much you may drink'
const TE_ONLY = 'నీళ్ళు మీ డాక్టర్ చెప్పినంతే తాగండి', TE_ASK = 'ఎంత తాగవచ్చో ఈరోజే మీ డాక్టర్‌కి ఫోన్ చేసి అడగండి'
/** "Drink plenty" is wrong when the kidneys or the heart cannot get rid of the water (and coconut water is full of potassium). */
export const WATER: Swap[] = [
  [' Pale yellow urine shows you are drinking enough.', ''], [' మూత్రం లేత పసుపు రంగులో ఉంటే నీళ్ళు సరిపడా తాగుతున్నట్టే.', ''], ['Rest, and sip ORS often, also after every loose motion', 'Rest, take small sips of ORS after every loose motion, and call your doctor today about how much you may drink'], ['drink warm fluids, take steam', 'drink warm fluids, but only the amount your doctor gave you, take steam'], ['Drink warm fluids, breathe', 'Drink warm fluids, but only the amount your doctor gave you, breathe'], ['drink water or ORS, eat light food and rest', 'drink only the amount your doctor gave you, eat light food and rest'],
  ['drink plenty of water, coconut water, buttermilk, or ORS', `drink ${ONLY}`], ['drink plenty of warm fluids such as soup or rasam', `drink ${ONLY}`], ['drink plenty of water, ORS, and coconut water', `drink ${ONLY}`],
  ['drink plenty of boiled water and ORS', `drink ${ONLY}`], ['drink plenty of boiled water and buttermilk', `drink ${ONLY}`], ['Drink plenty of water, coconut water or barley water, so that the urine turns pale', `Drink ${ONLY}`],
  ['drink plenty of water', `drink ${ONLY}`], ['Drink plenty of water', `Drink ${ONLY}`], ['drink plenty and', `drink ${ONLY}, and`],
  ['Drink enough water through the day, have buttermilk or coconut water after sweating,', `Drink ${ONLY},`], ['Drink enough water to keep urine pale, add lemon water,', `Drink ${ONLY},`],
  ['drink enough water', `drink ${ONLY}`], ['Drink enough water', `Drink ${ONLY}`], ['Rest and drink enough.', `Rest, and drink ${ONLY}.`], ['Drink eight to ten glasses of water daily', `Drink ${ONLY}`],
  ['Drink water, ORS, or lemon water with a little salt and sugar', `Drink ${ONLY}`], ['Drink water, ORS, or buttermilk with a little salt', `Drink ${ONLY}`], ['Drink water often', `Drink ${ONLY}`],
  ['drink water often', `drink ${ONLY}`], ['sip water often', `drink ${ONLY}`], ['keep drinking water', `drink ${ONLY}`], ['sip water or ORS', 'take small sips of water'],
  ['Sip ORS after every motion, and drink coconut water, buttermilk or kanji', `Take small sips of ORS, ${ASK_TODAY}`],
  ['Take small sips of ORS, water, coconut water or lemon water with salt and sugar every few minutes', `Take small sips of ORS or water, ${ASK_TODAY}`],
  ['Sip ORS, lemon water with salt, buttermilk, coconut water or kanji', `Take small sips of water, ${ASK_TODAY}`],
  ['Isabgol with plenty of water, taken as the pack says, is gentle', 'Isabgol needs a lot of water, so ask your doctor before you take it'],
  ['Most adults need eight to ten glasses of water a day, more in heat or heavy work.', `With your health condition, drink ${ONLY}, and not more.`],

  ['పెద్దవారికి రోజుకు ఎనిమిది నుంచి పది గ్లాసుల నీళ్ళు కావాలి, ఎండలో లేదా కష్టమైన పని చేసినప్పుడు ఇంకా ఎక్కువ కావాలి.', 'మీ ఆరోగ్య సమస్య వల్ల నీళ్ళు మీ డాక్టర్ చెప్పినంతే తాగండి, అంతకంటే ఎక్కువ వద్దు.'],
  ['ఇసబ్గోల్ ప్యాక్ మీద రాసినట్టు, నీళ్ళు బాగా తాగుతూ వాడితే సున్నితంగా పనిచేస్తుంది', 'ఇసబ్గోల్‌కి నీళ్ళు ఎక్కువ కావాలి, కాబట్టి వాడే ముందు మీ డాక్టర్‌ని అడగండి'],
  ['నీళ్ళు, కొబ్బరి నీళ్ళు, మజ్జిగ లేదా ఓఆర్ఎస్ ఎక్కువగా తాగండి', TE_ONLY], ['సూప్, రసం లాంటి వేడి ద్రవాలు ఎక్కువగా తాగండి', TE_ONLY], ['నీళ్ళు, ఓఆర్ఎస్, కొబ్బరి నీళ్ళు ఎక్కువగా తాగండి', TE_ONLY],
  ['కాచి చల్లార్చిన నీళ్ళు, ఓఆర్ఎస్ ఎక్కువగా తాగండి', TE_ONLY], ['కాచి చల్లార్చిన నీళ్ళు, మజ్జిగ ఎక్కువగా తాగండి', TE_ONLY],
  ['మూత్రం లేత రంగులోకి వచ్చేలా నీళ్ళు, కొబ్బరి నీళ్ళు లేదా బార్లీ నీళ్ళు బాగా తాగండి', TE_ONLY], ['నీళ్ళు బాగా తాగండి', TE_ONLY], ['నీళ్లు బాగా తాగండి', TE_ONLY],
  ['రోజంతా సరిపడా నీళ్ళు తాగండి, చెమట పట్టిన తర్వాత మజ్జిగ లేదా కొబ్బరి నీళ్ళు తాగండి', TE_ONLY], ['మూత్రం లేత రంగులో ఉండేలా తగినన్ని నీళ్ళు తాగండి, నిమ్మరసం నీళ్ళు కూడా తాగండి', TE_ONLY],
  ['సరిపడా నీళ్ళు తాగండి', TE_ONLY], ['రోజూ 8 నుంచి 10 గ్లాసుల నీళ్ళు తాగండి', TE_ONLY], ['నీళ్ళు, ఓఆర్ఎస్ లేదా కొంచెం ఉప్పు, చక్కెర కలిపిన నిమ్మకాయ నీళ్ళు తాగండి', TE_ONLY],
  ['నీళ్ళు, ఓఆర్ఎస్ లేదా కొంచెం ఉప్పు వేసిన మజ్జిగ తాగండి', TE_ONLY], ['నీళ్ళు తరచుగా తాగండి', TE_ONLY], ['తరచుగా నీళ్ళు తాగండి', TE_ONLY], ['నీళ్ళు కొంచెం కొంచెంగా తరచుగా తాగండి', TE_ONLY],
  ['నీళ్ళు తాగుతూ ఉండండి', TE_ONLY], ['నీళ్ళు లేదా ఓఆర్ఎస్ కొంచెం కొంచెంగా తాగండి', 'నీళ్ళు కొంచెం కొంచెంగా తాగండి'],
  ['ఓఆర్ఎస్ కొంచెం కొంచెంగా తాగండి, కొబ్బరి నీళ్ళు, మజ్జిగ లేదా గంజి కూడా తాగండి', `ఓఆర్ఎస్ కొంచెం కొంచెంగా తాగండి, ${TE_ASK}`],
  ['ఓఆర్ఎస్, నీళ్ళు, కొబ్బరి నీళ్ళు లేదా ఉప్పు, చక్కెర కలిపిన నిమ్మరసం నీళ్ళు కొన్ని నిమిషాలకు ఒకసారి కొంచెం కొంచెంగా తాగండి', `ఓఆర్ఎస్ లేదా నీళ్ళు కొంచెం కొంచెంగా తాగండి, ${TE_ASK}`],
  ['ఓఆర్ఎస్, ఉప్పు వేసిన నిమ్మరసం నీళ్ళు, మజ్జిగ, కొబ్బరి నీళ్ళు లేదా గంజి కొంచెం కొంచెంగా తాగండి', `నీళ్ళు కొంచెం కొంచెంగా తాగండి, ${TE_ASK}`],
  ['ఓఆర్ఎస్ కొంచెం కొంచెంగా, ప్రతి విరేచనం తర్వాత కూడా తాగండి', `ఓఆర్ఎస్ కొంచెం కొంచెంగా తాగండి, ${TE_ASK}`],
]
export const swap = (text: string, table: Swap[]) => table.reduce((t, [from, to]) => t.split(from).join(to), text)

const all = new Map<string, string[]>()
/** Every way Sara may have said this text. */
export function versions(text: string): string[] {
  let v = all.get(text)
  if (!v) all.set(text, (v = [text, swap(text, PREGNANCY), swap(text, WATER), swap(swap(text, PREGNANCY), WATER)]))
  return v
}
/** Did Sara say this topic's text here, in whichever version? */
export const tells = (said: string, t: Topic): boolean => [t.en, t.te].some((x) => versions(x).some((v) => said.includes(v)))
