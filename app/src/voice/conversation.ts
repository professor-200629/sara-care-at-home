// The conversation loop, shared by every screen: listen → think → act → speak → listen again.
// One tap opens a talk: after every answer Sara listens again, and a pause to think does not end it. "Bye", Stop, another screen or a
// long silence does. Hands-free (Settings): while the app is open and no talk runs she waits for her name ("Hey Sara"). What the
// microphone hears while she waits is searched for her name and dropped.
import { useSyncExternalStore } from 'react'
import { cannotLook, detectEmergency, explainReport, isPaper, lookAtPhoto, paperSpoken, PHOTO_SHOWN, photoTrouble, respond, SHOW_PAPER, urgentBeforePhoto } from '../brain'
import { ASK_ALL } from '../brain/doctor'
import { dailyHello } from '../brain/rules'
import { afterMove } from '../core/grow'
import { afterWake } from '../brain/text'
import { setDraftReport } from '../core/draft'
import { preparePhoto } from '../core/images'
import { getState, performAction, setState } from '../core/store'
import { uid } from '../core/time'
import type { Action, BrainReply, Lang } from '../core/types'
import * as native from '../native/bridge'
import { ears } from './hear'
import type { LightMode } from './Light'

export interface ConvState {
  mode: LightMode
  waiting: boolean // the microphone is open for Sara's name only
  mic: boolean // the microphone is open for what the person says: also while she thinks
  partial: string // what the person is saying right now
  heard: string // last full sentence from the person
  photo?: string // the address of the photo that `heard` stands for, in memory only; '' when there is none
  reply: string // last thing Sara said
  keep: boolean // she listens again right after her answer: it stays on the screen, to be read while answering
  replySource: BrainReply['source'] | null
  error: string | null
  deaf: boolean // the talk is in Telugu and there is no internet: she hears English only
  muted: boolean // the microphone is open, but the phone gives it pure silence
  notes: string[] | null // what the doctor said so far, while Sara writes it down; null when she is not writing
}

let conv: ConvState = { mode: 'idle', waiting: false, mic: false, partial: '', heard: '', reply: '', keep: false, replySource: null, error: null, deaf: false, muted: false, notes: null }
const listeners = new Set<() => void>()
let waitTimer = 0
let screenOn = false
function set(p: Partial<ConvState>) {
  if (p.heard !== undefined) { // a photo belongs to its own question only
    if (conv.photo) URL.revokeObjectURL(conv.photo)
    p = { photo: '', ...p }
  }
  conv = { ...conv, ...p }
  listeners.forEach(l => l())
  // Whenever Sara falls idle she goes back to waiting for her name, and the talk is over: the next one starts in no particular language.
  // Any other state takes the microphone from the wait.
  if (p.mode === 'idle') { waitSoon(); spoken = wish = null }
  else if (p.mode) window.clearTimeout(waitTimer)
  // A talk with pauses in it must not end because the phone switches its screen off.
  const awake = conv.mode !== 'idle' || !!conv.notes
  if (awake !== screenOn) { screenOn = awake; native.keepScreenOn(awake, 'talk') }
}
export function useConversation() {
  return useSyncExternalStore(l => { listeners.add(l); return () => listeners.delete(l) }, () => conv)
}
export const getConversation = () => conv

/** What the microphone does right now, for the page: 'open' only while words can really be heard (also while she waits for her name). */
export function micState(c: ConvState): 'open' | 'closed' | 'muted' | 'no_permission' | 'no_service' {
  if (c.error === 'no_permission') return 'no_permission'
  if (c.error === 'unavailable') return 'no_service'
  if (!c.mic && !c.waiting) return 'closed'
  return c.muted ? 'muted' : 'open'
}
export const level = { current: 0 } as React.RefObject<number> & { current: number }

// UI-side actions (navigation, emergency, calls, plan confirm) are wired in by App.
export interface UiHandlers {
  onAction(a: Action): void
  onWake(): void // Sara heard her name: bring the voice screen up
  canWait(): boolean // false where Sara must not wait for her name (welcome screens, a running emergency)
}
let ui: UiHandlers = { onAction: () => {}, onWake: () => {}, canWait: () => false }
export function setUiHandlers(h: UiHandlers) { ui = h }

