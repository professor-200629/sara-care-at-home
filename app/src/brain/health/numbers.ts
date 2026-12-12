// "My sugar is 110", "BP 130 by 85": the number back, whether it is in the usual range, one thing to do, and one question only if its answer changes hers.
// The dangerous numbers never come this far: readings.ts and emergency.ts take them first (sugar under 70 or 300 and more, BP under 90/60 or 180/120 and more,
// and oxygen of 92 or less, a pulse of 40 or less or 130 and more).
// Ranges: American Diabetes Association (80 to 130 before a meal, below 180 one to two hours after it; in pregnancy 95 and 120), CDC (below 100 fasting, below 140
// two hours later, 200 and more can mean diabetes), WHO (140/90), NHS (what to do with a high sugar), American Heart Association (pulse 60 to 100 at rest), Cleveland Clinic (oxygen 95 to 100). Addresses: docs/HEALTH_SOURCES.md. Not yet read by a doctor.
import type { BrainInput, BrainReply, Lang } from '../../core/types'
import { inTelugu } from '../loans'
import { parseReadings, READING } from '../readings'
import { HAS_DIABETES, saysDiabetes } from '../signs'
import { complains, normalize, pick, TE_SCRIPT } from '../text'
import { before, CHILD, findTopic, NOT_A_DOCTOR, PREGNANT, saidLately, samePerson, toldNotADoctor } from './index'

type Say = [string, string]
type When = 'before' | 'after' | null

const ASK_WHEN: Say = ['Was that before food, or after it?', 'అది తినక ముందు చూశారా, తిన్న తర్వాత చూశారా?']
const MEAL = '(?:food|eating|(?:the |my |a )?meals?|breakfast|lunch|dinner|tiffin|i (?:ate|eat)|having food)'
const BEFORE = new RegExp(`\\bbefore ${MEAL}\\b|\\b(?:on )?(?:an )?empty stomach\\b|\\bfasting\\b|\\bfbs\\b|\\bpara?ga?dupu\\w*|\\btina(?:ka|ga)? ?mundu\\b|\\btine mundu\\b|\\btinakunda\\b|\\bnot (?:yet )?(?:eaten|ate|had (?:food|breakfast|lunch|dinner))\\b|\\bdid(?:n'?t| not) eat\\b|\\bwithout (?:food|eating)\\b|\\bkhali kadupu\\w*|పరగడుపు|తిన(?:క|ే|డానికి) ?ముందు|తినకుండా|ఖాళీ కడుపు|(?:భోజనం|టిఫిన్)\\S* ?ముందు`)
const AFTER = new RegExp(`\\bafter ${MEAL}\\b|\\bafter (?:\\w+ )?hours?\\b|\\bate\\b|\\bhad (?:my |her |his )?(?:food|breakfast|lunch|dinner|tiffin|sweets?)\\b|\\bpp ?bs\\b|\\bpost ?(?:meal|lunch|prandial)\\b|\\btinna+(?:ka)?\\b|\\btinna ?(?:tar[au]?va\\w*|tarw\\w*)|తిన్న|(?:భోజనం|టిఫిన్)\\S* (?:చేసిన |చేశాక |అయిన )?(?:తర్వాత|తరువాత|అయ్యాక)`)
const first = (t: string, b: RegExp, a: RegExp): When => {
  const x = t.search(b), y = t.search(a)
  return x < 0 && y < 0 ? null : y < 0 || (x >= 0 && x < y) ? 'before' : 'after'
}

