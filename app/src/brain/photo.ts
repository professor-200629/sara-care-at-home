// Everything around a photo that is not the AI's own answer: what was said before it, the urgent words that come first,
// the true reason when nobody looked at it, and what is kept of it. All offline. The AI part is in claude.ts.
import { getDraftPlan, getDraftReport } from '../core/draft'
import type { Action, AppState, ChatTurn, Lang } from '../core/types'
import type { ReportReading } from './index'
import { aboutNow, analyzeEmergency } from './emergency'
import { aboutSomeoneElse, samePerson } from './health'
import { normalize, pick, TE_SCRIPT } from './text'

/** What stands in the conversation in place of the photo. */
export const PHOTO_SHOWN: [string, string] = ['(showed a photo)', '(ఒక ఫోటో చూపించారు)']
const isMarker = (t: ChatTurn) => t.role === 'user' && PHOTO_SHOWN.includes(t.text)
const LATELY_MS = 10 * 60_000 // older words belong to an earlier conversation, as everywhere in the brain
const lately = (chat: ChatTurn[], now: number) => chat.filter((t) => now - t.at <= LATELY_MS && !isMarker(t))

// ---------------------------------------------------------------- a paper read aloud on the voice screen (Balu, 12 Dec: "fully voice")

/** The AI's whole answer when the photo is a medical paper: then it is read as a paper, not looked at like skin. */
export const isPaper = (text: string) => /^\W*paper\W*$/i.test(text)
/** Her question after reading a paper aloud; the answer is in rules.ts (paperAnswer). Only what was read is kept, never the photo. */
export const KEEP_Q: [string, string] = ['Shall I keep what I read in your reports?', 'నేను చదివింది మీ రిపోర్టుల్లో ఉంచనా?']
/** "Read my report": the camera opens only with a tap, so she asks for the photo and reads it straight away when it comes. */
export const SHOW_PAPER: [string, string] = ["Show me the paper: tap the camera button and take a photo of it, and I'll read it out to you.", 'పేపర్ చూపించండి: కెమెరా బటన్ నొక్కి దాని ఫోటో తీయండి, నేను మీకు చదివి వినిపిస్తాను.']
export const SHOW_PHOTO: [string, string] = ["Show me: tap the camera button and take a clear photo of it in good light, and I'll tell you what I see.", 'చూపించండి: కెమెరా బటన్ నొక్కి, మంచి వెలుతురులో దాని స్పష్టమైన ఫోటో తీయండి, నాకు ఏమి కనిపిస్తుందో చెప్తాను.']
export const SHOW_MED: [string, string] = ["Show me the medicine: tap the camera button and take a photo of the side of the strip or box where the name is printed, and I'll tell you what it is.", 'మందు చూపించండి: కెమెరా బటన్ నొక్కి, స్ట్రిప్ లేదా డబ్బా మీద పేరు ఉన్న వైపు ఫోటో తీయండి, అది ఏ మందో చెప్తాను.']
export const paperSpoken = (r: ReportReading, lang: Lang) => `${r.spoken || r.summary} ${pick(lang, ...KEEP_Q)}`

// ---------------------------------------------------------------- what was said before the photo

/** The person's own sentences that belong to the photo, oldest first; a short answer keeps the question it answers.
 *  `someone`: they are about another person. `others`: they also spoke of somebody else, and that was left out. */
export function beforePhoto(chat: ChatTurn[], now: number): { lines: string[]; someone: boolean; others: boolean } {
  const turns = lately(chat, now)
  const said = turns.filter((t) => t.role === 'user').slice(-8)
  const last = said.at(-1)?.text ?? ''
  const same = last ? [...samePerson(said.slice(0, -1).map((t) => t.text), last), last] : []
  const kept = said.filter((t) => same.includes(t.text))
  const lines = kept.map((t) => {
    const before = turns[turns.indexOf(t) - 1]
    const asked = before?.role === 'sara' && t.text.split(/\s+/).length <= 4 ? before.text.match(/[^.?!]+\?/g)?.at(-1)?.trim() : ''
    return asked ? `Asked "${asked}": ${t.text}` : t.text
  })
  while (lines.join('').length > 1500 && lines.length > 1) lines.shift()
  return { lines, someone: same.some(aboutSomeoneElse), others: kept.length < said.length }
}

// ---------------------------------------------------------------- danger comes before the photo

