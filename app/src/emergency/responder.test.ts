// Sara Responder pilot (12 Dec 2026): the app and the team's screen (hear/responder/index.html) seal and open each other's messages,
// only Simulation sends anything, and nothing but a sealed Accept for this very request makes Sara say "accepted" (founder rule).
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import html from '../../../hear/responder/index.html?raw'
import type { EmergencyState } from './flow'

const mem = new Map<string, string>()
const g = globalThis as Record<string, unknown>
g.localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, String(v)) }, removeItem: (k: string) => { mem.delete(k) } }
g.window = globalThis
g.document = { visibilityState: 'visible', addEventListener() {}, removeEventListener() {} }
const spoken: string[] = []
let cut = false // the next line is cut off before its end (another line, a tap)
const emit = (e: object) => (g.saraNativeEvent as (e: object) => void)(e)
const fake: Record<string, unknown> = {
  isNative: () => true, loadBackup: () => '',
  speak: (text: string, _l: string, id: string) => { spoken.push(text); const c = cut; cut = false; queueMicrotask(() => emit({ type: 'tts', state: 'done', id, ...(c ? { interrupted: true } : {}) })) },
}
g.SaraNative = new Proxy(fake, { get: (t, k: string) => t[k] ?? (t[k] = () => '') })

let R: typeof import('./responder')
let S: typeof import('../core/store')
beforeAll(async () => { S = await import('../core/store'); R = await import('./responder') })

// The page's own functions, cut out of its script (everything before the part that drives the screen).
const script = '//' + html.split('// relay:start')[1].split('\n(function () {')[0]
const page = new Function(script + '; return { cleanCode, pair, seal, unseal, saysAccept, requestLines, readRequest }')() as {
  cleanCode(s: string): string | null
  pair(c: string): Promise<{ topic: string; key: CryptoKey }>
  seal(k: CryptoKey, o: object): Promise<string>
  unseal(k: CryptoKey, s: string): Promise<Record<string, unknown> | null>
  saysAccept(t: string): boolean
  requestLines(d: object): string[]
  readRequest(m: unknown): Record<string, unknown> | null
}

const CODE = 'K7Q29MXA'
const at = Date.UTC(2026, 11, 12, 10, 11) // 3:41 PM in India
const emergency = (p: Partial<EmergencyState> = {}): EmergencyState => ({
  active: true, phase: 'running', countdown: 0, reason: 'Chest pain', simulation: true, steps: [], current: -1, log: [],
  location: { lat: 13.6288, lon: 79.4192, accuracy: 15.4, at, stale: false }, startedAt: at, ...p,
})

// A fake relay: what was posted, and a way to play messages back to Sara.
let posted: string[] = []
let deliver: ((body: string) => void) | null = null
let postOk = true
const settle = (ms = 20) => new Promise(r => setTimeout(r, ms))
// The simulated steps are over: Sara's closing line is said, then she may speak again.
const until = async (f: () => boolean) => { for (let i = 0; i < 100 && !f(); i++) await settle(30) } // no fixed wait: a busy laptop must not fail a test
const stepsDone = async () => { await R.tick(emergency({ phase: 'done' })); await until(() => spoken.length > 0); await settle(60) }

beforeEach(() => {
  posted = []
  deliver = null
  postOk = true
  spoken.length = 0
  cut = false
  R.relay.post = async (_t: string, body: string) => { posted.push(body); return postOk }
  R.relay.listen = (_t: string, _s: number, on: (b: string) => void) => { deliver = on; return () => { deliver = null } }
  S.resetAll()
  S.loadDemo()
  S.setState(s => ({ ...s, settings: { ...s.settings, emergencyMode: 'simulation', responderCode: CODE } }))
})
afterEach(async () => { await R.tick(emergency({ active: false, phase: 'cancelled' })) })