function sugar(n: number, when: When, o: { diabetes: boolean; pregnant: boolean; child: boolean }): { say: Say[]; ask?: boolean } {
  const it: Say = [`A sugar of ${n}${when ? ` ${when} food` : ''}`, `${when === 'before' ? 'తినక ముందు ' : when === 'after' ? 'తిన్న తర్వాత ' : ''}షుగర్ ${n} అంటే`]
  const is = (en: string, te: string): Say => [`${it[0]} ${en}`, `${it[1]} ${te}`]
  const WARNING: Say = ['Go to a hospital at once for vomiting, stomach pain, fast breathing, drowsiness or confusion.', 'వాంతులు, కడుపు నొప్పి, వేగంగా ఊపిరి, మగత లేదా అయోమయం ఉంటే వెంటనే ఆసుపత్రికి వెళ్ళండి.']

  if (o.child && n >= 200) return { say: [is('is high, and in a child this needs a doctor today.', 'ఎక్కువే, పిల్లల్లో ఇలా ఉంటే ఈరోజే డాక్టర్‌కి చూపించాలి.'), WARNING] }
  if (o.pregnant) {
    const goal: Say = ['In pregnancy the usual goal is 95 or less before food, and 120 or less two hours after it.', 'గర్భంతో ఉన్నప్పుడు సాధారణంగా తినక ముందు 95 లోపు, తిన్న రెండు గంటల తర్వాత 120 లోపు ఉండాలి.']
    if (!when && n > 95 && n <= 120) return { say: [is('is fine after food, but a little high before it.', 'తిన్న తర్వాత అయితే పర్వాలేదు, తినక ముందు అయితే కొంచెం ఎక్కువ.'), goal], ask: true }
    if (n <= (when === 'before' ? 95 : 120)) return { say: [is('is within the usual goal.', 'ఉండాల్సినట్టే ఉంది.'), goal] }
    return { say: [is('is above the usual goal.', 'ఉండాల్సిన దానికంటే ఎక్కువే.'), goal, ['Please tell your doctor this number today or tomorrow.', 'ఈ నంబర్ ఈరోజో రేపో మీ డాక్టర్‌కి చెప్పండి.'], ...(n >= 200 ? [WARNING] : [])] }
  }

  const fine: Say[] = n < 80 ? [['Below 70 is low, so do not skip a meal.', '70 కంటే తగ్గితే షుగర్ పడిపోయినట్టు, అందుకే భోజనం మానకండి.']]
    : [o.diabetes ? ['Regular meals, a daily walk and your medicines as prescribed help to keep it there.', 'వేళకు భోజనం, రోజూ నడక, డాక్టర్ రాసినట్టే మందులు, ఇవే దాన్ని అలా ఉంచుతాయి.'] : ['Regular meals and a daily walk help to keep it there.', 'వేళకు భోజనం, రోజూ నడక దాన్ని అలాగే ఉంచుతాయి.']]
  const raised: Say[] = [o.diabetes
    ? ['One such reading can happen. Go easy on sweets and rice, and take your medicines as your doctor prescribed. If it stays high for some days, tell your doctor.', 'ఒక్కోసారి ఇలా రావచ్చు. స్వీట్లు, అన్నం కొంచెం తగ్గించండి, మందులు డాక్టర్ రాసినట్టే వేసుకోండి. కొన్ని రోజులు ఇలాగే ఎక్కువగా ఉంటే మీ డాక్టర్‌కి చెప్పండి.']
    : ['One reading alone does not say much. Please ask a doctor for a proper blood test.', 'ఒక్క రీడింగ్‌తో ఏమీ తేల్చలేం. డాక్టర్‌ని అడిగి ఒకసారి సరైన రక్త పరీక్ష చేయించుకోండి.']]

  if (n < 100 || (when === 'after' && n <= 140)) return { say: [when ? is('is normal.', 'మామూలే.') : is('is normal, before food and after it.', 'మామూలే, తినక ముందైనా, తిన్న తర్వాతైనా.'), ...fine] }
  if (n >= 180) {
    return { say: [
      when ? is('is high.', 'ఎక్కువే.') : is('is high, before food or after it.', 'ఎక్కువే, తినక ముందైనా, తిన్న తర్వాతైనా.'),
      o.diabetes ? ['Avoid sweets and sugary drinks now, and take your medicines as your doctor prescribed, never extra. Measure again before the next meal, and if it stays high, call your doctor.', 'ఇప్పుడు స్వీట్లు, తీపి డ్రింకులు వద్దు. మందులు డాక్టర్ రాసినట్టే వేసుకోండి, ఎక్కువ వేసుకోకండి. తర్వాతి భోజనానికి ముందు మళ్ళీ చూడండి, అప్పుడూ ఎక్కువగానే ఉంటే మీ డాక్టర్‌కి ఫోన్ చేయండి.']
        : ['Avoid sweets and sugary drinks now, and see a doctor soon for a proper blood test. If you already take diabetes medicines, take them as prescribed, never extra.', 'ఇప్పుడు స్వీట్లు, తీపి డ్రింకులు వద్దు. త్వరలోనే డాక్టర్‌ని కలిసి సరైన రక్త పరీక్ష చేయించుకోండి. ఇప్పటికే షుగర్ మందులు వాడుతుంటే రాసినట్టే వేసుకోండి, ఎక్కువ వేసుకోకండి.'],
      ...(n >= 200 ? [WARNING] : []),
    ] }
  }
  // 100 to 179: before or after food, and with diabetes or without, makes the difference.
  if (o.diabetes) {
    if (when === 'after') return { say: [is('is within the usual goal with diabetes, below 180 two hours after food.', 'పర్వాలేదు. డయాబెటిస్ ఉన్నవారికి తిన్న రెండు గంటల తర్వాత 180 లోపు ఉంటే మంచిదే.'), ...fine] }
    if (n <= 130) return { say: [is(`is within the usual goal with diabetes, ${when ? '80 to 130 before food' : 'before food and after it'}.`, `పర్వాలేదు. డయాబెటిస్ ఉన్నవారికి తినక ముందు 80 నుంచి 130 వరకు ఉంటే మంచిదే.`), ...fine] }
    if (when) return { say: [is('is above the usual goal with diabetes, 80 to 130.', 'కొంచెం ఎక్కువే. డయాబెటిస్ ఉన్నవారికి 80 నుంచి 130 వరకు ఉంటే మంచిది.'), ...raised] }
    return { say: [is('is fine after food. Before food it is above the usual goal with diabetes, 80 to 130.', 'తిన్న తర్వాత అయితే పర్వాలేదు. తినక ముందు అయితే కొంచెం ఎక్కువ, 80 నుంచి 130 వరకు ఉండాలి.')], ask: true }
  }
  if (when === 'after') return { say: [is('is a little above normal, which is below 140. With diabetes, below 180 is the usual goal.', 'కొంచెం ఎక్కువ, 140 లోపు ఉంటే మామూలు. డయాబెటిస్ ఉన్నవారికైతే 180 లోపు ఉంటే పర్వాలేదు.'), ...raised] }
  if (when) return { say: [is(`is ${n < 126 ? 'a little ' : ''}above normal, which is below 100. With diabetes, 80 to 130 is the usual goal.`, `${n < 126 ? 'కొంచెం ' : ''}ఎక్కువ, 100 లోపు ఉంటే మామూలు. డయాబెటిస్ ఉన్నవారికైతే 80 నుంచి 130 వరకు ఉంటే పర్వాలేదు.`), ...raised] }
  return { say: [n <= 140 ? is('is normal after food. Before food, normal is below 100.', 'తిన్న తర్వాత అయితే మామూలే. తినక ముందు అయితే 100 లోపు ఉండాలి.')
    : is('is a little high. After food, normal is below 140, and before food below 100.', 'కొంచెం ఎక్కువే. తిన్న తర్వాత 140 లోపు, తినక ముందు 100 లోపు ఉంటే మామూలు.')], ask: true }
}