let listenAgainAfterSpeech = false
let listenAfterMic = false
let noMatchCount = 0
let speakId = ''
let silent = false // this turn was typed: whoever types may not be able to have sound
const speakWaiters = new Map<string, (finished: boolean) => void>()

export function online() { return navigator.onLine }

// ---------------- one talk ----------------
// The microphone is Sara's own session without the phone's start and stop sounds (native.startTalking), each sentence a "segment".
// It stays open while she thinks and is closed while she speaks. In a browser and on Android before 13 it takes one sentence at a time.
const TALK_SILENCE = 150_000 // nobody has said anything for so long: the talk ends without a word
let live = false // that session is running
let silentMic = false // the last session made no sound: only such a one is opened again by itself
let saying = false // words are coming in, the sentence is not complete yet
let turn = 0 // goes up with every sentence, tap and stop: an answer to an older one neither speaks nor acts
let silenceTimer = 0
let faultAt = 0

// English or Telugu, sentence by sentence: she answers in the language he has just used, or in the one he asked for.
let spoken: Lang | null = null // what he spoke last; null: nothing yet
let wish: Lang | null = null // "speak in Telugu": until he speaks it himself
const lang = () => wish ?? spoken ?? getState().profile.language
let byName = false // the sentence began with her name: Telugu hears the seconds before it too, and writes her name as "కీసర" or "రారా"
// shortcut: a first word "సరే" right after her name goes too; tell her name apart by the time it was said if that ever matters.
const TE_NAME = /^(?:(?:హే|హాయ్|ఏ|ఈ)\s+)?\S*(?:సార|సర|రారా)\S*\s*/
const both = ears(lang, text => heard({ type: 'stt', state: 'partial', text }), s => {
  if (byName && s.lang === 'te') s.text = s.text.replace(TE_NAME, '')
  byName = false // only the first sentence
  if (s.text) { spoken = s.lang; if (spoken === wish) wish = null }
  // Unsure hearing never hides an emergency: if it can also be heard as one, it is one.
  const red = s.text && detectEmergency(s.text).level === 'red' ? null : s.others.find(x => detectEmergency(x).level === 'red')
  heard({ type: 'stt', state: 'segment', text: red ?? s.text })
}, native.nextSentence)

/** Somebody is there: the long silence starts again. */
function heardSomebody() {
  window.clearTimeout(silenceTimer)
  silenceTimer = window.setTimeout(() => { if (conv.mode === 'listening' && !conv.notes) stop() }, TALK_SILENCE)
}

/** Whatever she is working out now is not wanted any more. */
function dropAnswer() { turn++; turning = false }

function openMic() {
  wake = woke = open = saying = false
  dictating = !!conv.notes
  live = !dictating
  both.reset()
  if (conv.deaf) set({ deaf: false })
  if (dictating) native.startListening(lang(), true)
  else native.startTalking(lang())
}

// ---------------- "Hey Sara" ----------------
// While the app is open and Sara is idle, the microphone listens for her name in one long, silent session, each sentence a "segment"
// (in a browser and on Android before 13: in short ones, one after another).
let wake = false // the running (or last) session waits for her name
let woke = false // …and her name was heard in it: the rest of that sentence is for Sara
let open = false // a waiting session is running
let micSeen = false // in a browser: the person has let the microphone in once (the phone reports its permission itself)

/** May Sara listen without a tap? Never asks for the microphone by itself. */
const handsFree = () => getState().settings.handsFree && native.canListen() && (native.permissions()?.mic ?? micSeen)

function waitSoon(ms = 400) {
  window.clearTimeout(waitTimer)
  waitTimer = window.setTimeout(() => {
    if (open || reading) return
    if (conv.mode !== 'idle' || document.visibilityState !== 'visible' || !ui.canWait() || !handsFree()) {
      if (conv.waiting) set({ waiting: false })
      return
    }
    wake = true; woke = false; open = true
    native.startWaiting(getState().profile.language)
  }, ms)
}

