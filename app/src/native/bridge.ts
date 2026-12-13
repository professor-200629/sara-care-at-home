// One door to the phone. On Android it talks to window.SaraNative (docs/NATIVE_BRIDGE.md);
// in a normal browser it falls back to Web Speech and browser APIs so the app can be developed and demoed anywhere.
import type { Lang } from '../core/types'

interface NativeApi {
  isNative(): boolean
  speak(text: string, lang: string, id: string, rate: number): void
  stopSpeaking(): void
  ttsLanguages(): string
  canListen(): boolean
  startListening(lang: string, nonstop?: boolean): void
  startWaiting(lang: string): void
  wakeWhenClosed?(on: boolean, ask: boolean): void // "Hey Sara" while Sara is closed; shells before 13 Dec 2026 have none
  startTalking(lang: string): void
  hearBoth?(): void
  nextSentence?(): void
  stopListening(): void
  syncReminders(json: string): boolean
  drainEvents(): string
  dialEmergency(number: string): string
  placeCall(phone: string, speaker: boolean): string
  speakIntoCall(text: string, lang: string): void
  sendSms(phone: string, text: string): string
  sendSmsRef?(phone: string, text: string, ref: string): string // an older APK lacks it
  inCall?(): boolean
  requestLocation(withinMs?: number): void
  requestAddress?(lat: number, lon: number, lang: string): void
  permissions(): string
  requestPermissions(json: string): void
  openSettings(which: string): void
  keepScreenOn(on: boolean): void
  ringing?(show: boolean): void
  vibrate(ms: number): void
  share(text: string): void
  getAiKey(): string
  setAiKey(key: string): boolean
  getMapsKey?(): string
  setMapsKey?(key: string): boolean
  saveBackup(json: string): boolean
  loadBackup(): string
  setBarColors?(statusHex: string, navHex: string, lightIcons: boolean): void
  setCanGoBack?(can: boolean): void
  safeArea?(): string
  prepareVoice?(lang: string): void
}

export type NativeEvent =
  | { type: 'tts'; state: 'start' | 'done' | 'error'; id: string; interrupted?: boolean }
  | { type: 'stt'; state: 'ready'; silent?: boolean } // silent: this session makes no start and stop sound
  | { type: 'stt'; state: 'end' }
  | { type: 'stt'; state: 'level'; level: number }
  | { type: 'stt'; state: 'partial' | 'final' | 'segment'; text: string; lang?: Lang; n?: number; done?: boolean; others?: string[] } // segment: one sentence of a nonstop, a talking or a waiting session, the microphone stays open. lang: in a talk two recognizers listen, voice/hear.ts joins them
  | { type: 'stt'; state: 'deaf'; lang: Lang } // this language is not heard at the moment: no internet
  | { type: 'stt'; state: 'muted'; muted: boolean } // the phone gives Sara's microphone pure silence (its microphone switch, a call, another app)
  | { type: 'stt'; state: 'error'; error: string }
  | { type: 'reminder'; id: string; kind: string; aloud?: boolean; alarm?: boolean; medId?: string; time?: string; date?: string } // aloud: Android reads it now; alarm: it rings until it is stopped
  | { type: 'reminderSpoken' }
  | { type: 'dose'; medId: string; date: string; time: string; status: 'taken' | 'snoozed' | 'missed'; at: number; rang?: number[]; to?: string; text?: 'handed' } // missed: it rang twice without an answer; text: one was given to the phone for `to`
  | { type: 'doseText'; ids: string[]; back: boolean; state: 'sent' | 'failed' | 'test'; reason?: string; at: number } // what became of it; back: the one that says "confirmed now"
  | { type: 'call'; phone: string; state: 'offhook' }
  | { type: 'call'; phone: string; state: 'ended'; answered: boolean | null; durationSec: number }
  | { type: 'sms'; phone: string; ok: boolean; reason?: string; ref?: string } // the network took the text (or not): not proof it arrived
  | { type: 'sms-delivery'; phone: string; ref?: string; ok: boolean; at?: number } // the network's delivery report, when every part has one; many networks send none
  | { type: 'location'; lat: number; lon: number; accuracy: number; at: number; stale?: boolean }
  | { type: 'location'; error: string }
  | { type: 'address'; text?: string; error?: string }
  | { type: 'permissions'; [k: string]: boolean | string }
  | { type: 'open'; route: string; medId?: string; time?: string; wake?: string }

type Handler = (e: NativeEvent) => void

const w = window as unknown as {
  SaraNative?: NativeApi
  saraNativeEvent?: (e: NativeEvent | string) => void
  webkitSpeechRecognition?: new () => SpeechRecognitionLike
  SpeechRecognition?: new () => SpeechRecognitionLike
}
const N = w.SaraNative
export const isNative = !!N?.isNative?.()