function pressure(sys: number, dia: number, pregnant: boolean): Say[] {
  const is = (en: string, te: string): Say => [`A blood pressure of ${sys}${dia ? ` over ${dia}` : ''} ${en}`, `బీపీ ${sys}${dia ? ` బై ${dia}` : ''} అంటే ${te}`]
  const more: Say[] = pregnant ? [['In pregnancy, 140 over 90 or more needs a doctor the same day.', 'గర్భంతో ఉన్నప్పుడు 140 బై 90 లేదా అంతకంటే ఎక్కువ ఉంటే అదే రోజు డాక్టర్‌కి చూపించాలి.']] : []
  if (sys >= 140 || dia >= 90) {
    return [is('is high. From 140 for the upper number, or 90 for the lower one, it is called high blood pressure.', 'ఎక్కువే. పై నంబర్ 140 నుంచి, లేదా కింది నంబర్ 90 నుంచి హై బీపీ అంటారు.'),
      ['Stress or hurrying can raise it for a while, so sit quietly for five minutes and measure again. If you take BP tablets, take them as prescribed, never extra.', 'కంగారు పడినా, తొందరపడినా కాసేపు పెరగవచ్చు, అందుకే ఐదు నిమిషాలు ప్రశాంతంగా కూర్చుని మళ్ళీ చూడండి. బీపీ మాత్రలు వాడుతుంటే రాసినట్టే వేసుకోండి, ఎక్కువ వేసుకోకండి.'],
      sys >= 160 || dia >= 100 ? ['See a doctor in the next days, even if you feel fine.', 'బాగానే ఉన్నట్టు అనిపించినా ఒకటి రెండు రోజుల్లో డాక్టర్‌ని కలవండి.'] : ['If it is high on another day too, see a doctor.', 'ఇంకో రోజు చూసినా ఎక్కువగానే ఉంటే డాక్టర్‌ని కలవండి.'],
      ['Call 112 at once for chest pain, breathlessness, a severe headache or weakness on one side.', 'ఛాతీ నొప్పి, ఆయాసం, తీవ్రమైన తలనొప్పి, లేదా ఒక పక్క బలహీనత ఉంటే వెంటనే 112కి ఫోన్ చేయండి.'], ...more]
  }
  if (sys < 100) return [is('is a little low, which is fine as long as you feel well.', 'కొంచెం తక్కువ, ఒంట్లో బాగుంటే పర్వాలేదు.'), ['Drink enough water and get up slowly. If you feel dizzy or faint, see a doctor.', 'నీళ్ళు బాగా తాగండి, నెమ్మదిగా లేవండి. కళ్ళు తిరుగుతుంటే డాక్టర్‌ని కలవండి.'], ...more]
  const care: Say = ['Less salt and a daily walk help to keep it healthy.', 'ఉప్పు తగ్గించడం, రోజూ నడవడం మంచిది.']
  if (sys <= 120 && dia <= 80) return [is('is normal.', 'మామూలే.'), care, ...more]
  if (sys < 130 && dia <= 80) return [is('is close to normal, which is about 120 over 80.', 'దాదాపు మామూలే, సాధారణంగా 120 బై 80 దగ్గర ఉంటుంది.'), care, ...more]
  return [is('is a little above normal, which is about 120 over 80, but not yet high.', 'కొంచెం ఎక్కువే, కానీ హై బీపీ కాదు. మామూలుగా 120 బై 80 దగ్గర ఉంటుంది.'), care,
    ...(sys >= 130 || dia >= 80 ? [['With diabetes, heart or kidney disease, doctors usually want it below 130 over 80, so tell yours.', 'డయాబెటిస్, గుండె జబ్బు లేదా కిడ్నీ జబ్బు ఉంటే 130 బై 80 లోపు ఉండాలని డాక్టర్లు అంటారు, అలాంటప్పుడు మీ డాక్టర్‌కి చెప్పండి.'] as Say] : []), ...more]
}