/** A waiting session: only Sara's name counts. Everything else ends here: not shown, not stored, not answered. */
function whileWaiting(e: Extract<native.NativeEvent, { type: 'stt' }>) {
  if (e.state === 'ready') { if (!conv.waiting && conv.mode === 'idle') set({ waiting: true }) }
  else if (e.state === 'partial' || e.state === 'segment' || e.state === 'final') {
    const said = conv.mode === 'idle' ? afterWake(e.text) : null
    if (said === null) { if (e.state === 'final') waitSoon(); return }
    woke = true
    both.reset()
    byName = true
    native.hearBoth()
    native.vibrate(30)
    ui.onWake()
    set({ mode: 'listening', waiting: false, mic: true, partial: said, heard: '', reply: '', error: null })
    if (e.state !== 'partial') called(said, e.state === 'segment')
  }
  // Silence: listen again at once. A fault (no network, recognizer busy): try again in a while, never in a tight loop.
  else if (e.state === 'error') {
    const deaf = e.error === 'language_unavailable' // Telugu without internet: the phone cannot hear it, so the page must not say "say Hey Sara"
    if (deaf && conv.waiting) set({ waiting: false })
    waitSoon(deaf ? 30_000 : /^(no_match|silence|interrupted)$/.test(e.error) ? 300 : 5000)
  }
}

/**
 * "Hey Sara" was heard while Sara was closed (Android: WakeService). The voice screen opens and she listens for the question once
 * the page can be seen (a locked phone is unlocked first), within a minute; later it is no longer an answer to her name.
 */
let wokenUntil = 0
export function woken() {
  wokenUntil = Date.now() + 60_000
  wokenNow()
}
function wokenNow() {
  if (document.visibilityState !== 'visible' || Date.now() > wokenUntil) return
  wokenUntil = 0
  if (conv.mode !== 'idle' || !ui.canWait()) return
  ui.onWake()
  listen()
}
document.addEventListener('visibilitychange', wokenNow)

/** The sentence with her name is complete. The session goes on (`running`): from here on it is an open talk. */
function called(said: string, running: boolean) {
  if (said || (running && !conv.notes)) { wake = woke = open = false; live = running; heardSomebody() }
  if (said) void handleUtterance(said, true)
  else if (!live) listen() // only her name so far: now she listens for the question
}

// ---------------- a reminder rings while the app is open ----------------
// Android reads it aloud. Until it has, the microphone stays closed: Sara would hear herself and answer.
let reading: Promise<void> | null = null
let readDone = () => {}
let readTimer = 0
let resume: (() => void) | null = null // she was listening, or was about to: she goes on afterwards

function ring(alarm = false) {
  if (conv.mode === 'listening') resume = () => listen()
  if (conv.mode === 'listening' || open || live) native.stopListening()
  window.clearTimeout(readTimer)
  readTimer = window.setTimeout(() => readDone(), alarm ? 11 * 60_000 : 40_000) // the end was never reported: do not stay deaf
  reading ??= new Promise(resolve => {
    readDone = () => {
      window.clearTimeout(readTimer)
      const go = resume
      reading = null; resume = null; readDone = () => {}
      resolve()
      if (go && (conv.mode === 'idle' || conv.mode === 'listening')) go()
      else waitSoon()
    }
  })
}

// ---------------- writing down what the doctor says ----------------
// Sara stays silent between the lines and the microphone stays open: a doctor does not wait for it (opening it again after
// each line lost whole sentences in a real try). In a browser it is opened again after each line. Pauses are normal (the doctor writes, examines): only after a long silence does she ask once whether that was all, and then finishes by herself.
// shortcut: the lines live in memory until the confirm screen; save them on the phone if Android is ever seen closing Sara mid-visit.
const QUIET_ROUNDS = 6 // silent microphone sessions of about 5 to 8 s each
let quiet = 0
let askedAll = false
let dictating = false // one nonstop microphone session is running
let turning = false // an answer is being worked out
let noteEnd = 0 // she was told to stop writing; the last words may still be on their way from the microphone

/** The stop button or Back while she writes: take the last words, then sort everything. */
export function finishNotes() {
  if (noteEnd || conv.mode === 'thinking') return
  if (conv.mode !== 'listening') { void endNotes(''); return }
  noteEnd = window.setTimeout(() => void endNotes(''), 1500)
  native.stopListening()
}
function endNotes(last: string) {
  window.clearTimeout(noteEnd)
  noteEnd = 0
  return handleUtterance(`${last}${last && '. '}that's all`, true, silent)
}
function silenceInNotes() {
  if (++quiet < QUIET_ROUNDS) { listen(); return }
  quiet = 0
  if (askedAll || !conv.notes?.length) { void endNotes(''); return }
  askedAll = true
  void say(ASK_ALL[lang() === 'te' ? 1 : 0], true, lang())
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') { if (conv.notes && conv.mode === 'idle') listen(); else if (conv.mode === 'idle') waitSoon() }
  else if ((open && !woke) || live) native.stopListening() // never listen behind another app or tab
})
// The first wait starts once the first screen stands and its warm-up is over (main.tsx).
waitSoon(2500)

