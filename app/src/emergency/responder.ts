// Sara Responder, pilot (Balu, 12 Dec 2026, chat 7): in Simulation only, when an ambulance team's screen is paired (Settings → Safety),
// an emergency also sends that screen a request: who, what, where. The screen (hear/responder/index.html) rings and speaks it, and the
// driver presses Accept. Only that real Accept lets Sara say the ambulance team accepted (founder rule). flow.ts is not changed: this
// module only watches it. The 112 → neighbour → family steps run as before; the request goes out beside them and never waits for them.
// The free relay ntfy.sh carries the messages, sealed with AES-GCM under a key made from the pairing code: the relay sees only noise.
import { useSyncExternalStore } from 'react'
import { getState } from '../core/store'
import { getConversation, say } from '../voice/conversation'
import { getEmergency, oldPlace, type EmergencyState } from './flow'

export const RESPONDER_PAGE = 'sara-hear.vercel.app/responder'
const RELAY = 'https://ntfy.sh/'

// relay:start (the same in hear/responder/index.html; responder.test.ts checks that each side opens what the other sealed)
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789' // no 0/O, 1/I/L: read aloud or typed, they cannot be mixed up
const enc = new TextEncoder()
const sha = async (s: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)))
const b64u = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const unb64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))

/** What was typed, as a code: 8 of ABC, spaces and dashes left out. Null when it cannot be one. */
export function cleanCode(s: string): string | null {
  const c = s.toUpperCase().replace(/[\s-]/g, '')
  return c.length === 8 && [...c].every(x => ABC.includes(x)) ? c : null
}

/** The relay topic and the key, both from the code: whoever knows the code can read and write, nobody else. */
export async function pair(code: string): Promise<{ topic: string; key: CryptoKey }> {
  const t = await sha('sara-responder/topic/' + code)
  return {
    topic: 'sara-r-' + Array.from(t.slice(0, 16), b => b.toString(16).padStart(2, '0')).join(''),
    key: await crypto.subtle.importKey('raw', await sha('sara-responder/key/' + code), 'AES-GCM', false, ['encrypt', 'decrypt']),
  }
}

export async function seal(key: CryptoKey, o: object): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(o))))
  const all = new Uint8Array(12 + ct.length)
  all.set(iv)
  all.set(ct, 12)
  return b64u(all)
}

/** Null for anything not sealed with this key (another code, a change on the way, plain text). */
export async function unseal(key: CryptoKey, s: string): Promise<Record<string, unknown> | null> {
  try {
    const b = unb64u(s)
    const o = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, key, b.slice(12))))
    return o && typeof o === 'object' ? o : null
  } catch {
    return null
  }
}
// relay:end

/** A new pairing code (about 40 bits: enough for a pilot whose relay messages are gone after 12 hours). */
export function newCode(): string {
  let c = ''
  while (c.length < 8) for (const b of crypto.getRandomValues(new Uint8Array(8))) if (b < 248 && c.length < 8) c += ABC[b % 31] // 248 = 8 × 31: no letter more likely
  return c
}
export const showCode = (c: string) => `${c.slice(0, 4)} ${c.slice(4)}`

/** The transport, replaced in tests. */
export const relay = {
  async post(topic: string, body: string): Promise<boolean> {
    try { return (await fetch(RELAY + topic, { method: 'POST', body })).ok } catch { return false }
  },
  listen(topic: string, since: number, on: (body: string) => void): () => void {
    if (typeof EventSource === 'undefined') return () => {}
    const es = new EventSource(`${RELAY}${topic}/sse?since=${Math.floor(since / 1000)}`) // it reconnects by itself
    es.onmessage = e => {
      try { const m = JSON.parse(e.data); if (m.event === 'message' && typeof m.message === 'string') on(m.message) } catch { /* not a relay message */ }
    }
    return () => es.close()
  },
}

export type ResponderStatus = 'off' | 'sending' | 'waiting' | 'accepted' | 'declined' | 'failed'
export interface ResponderState {
  status: ResponderStatus
  for: number // startedAt of the emergency the request belongs to; 0 when none is out
  by: string // the name the driver typed on the screen
  at: number // when the answer came
  ended: number // startedAt of an emergency whose team was told that the person is OK
}

const off: ResponderState = { status: 'off', for: 0, by: '', at: 0, ended: 0 }
let rs = off
const listeners = new Set<() => void>()
function set(p: Partial<ResponderState>) { rs = { ...rs, ...p }; listeners.forEach(l => l()) }
export function useResponder() {
  return useSyncExternalStore(l => { listeners.add(l); return () => listeners.delete(l) }, () => rs)
}
export const getResponder = () => rs

const L = (en: string, te: string) => (getState().profile.language === 'te' ? te : en)
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
let seen: EmergencyState | null = null // the emergency as tick last saw it
let timer = 0
let runningSince = 0
let busy = false
let link: { topic: string; key: CryptoKey } | null = null
let unlisten: (() => void) | null = null
let place: '' | 'live' | 'old' | 'address' = '' // what the team's screen got: Sara says no more than that

/** The emergency page calls this; it checks once a second until the emergency and its request are over. */
export function watchResponder() {
  if (!timer) timer = window.setInterval(() => void tick(), 1000)
  void tick()
}