function oxygen(n: number): Say[] {
  const is = (en: string, te: string): Say => [`An oxygen level of ${n} ${en}`, `ఆక్సిజన్ ${n} అంటే ${te}`]
  const hard: Say = ['If breathing is hard, call 112, whatever the number says.', 'ఊపిరి తీసుకోవడం కష్టంగా ఉంటే, నంబర్ ఎంత ఉన్నా 112కి ఫోన్ చేయండి.']
  return n >= 95 ? [is('is normal: 95 to 100 is the usual range.', 'మామూలే, సాధారణంగా 95 నుంచి 100 వరకు ఉంటుంది.'), hard]
    : [is('is a little low: 95 to 100 is the usual range.', 'కొంచెం తక్కువే, సాధారణంగా 95 నుంచి 100 వరకు ఉంటుంది.'), ['Cold fingers, nail polish or moving the hand can give a wrong number, so sit still and measure again. If it stays under 95, talk to a doctor today.', 'చేతులు చల్లగా ఉన్నా, గోళ్ళ రంగు ఉన్నా, చెయ్యి కదిపినా నంబర్ తప్పు రావచ్చు, అందుకే కదలకుండా కూర్చుని మళ్ళీ చూడండి. అప్పుడూ 95 కంటే తక్కువే ఉంటే ఈరోజే డాక్టర్‌తో మాట్లాడండి.'], hard]
}

