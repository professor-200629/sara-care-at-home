// "The doctor is giving some precautions, remember it for me." Sara writes down what the doctor says, word for word, until the
// person says "that's all". Then it is sorted (by Claude when online, by the rules here when not) and shown on the confirm
// screen: nothing is saved until the person confirms it. Afterwards she answers "what did the doctor say?" and "can I eat this?"
// from the saved plan, in the doctor's own words. She never adds to it, never changes a dose, and never guesses a medicine.
import type { Action, AppState, BrainInput, BrainReply, DraftPlan, Lang, TreatmentPlan } from '../core/types'
import { planFromTextAi } from './claude'
import { spokenTime } from './datetime'
import { foodText, listJoin, medLabel, plansWithAdvice } from './facts'
import { YES } from './rules'
import { findTopic } from './health'
import { normalize, pick } from './text'

const DOCTOR = /\b(doctor|doctors|dr|daa?kt[ae]r)\b|డాక్టర్|వైద్య/
const ADVICE_WORD = /\b(precautions?|advice|instructions?|jagratt\w*|salaha\w*)\b|జాగ్రత్త|సలహా/
const SPEAKS = /\b(say|says|said|saying|tell|tells|told|telling|give|gives|gave|giving|explain\w*|suggest\w*|advis\w*|talk\w*|speak\w*|chepp\w*|chebut\w*|cheput\w*)\b|చెప్ప|చెబుత|చెప్తు|ఇస్తు|ఇచ్చ/
const KEEP = /\b(remember|note|write|record|listen|take (it |this |that |them |these )?down|save|keep|don'?t forget|gurth?u ?(pettu\w*|unchu\w*)|raa?su\w*|vinu|vinandi)\b|గుర్తు ?(పెట్టు|ఉంచు)|రాసు|రాయండి|నోట్|వినండి|విను/
// "Do you remember what the doctor said?" asks for it back.
const ASKS = /^(?:(?:hey |ok |okay )?sara\W*\s*)?(do|did|does|what|when|which|how|can i|could i|should i|is|are|read|repeat|remind|tell me)\b|\?|ఏం చెప్ప|ఏమి చెప్ప|ఏమని చెప్ప|ఏమన్నా|\b(em|emi|emani) chepp/

export const ASK_DOCTOR = ["I'm listening. Let the doctor speak, or tell me yourself: medicines, food, what to do and what to avoid. I will write down everything. Say \"that's all\" when it is finished.",
  'వింటున్నాను. డాక్టర్‌ని చెప్పనివ్వండి, లేదా మీరే చెప్పండి: మందులు, ఆహారం, ఏం చేయాలి, ఏం మానేయాలి. అన్నీ రాసుకుంటాను. పూర్తయ్యాక "అంతే" అనండి.'] as const
export const ASK_ALL = ["Is that everything the doctor said?", 'డాక్టర్ చెప్పింది అంతేనా?'] as const

// Words that end it only when they stand alone: "stop if you feel dizzy" and "until the pain is over" are the doctor's.
const DONE_ALONE = /^(?:(?:ok|okay|yes|sara)[\s,]+)*(?:i'?m done|we'?re done|it'?s (?:done|over|finished)|finished|all done|done|nothing else|no more|stop(?: (?:listening|writing|recording))?|bye|over|anthe|ante|ayipoyindi|aipoyindi|chalu|అయిపోయింది|ఐపోయింది|చాలు|పూర్తయింది)(?:[\s,]+(?:sara|now|thank you|thanks|సారా))*[\s,.!]*$/
const DONE_END = /(?:^|[\s,.!]+)(?:(?:and|ok|okay|yes|sara)[\s,]+)*(?:that'?s (?:all|it|everything)|that is (?:all|it|everything)|అంతే)(?:[\s,]+(?:sara|now|for now|thank you|thanks|సారా))*[\s,.!]*$/
const THROW_AWAY = /^(?:(?:ok|okay|no|sara)[\s,]+)*(cancel|don'?t (save|write)|delete|throw|రద్దు)(\s+(it|this|that|everything|all|away|చేయి|చేయండి))*[\s.]*$/
// The patient nodding along: not advice. "No pickles" and "stop smoking" are.
const NOD = /^(?:(?:yes|yeah|ya|yep|ok|okay|hmm+|right|no|nope|avunu|sare|ledu|kaadu|అవును|సరే|కాదు|లేదు|doctor|sir|madam|garu|గారు|thank you|thanks)[\s,.]*)+$/

/** A doctor's warning ("if chest pain comes, go to hospital") is advice, not an emergency. Someone in trouble now always is. */
export const isAdvice = (u: string) => {
  const t = normalize(u)
  return /\b(if|in case|whenever|should|must|watch (out )?for|avoid|signs? of|risk|can happen|may (cause|happen)|side effects?|vast(h)?e|unte|ayite|aite)\b|వస్తే|ఉంటే|అయితే|అనిపిస్తే|జరిగితే/.test(t)
    && !/\b(i have|i've|i am|i'm|i feel|i can'?t|i cannot|help me|right now|now|naaku|naku)\b|నాకు|ఇప్పుడు/.test(t)
}

const line = (lang: Lang, text: string, o: Partial<BrainReply> = {}): BrainReply => ({ text, lang, actions: [], source: 'rules', listenAgain: false, ...o })

/** "The doctor said no salt and walk daily, remember it": what was already said in the request itself. */
function saidAlready(u: string): string {
  const m = /\b(?:doctor|dr)\b[^.,:]{0,12}?\b(?:said|told|says|advised|asked)(?: me| us)?(?: that| to)?[\s,:]+(.+)/i.exec(u)
  const rest = (m?.[1] ?? '').replace(/[\s,.]*(?:\b(?:and|so|please|can you|you|just)\b[\s,]*)*\b(?:remember|note|write|save|record|keep|don'?t forget)\b.*$/i, '').trim()
  return rest.split(/\s+/).length >= 2 && !/^(some|these|many|few|a few|the|his|her|my)\b.{0,20}\b(precautions?|advice|instructions?|things?)\W*$/i.test(rest) ? rest : ''
}

/** The person asks Sara to take down the doctor's words. */
export function startNotes(u: string, lang: Lang): BrainReply | null {
  const t = normalize(u)
  if (ASKS.test(t) || !KEEP.test(t) || !(ADVICE_WORD.test(t) || (DOCTOR.test(t) && (SPEAKS.test(t) || /\b(listen|vinu|vinandi)\b|విను|వినండి/.test(t))))) return null
  const had = saidAlready(u)
  return had
    ? line(lang, pick(lang, `I've written: ${had}. Is there more? Say it now, or say "that's all".`, `రాసుకున్నాను: ${had}. ఇంకా ఉందా? ఇప్పుడు చెప్పండి, లేదా "అంతే" అనండి.`), { listenAgain: true, notes: [had] })
    : line(lang, ASK_DOCTOR[lang === 'te' ? 1 : 0], { listenAgain: true, notes: [] })
}

/** One turn while she writes. She stays silent between the lines, so she never talks over the doctor. */
export async function noteTurn(input: BrainInput, lang: Lang, ai: boolean): Promise<BrainReply> {
  const notes = input.notes ?? []
  const u = input.utterance.trim()
  const t = normalize(u)
  const nod = NOD.test(t)
  if (THROW_AWAY.test(t)) return line(lang, pick(lang, "Okay, I've thrown it away. Nothing was saved.", 'సరే, తీసేశాను. ఏదీ సేవ్ చేయలేదు.'), { notes: null })
  const end = DONE_ALONE.exec(t) ?? DONE_END.exec(t)
  // A bare "yes" or "okay" is the patient nodding along, unless she has just asked whether that was everything.
  if (!end && !(input.askedAll && nod && YES.test(t))) {
    return line(lang, '', { quiet: true, listenAgain: true, notes: nod ? notes : [...notes, u] })
  }
  // "Walk every day, that's all": the last line and the end in one breath.
  const tail = end && end.index > 0 ? u.slice(0, Math.max(0, u.length - (t.length - end.index))).trim() : ''
  const all = tail.length > 2 ? [...notes, tail] : notes
  if (!all.length) return line(lang, pick(lang, "I haven't written anything yet, so there is nothing to save. Ask me again when the doctor speaks.", 'ఇంకా ఏమీ రాయలేదు, కాబట్టి సేవ్ చేయడానికి ఏమీ లేదు. డాక్టర్ చెప్పేటప్పుడు మళ్ళీ అడగండి.'), { notes: null })
  const text = all.join('\n')
  let plan: DraftPlan | null = null
  if (ai) {
    try { plan = await planFromTextAi(text, input.aiKey!, lang) } catch { /* the rules below sort it */ }
  }
  if (!plan || isEmpty(plan)) plan = sortAdvice(all, lang)
  return line(lang, readyText(plan, lang), { actions: [{ type: 'plan.propose', plan: { ...plan, notes: text } }], notes: null, end: true, ...(ai ? { source: 'ai' as const } : {}) })
}

const isEmpty = (p: DraftPlan) => !p.medicines.length && !p.precautions.length && !p.nutrition.length && !p.routines.length && !p.followUps.length && !p.unclear.length

function readyText(p: DraftPlan, lang: Lang): string {
  const parts = ([
    [p.medicines.length, 'medicine', 'medicines', 'మందులు'], [p.nutrition.length, 'food rule', 'food rules', 'ఆహార నియమాలు'], [p.precautions.length, 'precaution', 'precautions', 'జాగ్రత్తలు'],
    [p.routines.length, 'daily habit', 'daily habits', 'రోజూ చేయాల్సినవి'], [p.followUps.length, 'next visit or test', 'next visits or tests', 'తర్వాతి విజిట్ లేదా టెస్ట్'],
  ] as const).filter(([n]) => n).map(([n, one, many, te]) => pick(lang, `${n} ${n === 1 ? one : many}`, `${n} ${te}`))
  const what = parts.length ? pick(lang, `I wrote down ${listJoin(parts, lang)}.`, `రాసుకున్నవి: ${listJoin(parts, lang)}.`) : pick(lang, 'I wrote it down.', 'రాసుకున్నాను.')
  const unclear = p.unclear.length ? pick(lang, ' Some of it was not clear to me. It is at the top.', ' కొంత నాకు స్పష్టంగా అర్థం కాలేదు. అది పైన ఉంది.') : ''
  return what + unclear + pick(lang, ' Please check every line, then press save.', ' ప్రతి లైన్ చూసి, సేవ్ నొక్కండి.')
}

// ---------------------------------------------------------------- sorting without the internet

const MEDICINE = /\b(tablets?|capsules?|syrup|injections?|insulin|drops|ointment|cream|inhaler|antibiotics?|medicines?|pills?|\d+ ?(mg|mcg|ml)|maatra\w*|matra\w*|mandu\w*)\b|మాత్ర|మందు|టాబ్లెట్|సిరప్|ఇంజెక్షన్|ఇన్సులిన్/
// "Take metformin five hundred after breakfast": a medicine without the word tablet. "Take milk after dinner" is food.
const TAKE = /\b(take|use|apply|swallow|vesuko\w*|veskon\w*)\b|వేసుకో/
const WHEN = /\b(before|after|with|empty stomach|once|twice|thrice|times|morning|night|daily)\b|ముందు|తర్వాత|ఉదయం|రాత్రి|రోజు/
const MEALS = /\b(food|meals?|breakfast|lunch|dinner|eating)\b|భోజనం|అన్నం|టిఫిన్|తిన్న/g
const isMedicine = (t: string) => MEDICINE.test(t) || (TAKE.test(t) && WHEN.test(t) && !FOOD.test(t.replace(MEALS, '')) && !/\b(walk\w*|rest|bath|care|break|nap|sleep)\b|నడ|విశ్రాంతి|స్నానం/.test(t))
const VISIT = /\b(come back|come again|come after|visit|review|follow ?-?up|next (time|appointment|visit)|check ?-?up|(blood|sugar|urine|thyroid) test|tests?|scan|x-?ray|report|malli ra\w*)\b|మళ్ళీ రండి|మళ్ళీ రావాలి|తర్వాత రండి|టెస్ట్|పరీక్ష|స్కాన్/
const FOOD = /\b(eat\w*|food|diet|drink\w*|water|salt|salty|sugar|sweets?|oil\w*|ghee|butter|fried|fry|spicy|rice|roti|chapathi|millets?|ragi|fruits?|vegetables?|veg|milk|curd|egg\w*|meat|chicken|mutton|fish|tea|coffee|alcohol|meals?|breakfast|lunch|dinner|snacks?|juice|pickles?|tinaku\w*|tinandi|tinali|taag\w*|uppu|neellu)\b|తిన|తాగ|ఆహార|భోజన|ఉప్పు|చక్కెర|తీపి|నూనె|నీళ్ళు|నీళ్లు|పండ్లు|కూరగాయ|అన్నం|పాలు|పచ్చడి/
const HABIT = /\b(walk\w*|exercis\w*|yoga|daily|every ?day|each day|every (morning|evening|night)|sleep|rest|steps|meditat\w*|stretch\w*|physio\w*|nadav\w*|roju)\b|నడ|వ్యాయామ|యోగా|రోజూ|ప్రతి రోజు|నిద్ర|విశ్రాంతి/
const AVOID = /\b(no|not|avoid|don'?t|do not|never|stop|less|reduce|limit|without|cut down|low|vaddu|taggin\w*|maan\w*|tinakudadu|kudadu)\b|వద్దు|తగ్గ|మానే|మానండి|కూడదు|లేకుండా/

/** The doctor's words sorted by plain rules: every line lands somewhere, and a medicine is never read out of it by guessing. */
export function sortAdvice(lines: string[], lang: Lang): DraftPlan {
  const p: DraftPlan = { title: pick(lang, "Doctor's advice", 'డాక్టర్ సలహా'), medicines: [], precautions: [], nutrition: [], routines: [], followUps: [], unclear: [] }
  const points = lines.flatMap((l) => l.split(/(?<=[^\d])[.!?।;]+\s*|\s*\n\s*|,\s+(?=\S+\s+\S+)|\s+(?:and then|and also|also|after that)\s+/i)).map((x) => x.replace(/^[\s,.]*(?:(?:and|then|also|so|okay|ok)[\s,]+)+/i, '').trim()).filter((x) => x.length > 2)
  for (const raw of [...new Set(points)].slice(0, 60)) {
    const t = normalize(raw)
    const text = raw.charAt(0).toUpperCase() + raw.slice(1)
    if (isMedicine(t) && !AVOID.test(t)) p.unclear.push(pick(lang, `Medicine, please add it below with the name, dose and time: "${raw}"`, `మందు, పేరు, డోస్, సమయంతో కింద జోడించండి: "${raw}"`))
    else if (/\bcheck (?:your |the )?(bp|sugar|blood pressure|blood sugar|weight)\b/.test(t)) p.routines.push(text)
    else if (VISIT.test(t) && !FOOD.test(t)) p.followUps.push({ text })
    else if (HABIT.test(t) && !AVOID.test(t) && !FOOD.test(t.replace(MEALS, ''))) p.routines.push(text) // "walk after dinner"
    else if (FOOD.test(t)) p.nutrition.push(text)
    else p.precautions.push(text)
  }
  return p
}

// ---------------------------------------------------------------- the saved advice, given back

const stop = (x: string) => x.trim().replace(/[.,;]+$/, '')

/** Everything the doctor said, to be read aloud: every running plan, newest first, or one kind of advice from all of them. */
export function adviceText(s: AppState, now: Date, lang: Lang, only?: 'food' | 'habit' | 'care' | 'visit', which?: TreatmentPlan): string {
  const plans = which ? [which] : plansWithAdvice(s, now)
  if (!plans.length) return ''
  if (!only && plans.length > 1) return plans.slice(-3).reverse().map((x) => adviceText(s, now, lang, undefined, x)).join(' ')
  const p = plans[plans.length - 1]
  const all = (k: 'precautions' | 'nutrition' | 'routines' | 'followUps') => (only ? plans.flatMap((x) => x[k]) : p[k]).map(stop)
  const block = (en: string, te: string, items: string[]) => (items.length ? `${pick(lang, en, te)}: ${items.join('. ')}.` : '')
  const meds = only ? [] : s.medicines.filter((m) => m.active && m.planId === p.id).map((m) => [medLabel(m), m.dose, m.times.map((x) => spokenTime(x, lang)).join(', '), foodText(m.withFood, lang)].filter(Boolean).join(', '))
  const body = [
    block('Medicines', 'మందులు', meds),
    !only || only === 'food' ? block('Food', 'ఆహారం', all('nutrition')) : '',
    !only || only === 'care' ? block('Be careful', 'జాగ్రత్తలు', all('precautions')) : '',
    !only || only === 'habit' ? block('Every day', 'రోజూ', all('routines')) : '',
    !only || only === 'visit' ? block('Next visit', 'తర్వాతి విజిట్', all('followUps')) : '',
  ].filter(Boolean).join(' ')
  return body && `${p.doctor ? pick(lang, `This is what ${p.doctor} said.`, `${p.doctor} చెప్పింది ఇది.`) : pick(lang, 'This is what your doctor said.', 'మీ డాక్టర్ చెప్పింది ఇది.')} ${body}`
}

/** Asks for the doctor's own words back. */
const HIS_WORDS = /\b(what|did|does|has|read|repeat|remind|remember)\s+(\w+\s+){0,3}(doctor|dr)\b|\b(em|emi|emani)\s*(chepp|ann)|\bchepp\w*\s*(enti|emiti|em)\b|(ఏం|ఏమి|ఏమని)\s*(చెప్ప|అన్న)|చెప్పి\S*\s*(ఏమిటి|ఏంటి)/
/** "What did the doctor say about food?" `explain`: no AI is there to explain it, so the words themselves are the best answer. */
export function recallAdvice(u: string, s: AppState, now: Date, lang: Lang, explain = false): BrainReply | null {
  const t = normalize(u)
  if (!ASKS.test(t) && !explain) return null
  const said = DOCTOR.test(t) && SPEAKS.test(t)
  const mine = /\b(my|the|naa?|doctor'?s?)\s+(\w+\s+)?(precautions?|diet|advice|instructions?|jagratt\w*)\b|నా (జాగ్రత్త|డైట్)|డాక్టర్ (సలహా|జాగ్రత్త)/.test(t)
  if (!said && !mine) return null
  if (!mine && !HIS_WORDS.test(t) && findTopic(u)) return null // "the doctor said I have a kidney stone, what should I eat": a health question
  const only = /\b(food|diet|eat\w*|drink\w*|tina\w*)\b|ఆహార|తిన|తాగ|డైట్/.test(t) ? 'food' : /\b(exercise|walk\w*|daily|every ?day|routine)\b|వ్యాయామ|నడ|రోజూ/.test(t) ? 'habit'
    : /\b(avoid|precautions?|careful|jagratt\w*)\b|జాగ్రత్త/.test(t) ? 'care' : /\b(come back|next visit|when|visit|test)\b|ఎప్పుడు|మళ్ళీ/.test(t) ? 'visit' : undefined
  const text = adviceText(s, now, lang, only) || adviceText(s, now, lang)
  if (text) return line(lang, text)
  return line(lang, pick(lang, 'I have no doctor\'s advice saved yet. When you are with the doctor, say "The doctor is giving advice, remember it", and I will write down everything.',
    'ఇంకా డాక్టర్ సలహా ఏదీ సేవ్ కాలేదు. డాక్టర్ దగ్గర ఉన్నప్పుడు "డాక్టర్ చెప్పేది గుర్తు పెట్టుకో" అనండి, అన్నీ రాసుకుంటాను.'))
}

// What people eat → the words the doctor's line about it has.
const FOODS = [
  /\b(sweets?|sugar\w*|laddu\w*|jalebi\w*|halwa|cakes?|chocolates?|ice ?creams?|jamun\w*|mysore ?pak|payasam|cool ?drinks?|soft ?drinks?|cola|juice|jaggery)\b|స్వీట్|లడ్డు|జిలేబి|చక్కెర|తీపి|పాయసం|బెల్లం|హల్వా/,
  /\b(salt\w*|pickles?|papads?|appadam\w*|chips|namkeen|mixture|uppu|pachadi|avakaya)\b|ఉప్పు|ఊరగాయ|పచ్చడి|అప్పడ|ఆవకాయ|చిప్స్/,
  /\b(oil\w*|fried|fry|deep ?fry|vadas?|bajj\w*|pakod\w*|pakora\w*|samosas?|poori\w*|puris?|bonda\w*|ghee|butter|biryani)\b|నూనె|వేపుడు|వడ|బజ్జీ|పకోడి|సమోసా|పూరీ|నెయ్యి|బిర్యానీ/,
  /\b(spicy|chill?i\w*|masala|karam)\b|కారం|మిర్చి|మసాలా/,
  /\b(alcohol|beer|whisky|wine|rum|toddy|drinking|mandu kottadam)\b|మద్యం|బీరు|కల్లు/,
  /\b(smok\w*|cigar\w*|beedi\w*|tobacco|gutk?h?a)\b|సిగరెట్|పొగ|బీడి|గుట్కా/,
  /\b(tea|coffee|caffeine)\b|టీ(?![ఀ-౿])|కాఫీ/,
  /\b(meat|non ?-?veg\w*|chicken|mutton|beef|pork|fish|prawns?|red meat)\b|మాంసం|చికెన్|మటన్|చేప|రొయ్య|నాన్ ?వెజ్/,
  /\b(rice|annam)\b|అన్నం/,
  /\b(milk|curd|buttermilk|paneer|dairy|perugu|paalu|majjiga)\b|పాలు|పెరుగు|మజ్జిగ|పనీర్/,
  /\b(eggs?|guddu)\b|గుడ్డు|గుడ్లు/,
  /\b(junk|outside food|hotel food|pizzas?|burgers?|noodles|fast ?food)\b|బయటి? ఆహారం|పిజ్జా|బర్గర్|నూడుల్స్/,
  /\b(fruits?|banana\w*|mango\w*|grapes?|apples?|papaya|pandlu)\b|పండు|పండ్లు|అరటి|మామిడి|ద్రాక్ష/,
]
/** The doctor's lines about this food. `limits`: only those that say no, less or avoid. */
function aboutFood(u: string, s: AppState, now: Date, limits: boolean): string[] {
  const t = normalize(u)
  const groups = FOODS.filter((re) => re.test(t))
  const lines = plansWithAdvice(s, now).flatMap((p) => [...p.nutrition, ...p.precautions])
  // One line for each kind of food: samosa and pickle bring up the oil and the salt, not the salt twice.
  if (limits) return [...new Set(groups.map((re) => lines.find((l) => re.test(normalize(l)) && AVOID.test(normalize(l)))).filter((l) => l !== undefined).map(stop))]
  return [...new Set(lines.filter((l) => groups.some((re) => re.test(normalize(l)))).map(stop))].slice(0, 2)
}

/** "Can I eat jalebi?" without the internet: the doctor's own line about it. `rest`: there is none, so what the doctor did say about food. */
export function foodQuestion(u: string, s: AppState, now: Date, lang: Lang, rest = false): BrainReply | null {
  if (!/\b(can|could|may|should|shall|is it (ok|okay|fine|safe|good))\b.*\b(eat|eating|drink|drinking|have|having|take|taking|smoke)\b|\b(tina|taaga|taga|tinocha|taagocha|tagocha)\w*\b|తినవచ్చా|తినొచ్చా|తాగవచ్చా|తాగొచ్చా|తినాలా/.test(normalize(u))) return null
  const lines = aboutFood(u, s, now, false)
  if (rest && !/\b(medicines?|tablets?|pills?|syrup|\d+ ?mg)\b|మందు|మాత్ర/.test(normalize(u))) {
    const food = plansWithAdvice(s, now).flatMap((p) => p.nutrition).map(stop)
    return food.length ? line(lang, pick(lang, `Your doctor's advice does not mention that. About food it says: ${food.join('. ')}. If you are not sure, ask your doctor.`, `మీ డాక్టర్ సలహాలో అది లేదు. ఆహారం గురించి ఉన్నది: ${food.join('. ')}. సందేహం ఉంటే డాక్టర్‌ని అడగండి.`)) : null
  }
  return lines.length ? line(lang, pick(lang, `Your doctor's advice says: ${lines.join('. ')}. If you are not sure, ask your doctor.`, `మీ డాక్టర్ సలహా: ${lines.join('. ')}. సందేహం ఉంటే డాక్టర్‌ని అడగండి.`)) : null
}

/** Added to a noted meal when the doctor said to keep away from it: a reminder, never a scolding. */
export function mealReminder(actions: Action[], s: AppState, now: Date, lang: Lang): string {
  const ate = actions.filter((a) => a.type === 'meal.add').map((a) => a.text).join(' ')
  const lines = ate ? aboutFood(ate, s, now, true) : []
  return lines.length ? pick(lang, ` Just to remind you, your doctor said: ${lines.join('. ')}.`, ` గుర్తు చేస్తున్నాను, మీ డాక్టర్ చెప్పింది: ${lines.join('. ')}.`) : ''
}