const handlers = new Set<Handler>()
export function onNative(h: Handler): () => void {
  handlers.add(h)
  return () => handlers.delete(h)
}
function emit(e: NativeEvent) {
  for (const h of [...handlers]) {
    try { h(e) } catch (err) { console.error('native handler', err) }
  }
}
w.saraNativeEvent = (e) => emit(typeof e === 'string' ? JSON.parse(e) : e)

const locale = (l: Lang) => (l === 'te' ? 'te-IN' : 'en-IN')

// ---------------- speech out ----------------
// Common voice names on Windows, Chrome and Apple (Heera, Neerja, Shruti = Indian English / Telugu, female).
const FEMALE = /female|heera|neerja|shruti|veena|lekha|zira|aria|jenny|sonia|samantha/i
const MALE = /\bmale\b|ravi|prabhat|mohan|rishi|david|mark|george|guy|ryan/i
export function speak(text: string, lang: Lang, id: string, rate = 1) {
  if (N) return N.speak(text, lang, id, rate)
  const synth = window.speechSynthesis
  if (!synth) { emit({ type: 'tts', state: 'error', id }); return }
  synth.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = locale(lang)
  u.rate = rate
  // Sara is female. Voices carry no gender, only names: female names first, then this exact locale.
  const rank = (v: SpeechSynthesisVoice) => (FEMALE.test(v.name) ? 0 : MALE.test(v.name) ? 2 : 1)
  const voice = synth.getVoices().filter(v => v.lang.replace('_', '-').startsWith(lang))
    .sort((a, b) => rank(a) - rank(b) || Number(b.lang === u.lang) - Number(a.lang === u.lang))[0]
  if (voice) u.voice = voice
  u.onstart = () => emit({ type: 'tts', state: 'start', id })
  u.onend = () => emit({ type: 'tts', state: 'done', id })
  u.onerror = () => emit({ type: 'tts', state: 'error', id })
  synth.speak(u)
}
/** Sets up the phone's voice ahead of the first sentence. It holds the screen for 0.1 s, so main.tsx picks the moment. */
export function prepareVoice(lang: Lang) { N?.prepareVoice?.(lang) }
export function stopSpeaking() {
  if (N) N.stopSpeaking()
  else window.speechSynthesis?.cancel()
}
export function ttsLanguages(): { en: boolean; te: boolean } {
  if (N) { try { return JSON.parse(N.ttsLanguages()) } catch { /* fall through */ } }
  const vs = window.speechSynthesis?.getVoices() ?? []
  return { en: true, te: vs.some(v => v.lang.startsWith('te')) }
}

// ---------------- speech in ----------------
interface SpeechRecognitionLike {
  lang: string
  interimResults: boolean
  continuous: boolean
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  onstart: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}
let webRec: SpeechRecognitionLike | null = null

export function canListen(): boolean {
  if (N) return N.canListen()
  return !!(w.SpeechRecognition || w.webkitSpeechRecognition)
}

export function startListening(lang: Lang, nonstop = false) {
  if (N) return nonstop ? N.startListening(lang, true) : N.startListening(lang)
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition
  if (!Ctor) { emit({ type: 'stt', state: 'error', error: 'unsupported' }); emit({ type: 'stt', state: 'end' }); return }
  webRec?.abort()
  const r = new Ctor()
  webRec = r
  r.lang = locale(lang)
  r.interimResults = true
  r.continuous = false
  let finalSent = false
  // A recognizer that was replaced by a newer one stays silent, as on the phone: its end is not the new one's error.
  r.onstart = () => { if (webRec === r) emit({ type: 'stt', state: 'ready', silent: true }) }
  r.onresult = (e) => {
    if (webRec !== r) return
    let text = ''
    let final = false
    for (let i = 0; i < e.results.length; i++) {
      text += e.results[i][0].transcript
      if (e.results[i].isFinal) final = true
    }
    emit({ type: 'stt', state: 'level', level: 0.35 + Math.random() * 0.4 })
    if (final) { finalSent = true; emit({ type: 'stt', state: 'final', text }) }
    else emit({ type: 'stt', state: 'partial', text })
  }
  let failed = false
  r.onerror = (e) => { if (webRec === r) { failed = true; emit({ type: 'stt', state: 'error', error: e.error === 'no-speech' ? 'no_match' : e.error }) } }
  r.onend = () => {
    if (webRec !== r) return
    if (!finalSent && !failed) emit({ type: 'stt', state: 'error', error: 'no_match' })
    emit({ type: 'stt', state: 'end' })
    if (webRec === r) webRec = null
  }
  try { r.start() } catch { emit({ type: 'stt', state: 'error', error: 'busy' }); emit({ type: 'stt', state: 'end' }) }
}
/** The microphone is open for Sara's name only: one session without a sound, until stopListening. A browser takes one sentence at a time. */
/** "Hey Sara" also while Sara is closed (Android: WakeService). ask: let the person allow Sara over other apps. */
export function wakeWhenClosed(on: boolean, ask = false) {
  N?.wakeWhenClosed?.(on, ask)
}