native.onNative(e => {
  if (e.type === 'stt' && e.state === 'muted') { if (e.muted) level.current = 0; set({ muted: e.muted }) }
  else if (e.type === 'stt' && e.state === 'deaf') { both.deaf(); if (lang() === 'te' && !conv.deaf) set({ deaf: true }) }
  else if (e.type === 'stt' && (e.state === 'partial' || e.state === 'segment') && e.lang) {
    if (e.lang === 'te' && conv.deaf) set({ deaf: false })
    if (live || wake) both.hear({ ...e, state: e.state })
  } else heard(e)
})

function heard(e: native.NativeEvent) {
  if (e.type === 'stt') {
    if (e.state === 'ready') { micSeen = true; silentMic = !!e.silent; if (conv.muted) set({ muted: false }) } // a new session reports it again
    if (e.state === 'final' || e.state === 'error') { open = dictating = live = saying = false; if (conv.mic) set({ mic: false }) }
    if (wake && !woke) { whileWaiting(e); return }
    if (e.state === 'ready') { if (live || dictating) set({ mode: 'listening', mic: true, partial: '', error: null }) }
    else if (e.state === 'level') level.current = e.level
    else if (e.state === 'partial') {
      if (live && e.text) { saying = true; heardSomebody() }
      set({ partial: woke ? afterWake(e.text) ?? e.text : e.text })
    }
    else if (e.state === 'segment') {
      saying = false
      if (noteEnd) void endNotes(e.text)
      else if (wake) { if (conv.mode === 'listening') called(afterWake(e.text) ?? e.text, true) }
      else if (conv.notes) { if (conv.mode === 'listening' && !turning && e.text) void handleUtterance(e.text, true) }
      else if (!live) return // it was closed a moment ago
      else if (e.text) { heardSomebody(); void handleUtterance(e.text, true) } // also while she thinks: the new sentence counts
      else set({ partial: '' })
    }
    else if (e.state === 'final') {
      level.current = 0; noMatchCount = 0
      const said = woke ? afterWake(e.text) ?? e.text : e.text
      if (noteEnd) void endNotes(said)
      else called(said, false)
    }
    else if (e.state === 'error') {
      level.current = 0
      if (noteEnd) { void endNotes(''); return }
      if (conv.mode !== 'listening' || turning) return
      const nothing = /^(no_match|silence)$/.test(e.error)
      if (conv.notes && nothing) { silenceInNotes(); return }
      // The session ended by itself, or the speech service stumbled (once in a while): the talk goes on, the person notices nothing.
      if (silentMic && !conv.notes && document.visibilityState === 'visible' && (nothing || (/^(network|busy|client|audio)$/.test(e.error) && Date.now() - faultAt > 10_000))) {
        if (!nothing) faultAt = Date.now()
        window.setTimeout(() => { if (conv.mode === 'listening' && !live) openMic() }, 200)
        return
      }
      if (e.error === 'no_match' && listenAgainAfterSpeech && noMatchCount < 1) {
        noMatchCount++
        const te = lang() === 'te'
        void say(te ? 'క్షమించండి, సరిగా వినిపించలేదు. మళ్ళీ చెప్పండి.' : "Sorry, I didn't catch that. Please say it again.", true, lang())
        return
      }
      // Silence is not a fault: the person simply said nothing more. Nor is a reminder that rings, or another app in front.
      set({ mode: 'idle', partial: '', error: nothing || e.error === 'interrupted' ? null : e.error })
    }
  } else if (e.type === 'permissions' && listenAfterMic) {
    listenAfterMic = false
    if (e.mic === true) listen()
    else set({ mode: 'idle', error: 'no_permission' })
  } else if (e.type === 'reminder') { if (e.aloud) ring(e.alarm) }
  else if (e.type === 'reminderSpoken') readDone()
  else if (e.type === 'tts') {
    if (e.state === 'done' || e.state === 'error') {
      speakWaiters.get(e.id)?.(e.state === 'done' && !e.interrupted)
      speakWaiters.delete(e.id)
      if (e.id === speakId) hasSpoken()
    }
  }
}