describe('sealing: the app and the page understand each other', () => {
  it('derive the same topic, and each opens what the other sealed', async () => {
    const a = await R.pair(CODE), b = await page.pair(CODE)
    expect(a.topic).toBe(b.topic)
    expect(a.topic).toMatch(/^sara-r-[0-9a-f]{32}$/)
    expect(await page.unseal(b.key, await R.seal(a.key, { k: 'req', name: 'లక్ష్మి', id: 1 }))).toEqual({ k: 'req', name: 'లక్ష్మి', id: 1 })
    expect(await R.unseal(a.key, await page.seal(b.key, { k: 'acc', id: 1, by: 'Ravi' }))).toEqual({ k: 'acc', id: 1, by: 'Ravi' })
  })

  it('another code, a changed letter or plain text opens to nothing', async () => {
    const a = await R.pair(CODE), other = await page.pair('ABCD2345')
    const sealed = await R.seal(a.key, { k: 'acc', id: 1 })
    expect(await page.unseal(other.key, sealed)).toBeNull()
    expect(await R.unseal(a.key, (sealed[20] === 'A' ? 'B' : 'A') + sealed.slice(1, 20) + (sealed[20] === 'A' ? 'B' : 'A') + sealed.slice(21))).toBeNull()
    expect(await R.unseal(a.key, '{"k":"acc","id":1}')).toBeNull()
    expect(await R.unseal(a.key, '')).toBeNull()
    expect(sealed).not.toContain('acc')
  })

  it('codes: typed with spaces, dashes or small letters; never with letters that look alike', () => {
    for (const f of [R.cleanCode, page.cleanCode]) {
      expect(f('k7q2 9mxa')).toBe(CODE)
      expect(f('K7Q2-9MXA')).toBe(CODE)
      expect(f('K7Q29MX')).toBeNull()
      expect(f('K7Q29MXO')).toBeNull() // O is not in the alphabet
      expect(f('')).toBeNull()
    }
    const codes = Array.from({ length: 300 }, R.newCode)
    expect(codes.every(c => R.cleanCode(c) === c)).toBe(true)
    expect(new Set(codes).size).toBe(300)
    expect(R.showCode(CODE)).toBe('K7Q2 9MXA')
  })
})

describe('the driver answers by voice: a false Accept must never happen', () => {
  it.each(['accept', 'I accept', 'Accepted', 'yes', 'Yes I am coming', "I'm coming", 'I\u2019m coming', 'on my way', 'yeah accepting', 'Yes, I accept.', 'OK accept'])('"%s" accepts', t => {
    expect(page.saysAccept(t)).toBe(true)
  })
  it.each(['no', 'I cannot accept', "can't come", 'not now', 'no I am busy', 'wait', 'yesterday', 'hello', 'what', '', 'please repeat', 'accept later',
    // ChatGPT's review, 12 Dec: each of these used to count as Accept
    "I won't accept", 'I can\u2019t accept', 'I am unavailable to accept', 'Did you say accept?', 'I accept nothing', 'yes no', 'accept no',
    // ChatGPT's retest, 12 Dec: a word in another script may be the "no"; it used to be dropped, leaving only "accept"
    'నేను accept చేయలేను', 'Accept కాదు', 'accept చేయను', 'accept नहीं', 'nenu accept cheyalenu', 'accept kaadu', 'yes 2'])('"%s" does not', t => {
    expect(page.saysAccept(t)).toBe(false)
  })
})

describe('the request on the page', () => {
  it('only a well formed request is read; text is cut, numbers checked', () => {
    expect(page.readRequest(null)).toBeNull()
    expect(page.readRequest({ k: 'acc', id: 1 })).toBeNull()
    expect(page.readRequest({ k: 'req', id: 1, at, name: ' ', reason: 'x' })).toBeNull()
    const d = page.readRequest({ k: 'req', id: 1, at, name: 'x'.repeat(200), reason: 'Chest pain', age: '68', lat: 200, lon: 79, address: '<b>1</b>' })!
    expect((d.name as string).length).toBe(60)
    expect(d.age).toBeUndefined()
    expect(d.lat).toBeUndefined() // a place outside the earth is no place
    expect(d.address).toBe('<b>1</b>') // shown with textContent only, never as HTML
  })

  it('Sara asks the driver to accept, and never says an ambulance is coming', () => {
    const d = page.readRequest({ k: 'req', id: 1, at, lang: 'en', name: 'Lakshmi', age: 68, sex: 'female', reason: 'Chest pain', lat: 13.6, lon: 79.4, accuracy: 15, placeAt: at, address: '4 Temple Street, Tirupati' })!
    const lines = page.requestLines(d)
    expect(lines[0]).toBe('Hello, I am Sara. This is an emergency request.')
    expect(lines.join(' ')).toContain('Lakshmi, a 68 year old woman')
    expect(lines.join(' ')).toContain('Reason: Chest pain.')
    expect(lines.join(' ')).toContain('within about 15 metres')
    expect(lines.at(-1)).toBe('Can you accept this emergency request? Say accept, or press Accept.')
    expect(lines.join(' ')).not.toMatch(/ambulance (is )?coming|on (the|its) way/i)
    const te = page.requestLines({ ...d, lang: 'te', old: true })
    expect(te.join(' ')).toContain('ఇప్పుడు మారి ఉండవచ్చు') // an old place is called old
  })
})