// Only the same animal is taken back, and only in so many words: "not a cobra" can still be another snake.
const notA = (en: string, rom: string, te: string) => new RegExp(String.raw`(?:^|\b(?:is|was|it'?s|that'?s) )not a ${en}\b|\b(?:wasn'?t|isn'?t) a ${en}\b|(?:^|[.,?!] ?|\b(?:adi|idi) )(?:${rom})(?: kaatu)? kaa?du\b|(?:^|[.,?!] ?|(?:అది|ఇది|కరిచింది|కుట్టింది) )${te}(?: కాటు)? కాదు(?![ఀ-౿])`)
const NOT_A = { snake: notA('snake', 'paamu|pamu|snake', 'పాము'), scorpion: notA('scorpion', 'thelu|telu|scorpion', 'తేలు') }
const SCORPION = /\b(?:scorpion|thelu|telu)\b|తేలు/
const BITER = /\b(?:snake|scorpion|cobra|viper|krait|paamu|pamu|thelu|telu)\b|పాము|తేలు/
const FALSE_ALARM = /\bfalse alarm\b|\bonly (?:testing|a test)\b/
const UNCERTAIN = /\b(?:hope|maybe|may|might|think|thought|sure|if|know)\b|అనుకుంట|తెలియ|\b(?:anukunt\w*|teliy\w*|telid\w*)\b/

/** The one thing to do, or not to do, until help is there. */
const UNTIL_HELP: Record<string, [string, string]> = {
  snakebite: ['Keep still: the bitten arm or leg should not move. Do not cut, suck or tie it.', 'కదలకుండా ఉండండి: కాటు పడిన చేయి లేదా కాలు కదపకండి. కోయకండి, నోటితో పీల్చకండి, గట్టిగా కట్టకండి.'],
  bleeding: ['Press on it firmly with a clean cloth and do not let go.', 'శుభ్రమైన గుడ్డతో గట్టిగా నొక్కి పట్టుకోండి, వదలకండి.'],
  acid_burn: ['Rinse it with a lot of clean running water, for at least twenty minutes.', 'శుభ్రమైన నీటి ధార కింద కనీసం 20 నిమిషాలు కడగండి.'],
}

/** They spoke of an emergency just before the photo, about themselves or anybody: what to say before anything else, or ''. */
export function urgentBeforePhoto(chat: ChatTurn[], lang: Lang, now: number): string {
  const all = lately(chat, now).filter((t) => t.role === 'user').map((t) => t.text)
  const norm = all.map(normalize)
  const end = norm.findLastIndex((t) => FALSE_ALARM.test(t) && !UNCERTAIN.test(t))
  // "It was not a snake" takes back the snake, not the chest pain, and not when they name another one ("not a snake, a scorpion").
  const back = (a: keyof typeof NOT_A, from: number) => norm.some((t, i) => i >= from && NOT_A[a].test(t) && !BITER.test(t.replace(NOT_A[a], '')) && !UNCERTAIN.test(t))
  const said = all.filter((x, i) => i > end && !(analyzeEmergency(x).kind === 'snakebite' && back(SCORPION.test(norm[i]) ? 'scorpion' : 'snake', i)))
  const together = said.filter(aboutNow)
  const red = [...said.map((x) => analyzeEmergency(x)), analyzeEmergency([...samePerson(together.slice(0, -1), together.at(-1) ?? ''), together.at(-1) ?? ''].join('. '))]
    // A bare "help me" named no trouble, and its emergency steps have already run.
    .filter((a) => a.check.level === 'red' && a.kind !== 'help').at(-1)
  if (!red) return ''
  if (red.kind === 'suicide') return pick(lang, "You're not alone. Please call now: 112 if you are in danger, or Tele-MANAS on 14416 to talk to someone, free, any time.",
    'మీరు ఒంటరి కాదు. ఇప్పుడే ఫోన్ చేయండి: ప్రమాదంలో ఉంటే 112కి, ఎవరితోనైనా మాట్లాడాలంటే టెలి-మానస్ 14416కి, ఉచితంగా, ఎప్పుడైనా.')
  const why = red.check.reason && TE_SCRIPT.test(red.check.reason) === (lang === 'te') ? `: ${red.check.reason}` : ''
  const until = UNTIL_HELP[red.kind]
  return pick(lang, `This is urgent${why}. Call 112 now, or go to the nearest hospital at once. Do not wait for the photo: no photo can show that it is safe.`,
    `ఇది అత్యవసరం${why}. ఇప్పుడే 112కి ఫోన్ చేయండి, లేదా వెంటనే దగ్గర్లోని ఆసుపత్రికి వెళ్ళండి. ఫోటో కోసం ఆగకండి: ప్రమాదం లేదని ఫోటో చూసి చెప్పలేం.`) + (until ? ` ${pick(lang, ...until)}` : '')
}

