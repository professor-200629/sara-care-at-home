// The emergency workflow. Founder's order: 112 first → trusted neighbour → family.
// Real mode (review of 12 Dec): after the 112 dialer every helper gets the text at once, with what happened and where, so a long call
// never holds back the next person's text; then the calls go out one by one in the founder's order. Simulation never touches the phone line.
// Sara never says an ambulance is coming: she only reports what really happened, and in simulation that nobody was called.
import { useSyncExternalStore } from 'react'
import { listJoin } from '../brain/facts'
import { holdBack } from '../core/nav'
import { isExampleNumber } from '../core/missed'
import { emergencyContacts, getState } from '../core/store'
import { hhmm, shortTime } from '../core/time'
import type { Contact, Lang } from '../core/types'
import * as native from '../native/bridge'
import { say } from '../voice/conversation'
import { hearLink } from './hear'

export type StepStatus = 'waiting' | 'calling' | 'answered' | 'missed' | 'dialer' | 'failed' | 'skipped'
export type TextStatus = 'sending' | 'sent' | 'delivered' | 'failed'

export interface Step {
  id: string
  kind: 'ems' | 'contact'
  contact?: Contact
  status: StepStatus // the call
  text?: TextStatus // the text, contacts only
  note?: string
}

export interface LogLine { at: number; text: string }

export interface EmergencyState {
  active: boolean
  phase: 'countdown' | 'running' | 'done' | 'cancelled'
  countdown: number
  reason: string
  simulation: boolean
  steps: Step[]
  current: number
  log: LogLine[]
  /** `at`: when the phone took the position; `stale`: Android had only an old one. */
  location: { lat: number; lon: number; accuracy: number; at: number; stale: boolean } | null
  startedAt: number
}

const KEY = 'sara.emergency.v1'
const idle: EmergencyState = { active: false, phase: 'cancelled', countdown: 0, reason: '', simulation: true, steps: [], current: -1, log: [], location: null, startedAt: 0 }
let em: EmergencyState = idle
const listeners = new Set<() => void>()
function set(p: Partial<EmergencyState>) { em = { ...em, ...p }; listeners.forEach(l => l()); keep() }
function setStep(i: number, p: Partial<Step>) { set({ steps: em.steps.map((s, j) => (j === i ? { ...s, ...p } : s)) }) }
function log(text: string) { set({ log: [...em.log, { at: Date.now(), text: simulated() + text }] }) }
export function useEmergency() {
  return useSyncExternalStore(l => { listeners.add(l); return () => listeners.delete(l) }, () => em)
}
export const getEmergency = () => em
listeners.add(() => holdBack(em.active))

/** Review point 8: Android may close Sara in the middle of the steps; the next start goes on from here (`resumeEmergency`). */
function keep() {
  try {
    if (em.active && em.phase === 'running') localStorage.setItem(KEY, JSON.stringify(em))
    else localStorage.removeItem(KEY)
  } catch { /* storage full or blocked: the steps still run */ }
}

const te = () => getState().profile.language === 'te'
const L = (en: string, tel: string) => (te() ? tel : en)
/** Goes before every line that would otherwise sound like a real call. */
const simulated = () => (em.simulation ? L('Simulation: ', 'సిమ్యులేషన్: ') : '')
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
async function until(ok: () => boolean, ms: number) { const end = Date.now() + ms; while (!ok() && Date.now() < end) await sleep(500) }

let timer: number | undefined
let pendingCall: ((answered: boolean | null) => void) | null = null
/** Texts still out, by their reference: a late report for one helper never counts for another (review point 6). */
const textWait = new Map<string, (ok: boolean) => void>()
let locationDone = false
let runId = 0

native.onNative(e => {
  // She never speaks into a call (Balu, 12 Dec, after the real test): Android lets no app put its voice into a call, and never says
  // when the other side picks up. The call rings; the text carries what happened and where.
  if (e.type === 'call' && e.state === 'ended' && pendingCall) { const f = pendingCall; pendingCall = null; f(e.answered) }
  if (e.type === 'sms' && e.ref) textWait.get(e.ref)?.(e.ok) // other texts (the missed-medicine one, "I'm OK") carry no reference
  if (e.type === 'sms-delivery' && e.ref) delivered(e.ref, e.ok)
  if (e.type === 'reminder' && e.alarm) native.ringing(!em.active) // an alarm never covers an emergency
  if (e.type === 'location' && em.active) {
    if ('lat' in e) set({ location: { lat: e.lat, lon: e.lon, accuracy: e.accuracy, at: e.at || Date.now(), stale: !!e.stale } })
    locationDone = true
  }
})