export function startWaiting(lang: Lang) {
  if (N) N.startWaiting(lang)
  else startListening(lang)
}
/** A talk: the same silent session, but every sentence is for Sara, in English or Telugu. A browser takes one sentence at a time, in `lang`. */
export function startTalking(lang: Lang) {
  if (N) N.startTalking(lang)
  else startListening(lang)
}
/** Her name was heard: the waiting session goes on as a talk, and from its last seconds on Telugu is heard too. */
export function hearBoth() { N?.hearBoth?.() }
/** A sentence of the talk is taken: the next words belong to a new one. */
export function nextSentence() { N?.nextSentence?.() }
export function stopListening() {
  if (N) N.stopListening()
  else webRec?.stop()
}

// ---------------- reminders ----------------
export interface ReminderPayload {
  id: string
  kind: 'med' | 'appointment' | 'water' | 'checkin' | 'advice' | 'reminder' | 'taken' // taken: never rings. A dose marked after the family got a text
  title: string
  body: string
  spoken: string
  ask?: string // a medicine at its second ring: Sara says this and listens for yes or no (Balu, 13 Dec: by voice only)
  lang: Lang
  at: number
  medId?: string
  time?: string
  date?: string
  alarm?: boolean // rings until it is stopped
  againMin?: number // minutes after `at`: the second ring
  missedMin?: number // and when nobody answered that one either
  escalate?: { name: string; phone: string; text: string; back: string; what: string } // who gets one text then: {what} in the words is the medicine
}
export function syncReminders(list: ReminderPayload[]): boolean {
  if (N) return N.syncReminders(JSON.stringify(list))
  return false
}
export function drainEvents(): NativeEvent[] {
  if (!N) return []
  try { return JSON.parse(N.drainEvents() || '[]') } catch { return [] }
}

// ---------------- phone ----------------
export function dialEmergency(number: string): string {
  if (N) return N.dialEmergency(number)
  window.location.href = `tel:${number}`
  return 'ok'
}
export function placeCall(phone: string, speaker: boolean): string {
  if (N) return N.placeCall(phone, speaker)
  window.location.href = `tel:${phone}`
  return 'ok'
}
/** ref: copied into this text's 'sms' and 'sms-delivery' events, and asks for a delivery report (an older APK sends it without both). */
export function sendSms(phone: string, text: string, ref?: string): string {
  if (!N) return 'unsupported'
  return ref && N.sendSmsRef ? N.sendSmsRef(phone, text, ref) : N.sendSms(phone, text)
}
/** True while a phone call is active or dialing out. False in a browser and on an older APK. */
export function inCall(): boolean {
  try { return !!N?.inCall?.() } catch { return false }
}
export function requestLocation(withinMs?: number) {
  if (N) return withinMs ? N.requestLocation(withinMs) : N.requestLocation()
  if (!navigator.geolocation) { emit({ type: 'location', error: 'unsupported' }); return }
  navigator.geolocation.getCurrentPosition(
    p => emit({ type: 'location', lat: p.coords.latitude, lon: p.coords.longitude, accuracy: p.coords.accuracy, at: Date.now() }),
    err => emit({ type: 'location', error: err.code === 1 ? 'no_permission' : 'unavailable' }),
    { enableHighAccuracy: true, timeout: withinMs ?? 20000, maximumAge: withinMs ? 0 : 120000 },
  )
}

/** The next event that fits, or null after the time is up. */
function next<T extends NativeEvent>(fits: (e: NativeEvent) => e is T, ms: number): Promise<T | null> {
  return new Promise(resolve => {
    const done = (e: T | null) => { off(); window.clearTimeout(timer); resolve(e) }
    const off = onNative(e => { if (fits(e)) done(e) })
    const timer = window.setTimeout(() => done(null), ms)
  })
}