// ---------------------------------------------------------------- why nobody looked at it

/** Why a photo or a paper cannot go to the AI now, or null when it can. */
export const cannotLook = (online: boolean, key: string | null, s: AppState): 'offline' | 'ai_off' | 'no_key' | null =>
  !online ? 'offline' : !s.settings.aiEnabled ? 'ai_off' : !key ? 'no_key' : null

type Text = [string, string]
/** What it was, and what to do about it. Only `unreadable` is the picture's own fault. */
const TROUBLE: Record<string, [Text, Text]> = {
  offline: [['There is no internet right now', 'ఇప్పుడు ఇంటర్నెట్ లేదు'], ['', '']],
  network: [['The internet connection broke off', 'ఇంటర్నెట్ కనెక్షన్ మధ్యలో తెగిపోయింది'], ['Please try again.', 'మళ్ళీ ప్రయత్నించండి.']],
  timeout: [['It took too long and I stopped waiting', 'చాలా సేపు పట్టింది, వేచి ఉండడం ఆపేశాను'], ['Please try again where the internet is better.', 'ఇంటర్నెట్ బాగా ఉన్న చోట మళ్ళీ ప్రయత్నించండి.']],
  ai_off: [['My AI helper is switched off in Settings', 'సెట్టింగ్స్‌లో నా AI సహాయం ఆపేసి ఉంది'], ['', '']],
  no_key: [['For this I need an AI key, and there is none in Settings', 'దీనికి AI కీ కావాలి, సెట్టింగ్స్‌లో ఇంకా కీ లేదు'], ['', '']],
  key_rejected: [['The AI service did not accept the key in Settings', 'సెట్టింగ్స్‌లో ఉన్న కీని AI సర్వీస్ అంగీకరించలేదు'], ['Please check the key there.', 'అక్కడ కీ సరిచూడండి.']],
  no_credit: [['The AI account for this key has no credit left', 'ఈ కీ ఉన్న AI ఖాతాలో క్రెడిట్ అయిపోయింది'], ['It needs new credit first.', 'ముందు ఆ ఖాతాలో క్రెడిట్ వేయాలి.']],
  rate_limited: [['The AI service has had too many questions just now', 'AI సర్వీస్‌కి ఇప్పుడు చాలా ప్రశ్నలు వెళ్ళాయి'], ['Please try again in a minute.', 'ఒక నిమిషం తర్వాత మళ్ళీ ప్రయత్నించండి.']],
  too_long: [['This paper is too long for me to write down at once', 'ఈ పేపర్ ఒకేసారి రాయడానికి చాలా పొడవుగా ఉంది'], ['Please take two photos, the upper half and the lower half, one after the other.', 'పై సగం, కింది సగం విడివిడిగా రెండు ఫోటోలు తీయండి.']],
  service: [['The AI service is not answering right now', 'AI సర్వీస్ ఇప్పుడు స్పందించడం లేదు'], ['Please try again in a little while.', 'కాసేపటి తర్వాత మళ్ళీ ప్రయత్నించండి.']],
  no_answer: [['The AI service gave no answer about it', 'దీని గురించి AI సర్వీస్ జవాబు ఇవ్వలేదు'], ['', '']],
  unreadable: [['Nothing could be read for sure', 'ఏదీ ఖచ్చితంగా చదవడానికి వీలు కాలేదు'], ['Please take the photo again, closer and in good light.', 'మంచి వెలుతురులో, దగ్గరగా మళ్ళీ ఫోటో తీయండి.']],
  picture: [['This phone could not open that picture', 'ఈ ఫోన్ ఆ ఫోటోను తెరవలేకపోయింది'], ['Please choose another one.', 'వేరే ఫోటో ఎంచుకోండి.']],
}
const SO: Record<'photo' | 'report' | 'saved' | 'prescription' | 'text', Text> = {
  photo: ['so I have not looked at your photo.', 'అందుకే మీ ఫోటో చూడలేదు.'],
  report: ['so your report is not read yet, and nothing was saved.', 'అందుకే మీ రిపోర్ట్ ఇంకా చదవలేదు, ఏదీ సేవ్ కాలేదు.'],
  saved: ['so this photo is still not read.', 'అందుకే ఈ ఫోటో ఇంకా చదవలేదు.'],
  prescription: ['so your prescription is not read yet, and nothing was saved.', 'అందుకే మీ ప్రిస్క్రిప్షన్ ఇంకా చదవలేదు, ఏదీ సేవ్ కాలేదు.'],
  text: ['so what you wrote is not read yet, and nothing was saved.', 'అందుకే మీరు రాసింది ఇంకా చదవలేదు, ఏదీ సేవ్ కాలేదు.'],
}