export function startEmergency(reason: string, skipCountdown = false) {
  if (em.active && em.phase !== 'done') return
  const s = getState()
  const steps: Step[] = [
    { id: 'ems', kind: 'ems', status: 'waiting' },
    ...emergencyContacts(s).map(c => ({ id: c.id, kind: 'contact' as const, contact: c, status: 'waiting' as StepStatus })),
  ]
  runId++
  locationDone = false
  em = { ...idle, active: true, phase: 'countdown', countdown: skipCountdown ? 0 : 5, reason, simulation: s.settings.emergencyMode !== 'real', steps, current: -1, log: [], location: null, startedAt: Date.now() }
  listeners.forEach(l => l())
  log(L(`Help requested: ${reason}`, `సహాయం కోరారు: ${reason}`))
  native.keepScreenOn(true)
  native.ringing(false)
  native.vibrate(400)
  native.requestLocation()
  void say(em.simulation
    ? L('This is a simulation. I will not call or text anyone. If you really need help, call 112 now.',
      'ఇది సిమ్యులేషన్. నేను నిజంగా ఎవరికీ కాల్ చేయను, మెసేజ్ పంపను. మీకు నిజంగా సహాయం కావాలంటే, ఇప్పుడే 112 కి కాల్ చేయండి.')
    : L("I'm starting the emergency steps for you now. First I open the call to 112. If you are safe, tap I'm OK.",
      'ఇప్పుడే మీ కోసం అత్యవసర సహాయ చర్యలు మొదలుపెడుతున్నాను. ముందుగా 112 కాల్ తెరుస్తాను. మీరు బాగుంటే "నేను బాగున్నాను" నొక్కండి.'))
  if (skipCountdown) { void run(runId); return }
  window.clearInterval(timer)
  timer = window.setInterval(() => {
    if (em.phase !== 'countdown') { window.clearInterval(timer); return }
    const next = em.countdown - 1
    if (next <= 0) { window.clearInterval(timer); set({ countdown: 0 }); void run(runId) }
    else set({ countdown: next })
  }, 1000)
}

/** Review point 8: Sara was closed during the steps (within the last 30 minutes): go on with what is left. True when it did. */
export function resumeEmergency(): boolean {
  let saved: EmergencyState | null = null
  try { saved = JSON.parse(localStorage.getItem(KEY) || 'null') } catch { /* unreadable: nothing to go on with */ }
  if (!saved?.active || saved.phase !== 'running' || !(Date.now() - saved.startedAt < 30 * 60000)) {
    try { localStorage.removeItem(KEY) } catch { /* nothing kept */ }
    return false
  }
  runId++
  locationDone = !!saved.location
  // A call or text that was under way when Sara closed is unknown: it is tried again (a second text is better than none).
  em = { ...saved, steps: saved.steps.map(s => ({ ...s, status: s.status === 'calling' ? 'waiting' : s.status, text: s.text === 'sending' ? undefined : s.text })) }
  listeners.forEach(l => l())
  log(L('Sara was restarted. Going on with the steps.', 'సారా మళ్ళీ మొదలైంది. మిగతా దశలు కొనసాగిస్తున్నాను.'))
  native.keepScreenOn(true)
  if (!em.location) native.requestLocation()
  void run(runId)
  return true
}

