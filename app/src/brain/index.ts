// Sara's brain: the ONLY module that decides what Sara says and which actions to take.
// Public API below is a contract used by the UI. Keep these names and signatures.
//
// respond(): 1. emergency check, offline, first (RED returns at once, no AI). 2. offline rules for everyday tasks.
// 3. Claude when online, a key is set and AI is on. 4. otherwise Sara's own health answers (health/), which need no internet.
// 5. otherwise an offline fallback that says what still works.
import { aboutNow, analyzeEmergency, detectEmergency as detect, rank } from './emergency'
import { familyText } from './familytext'
import { chatReply, explainReportAi, lookAtPhotoAi, planFromTextAi, readPlanPhotoAi } from './claude'
import { foodQuestion, isAdvice, mealReminder, noteTurn, recallAdvice, startNotes } from './doctor'
import { aboutNumber, meant, whichNumber } from './health/numbers'
import { aboutSomeoneElse, answersTo, bareFact, findTopic, firstAid, goOn, guessTopics, healthReply, maybeUrgent, NOTED, openTalk, saidLately, samePerson, namesSomeone, together } from './health'
import { ASKS as NEXT } from './health/ask'
import { fitText, forPerson, painTablet, strokeAgain, withIllness } from './person'
export { cannotLook, isPaper, needsNewPhoto, paperSpoken, PHOTO_SHOWN, photoTrouble, SHOW_PAPER, urgentBeforePhoto } from './photo'
import { answerPlace, placesReply } from './places'
import { reminderReply } from './reminders'
import { amberReply, fallbackReply, offlineReply, redReply, repeatReply, requests, picksDoses } from './rules'
import { HAS_DIABETES, looksLow, saysDiabetes } from './signs'
import { inTelugu } from './loans'
import { complains, normalize, pick, replyLang, writtenLang } from './text'
import type { AppState, BrainInput, BrainReply, DraftPlan, EmergencyCheck, HealthRecord, Lang, Profile } from '../core/types'

/** Runs on every utterance BEFORE anything else, offline, in under 5 ms. `writing`: Sara is taking down a doctor's words. */
export function detectEmergency(text: string, writing = false): EmergencyCheck {
  return writing && isAdvice(text) ? { level: 'none', reason: '', matched: [] } : detect(text)
}

/** How urgent: nothing, a doctor today, a hospital now, an emergency. */
const SICK = /(?<!\bfall )\b(sick|ill|unwell|not (feeling )?well|b(a|aa)g(a|o|aa)ledu)\b|బాగోలేదు|బాగాలేదు|బాలేదు/i
const WORRY = ['sleep-problems', 'stress-anxiety', 'low-mood']
const LATELY = /\b(lately|nowadays|these days|always|every day|about everything|for nothing|no reason|enduko|roju|rojuu|eppudu|untundi|unnayi)\b|రోజూ|ఎప్పుడూ|ఎందుకో|ఉంటుంది|ఈ మధ్య/i
const ASKS = /\?|\b(is it|is this|can i|should i|how|what|why|normal|ela|enduku|emi|em|emiti)\b|ఏం|ఏమి|ఎలా|ఎందుకు/i

const STILL = ['unresponsive', 'not_breathing', 'silent', 'after_fall']
const ANIMAL = /^(?:(?:my|our|the|this|maa?|naa?|aa|ee) )?(?:\w+ )?(?:dog|cat|puppy|kitten|hen|cow|buffalo|goat|parrot|rabbit|fish|plant|tree|kukka|pilli|kodi|aavu|gede|meka|chilaka|mokka|chettu)\b|^(?:(?:మా|నా|ఆ|ఈ) )?(?:\S+ )?(?:కుక్క|పిల్లి(?!కి జ్వ)|కోడి|ఆవు|గేదె|మేక|చిలుక)|మొక్క (?:\S+ )?(?:వాడి|ఎండి)/i
/** A reason to say nothing that is no illness. */
const QUIET = /\b(angry|anger|fight|fought|quarrel\w*|called|calling|phone|meeting|office|class|exam|movie|kopam\w*|godava\w*|alig\w*)\b|కోపం|గొడవ|అలిగ|ఫోన్|మీటింగ్|పరీక్ష/i
/** The last thing said was about an animal or a plant, and the new sentence names no person: it goes on about that. */
const ofAnimal = (before: string, now: string) => ANIMAL.test(normalize(before)) && !/\b(bit|bitten|bite|scratch\w*|karich\w*|geer\w*)\b|కరిచ|గీరి/.test(normalize(before)) && !namesSomeone(normalize(now).replace(/\b(he|she|him|her|his|it)\b/g, '')) && !/\b(i|me|my|naa|naaku|naku|nannu)\b|నాకు|నన్ను|నేను/.test(normalize(now))