/** Which of the reasons above a code or a thrown error is. An error without a code came from the phone, before anything was sent. */
function reasonOf(why: unknown): string {
  const code = typeof why === 'string' ? why : (why as { code?: unknown } | null)?.code
  if (typeof code === 'string') return code in TROUBLE ? code : /^(blocked|empty|bad_response|no_model)$/.test(code) ? 'no_answer' : 'service'
  return why instanceof Error && why.message === 'unreadable' ? 'unreadable' : 'picture'
}

/** Another photo helps: the picture was the problem, or it shows too much at once. Else the same photo can be tried again. */
export const needsNewPhoto = (why: unknown) => ['picture', 'unreadable', 'too_long'].includes(reasonOf(why))

/** What really went wrong, that it was not looked at, and what to do. `urgent`: the 112 words were just said. */
export function photoTrouble(why: unknown, what: keyof typeof SO, lang: Lang, urgent = false): string {
  const code = reasonOf(why)
  const [reason, todo] = TROUBLE[code]
  const so: Text = code === 'no_answer' && what === 'photo' ? ['so I can say nothing about your photo.', 'అందుకే మీ ఫోటో గురించి ఏమీ చెప్పలేను.'] : SO[what]
  const talk: Text[] = what !== 'photo' || urgent ? [] : [
    ['Tell me in words what you see, and I will help.', 'మీకు కనిపిస్తున్నది మాటల్లో చెప్పండి, నేను సహాయం చేస్తాను.'],
    ['If it is a snake bite, a deep wound or a big burn, do not wait: call 112.', 'అది పాము కాటు, లోతైన గాయం లేదా పెద్ద కాలిన గాయం అయితే ఆగకండి: 112కి ఫోన్ చేయండి.'],
  ]
  return [`${pick(lang, ...reason)}, ${pick(lang, ...so)}`, pick(lang, ...todo), ...talk.map((t) => pick(lang, ...t))].filter(Boolean).join(' ')
}

// ---------------------------------------------------------------- "don't save this photo"