export type Fix = { lat: number; lon: number; accuracy: number; at: number }
/** Where the phone is right now. Asks for the permission the first time. An old position is never passed off as this one. */
export async function locate(withinMs: number): Promise<Fix | { error: 'no_permission' | 'off' | 'unavailable' }> {
  if (permissions()?.location === false) {
    const answered = next((e): e is NativeEvent & { type: 'permissions' } => e.type === 'permissions', 60_000)
    requestPermissions(['location'])
    await answered
    if (permissions()?.location === false) return { error: 'no_permission' }
  }
  // Indoors the first satellites can take longer than a person likes to wait: a short try, then one long one.
  for (const ms of [withinMs, 20_000]) {
    const got = next((e): e is NativeEvent & { type: 'location' } => e.type === 'location', ms + 3000)
    requestLocation(ms)
    const e = await got
    if (e && 'lat' in e && (!e.stale || Date.now() - e.at < 2 * 60_000)) return { lat: e.lat, lon: e.lon, accuracy: e.accuracy ?? 999, at: e.at }
    if (e && 'error' in e && (e.error === 'no_permission' || e.error === 'off')) return { error: e.error }
  }
  return { error: 'unavailable' }
}

/** The street address of a spot from Android's address service. Null in a browser, without internet, or when it knows none. */
export async function addressOf(lat: number, lon: number, lang: Lang): Promise<string | null> {
  if (!N?.requestAddress) return null
  const got = next((e): e is NativeEvent & { type: 'address' } => e.type === 'address', 8000)
  N.requestAddress(lat, lon, lang)
  return (await got)?.text ?? null
}

/** Opens a Google Maps link. The shell hands it to the Maps app. */
export function openUrl(url: string) {
  if (N) window.location.href = url
  else if (!window.open(url, '_blank', 'noopener')) window.location.href = url
}

// ---------------- device ----------------
export type Permissions = Record<'mic' | 'notifications' | 'calls' | 'sms' | 'location' | 'callLog' | 'exactAlarm' | 'battery', boolean>
export function permissions(): Permissions | null {
  if (!N) return null
  try { return JSON.parse(N.permissions()) } catch { return null }
}
export function requestPermissions(list: (keyof Permissions)[]) {
  N?.requestPermissions(JSON.stringify(list))
}
export function openSettings(which: 'app' | 'battery' | 'notifications' | 'exact_alarm') { N?.openSettings(which) }
/** The alarm that rings now: show its Done button, or stop it. */
export function ringing(show: boolean) { N?.ringing?.(show) }
const awake = new Set<string>()
/** The screen stays on while anyone wants it: a talk, an emergency, Night Guide. The talk is its own `who`, so neither switches the other off. */
export function keepScreenOn(on: boolean, who = 'page') {
  if (on) awake.add(who); else awake.delete(who)
  N?.keepScreenOn(awake.size > 0)
}
export function vibrate(ms: number) {
  if (N) N.vibrate(ms)
  else navigator.vibrate?.(ms)
}
export function share(text: string) {
  if (N) return N.share(text)
  if (navigator.share) navigator.share({ text }).catch(() => {})
  else navigator.clipboard?.writeText(text)
}
export function setCanGoBack(can: boolean) { N?.setCanGoBack?.(can) }
/** The stage's colour (styles.css --paper): the phone's own bars have it, so no seam shows. Android starts with it too (MainActivity). */
export const PAGE = '#06142F'
export function setBarColors(status: string, nav: string, lightIcons: boolean) {
  N?.setBarColors?.(status, nav, lightIcons)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', status)
}

/** On the phone the page lies under the status bar and the gesture line: Android says how high they are, styles.css leaves the room. */
export function followEdges() {
  const set = () => N?.safeArea?.().split(',').forEach((v, i) => document.documentElement.style.setProperty(i ? '--sab' : '--sat', `${+v}px`))
  set()
  Object.assign(window, { saraEdges: set }) // called by Android when they change
}

// ---------------- storage ----------------
const KEY_LS = 'sara.aiKey'
const MAPS_KEY_LS = 'sara.mapsKey'
const readKey = (k: string | null | undefined) => k?.trim() || null
function writeKey(ls: string, k: string) {
  if (k) localStorage.setItem(ls, k)
  else localStorage.removeItem(ls)
  return true
}
export const getAiKey = () => readKey(N ? N.getAiKey() : localStorage.getItem(KEY_LS))
export const setAiKey = (key: string) => (N ? N.setAiKey(key.trim()) : writeKey(KEY_LS, key.trim()))
/** Google's free Maps key: only for star ratings of nearby places. Optional. */
export const getMapsKey = () => readKey(N ? N.getMapsKey?.() : localStorage.getItem(MAPS_KEY_LS))
export const setMapsKey = (key: string) => (N ? !!N.setMapsKey?.(key.trim()) : writeKey(MAPS_KEY_LS, key.trim()))
export function saveBackup(json: string) { N?.saveBackup(json) }
export function loadBackup(): string | null {
  if (!N) return null
  const s = N.loadBackup()
  return s && s.length > 2 ? s : null
}