/** Sara has finished her sentence. She does not listen behind another app (she may just have opened Maps). */
function hasSpoken() {
  const again = listenAgainAfterSpeech && document.visibilityState === 'visible'
  listenAgainAfterSpeech = false
  if (again) listen(true)
  else if (conv.mode === 'speaking') set({ mode: 'idle' })
}

/** An exact spot can take the phone 15 seconds. Sara says that she is looking, so nobody thinks she has stopped. */
function locate(withinMs: number) {
  const s = getState()
  const line = lang() === 'te' ? 'ఒక్క క్షణం, మీరు ఎక్కడ ఉన్నారో చూస్తున్నాను.' : "One moment, I'm finding where you are."
  const hint = native.permissions()?.location === false ? 0 : window.setTimeout(() => { if (conv.mode !== 'thinking' || silent) return; closeMic(); native.speak(line, lang(), uid(), s.settings.speechRate) }, 1500)
  return native.locate(withinMs).finally(() => window.clearTimeout(hint))
}

/** A voice screen opens fresh: forget what was shown on the last one (but never interrupt a turn in progress). */
export function freshView() {
  if (conv.mode === 'idle' || conv.mode === 'listening') set({ heard: '', reply: '', error: null })
}

export function listen(keep = false) {
  window.clearTimeout(waitTimer)
  if (reading) { resume = () => listen(keep); set({ mode: 'idle', waiting: false }); return }
  dropAnswer()
  native.stopSpeaking()
  speakId = ''
  // The first tap to talk asks for the microphone; listening starts once it is allowed.
  if (native.permissions()?.mic === false) { listenAfterMic = true; native.requestPermissions(['mic']); return }
  set({ mode: 'listening', waiting: false, partial: '', keep, error: null })
  heardSomebody()
  openMic()
}

/** A Talk button opened the voice screen. The first time each day Sara speaks first and asks how the person is (Balu, 12 Dec). */
export function begin() {
  const s = getState()
  const hello = dailyHello(s, new Date(), s.profile.language)
  if (!hello) { listen(); return }
  set({ mode: 'speaking', waiting: false, reply: hello }) // the words show at once; her voice and the saving wait for the move
  afterMove(() => {
    if (conv.mode !== 'speaking' || conv.reply !== hello) return // closed during the move
    addTurn('sara', hello, s.profile.language)
    void say(hello, true)
  })
}

export function stop() {
  listenAgainAfterSpeech = false
  resume = null
  live = false
  dropAnswer()
  native.stopListening()
  native.stopSpeaking()
  level.current = 0
  set({ mode: 'idle', mic: false, partial: '' })
}

/** Tap on the microphone: talk when idle, interrupt Sara when she speaks, stop when listening. */
export function toggle() {
  if (conv.mode !== 'listening') listen()
  else if (conv.notes) finishNotes()
  else stop()
}

/** The person left the voice screen. Lines already written stay until they are confirmed; an empty page does not. */
export function leave() {
  stop()
  if (conv.notes && !conv.notes.length) set({ notes: null })
}

/** Another screen opened on top of the voice screen: Sara finishes her sentence, but nobody is asked to speak there. */
export function moveOn() {
  if (conv.mode === 'speaking') listenAgainAfterSpeech = false
  else stop()
}

/** Sara speaks a line. Resolves when she has finished (or right away if speech fails). */
/** Resolves true only when the line was spoken to the end (not cut, no error, not the silent-engine timeout). */
export function say(text: string, thenListen = false, voice?: Lang, slow = false): Promise<boolean> {
  const s = getState()
  const rate = slow ? Math.max(0.7, s.settings.speechRate - 0.25) : s.settings.speechRate
  const id = uid()
  dropAnswer() // an emergency that starts now is not talked over by a late answer
  if (wake) native.stopListening() // while she waits for her name she must not hear herself
  closeMic()
  speakId = id
  listenAgainAfterSpeech = thenListen
  set({ mode: 'speaking', waiting: false, reply: text })
  return new Promise(resolve => {
    speakWaiters.set(id, resolve)
    native.speak(text, voice ?? s.profile.language, id, rate)
    // Safety net: never hang if the engine stays silent.
    window.setTimeout(() => {
      if (speakWaiters.has(id)) {
        speakWaiters.delete(id)
        resolve(false)
        if (speakId === id) hasSpoken()
      }
    }, (2500 + text.length * 90) / Math.min(1, rate)) // slow speech takes longer: idle too early would open the microphone on her own voice
  })
}