/** One look at the emergency. Exported for tests, which pass the emergency and the code themselves. */
export async function tick(e: EmergencyState = getEmergency(), code = getState().settings.responderCode) {
  seen = e
  if (busy) return
  busy = true
  try {
    if (rs.for && (!e.active || e.startedAt !== rs.for)) await close() // "I'm OK" or "I'm safe now"
    else if (!rs.for && e.active && e.phase !== 'countdown' && e.simulation && code && cleanCode(code)) {
      runningSince ||= Date.now()
      if (e.location || Date.now() - runningSince >= 8000) await send(e, code) // a few seconds for the position, never more
    }
    if (!e.active && !rs.for) {
      runningSince = 0
      window.clearInterval(timer)
      timer = 0
    }
  } finally {
    busy = false
  }
}

async function send(e: EmergencyState, code: string) {
  const id = e.startedAt
  set({ ...off, status: 'sending', for: id, ended: rs.ended })
  const p = (link = await pair(code))
  unlisten?.()
  unlisten = relay.listen(p.topic, Date.now() - 5000, body => void heard(p, id, body))
  const body = await seal(p.key, request(e))
  const on = () => rs.for === id && !!seen?.active && seen.startedAt === id // "I'm OK" between two tries stops the next one
  for (let i = 0; i < 3 && on(); i++) {
    if (await relay.post(p.topic, body)) { if (rs.for === id && rs.status === 'sending') set({ status: 'waiting' }); return }
    await sleep(3000)
  }
  if (rs.for === id && rs.status === 'sending') { set({ status: 'failed' }); unlisten?.(); unlisten = null }
}

/** What the team's screen shows and speaks. Only what Sara knows; the place exactly as exact as the phone said. */
function request(e: EmergencyState) {
  const s = getState(), p = s.profile, l = e.location
  const list = (a: string[]) => (a.length ? a.join(', ').slice(0, 160) : undefined)
  place = l ? (oldPlace(e) ? 'old' : 'live') : p.address?.trim() ? 'address' : ''
  return {
    k: 'req', id: e.startedAt, at: e.startedAt, lang: p.language,
    name: (p.name.trim() || L('the person', 'ఈ వ్యక్తి')).slice(0, 60), age: p.age, sex: p.sex, reason: e.reason.slice(0, 200),
    ...(l ? { lat: Math.round(l.lat * 1e5) / 1e5, lon: Math.round(l.lon * 1e5) / 1e5, accuracy: Math.round(l.accuracy), placeAt: l.at, old: oldPlace(e) } : {}),
    address: p.address?.trim().slice(0, 100) || undefined,
    conditions: list(p.conditions), allergies: list(p.allergies),
    medicines: list(s.medicines.filter(m => m.active).map(m => `${m.name} ${m.strength ?? ''}`.trim())),
  }
}

/** A message on the relay. Only a sealed answer to this very request counts: nothing else can make Sara say "accepted". */
async function heard(p: { key: CryptoKey }, id: number, body: string) {
  const m = await unseal(p.key, body)
  if (!m || m.id !== id || rs.for !== id) return
  const by = typeof m.by === 'string' ? m.by.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 40) : ''
  if (m.k === 'acc' && rs.status !== 'accepted') {
    set({ status: 'accepted', by, at: Date.now() })
    await quiet()
    if (rs.for !== id) return
    const told = await say((by
      ? L(`${by} from the ambulance team accepted your request.`, `అంబులెన్స్ టీమ్ నుండి ${by} మీ అభ్యర్థనను అంగీకరించారు.`)
      : L('The ambulance team accepted your request.', 'అంబులెన్స్ టీమ్ మీ అభ్యర్థనను అంగీకరించింది.'))
      + (place === 'live' ? L(' They have your location.', ' మీ చోటు వారికి పంపాను.')
        : place === 'old' ? L(' They have your last known place, which may be old.', ' మీ చివరిగా తెలిసిన చోటు వారికి పంపాను, అది పాతది కావచ్చు.')
        : place === 'address' ? L(' They have your saved address.', ' మీరు సేవ్ చేసిన చిరునామా వారికి పంపాను.') : ''))
    if (told && rs.for === id) void relay.post(link!.topic, await seal(p.key, { k: 'told', id, at: Date.now() })) // only a line spoken to the end counts as told
  } else if (m.k === 'no' && (rs.status === 'waiting' || rs.status === 'sending')) {
    set({ status: 'declined', by, at: Date.now() })
    await quiet()
    // An Accept from another screen while she waited wins: she says only what holds now, never both (ChatGPT's retest, 12 Dec).
    if (rs.for !== id || getResponder().status !== 'declined') return
    void say(L(`${by || 'The ambulance team'} cannot come. If you really need help, call 112 now.`,
      `${by || 'అంబులెన్స్ టీమ్'} రాలేరు. మీకు నిజంగా సహాయం కావాలంటే, ఇప్పుడే 112 కి కాల్ చేయండి.`))
  }
}

/** Sara does not talk over herself: the steps finish and her own lines end first (A36, 12 Dec: an Accept during the steps was cut by her closing line). */
async function quiet() {
  const end = Date.now() + 45000
  while ((seen?.phase === 'running' || getConversation().mode === 'speaking') && Date.now() < end) await sleep(300)
}

/** The person is OK: the team's screen is told, then the request is closed. */
async function close() {
  const id = rs.for, p = link
  unlisten?.()
  unlisten = null
  const sent = rs.status !== 'failed' && !!p && await relay.post(p.topic, await seal(p.key, { k: 'end', id, at: Date.now() }))
  set({ ...off, ended: sent ? id : 0 })
}