export function cancelEmergency() {
  window.clearInterval(timer)
  runId++
  pendingCall = null
  textWait.clear()
  native.keepScreenOn(false)
  native.stopSpeaking()
  const wasRunning = em.phase === 'running'
  // Review point 7: a text cannot be taken back, so whoever got one hears that the person pressed "I'm OK".
  const told = em.simulation ? [] : em.steps.filter(s => s.kind === 'contact' && s.text && s.text !== 'failed').map(s => s.contact!)
  const when = shortTime(hhmm(), 'en')
  for (const c of told) native.sendSms(c.phone, `Sara update: ${person()} pressed "I'm OK" at ${when}. Please still check on ${person()}.`)
  set({ phase: 'cancelled', active: false })
  const names = listJoin(told.map(c => c.name), te() ? 'te' : 'en')
  if (wasRunning) void say(L('Okay. I stopped. I am still here if you need me.', 'సరే. ఆపేశాను. అవసరమైతే నేను ఇక్కడే ఉన్నాను.')
    + (told.length ? L(` I sent ${names} a text that you pressed I'm OK.`, ` మీరు "నేను బాగున్నాను" నొక్కారని ${names} కి మెసేజ్ పంపాను.`) : ''))
}

export function finishEmergency() {
  native.keepScreenOn(false)
  set({ active: false, phase: 'cancelled' })
}

function person() {
  const p = getState().profile
  return p.name || L('the person', 'ఈ వ్యక్తి')
}

/** Review point 3: a position the phone took more than 2 minutes before the call for help may be from somewhere else. */
export const oldPlace = (e: Pick<EmergencyState, 'location' | 'startedAt'>) =>
  !!e.location && (e.location.stale || e.startedAt - e.location.at > 2 * 60000)

function locationLine(): string {
  const p = getState().profile
  const parts: string[] = []
  if (p.address) parts.push(p.address)
  const l = em.location
  if (l) parts.push(`${oldPlace(em) ? `last known place (from ${shortTime(hhmm(new Date(l.at)), 'en')}, may be old) ` : ''}https://maps.google.com/?q=${l.lat.toFixed(5)},${l.lon.toFixed(5)}`)
  return parts.join(', ')
}

/** The text every helper gets: it carries what happened and where, and the "Hear Sara" link that reads it aloud on their phone. */
function smsText(): string {
  const where = locationLine()
  const l = em.location
  // The address rides in the link only without a position: a Telugu link with both runs to about 7 more text parts.
  const hear = hearLink({ name: person(), reason: em.reason, at: em.startedAt, lang: te() ? 'te' : 'en', lat: l?.lat, lon: l?.lon, accuracy: l?.accuracy, placeAt: l?.at, address: l ? undefined : getState().profile.address })
  return `EMERGENCY (Sara): ${person()} needs help now: ${em.reason}.${where ? ' Location: ' + where + '.' : ''} Please go or call immediately. Sent ${shortTime(hhmm(new Date(em.startedAt)), 'en')}. Hear Sara: ${hear}`
}

async function run(id: number) {
  set({ phase: 'running' })
  const ems = em.steps.findIndex(s => s.kind === 'ems')
  if (em.steps[ems].status === 'waiting') { set({ current: ems }); await runEms(ems, id); await sleep(600) }
  if (id !== runId) return
  if (!em.simulation) skipExamples()
  set({ current: -1 })
  await sendTexts(id)
  for (let i = 0; i < em.steps.length; i++) {
    const step = em.steps[i]
    if (id !== runId) return
    if (step.kind !== 'contact' || step.status !== 'waiting') continue
    set({ current: i })
    await callOne(i, step.contact!, id)
    await sleep(600)
  }
  if (id !== runId) return
  set({ phase: 'done', current: -1 })
  log(L('All steps are done', 'అన్ని దశలు పూర్తయ్యాయి'))
  const end = outcome(em.steps, em.simulation, te() ? 'te' : 'en')
  // Review point 13: one closing line that is right for every danger, also where staying is not safe (fire, someone hurting them).
  void say(em.simulation ? end.text : `${end.text} ${L(
    "Stay where you are and rest, unless the place is unsafe. If you can, unlock the door and keep this phone near you. I'm staying with you.",
    'ఆ చోటు సురక్షితం కాకపోతే తప్ప, ఉన్న చోటే ఉండి విశ్రాంతి తీసుకోండి. వీలైతే తలుపు తెరిచి ఉంచి, ఈ ఫోన్ దగ్గరే ఉంచుకోండి. నేను మీతోనే ఉన్నాను.',
  )}`)
}