describe('Sara sends, waits, and says only what really happened', () => {
  async function sent(e = emergency()) {
    await R.tick(e)
    expect(posted).toHaveLength(1)
    const p = await page.pair(CODE)
    return { p, req: page.readRequest(await page.unseal(p.key, posted[0]))! }
  }

  it('nothing goes out in the countdown, in Real mode, without a code, or with a broken code', async () => {
    await R.tick(emergency({ phase: 'countdown' }))
    await R.tick(emergency({ simulation: false }))
    S.setState(s => ({ ...s, settings: { ...s.settings, responderCode: undefined } }))
    await R.tick(emergency())
    S.setState(s => ({ ...s, settings: { ...s.settings, responderCode: 'nonsense' } }))
    await R.tick(emergency())
    expect(posted).toEqual([])
    expect(R.getResponder().status).toBe('off')
  })

  it('waits a few seconds for the position, then sends without it', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      await R.tick(emergency({ location: null }))
      expect(posted).toEqual([])
      vi.setSystemTime(Date.now() + 8000)
      await R.tick(emergency({ location: null }))
      expect(posted).toHaveLength(1)
    } finally { vi.useRealTimers() }
  })

  it('the sealed request carries who, what and where, and waits for an answer', async () => {
    const { req } = await sent()
    expect(req).toMatchObject({ id: at, name: 'Lakshmi', age: 68, reason: 'Chest pain', lat: 13.6288, lon: 79.4192, accuracy: 15 })
    expect(R.getResponder()).toMatchObject({ status: 'waiting', for: at })
    expect(spoken).toEqual([])
  })

  it('only a sealed Accept for this request counts: not another id, another code, or plain text', async () => {
    const { p } = await sent()
    deliver!(await page.seal(p.key, { k: 'acc', id: at + 1, by: 'Ravi' }))
    deliver!(await page.seal((await page.pair('ABCD2345')).key, { k: 'acc', id: at, by: 'Ravi' }))
    deliver!(JSON.stringify({ k: 'acc', id: at, by: 'Ravi' }))
    deliver!('garbage')
    await settle()
    expect(R.getResponder().status).toBe('waiting')
    expect(spoken).toEqual([])
  })

  it('a real Accept: Sara tells the person once the steps are over, then tells the screen she did', async () => {
    const { p } = await sent()
    deliver!(await page.seal(p.key, { k: 'acc', id: at, by: 'Ravi\u0007' }))
    await settle(400)
    expect(R.getResponder()).toMatchObject({ status: 'accepted', by: 'Ravi' })
    expect(spoken).toEqual([]) // A36, 12 Dec: said during the steps, her closing line cut it off
    await stepsDone()
    expect(spoken).toEqual(['Ravi from the ambulance team accepted your request. They have your location.'])
    await until(() => posted.length > 1)
    expect(await page.unseal(p.key, posted[1])).toMatchObject({ k: 'told', id: at })
  })

  it('a line cut off before its end is not reported to the screen as told', async () => {
    const { p } = await sent()
    deliver!(await page.seal(p.key, { k: 'acc', id: at, by: 'Ravi' }))
    cut = true
    await stepsDone()
    expect(spoken).toHaveLength(1)
    expect(posted).toHaveLength(1) // only the request: no "told"
  })

  it('an old position is called what it is: the last known place (ChatGPT review, 12 Dec)', async () => {
    const { p } = await sent(emergency({ location: { lat: 13.6288, lon: 79.4192, accuracy: 15, at: at - 24 * 3600000, stale: true } }))
    deliver!(await page.seal(p.key, { k: 'acc', id: at, by: 'Ravi' }))
    await stepsDone()
    expect(spoken).toEqual(['Ravi from the ambulance team accepted your request. They have your last known place, which may be old.'])
  })

  it('no position at all: only the saved address is claimed', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      await R.tick(emergency({ location: null }))
      vi.setSystemTime(Date.now() + 8000)
      const { p } = await sent(emergency({ location: null }))
      deliver!(await page.seal(p.key, { k: 'acc', id: at, by: 'Ravi' }))
      await stepsDone()
      expect(spoken).toEqual(['Ravi from the ambulance team accepted your request. They have your saved address.'])
    } finally { vi.useRealTimers() }
  })

  it('"Cannot come": Sara says so and points to 112', async () => {
    const { p } = await sent()
    deliver!(await page.seal(p.key, { k: 'no', id: at, by: 'Ravi' }))
    await stepsDone()
    expect(R.getResponder().status).toBe('declined')
    expect(spoken).toEqual(['Ravi cannot come. If you really need help, call 112 now.'])
  })

  // ChatGPT's retest, 12 Dec: a "Cannot come" and an Accept close together (two screens) made Sara say both.
  it('"Cannot come", then an Accept from another screen while she waits: she says only the Accept', async () => {
    const { p } = await sent()
    deliver!(await page.seal(p.key, { k: 'no', id: at, by: 'Ravi' }))
    deliver!(await page.seal(p.key, { k: 'acc', id: at, by: 'Team' }))
    await stepsDone()
    await settle(400)
    expect(R.getResponder().status).toBe('accepted')
    expect(spoken).toEqual(['Team from the ambulance team accepted your request. They have your location.'])
  })
  it('an Accept, then "Cannot come" from another screen: the Accept stands, said once', async () => {
    const { p } = await sent()
    deliver!(await page.seal(p.key, { k: 'acc', id: at, by: 'Team' }))
    deliver!(await page.seal(p.key, { k: 'no', id: at, by: 'Ravi' }))
    await stepsDone()
    await settle(400)
    expect(R.getResponder().status).toBe('accepted')
    expect(spoken).toEqual(['Team from the ambulance team accepted your request. They have your location.'])
  })

  it('when the person says they are OK, the screen is told and the request is closed', async () => {
    const { p } = await sent()
    await R.tick(emergency({ active: false, phase: 'cancelled' }))
    expect(await page.unseal(p.key, posted[1])).toMatchObject({ k: 'end', id: at })
    expect(R.getResponder()).toMatchObject({ status: 'off', for: 0, ended: at })
    expect(deliver).toBeNull()
    deliver = null
  })

  it('"I\'m OK" between two tries: no further try, and nothing more goes to the screen (ChatGPT review, 12 Dec)', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] })
    const imm = () => new Promise(r => (globalThis as unknown as { setImmediate(f: () => void): void }).setImmediate(() => r(0)))
    try {
      postOk = false
      let done = false
      const t = R.tick(emergency()).then(() => { done = true })
      for (let i = 0; i < 400 && !posted.length; i++) { await vi.advanceTimersByTimeAsync(10); await imm() }
      expect(posted).toHaveLength(1)
      await R.tick(emergency({ active: false, phase: 'cancelled' })) // the person pressed "I'm OK" during the 3 s wait
      for (let i = 0; i < 200 && !done; i++) { await vi.advanceTimersByTimeAsync(500); await imm() }
      await t
      expect(posted).toHaveLength(1)
      await R.tick(emergency({ active: false, phase: 'cancelled' }))
      expect(posted).toHaveLength(1) // no "she is OK" for a request that never arrived
      expect(R.getResponder().status).toBe('off')
    } finally { vi.useRealTimers() }
  })

  it('no internet: three tries, then the card says it could not reach the team; Sara claims nothing', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] }) // the 3 s between tries; the sealing itself runs on real time
    try {
      postOk = false
      let done = false
      const t = R.tick(emergency()).then(() => { done = true })
      for (let i = 0; i < 200 && !done; i++) { await vi.advanceTimersByTimeAsync(500); await new Promise(r => (globalThis as unknown as { setImmediate(f: () => void): void }).setImmediate(() => r(0))) }
      await t
      expect(posted).toHaveLength(3)
      expect(R.getResponder().status).toBe('failed')
      expect(spoken).toEqual([])
    } finally { vi.useRealTimers() }
  })
})