const saraSaid = (input: BrainInput) => input.history.filter((x) => x.role === 'sara').at(-1)?.text ?? ''

/** Decide Sara's reply: emergency check → offline rules → Claude (when online, key set, AI enabled) → offline fallback. */
export async function respond(input: BrainInput): Promise<BrainReply> {
  input = meant(input)
  return forPerson(input, await decide(input))
}
async function decide(input: BrainInput): Promise<BrainReply> {
  let lang = input.lang ?? replyLang(input.utterance, input.state.profile.language)
  if (!input.utterance.trim()) return { text: pick(lang, "I'm here.", 'నేను ఇక్కడే ఉన్నాను.'), lang, actions: [], source: 'rules', listenAgain: false }

  let danger = analyzeEmergency(input.utterance)
  // She is asking one question after another ("Is it on the left?"): what was said so far and this answer are checked together too.
  const talk = input.notes ? null : openTalk(input)
  const request = !!talk && requests(normalize(input.utterance))
  const someoneNew = !!talk && !samePerson([talk.said], input.utterance).length // "my stomach hurts" … "my son has fever"
  const answers = !!talk && !request && !someoneNew && answersTo(talk, input)
  if (talk && !request && !someoneNew) {
    if (!input.lang && talk.lang === 'te' && !/\b(?:i|i'm|my|the|is|am|have|has|it)\b/i.test(input.utterance)) lang = 'te' // "kinda", "8": an answer to a Telugu question gets Telugu, "my sugar is 150" English
    const before = Math.max(rank(danger), rank(analyzeEmergency(talk.said)))
    const more = input.utterance.trim().split(/\s+/).length > 4 ? `${talk.first}${/^(no|not|without)\b/i.test(input.utterance.trim()) ? '.' : ''} ${input.utterance}` : '' // "my knee hurts" … "it is hot and I have fever"; "since morning" is only an answer
    for (const whole of [together(talk, input.utterance), more].map(analyzeEmergency)) if (rank(whole) > Math.max(before, rank(danger))) danger = whole
  }
  // "My son has fever" … "he is two months old". Each is calm alone. What was already warned about is not said a second time.
  const lately = input.notes || !aboutNow(input.utterance) || picksDoses(input.utterance, input.history, input.now) ? [] : saidLately(input).filter(aboutNow)
  const said = samePerson(lately, input.utterance)
  if (lately.length) {
    // "My chest" … "it is paining": two or three words run on into the next sentence.
    const whole = (xs: string[]) => {
      const runOn = analyzeEmergency(xs.reduce((a, b) => (a ? a + (a.split(/[.] /).at(-1)!.split(' ').length <= 3 ? ' ' : '. ') + b : b), '')), apart = analyzeEmergency(xs.join('. '))
      return rank(apart) > rank(runOn) ? apart : runOn // "బాబుకి 5 రోజులు" … "జ్వరం": five days old, not a fever of five days
    }
    const all = whole([...said, input.utterance])
    if (rank(all) > Math.max(rank(danger), rank(whole(said)))) danger = all
    // "My chest burns" … "my wife is not at home" … "sweating a lot"; "I took something" … "don't tell my mother": nobody else is said to be ill, so an emergency counts for anyone.
    if (rank(danger) < 3 && said.length < lately.length && (!namesSomeone(input.utterance) || !complains(normalize(input.utterance)))) {
      const anyone = whole([...lately, input.utterance])
      if (rank(anyone) === 3 && rank(whole(lately)) < 3) danger = anyone
    }
  }
  // Diabetes she knows about, from the profile, the medicines or this talk: "I am shaking and sweating" can be low sugar without the word.
  if (!input.notes && rank(danger) < 2 && danger.kind !== 'sugar_low' && aboutNow(input.utterance)) {
    const OWN = 'I have diabetes', { profile, medicines } = input.state
    const about = samePerson([OWN, ...lately], input.utterance), own = about.filter((x) => x !== OWN).map(normalize), now = normalize(input.utterance)
    const knows = own.some(saysDiabetes) || (about[0] === OWN && HAS_DIABETES.test([...profile.conditions, ...medicines.filter((m) => m.active).map((m) => m.name)].join(', ')))
    const first = looksLow(now) ? [] : own.filter((x) => !looksLow(x) && looksLow(`${x}. ${now}`)).slice(-1) // "I am sweating" … "my hands are shaking"
    const low = knows && (first.length || looksLow(now)) ? analyzeEmergency([OWN, ...first, input.utterance].join('. ')) : danger
    if (low.kind === 'sugar_low') danger = low
  }
  // Cancer or a transplant she knows about: any fever is for a hospital, now. A sick heart: "gas in the chest" is chest pain.
  const weak = !input.notes && rank(danger) < 2 && aboutNow(input.utterance) ? withIllness(input) : null
  const fever = weak ? analyzeEmergency(weak) : danger
  if (fever.kind === 'weak_defence' || fever.check.level === 'red') danger = fever
  if (!input.notes && rank(danger) < 3 && strokeAgain(input)) danger = analyzeEmergency('my left arm and leg are suddenly weak')
  const before = saidLately(input).at(-1) ?? ''
  if ((STILL.includes(danger.kind) && ofAnimal(before, input.utterance)) || (danger.kind === 'silent' && QUIET.test(normalize(before)))) danger = analyzeEmergency('') // "my dog is on the sofa" … "he is not waking up"
  if (danger.check.level === 'red' && !(input.notes && isAdvice(input.utterance))) return redReply(danger, lang)

  const note = () => { const t = findTopic(input.utterance, input); return [painTablet(input, 'en'), t && fitText(input, t.en)].filter(Boolean).join(' ') || undefined }
  const ai = input.online && !!input.aiKey?.trim() && input.state.settings.aiEnabled
  if (input.notes) return noteTurn(input, lang, ai)
  if (danger.check.level === 'amber') {
    if (ai && danger.kind !== 'dying' && !danger.sign?.alone) { // "I feel like dying": the numbers at once, the same with and without internet
      try {
        const r = await chatReply(input, lang, danger, note())
        if (r.actions.some((a) => a.type === 'emergency.start')) return redReply(danger, lang) // the AI saw it is urgent: no questions, get help
        return { ...amberReply(danger, input.state, lang, r.text), actions: r.actions, source: 'ai' }
      } catch {
        // The offline line below already says what matters.
      }
    }
    if (danger.sign?.until || danger.sign?.first) return amberReply(danger, input.state, lang)
    return amberReply(danger, input.state, lang, firstAid(danger.kind, input.utterance, lang) ?? (talk ? firstAid(danger.kind, talk.said, lang) : undefined)) // "a dog bit me": doctor today, and what to do until then
  }

  const asked = startNotes(input.utterance, lang) ?? repeatReply(input, lang) ?? familyText(input, lang) ?? reminderReply(input, lang, ai)
    ?? (answers ? (talk.own || !ai ? goOn(talk, input) : null) : (await placesReply(input, lang)) ?? recallAdvice(input.utterance, input.state, input.now, lang))
  if (asked) return asked

  let ruled = answers ? null : offlineReply(input, lang) // "yes, I can't sleep" answers Claude's question: no Night Guide
  if (ruled) ruled = { ...ruled, text: ruled.text + mealReminder(ruled.actions, input.state, input.now, lang) }
  const first = ruled?.actions.length === 1 ? ruled.actions[0] : null
  const guess = first && guessTopics(input.utterance)
  const about = first && (findTopic(input.utterance) ?? (guess?.length === 1 ? guess[0] : null))?.id
  const day = input.now.getHours() >= 6 && input.now.getHours() < 20
  const someone = aboutSomeoneElse(input.utterance)
  const another = first?.type === 'checkin.add' && someone
  if (someone && !(first && findTopic(input.utterance)) && (another || (!ruled && SICK.test(input.utterance) && !findTopic(input.utterance)))) {
    const well = another && first.feeling > 2
    const text = well ? pick(lang, "That's lovely to hear.", 'విని సంతోషంగా ఉంది.')
      : pick(lang, "I'm sorry to hear that. Tell me what is troubling them, and I will tell you what helps.", 'అయ్యో. వారికి ఏం ఇబ్బందిగా ఉందో చెప్పండి, ఏం చేస్తే మంచిదో చెప్తాను.')
    return { text, lang, actions: [], source: 'rules', listenAgain: !well }
  }
  if (first && about && (
    // "Amma has fever" is not the speaker's own symptom: it stays out of their check-in, and still gets its answer.
    another
    // "My stomach hurts after I ate biryani" is not a meal to note. "I ate a boiled egg" is.
    || (first.type === 'meal.add' && complains(normalize(input.utterance)))
    // "No interest in sex, is it ok?" is a question, not "I feel ok".
    || (first.type === 'checkin.add' && !first.symptoms.length && first.feeling > 2 && ASKS.test(input.utterance))
    // "I'm scared I will fall" is about falling. Fear by itself, or with sleep and worry, is for Night Guide.
    // "Anxious about everything lately", said by day, is a health question too.
    || (first.type === 'nightguide.start' && (!WORRY.includes(about) || (day && LATELY.test(input.utterance))))
  )) ruled = null
  // "There is blood in my motion and I'm scared": she is unsure what it is, but it is not a night to sit through. She asks.
  if (first?.type === 'nightguide.start' && !about && guess?.length && !guess.some((t) => WORRY.includes(t.id)) && input.utterance.trim().split(/\s+/).length >= 7) ruled = null
  // "I have a headache" is noted in the check-in by the rules. Noting it is not an answer: the health answer follows.
  const noted = ruled?.actions.length === 1 && ruled.actions[0].type === 'checkin.add' && (ruled.actions[0].symptoms.length > 0 || ruled.actions[0].feeling <= 2) ? ruled.actions[0] : null
  // "My sugar is 110": the number back and what it means. "I took my tablets and my sugar is 140": both.
  const inWords = inTelugu(input.utterance) // "షుగర్ నూట యాభై"
  const number = aboutNumber(input, lang) ?? (inWords ? aboutNumber({ ...input, utterance: inWords }, lang) : null)
  if (ruled && !noted) return number ? { ...ruled, text: `${ruled.text} ${number.text}`, listenAgain: ruled.listenAgain || number.listenAgain } : ruled

  const offline = (why: Parameters<typeof fallbackReply>[0]): BrainReply => {
    const own = ruled ? null : foodQuestion(input.utterance, input.state, input.now, lang) ?? recallAdvice(input.utterance, input.state, input.now, lang, true)
    if (own) return own
    const urgent = number && input.utterance.trim().split(/\s+/).length < 8 ? '' : maybeUrgent(input.utterance, lang) // "my pulse is 72" says it all
    if (number && !number.more) return { ...number, text: `${urgent}${noted ? `${pick(lang, ...NOTED)} ` : ''}${number.text}`, actions: noted ? [noted] : [] }
    const which = number ? null : whichNumber(input, lang)
    if (which) return which
    const h = bareFact(input, lang) ?? healthReply(input, lang, !!noted)
    const tablet = ruled ? null : painTablet(input, lang) // "can I take a painkiller for my knee": first the tablet, then the knee
    if (tablet) {
      const last = saraSaid(input), open = Object.values(NEXT).find((q) => q.some((x) => last.includes(x))) ?? NEXT.place // in the middle of her questions: back to the one that is still open
      const known = !talk && findTopic(input.utterance) ? h : null
      return { text: `${urgent}${tablet} ${known?.text ?? pick(lang, ...open)}`, lang, actions: [], source: 'rules', listenAgain: known?.listenAgain ?? true }
    }
    return h ? { ...h, text: urgent + (number ? `${number.text} ` : '') + h.text, actions: noted ? [noted] : [] } : ruled ?? foodQuestion(input.utterance, input.state, input.now, lang, true) ?? fallbackReply(why, lang)
  }
  if (!ai) return offline(!input.online ? 'offline' : !input.state.settings.aiEnabled ? 'ai_off' : 'no_key')
  try {
    const r = await chatReply(input, lang, undefined, aboutNumber(input, 'en')?.text ?? note())
    if (r.place) return await answerPlace(r.place, input, writtenLang(r.text, lang))
    const again = r.actions.some((a) => a.type === 'checkin.add') // the AI noted it itself
    const text = noted && !again ? `${pick(lang, "I've noted it in today's check-in.", 'ఈరోజు చెక్-ఇన్‌లో నోట్ చేశాను.')} ${r.text}` : r.text
    return { text, lang: writtenLang(r.text, lang), actions: noted && !again ? [noted, ...r.actions] : r.actions, source: 'ai', listenAgain: r.listenAgain }
  } catch {
    return offline('ai_error')
  }
}

export interface ReportReading {
  title: string
  kind: HealthRecord['kind']
  summary: string
  spoken?: string // what Sara says aloud about it on the voice screen; never stored
  items: NonNullable<HealthRecord['items']>
  missing?: string
  questions: string[]
}

/** Read a prescription / treatment photo into a draft plan for the person to confirm. Throws on failure. */
export async function readPlanPhoto(imageBase64: string, mime: string, aiKey: string, lang: Lang): Promise<DraftPlan> {
  return readPlanPhotoAi(imageBase64, mime, aiKey, lang)
}

/** Turn dictated / typed doctor's instructions into a draft plan. Throws on failure. */
export async function planFromText(text: string, aiKey: string, lang: Lang): Promise<DraftPlan> {
  return planFromTextAi(text, aiKey, lang)
}

/** Look at a photo the person shows of a health problem (a rash, a swelling, a wound) and answer as in a consultation, with what they said before it. Throws on failure. */
export async function lookAtPhoto(imageBase64: string, mime: string, aiKey: string, lang: Lang, state: AppState): Promise<string> {
  return lookAtPhotoAi(imageBase64, mime, aiKey, lang, state)
}

/** Explain a medical report photo in simple words, with questions for the doctor. Throws on failure. */
export async function explainReport(imageBase64: string, mime: string, aiKey: string, lang: Lang, profile: Profile): Promise<ReportReading> {
  return explainReportAi(imageBase64, mime, aiKey, lang, profile)
}