/** How it ended, for the heading and for Sara's voice. It claims only what really happened:
 *  a connected call can be voicemail, and nobody knows whether the person spoke to 112. */
export function outcome(steps: Step[], simulation: boolean, lang: Lang): { title: string; text: string } {
  const P = (en: string, tel: string) => (lang === 'te' ? tel : en)
  if (simulation) return {
    title: P('Simulation finished. Nobody was called.', 'సిమ్యులేషన్ పూర్తయింది. ఎవరికీ కాల్ చేయలేదు.'),
    text: P('This was a simulation. Nobody was called and no text was sent. If you really need help, call 112 now.',
      'ఇది సిమ్యులేషన్ మాత్రమే. నిజంగా ఎవరికీ కాల్ చేయలేదు, మెసేజ్ పంపలేదు. మీకు నిజంగా సహాయం కావాలంటే, ఇప్పుడే 112 కి కాల్ చేయండి.'),
  }
  const contacts = steps.filter(s => s.kind === 'contact')
  const names = (f: (s: Step) => boolean) => listJoin(contacts.filter(f).map(s => s.contact!.name), lang)
  const isTexted = (s: Step) => s.text === 'sent' || s.text === 'delivered'
  const isExample = (s: Step) => isExampleNumber(s.contact!.phone)
  const answered = names(s => s.status === 'answered')
  const texted = names(isTexted)
  const failed = names(s => s.status !== 'answered' && !isTexted(s) && !isExample(s))
  const example = names(isExample)
  const dialer = steps.some(s => s.kind === 'ems' && s.status === 'dialer')
  return {
    title: answered ? P(`Call connected: ${answered}`, `కాల్ కలిసింది: ${answered}`)
      : texted ? P(`Text sent to ${texted}`, `${texted} కి మెసేజ్ పంపాను`)
        : P('I could not reach anyone', 'ఎవరినీ చేరలేకపోయాను'),
    text: [
      answered && P(`I called ${answered} and the call connected.`, `${answered} కి కాల్ చేశాను, కాల్ కలిసింది.`),
      texted && P(`I sent a text to ${texted}.`, `${texted} కి మెసేజ్ పంపాను.`),
      failed && P(`I could not reach ${failed}.`, `${failed} ని చేరలేకపోయాను.`),
      example && P(`${example} has an example number, so I did not call or text.`, `${example} కి ఉదాహరణ నంబర్ ఉంది, అందుకే కాల్ చేయలేదు, మెసేజ్ పంపలేదు.`),
      !contacts.length && P('No neighbour or family member is saved, so I could not reach anyone.', 'పొరుగువారు, కుటుంబ సభ్యులు ఎవరూ సేవ్ కాలేదు, అందుకే ఎవరినీ చేరలేకపోయాను.'),
      dialer ? P('I opened the call to 112. If you have not spoken to them yet, call 112 now.', '112 కాల్ తెరిచాను. మీరు ఇంకా వాళ్ళతో మాట్లాడకపోతే, ఇప్పుడే 112 కి కాల్ చేయండి.')
        : P('I could not open the call to 112. Call 112 now.', '112 కాల్ తెరవలేకపోయాను. ఇప్పుడే 112 కి కాల్ చేయండి.'),
    ].filter(Boolean).join(' '),
  }
}

async function runEms(i: number, id: number) {
  setStep(i, { status: 'calling' })
  if (em.simulation) {
    log(L('Calling 112', '112 కి కాల్'))
    await sleep(2200)
    if (id !== runId) return
    setStep(i, { status: 'answered', note: L('No real call. In a real emergency I open 112 and you press Call.', 'ఇది నిజమైన కాల్ కాదు. నిజమైన అత్యవసరంలో నేను 112 తెరుస్తాను, కాల్ బటన్ మీరే నొక్కాలి.') })
    log(L('112 answered', '112 స్పందించింది'))
    return
  }
  // Review point 4: the dialer never waits long for her voice; she goes on speaking while it opens.
  await Promise.race([say(L('I am opening the call to 112. Press the green call button and tell them you need an ambulance.', '112 కాల్ తెరుస్తున్నాను. పచ్చ బటన్ నొక్కి అంబులెన్స్ కావాలని చెప్పండి.')), sleep(2500)])
  if (id !== runId) return
  const r = native.dialEmergency('112')
  setStep(i, r === 'ok'
    ? { status: 'dialer', note: L('Android lets only you press Call.', 'కాల్ బటన్ మీరే నొక్కాలి.') }
    : { status: 'failed', note: L('Please call 112 yourself.', 'దయచేసి మీరే 112 కి కాల్ చేయండి.') })
  log(r === 'ok' ? L('112 dialer opened', '112 డయలర్ తెరిచాను') : L('The call to 112 could not be opened', '112 కాల్ తెరవలేకపోయాను'))
  if (r === 'ok') await waitForReturn(id)
}