function addTurn(role: 'user' | 'sara', text: string, lang: Lang) {
  setState(s => ({ ...s, chat: [...s.chat.slice(-60), { id: uid(), at: Date.now(), role, text, lang }] }))
}

/** The person shows Sara a photo of a health problem. It goes to the AI once, with what they said about it before, and is kept nowhere.
 *  After an emergency the urgent words come first and wait for nothing: not for the AI, the internet or the photo. */
export async function showPhoto(file: File, quietly = false) {
  silent = quietly
  const s = getState()
  const lang = s.profile.language
  const te = lang === 'te'
  const key = native.getAiKey()
  if (wake) native.stopListening()
  set({ heard: te ? 'ఒక ఫోటో' : 'A photo', photo: URL.createObjectURL(file), partial: '', reply: '', mode: 'thinking', waiting: false, error: null })
  const urgent = urgentBeforePhoto(s.chat, lang, Date.now())
  const no = cannotLook(online(), key, s)
  // She asked for this paper ("read my report"): it is read at once. Otherwise the AI says PAPER when it is one, and then it is read
  // out like a paper, with her question whether to keep what she read (rules.ts, paperAnswer).
  const asked = s.chat.at(-1)
  const paperAsked = asked?.role === 'sara' && Date.now() - asked.at < 10 * 60_000 && SHOW_PAPER.some(x => asked.text.includes(x))
  const looking = no ? null : preparePhoto(file)
    .then(async ({ base64, mime }) => {
      const seen = paperAsked ? '' : await lookAtPhoto(base64, mime, key!, lang, s)
      if (seen && !isPaper(seen)) return seen
      const reading = await explainReport(base64, mime, key!, lang, s.profile)
      setDraftReport(reading) // in memory only, and without the photo: nothing is kept until they say yes
      return paperSpoken(reading, lang)
    })
    .catch(err => {
      console.error(err instanceof Error ? err.message : 'photo failed')
      return photoTrouble(err, 'photo', lang, !!urgent)
    })
  addTurn('user', PHOTO_SHOWN[te ? 1 : 0], lang)
  if (urgent && looking) addTurn('sara', urgent, lang)
  const before = getState().chat.at(-1)?.id
  let stopped = false
  if (urgent && looking) {
    set({ replySource: 'emergency' })
    // Sara stays idle while the photo is being looked at: then these words can be read, "Thinking" would hide them.
    if (quietly) set({ mode: 'idle', reply: urgent })
    else {
      // the sentence was still open when Sara fell idle: the person tapped Stop
      const watch = () => { stopped ||= conv.mode === 'idle' && speakWaiters.has(speakId) }
      listeners.add(watch)
      await say(urgent, false, lang)
      listeners.delete(watch)
    }
  }
  const text = looking ? await looking : [urgent, photoTrouble(no, 'photo', lang, !!urgent)].filter(Boolean).join(' ')
  // They may have asked something new, or tapped Stop, while the photo was being looked at: the answer takes its place in the
  // conversation, so she still knows it, and is not spoken over anything.
  const newest = getState().chat.at(-1)?.id === before
  const answer = { id: uid(), at: Date.now(), role: 'sara' as const, text, lang }
  setState(x => ({ ...x, chat: x.chat.flatMap(c => (c.id === before ? [c, answer] : [c])) }))
  if (!newest) return
  const shown = { reply: urgent && looking ? `${urgent} ${text}` : text, replySource: looking ? 'ai' as const : 'rules' as const } // 112 stays on the screen
  if (!quietly && (conv.mode === 'thinking' || (urgent && !stopped && conv.mode === 'idle'))) {
    const spoken = say(text, /\?\s*$/.test(text) && handsFree(), lang)
    set(shown)
    await spoken
  } else if (conv.mode === 'thinking' || conv.mode === 'idle') set({ mode: 'idle', ...shown })
}