const PIC = String.raw`(?:photos?|pictures?|pics?|images?)`
const THE = String.raw`(?:(?:the|this|that|these|those|my|our|your|a|any|all|of|last|old|report|scan) )*` // nothing else may stand between: "remove the spots in this photo" is about the skin
const NO_SAVE = String.raw`(?:don'?t|do not|never) (?:save|keep|store)`
const TE_PIC = String.raw`ఫ[ోొ]టో(?!ల?లో)`
const TE_NO_SAVE = String.raw`(?:సేవ్\s+(?:చేయ|చెయ్య|చెయ్|చేసుకో)(?:కు|కండి|ొద్దు|వద్దు|కూడదు|\s+వద్దు)|(?:దాచ|ఉంచ)(?:కు|కండి|ొద్దు|వద్దు))(?![ఀ-౿])`
const ROM_NO_SAVE = String.raw`(?:save (?:che?y+|chai)\w*(?:ku|kandi|ddu|kudadu|koodadu)|(?:daa?ch|unch)\w*(?:ku|kandi|ddu))\b`
// A plain command and nothing more. Only this deletes: a question, an "if" or a "don't delete" never does.
const ORDER = new RegExp([
  String.raw`^(?:(?:hey |ok |okay )?sara[, ]+)?(?:(?:please|just|now|kindly|(?:can|could|will|would) you)[, ]+)*(?:${NO_SAVE}|delete|remove|erase|discard|forget) ${THE}${PIC}(?:[, ]+(?:please|now|from (?:my |the |this )?(?:phone|mobile|app|records)|(?:that )?i (?:just )?(?:showed|sent|took)(?: you)?))*[.!? ]*$`,
  String.raw`^(?:సారా[, ]+)?(?:(?:దయచేసి|ఈ|ఆ|నా|ఇప్పుడే|ఇప్పుడు|రిపోర్ట్|నేను చూపించిన) )*${TE_PIC}(?:ను|ని|లు|లను|లని)?\s+(?:(?:దయచేసి|ఇప్పుడే|ఇప్పుడు) )*(?:${TE_NO_SAVE}|డిలీట్ (?:చేయి|చేయండి|చెయ్యి|చెయ్యండి|చెయ్|చేసెయ్(?:యి|యండి)?|చేసేయ్|చేసేయి|చేసేయండి)|తీసే(?:యి|యండి|య్|సెయ్|సేయి|సేయండి)|తీసెయ్(?:యి|యండి)?|తీసివే(?:యి|యండి)|తొలగించు|తొలగించండి|చెరిపే(?:యి|యండి)|చెరిపెయ్)(?: సారా| ప్లీజ్)?[.!? ]*$`,
  String.raw`^(?:sara[, ]+)?(?:(?:please|ee|e|aa|a|naa|na|ippude|ippudu) )*photos?(?:nu|ni|lu)? (?:${ROM_NO_SAVE}|delete (?:che?y+i?|che?y+a?ndi|chese?y+(?:i|andi)?|chai)|tee?se(?:y+i?|y+andi|sey+i?|seyandi)|tolaginch(?:u|andi))(?: sara| please)?[.!? ]*$`,
].join('|'))
// Every other way to speak of saving or deleting a photo: she says how it is and does nothing.
const SPOKEN_OF = new RegExp([
  String.raw`\b${NO_SAVE} ${THE}${PIC}\b|\b${PIC}\b[^.?!]{0,12}\b${NO_SAVE}\b`,
  String.raw`\b(?:delet\w*|remov\w*|eras\w*|discard\w*|(?<!don'?t |not |never )forget) ${THE}${PIC}\b`,
  String.raw`${TE_PIC}\S*\s+(?:\S+\s+)?(?:${TE_NO_SAVE}|డిలీట్|తీసే(?:య|స)|తీసెయ్|తీసివే|తొలగించ|చెరిపే)`,
  String.raw`\bphotos?(?:nu|ni|lu)? (?:\w+ )?(?:${ROM_NO_SAVE}|delete ch\w+|tee?se(?:y|s)\w*|tolaginch\w*)`,
].join('|'))
const ORDER_SHORT = /^(?:(?:hey )?sara[, ]+)?(?:please )?(?:(?:don'?t|do not) (?:save|keep|store)|delete|erase) (?:it|this|that)(?: please| now)?[.! ]*$/ // right after the photo, "it" is the photo
const ASKS_KEPT = new RegExp([
  String.raw`\b(?:did|do|have|will|are|is|was|were|where)\b[^.?!]{0,30}\b${PIC}\b[^.?!]{0,20}\b(?:saved|kept|stored)\b|\bwhere\b[^.?!]{0,20}\b${PIC}\b[^.?!]{0,10}\b(?:go|goes|went)\b`,
  String.raw`\b(?:did|do|will|have) you (?:save|keep|store|saved|kept|stored)\b[^.?!]{0,15}\b${PIC}\b`,
  String.raw`ఫ[ోొ]టో\S*\s+(?:\S+\s+){0,2}?(?:సేవ్\s+(?:చేశావా|చేసావా|చేస్తావా|చేశారా|చేసుకున్నావా|అయిందా|అయ్యిందా|అవుతుందా)|దాచావా|దాస్తావా|ఎక్కడ\s+(?:సేవ్|దాచ|ఉంది|ఉంటుంది))`,
  String.raw`\bphotos?\s+(?:\w+\s+){0,2}?(?:save\s+(?:ches\w*va|ches\w*ra|ayy?indaa?|avuthundaa?|avutundaa?)|daa?chaa?vaa?)\b`,
].join('|'))
export const aboutKeptPhoto = (t: string) => ORDER.test(t) || SPOKEN_OF.test(t) || ASKS_KEPT.test(t)
const JUST_SAVED_MS = 15 * 60_000 // "this photo" is the one just saved, never an old report

/** "Don't save this photo", "did you keep my photo?": what is kept and what is not, for the photo they can mean now. Null: not about that. */
export function photoKept(t: string, s: AppState, history: ChatTurn[], now: Date, lang: Lang): { text: string; actions: Action[] } | null {
  const shown = history.filter(isMarker).at(-1)
  const justShown = !!shown && history.slice(history.indexOf(shown)).filter((x) => x.role === 'user').length <= 2 // the photo, and this sentence
  const wish = ORDER.test(t) || (justShown && ORDER_SHORT.test(t))
  if (!wish && !aboutKeptPhoto(t)) return null
  const say = (en: string, te: string, actions: Action[] = []) => ({ text: pick(lang, en, te), actions })
  const isSaved = (title: string) => say(`The photo of ${title} is saved on this phone, under Records. Say "delete the photo" if you don't want that.`, `${title} ఫోటో ఈ ఫోన్‌లో రికార్డ్స్‌లో సేవ్ అయి ఉంది. వద్దనుకుంటే "ఫోటో డిలీట్ చేయి" అనండి.`)

  const draft = getDraftReport()
  if (draft?.photo) {
    const { title } = draft.reading
    const kept = s.records.some((r) => r.id === draft.replaces && r.imageKey) // it was saved before, unread, and is being read now
    if (!wish) return kept ? isSaved(title) : say(`The photo of ${title} is not saved yet. It is kept only if you tap Save.`, `${title} ఫోటో ఇంకా సేవ్ కాలేదు. మీరు సేవ్ నొక్కితేనే ఉంటుంది.`)
    return kept
      ? say(`I have deleted the photo of ${title} from this phone. If you tap Save, only what I read from it is kept.`, `${title} ఫోటోను ఈ ఫోన్ నుంచి తొలగించాను. మీరు సేవ్ నొక్కితే, నేను చదివింది మాత్రమే ఉంటుంది.`, [{ type: 'photo.forget' }])
      : say(`The photo of ${title} will not be saved. If you tap Save, only what I read from it is kept.`, `${title} ఫోటో సేవ్ కాదు. మీరు సేవ్ నొక్కితే, నేను చదివింది మాత్రమే ఉంటుంది.`, [{ type: 'photo.forget' }])
  }

  const rec = s.records.filter((r) => r.imageKey && now.getTime() - r.at <= JUST_SAVED_MS && r.at > (shown?.at ?? 0)).at(-1)
  if (rec) {
    if (!wish) return isSaved(rec.title)
    const read = !!rec.summary || !!rec.items?.length
    return say(`I have deleted the photo of ${rec.title} from this phone. ${read ? 'What I read from it stays in Records; you can delete that there too.' : 'Nothing of it is left here.'}`,
      `${rec.title} ఫోటోను ఈ ఫోన్ నుంచి తొలగించాను. ${read ? 'నేను దాని నుంచి చదివింది రికార్డ్స్‌లో ఉంటుంది; అది కూడా అక్కడే తొలగించవచ్చు.' : 'ఇక్కడ దానిది ఏమీ మిగల్లేదు.'}`, [{ type: 'photo.forget', recordId: rec.id }])
  }

  if (!shown && s.records.some((r) => r.imageKey)) return say('The photos of your reports are still saved on this phone, under Records. To delete one, open it and tap Delete there.', 'మీ రిపోర్టుల ఫోటోలు ఇంకా ఈ ఫోన్‌లో రికార్డ్స్‌లో ఉన్నాయి. ఒకటి తొలగించాలంటే, దాన్ని తెరిచి అక్కడ తొలగించు నొక్కండి.')
  const plan = getDraftPlan()?.photo
  return say(
    `A photo you show me is not saved on this phone. To look at it, I send it once to the AI service, Claude; how long it stays there is in their own rules. ${plan ? 'Only the plan you confirm is kept.' : s.settings.memoryConsent ? 'What we say about it stays under Earlier.' : 'What we say about it is under Earlier until the app is closed.'}`,
    `మీరు చూపించిన ఫోటో ఈ ఫోన్‌లో సేవ్ కాలేదు. చూడడానికి దాన్ని ఒకసారి AI సర్వీస్ అయిన Claudeకి పంపుతాను; అక్కడ ఎంతకాలం ఉంటుందో వాళ్ళ నియమాల్లో ఉంటుంది. ${plan ? 'మీరు నిర్ధారించిన ప్లాన్ మాత్రమే ఉంటుంది.' : s.settings.memoryConsent ? 'దాని గురించి మనం మాట్లాడింది "ఇంతకుముందు"లో ఉంటుంది.' : 'దాని గురించి మనం మాట్లాడింది యాప్ మూసేవరకు "ఇంతకుముందు"లో ఉంటుంది.'}`)
}