/** Review point 2: the example family's made-up numbers belong to strangers. Real mode never calls or texts them. */
function skipExamples() {
  em.steps.forEach((s, i) => {
    if (s.kind !== 'contact' || s.status !== 'waiting' || !isExampleNumber(s.contact!.phone)) return
    setStep(i, { status: 'skipped', note: L('Example number, not a real person: not called, no text. Change it on the Family page.', 'ఇది ఉదాహరణ నంబర్, నిజమైన వ్యక్తి కాదు: కాల్ చేయలేదు, మెసేజ్ పంపలేదు. కుటుంబం పేజీలో మార్చండి.') })
    log(L(`${s.contact!.name}: example number, skipped`, `${s.contact!.name}: ఉదాహరణ నంబర్, వదిలేశాను`))
  })
}

/** Everyone still waiting gets the text now, all at once. */
async function sendTexts(id: number) {
  const todo = em.steps.flatMap((s, i) => (s.kind === 'contact' && s.status === 'waiting' && !s.text ? [i] : []))
  if (!todo.length) return
  // The position was asked for at the start; a few seconds more for it are worth it, never more than 10.
  if (!em.simulation) await until(() => locationDone || id !== runId, 10000)
  if (id !== runId) return
  await Promise.all(todo.map(i => textOne(i, em.steps[i].contact!, id)))
}

async function textOne(i: number, c: Contact, id: number) {
  setStep(i, { text: 'sending' })
  log(L(`Sending a text to ${c.name}`, `${c.name} కి మెసేజ్ పంపుతున్నాను`))
  let ok = true
  if (!em.simulation) {
    const ref = `${id}:${c.id}`
    ok = await new Promise<boolean>(resolve => {
      const done = (v: boolean) => { if (textWait.delete(ref)) resolve(v) }
      textWait.set(ref, done)
      if (native.sendSms(c.phone, smsText(), ref) !== 'queued') done(false)
      window.setTimeout(() => done(false), 20000)
    })
  } else await sleep(1200)
  if (id !== runId) return
  setStep(i, { text: ok ? 'sent' : 'failed' })
  log(ok ? L(`Text sent to ${c.name}`, `${c.name} కి మెసేజ్ పంపాను`) : L(`Text to ${c.name} failed`, `${c.name} కి మెసేజ్ వెళ్ళలేదు`))
}

/** Review point 12: the network's report that the text reached the phone, when it sends one. */
function delivered(ref: string, ok: boolean) {
  const cut = ref.indexOf(':')
  if (Number(ref.slice(0, cut)) !== runId) return
  const i = em.steps.findIndex(s => s.kind === 'contact' && s.contact!.id === ref.slice(cut + 1))
  if (i < 0 || em.steps[i].text !== 'sent') return
  const name = em.steps[i].contact!.name
  setStep(i, { text: ok ? 'delivered' : 'failed' })
  log(ok ? L(`The text reached ${name}'s phone`, `మెసేజ్ ${name} ఫోన్‌కి చేరింది`) : L(`The text did not reach ${name}'s phone`, `మెసేజ్ ${name} ఫోన్‌కి చేరలేదు`))
}