function pulse(n: number): Say[] {
  const is = (en: string, te: string): Say => [`A pulse of ${n} ${en}`, `పల్స్ ${n} అంటే ${te}`]
  const ill: Say = ['Call 112 at once for chest pain, breathlessness or fainting.', 'ఛాతీ నొప్పి, ఆయాసం ఉన్నా, స్పృహ తప్పినా వెంటనే 112కి ఫోన్ చేయండి.']
  if (n >= 60 && n <= 100) return [is('is normal: at rest, 60 to 100 is the usual range.', 'మామూలే, కూర్చుని ఉన్నప్పుడు సాధారణంగా 60 నుంచి 100 వరకు ఉంటుంది.')]
  return n > 100 ? [is('is fast for someone at rest: 60 to 100 is usual.', 'కూర్చుని ఉన్నప్పుడు అయితే ఎక్కువే, సాధారణంగా 60 నుంచి 100 వరకు ఉంటుంది.'), ['Walking, worry, pain or fever can raise it, so rest for ten minutes and count again. If it stays above 100, see a doctor.', 'నడిచినా, కంగారు పడినా, నొప్పి లేదా జ్వరం ఉన్నా పెరుగుతుంది, అందుకే పది నిమిషాలు విశ్రాంతి తీసుకుని మళ్ళీ చూడండి. అప్పుడూ 100 దాటే ఉంటే డాక్టర్‌ని కలవండి.'], ill]
    : [is('is slow: at rest, 60 to 100 is usual. In sleep, in fit people and with some BP tablets it can be lower.', 'తక్కువే, సాధారణంగా 60 నుంచి 100 వరకు ఉంటుంది. నిద్రలో, బాగా వ్యాయామం చేసేవారికి, కొన్ని బీపీ మాత్రలతో ఇంకా తగ్గవచ్చు.'), ['If you feel weak or dizzy with it, talk to a doctor today.', 'దాంతో పాటు నీరసంగా ఉన్నా, కళ్ళు తిరుగుతున్నా ఈరోజే డాక్టర్‌తో మాట్లాడండి.'], ill]
}

/** She may answer a sentence about the number only: "my sugar is 180 and my leg hurts" is about the leg. */
const ABOUT = ['diabetes', 'low-sugar', 'high-bp', 'low-bp', 'pregnancy-care-checkups']

const URGENT = /^Go to a hospital|112|talk to a doctor today/
const EAT = /\b(eat|drink|fruits?|rice|diet)\b|\b(tina|taaga|taga)(?:cha|vacha|occha|la|li)\w*|తినవచ్చ|తినొచ్చ|తినాల|తాగవచ్చ|తాగొచ్చ/

/** The answer to a number that is no danger, or to "before food, or after it?". Null when there is no such number.
 *  `more`: the sentence holds another trouble or question too; then only what the number means, and the health answer goes on from there. */