/** Before Sara speaks: a nonstop session does not end by itself, and she must not hear herself. */
function closeMic() {
  if (!dictating && !live) return
  dictating = live = saying = false
  native.stopListening()
  level.current = 0
  set({ mic: false })
}

/**
 * One full turn from typed or spoken text. `byVoice`: it was spoken, so Sara listens again after her answer.
 * `quietly`: it was typed, so the answer is shown and not spoken. An emergency always speaks (emergency/flow.ts).
 */
export async function handleUtterance(text: string, byVoice = false, quietly = false) {
  const utterance = text.trim()
  if (!utterance) { set({ mode: 'idle' }); return }
  silent = quietly
  const s = getState()
  const asked = wish ?? (byVoice ? spoken : null)
  const own = asked ?? s.profile.language
  if (wake) native.stopListening() // a typed or tapped question while she waits for her name: the wait gives way
  const notes = conv.notes
  // A written line takes no thinking: the light keeps listening. Sorting them all does, and then it shows.
  const busy = notes ? window.setTimeout(() => { closeMic(); set({ mode: 'thinking', partial: '' }) }, 150) : 0
  if (!notes) set({ heard: utterance, partial: '', mode: 'thinking', waiting: false, error: null })

  // Emergencies never wait for anything: start the flow at once, then talk.
  const check = detectEmergency(utterance, !!notes)
  if (check.level === 'red') { closeMic(); ui.onAction({ type: 'emergency.start', reason: check.reason || utterance }) }

  if (!notes || check.level === 'red') addTurn('user', utterance, own) // the doctor's words go into the plan, not the chat
  let reply: BrainReply
  const mine = ++turn
  turning = true
  try {
    reply = await respond({
      utterance,
      state: getState(),
      history: getState().chat.slice(-12),
      now: new Date(),
      online: online(),
      aiKey: native.getAiKey(),
      notes,
      askedAll,
      lang: asked ?? undefined,
      phone: { locate, address: native.addressOf, mapsKey: native.getMapsKey() },
    })
  } catch (err) {
    console.error(err)
    const te = own === 'te'
    reply = {
      text: te ? 'క్షమించండి, ఇప్పుడు సమాధానం ఇవ్వలేకపోయాను. మళ్ళీ ప్రయత్నించండి.' : "Sorry, I couldn't answer that just now. Please try again.",
      lang: own, actions: [], source: 'rules', listenAgain: false,
    }
  }
  window.clearTimeout(busy)
  const red = check.level === 'red'
  // The person is in the middle of a new sentence: hear it out before she speaks.
  for (let i = 0; saying && !red && mine === turn && i < 80; i++) await new Promise(r => setTimeout(r, 100))
  if (mine !== turn && !red) { // a newer sentence, Stop, or an emergency: this answer is neither spoken nor carried out
    reply.actions = reply.actions.filter(a => a.type === 'emergency.start') // …unless the AI saw an emergency in it: never missed, and it can be stopped
    if (!reply.actions.length) return
  }
  turning = false
  quiet = 0; askedAll = false
  if (reply.talkIn) wish = reply.talkIn
  if (reply.notes !== undefined) set({ notes: reply.notes })
  if (reply.quiet) {
    if (!byVoice) set({ mode: 'idle' })
    else if (dictating) set({ mode: 'listening', partial: '' })
    else listen()
    return
  }
  closeMic()
  if (!reply.text) {
    reply.text = own === 'te' ? 'నేను ఇక్కడే ఉన్నాను.' : "I'm here."
  }

  let emergency = red
  for (const a of reply.actions) {
    if (a.type === 'emergency.start') {
      if (emergency) continue // already started
      emergency = true
    }
    if (!performAction(a)) ui.onAction(a)
  }
  addTurn('sara', reply.text, reply.lang)
  set({ replySource: reply.source })
  // During an emergency the emergency screen does the talking.
  if (emergency) { set({ mode: 'idle', reply: reply.text }); return }
  if (quietly) { set({ mode: 'idle', reply: reply.text }); return }
  if (reading) { await reading; if (mine !== turn) return } // her answer comes after the reminder; an emergency never waits for it (above)
  await say(reply.text, reply.listenAgain || (byVoice && !reply.end), reply.lang, reply.slow)
}