async function callOne(i: number, c: Contact, id: number) {
  if (em.simulation) {
    setStep(i, { status: 'calling' })
    log(L(`Calling ${c.name}`, `${c.name} కి కాల్ చేస్తున్నాను`))
    await sleep(2600)
    if (id !== runId) return
    // Demo shows both branches: the neighbour misses the call, family answers.
    const answered = c.role !== 'neighbour'
    setStep(i, { status: answered ? 'answered' : 'missed', note: L('Nobody was really called.', 'నిజంగా ఎవరికీ కాల్ చేయలేదు.') })
    log(answered ? L(`${c.name} answered`, `${c.name} ఫోన్ ఎత్తారు`) : L(`${c.name} did not answer`, `${c.name} ఎత్తలేదు`))
    return
  }
  // Review point 11: a call is still going on (most often the one with 112): a new call would cut into it, so she waits for its end.
  if (native.inCall()) {
    setStep(i, { note: L('Waiting for your call to end.', 'మీ కాల్ అయ్యేవరకు ఆగుతున్నాను.') })
    await until(() => !native.inCall() || id !== runId, 10 * 60000)
    if (id !== runId) return
    if (native.inCall()) {
      setStep(i, { status: 'skipped', note: L('Not called: a call was still going on.', 'కాల్ చేయలేదు: ఇంకో కాల్ నడుస్తోంది.') })
      log(L(`${c.name}: not called, a call was still going on`, `${c.name}: కాల్ చేయలేదు, ఇంకో కాల్ నడుస్తోంది`))
      return
    }
  }
  setStep(i, { status: 'calling', note: undefined })
  log(L(`Calling ${c.name}`, `${c.name} కి కాల్ చేస్తున్నాను`))
  const r = await waitCall(c.phone, id)
  if (id !== runId) return
  setStep(i, r === 'answered' ? { status: 'answered' }
    : r === 'failed' ? { status: 'failed', note: L('The call could not be started.', 'కాల్ మొదలుపెట్టలేకపోయాను.') }
      : { status: 'missed', note: r === 'unknown' ? L('Not sure whether the call was answered.', 'ఫోన్ ఎత్తారో లేదో తెలియదు.') : undefined })
  log(r === 'answered' ? L(`${c.name}: the call connected`, `${c.name}: కాల్ కలిసింది`)
    : r === 'failed' ? L(`${c.name}: the call could not be started`, `${c.name}: కాల్ మొదలుపెట్టలేకపోయాను`)
      : L(`${c.name} did not answer`, `${c.name} ఎత్తలేదు`))
}

/** One call, until Android says it ended. Review point 5: if that report never comes, the phone's own call state ends the wait;
 *  a call that is really going on is never cut short. */
function waitCall(phone: string, id: number): Promise<'answered' | 'missed' | 'unknown' | 'failed'> {
  return new Promise(resolve => {
    let poll = 0
    let quiet = 0
    const placed = Date.now()
    const finish = (r: 'answered' | 'missed' | 'unknown' | 'failed') => { window.clearInterval(poll); if (pendingCall === onEnd) pendingCall = null; resolve(r) }
    const onEnd = (answered: boolean | null) => finish(answered === true ? 'answered' : answered === false ? 'missed' : 'unknown')
    pendingCall = onEnd
    if (native.placeCall(phone, true) !== 'ok') { finish('failed'); return }
    poll = window.setInterval(() => {
      if (id !== runId) return finish('unknown')
      if (Date.now() - placed < 30000) return // the call needs time to start; Android reports a call that never starts by itself
      quiet = native.inCall() ? 0 : quiet + 1
      if (quiet >= 2) finish('unknown')
    }, 3000)
  })
}

let waitDone: (() => void) | null = null

/** Real mode: wait until the person comes back from the dialer (or 40 s), then move on. */
function waitForReturn(id: number) {
  return new Promise<void>(resolve => {
    let left = false
    const onVis = () => {
      if (document.visibilityState === 'hidden') left = true
      else if (left) done()
    }
    const done = () => { document.removeEventListener('visibilitychange', onVis); window.clearTimeout(t); waitDone = null; resolve() }
    document.addEventListener('visibilitychange', onVis)
    const t = window.setTimeout(done, 40000)
    waitDone = done
    if (id !== runId) done()
  })
}

/** Move on now (e.g. the person has finished with 112). */
export function skipWait() {
  waitDone?.()
}