export function aboutNumber(input: BrainInput, lang: Lang): (BrainReply & { more?: boolean }) | null {
  const t = normalize(input.utterance), last = before(input).at(-1)?.text ?? ''
  const asked = ASK_WHEN.some((q) => last.includes(q))
  const { sugar: now, bp, spo2, pulse: beats } = parseReadings(t)
  let n = now
  let when = first(t.slice(0, n ? Math.max(t.indexOf(String(n)), 0) : 0), BEFORE, AFTER) ?? first(t, BEFORE, AFTER) // "fasting 140 and after food 220": 140 is the fasting one
  const reply = (say: Say[], ask = false): BrainReply => {
    return { text: [...say, ...(toldNotADoctor(input) ? [] : [NOT_A_DOCTOR]), ...(ask ? [ASK_WHEN] : [])].map((x) => pick(lang, ...x)).join(' '), lang, actions: [], source: 'rules', listenAgain: ask }
  }
  if (asked && !n && !bp && !spo2 && !beats && t.split(' ').length <= 6) {
    if (last.includes(ASK_WHEN[1])) lang = 'te' // "before": one word does not change the language
    when ??= first(t, /\b(before|mundu)\b|ముందు/, /\b(after|tar[au]?vat[ha]*|taruvata)\b|తర్వాత|తరువాత/)
    if (when || /\b(good|ok|okay|fine|normal|bad|danger\w*|how much|should it be|problem|manchidena|entha undali)\b|మంచి|మామూలే?నా|ఎంత ఉండ|పర్వాలేదా|ప్రమాద/.test(t)) n = saidLately(input).map((x) => parseReadings(normalize(x)).sugar).filter((x) => x).at(-1)
    else if (/\b(don'?t (?:know|remember)|not sure|no idea|forgot|teli[yv]\w*|gurtu ?le\w*)\b|తెలియ|తెలీ|గుర్తు ?లే/.test(t)) {
      return reply([['That is all right. Next time, note down whether it was before food or after it, and show the numbers to your doctor.', 'పర్వాలేదు. ఈసారి తినక ముందో, తిన్న తర్వాతో కూడా రాసుకోండి, ఆ నంబర్లు మీ డాక్టర్‌కి చూపించండి.']])
    }
  }
  const found = [n, bp, spo2, beats].filter((x) => x).length
  if (!found) return null
  const OWN = 'I have diabetes', about = samePerson([OWN, ...saidLately(input)], input.utterance)
  const talk = [...about.filter((x) => x !== OWN), input.utterance].map(normalize)
  const pregnant = talk.some((x) => PREGNANT.test(x)), child = talk.some((x) => CHILD.test(x))
  const topic = findTopic(input.utterance), rest = t.replace(READING, ' ')
  const more = !asked && ((topic ? !ABOUT.includes(topic.id) && (!!findTopic(rest) || complains(rest)) : complains(t)) || (!!n && EAT.test(t))
    || (!!bp && bp.sys < 100 && rest.trim().split(/\s+/).length > 3)) // "BP 90 by 60 and my eyes go dark": the lesson says what helps
  const parts: Say[][] = []
  if (n) {
    const { profile, medicines } = input.state
    const diabetes = talk.some((x) => { const y = x.replace(/\S*(sugar|షుగర్)\S*/g, ' '); return HAS_DIABETES.test(y) || saysDiabetes(parseReadings(x).sugar ? y : x) }) || (about[0] === OWN && HAS_DIABETES.test([...profile.conditions, ...medicines.filter((m) => m.active).map((m) => m.name)].join(', ')))
    const { say, ask } = sugar(n, when, { diabetes, pregnant, child })
    if (found === 1 && !more) return reply(say, ask)
    parts.push(say)
  }
  const CHILD_LIMITS: Say[] = [["I can't judge that number, because a child has other limits than an adult. Please ask the child's doctor about it.", 'ఈ నంబర్ మామూలో కాదో నేను చెప్పలేను, పిల్లలకు పెద్దవాళ్ళకంటే వేరే లెక్క ఉంటుంది. పిల్లల డాక్టర్‌ని అడగండి.']]
  parts.push(...[bp && (child ? CHILD_LIMITS : pressure(bp.sys, bp.dia, pregnant)), spo2 && oxygen(spo2), beats && (child ? bp ? null : CHILD_LIMITS : pulse(beats))].filter((x) => !!x))
  // "Oxygen 97 and pulse 72", or a pain beside the number: what each number means, and no more.
  const short = more || parts.length > 1
  const text = parts.flatMap((say) => (short ? say.filter((x, i) => !i || URGENT.test(x[0])) : say))
  return more ? { ...reply(text), text: text.map((x) => pick(lang, ...x)).join(' '), more } : reply(text)
}

export const CHECK_SUGAR: Say = ['You have diabetes, so check your sugar now if you can, and tell me the number.', 'మీకు షుగర్ ఉంది కాబట్టి, వీలైతే ఇప్పుడే షుగర్ చూసుకుని ఆ నంబర్ నాకు చెప్పండి.']
const WHICH: Say = ['Is that your sugar, or your BP?', 'అది మీ షుగరా, లేక మీ బీపీనా?']
/** A number with a word that is certainly neither. */
const OTHER = /^(?:bp|b\.?p|sugar|glucose|బీపీ|షుగర్|ambulance|police|number|cholesterol|petrol|diesel|gold|balance|bank|she|he|it's|they|today|tomorrow|yesterday|walked|ran|slept|heart|pulse|body|child|baby|son|daughter|oxygen|water|అంబులెన్స్|నంబర్|కొలెస్ట్రాల్|పెట్రోల్|బంగారం|బ్యాలెన్స్|ఆమె|అతను|ఈరోజు|నిన్న|గుండె|పల్స్|బాబు|పాప|ఒళ్ళు|age|weight|height|price|cost|rate|bill|total|rent|salary|room|flat|house|bus|train|flight|page|marks?|score|speed|rank|channel|distance|steps?|calories|temperature|temp|fever|vayasu|baruvu|dhara|dara|kharchu|వయసు|వయస్సు|బరువు|ఎత్తు|ధర|రేటు|ఖర్చు|బిల్లు|అద్దె|జీతం|రూమ్|బస్సు?|ట్రైన్|పేజీ|మార్కులు|స్కోరు?|టెంపరేచర్|జ్వరం|అడుగులు)$/
/** "Telma 40", "Crocin 500": the strength of a tablet. */
const STRENGTH = /^(?:40|50|60|80|90|100|120|200|250|300|325|400|500|600)$/
/** "Mashhur is 150": the phone without internet wrote that for "my sugar is 150". She does not guess which number it is, she asks. */
export function whichNumber(input: BrainInput, lang: Lang): BrainReply | null {
  const m = /^(?:my |the |naa? |నా )?([\p{L}\p{M}\u200c]+) (?:is |was |ఇప్పుడు )?(\d{2,3})(?: (?:today|now|undi|vachindi|ఉంది|వచ్చింది))?$/u.exec(normalize(input.utterance).replace(/[?!,]|\.$/g, '').trim())
  const asked = WHICH.some((q) => before(input).at(-1)?.text.includes(q))
  if (asked && /^(?:yes|no|neither|none|(?:not|no) .*|.* (?:kaa?du|కాదు)|(?:my )?(?:bp|b p|బీపీ).*|(?:i )?(?:do not|don'?t) know|not sure|avunu|kaadu|kadu|teliy\w*|అవును|కాదు|తెలియ\S*|తెలీ\S*)$/.test(normalize(input.utterance).replace(/[.?!,]/g, '').trim())) {
    return { text: pick(lang, 'All right. Tell me once more, like this: my sugar is 150. Or: my BP is 130 by 80.', 'సరే. ఇంకోసారి ఇలా చెప్పండి: నా షుగర్ 150. లేదా: నా బీపీ 130 బై 80.'), lang, actions: [], source: 'rules', listenAgain: true }
  }
  const tablet = m && STRENGTH.test(m[2]) && !/ (?:is|was|undi|vachindi|ఉంది|వచ్చింది)(?: |$)/.test(m[0])
  if (!m || tablet || OTHER.test(m[1]) || +m[2] < 40 || +m[2] > 600) return null
  return { text: pick(lang, `I heard ${m[2]}. ${WHICH[0]}`, `${m[2]} అని వినిపించింది. ${WHICH[1]}`), lang, actions: [], source: 'rules', listenAgain: true }
}
/** "Sugar" to that question: the whole sentence, as if it had been heard right the first time, so that the emergency check sees it too. */
export function meant(input: BrainInput): BrainInput {
  const last = before(input).at(-1)?.text ?? '', said = normalize(input.utterance)
  const sure = (utterance: string): BrainInput => ({ ...input, utterance, history: input.history.map((x, i, h) => (i === h.length - 1 && x.role === 'user' ? { ...x, text: utterance } : x)) })
  const inTe = TE_SCRIPT.test(last), clean = said.replace(/[?!,]|\.$/g, '').trim()
  // "Heart is 140", "my child is 104": the word and the number leave no doubt.
  const beat = /^(?:my |the |naa? |నా )?(?:heart|gunde|గుండె) (?:is )?(\d{2,3})(?: (?:undi|ఉంది))?$/.exec(clean)?.[1]
  if (beat) return sure(`my pulse is ${beat}`)
  const hot = /^(?:my |the |maa? )?(body|child|baby|babu|paapa|son|daughter) (?:is )?(\d{2,3}(?:\.\d)?)(?: undi)?$/.exec(clean)
  if (hot && +hot[2] >= 99 && +hot[2] <= 107) return sure(hot[1] === 'body' ? `my temperature is ${hot[2]}` : `my ${hot[1]} has fever ${hot[2]}`)
  // "Check your sugar and tell me the number" … "160". When they spoke of their oxygen or a fever since then, the number is that.
  const h = before(input), from = h.findLastIndex((x) => x.role === 'sara' && CHECK_SUGAR.some((s) => x.text.includes(s)))
  const bare = /^(?:it ?(?:is|s|'s)? |the number is |now )?(\d{2,3}(?:\.\d)?)(?: (?:now|undi|vachindi|ఉంది|వచ్చింది))?$/.exec(clean)?.[1] ?? inWords(clean)
  if (from >= 0 && bare && +bare >= 35) {
    const since = h.slice(from + 1).filter((x) => x.role === 'user').map((x) => normalize(x.text)).reverse()
    const what = since.map((t) => WHAT.find(([re]) => re.test(t))).find(Boolean) ?? WHAT[0]
    return sure(inTe ? `నా ${what[2]} ${bare}` : `my ${what[1]} is ${bare}`)
  }
  const te = last.includes(WHICH[1]), n = te || last.includes(WHICH[0]) ? /\d{2,3}/.exec(last)?.[0] : undefined
  if (!n || /\d/.test(said)) return input
  const left = clean.replace(new RegExp(`\\b(?:not|no|isn.t) (?:my |the )?(?:${SUGAR_WORD}|${BP_WORD})|(?:${SUGAR_WORD}|${BP_WORD})(?:\\s+(?:level|reading))?\\s+(?:kaa?du|కాదు)`, 'g'), ' ').trim()
  const only = (w: string) => new RegExp(`^(?:(?:it ?is|it.s|that is|that.s|yes|avunu|అవును|adi|అది|my|the|naa?|నా|blood)\\s+)*(?:${w})(?:\\s+(?:level|reading|undi|andi|ఉంది|అండి|అనే|please|only))*$`).test(left)
  const sugar = only(SUGAR_WORD), bp = only(BP_WORD)
  if (bp === sugar) return input // neither
  return sure(te ? `నా ${sugar ? 'షుగర్' : 'బీపీ'} ${n}` : `my ${sugar ? 'sugar' : 'bp'} is ${n}`)
}
const SUGAR_WORD = 'sh?ugg?ar|glucose|chakk?era|షుగర్|షుగరు|షుగరే|చక్కెర|గ్లూకోజ్', BP_WORD = 'b\\.? ?p\\.?|bee ?pee|(?:blood )?pressure|బీపీ|బీపీనే|బి\\.?పి|ప్రెషర్|రక్తపోటు'
const WHAT: [RegExp, string, string][] = [[/\bsugar\b|glucose|షుగర్/, 'sugar', 'షుగర్'], [/oxygen|spo2|saturation|ఆక్సిజన్/, 'oxygen', 'ఆక్సిజన్'], [/fever|temperature|thermometer|jwaram|జ్వరం|టెంపరేచర్|ఫీవర్/, 'temperature', 'టెంపరేచర్'],
  [/\bbp\b|pressure|బీపీ|ప్రెషర్/, 'bp', 'బీపీ'], [/pulse|heart ?(?:beat|rate)|పల్స్/, 'pulse', 'పల్స్'], [/weight|weigh|baruvu|బరువు/, 'weight', 'బరువు']]
/** "Sixty five", "one sixty", "నూట యాభై". */
const inWords = (t: string): string | undefined => {
  const te = TE_SCRIPT.test(t) ? /\d{2,3}/.exec(inTelugu(`షుగర్ ${t}`) ?? '')?.[0] : undefined
  if (te) return te
  const N: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100 }
  const w = t.split(' ').filter((x) => x !== 'and')
  if (w.length > 4 || !w.every((x) => N[x])) return undefined
  const sum = w.reduce((s, x) => (N[x] === 100 ? (s || 1) * 100 : s > 0 && s < 10 ? s * 100 + N[x] : s + N[x]), 0)
  return sum >= 35 && sum <= 600 ? `${sum}` : undefined
}
