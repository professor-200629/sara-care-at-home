// Founder rules for the emergency flow: 112 → neighbour → family, a real call counts only once it has ended,
// a live call is never cut into, every real contact gets the location text at once, and simulation never touches the phone.
// "Review point n": the ChatGPT review of 12 Dec 2026 (docs/DECISIONS.md, 12 Dec).
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Contact } from '../core/types'
import type { Step } from './flow'

const mem = new Map<string, string>()
const g = globalThis as Record<string, unknown>
g.localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => { mem.set(k, String(v)) },
  removeItem: (k: string) => { mem.delete(k) },
}
g.window = globalThis
const doc = { visibilityState: 'visible' as 'visible' | 'hidden', addEventListener() {}, removeEventListener() {} }
g.document = doc

// Fake phone: records dial / call / sms; the test plays the phone's events back.
const calls: string[] = []
const spoken: string[] = []
const refs = new Map<string, string>() // phone → the reference of its last emergency text
let busy = false // a phone call is going on
let backHeld = false
const emit = (e: object) => (g.saraNativeEvent as (e: object) => void)(e)
const fake: Record<string, unknown> = {
  isNative: () => true,
  setCanGoBack: (can: boolean) => { backHeld = can },
  loadBackup: () => '',
  speak: (text: string, _l: string, id: string) => { spoken.push(text); queueMicrotask(() => emit({ type: 'tts', state: 'done', id })) },
  dialEmergency: (n: string) => { calls.push(`dial ${n}`); return 'ok' },
  placeCall: (p: string) => { calls.push(`call ${p}`); return 'ok' },
  sendSms: (p: string) => { calls.push(`sms ${p}`); return 'queued' },
  sendSmsRef: (p: string, _t: string, ref: string) => { calls.push(`sms ${p}`); refs.set(p, ref); return 'queued' },
  inCall: () => busy,
}
g.SaraNative = new Proxy(fake, { get: (t, k: string) => t[k] ?? (t[k] = () => '') })

let S: typeof import('../core/store')
let F: typeof import('./flow')
beforeAll(async () => { S = await import('../core/store'); F = await import('./flow') })

const person = (name: string, role: Contact['role']): Contact =>
  ({ id: name, name, phone: name, role, missedDoseAlerts: false, shareUpdates: false })
const tick = (ms = 1000) => vi.advanceTimersByTimeAsync(ms)
const realMode = () => S.setState(s => ({ ...s, settings: { ...s.settings, emergencyMode: 'real' } }))
const texted = (phone: string, ok = true) => emit({ type: 'sms', phone, ok, ref: refs.get(phone) })
/** Real mode up to the calls: 112 dialer, back from it, the texts out and reported. */
async function toCalls() {
  realMode()
  F.startEmergency('chest pain', true)
  await tick()
  F.skipWait()
  emit({ type: 'location', error: 'off' })
  await tick()
  texted('Padma'); texted('Ravi')
  await tick()
}

beforeEach(() => {
  vi.useFakeTimers()
  calls.length = 0
  spoken.length = 0
  refs.clear()
  busy = false
  fake.speak = (text: string, _l: string, id: string) => { spoken.push(text); queueMicrotask(() => emit({ type: 'tts', state: 'done', id })) }
  doc.visibilityState = 'visible'
  S.resetAll()
  S.upsertContact(person('Ravi', 'family'))
  S.upsertContact(person('Padma', 'neighbour'))
})
afterEach(() => { F.cancelEmergency(); vi.useRealTimers() })

describe('emergency flow', () => {
  it('keeps the Back key from the countdown until the person closes it, so the phone cannot close Sara mid-emergency', async () => {
    expect(backHeld).toBe(false)
    F.startEmergency('fall')
    expect(backHeld).toBe(true)
    await tick(90000) // everyone was tried: the result stays on screen
    expect(F.getEmergency().phase).toBe('done')
    expect(backHeld).toBe(true)
    F.finishEmergency()
    expect(backHeld).toBe(false)
  })

  it('simulation keeps the order 112 → neighbour → family and never touches the phone line', async () => {
    F.startEmergency('chest pain', true)
    await tick(60000)
    expect(calls).toEqual([])
    const em = F.getEmergency()
    expect(em.phase).toBe('done')
    expect(em.steps.map(s => (s.kind === 'ems' ? '112' : s.contact!.name))).toEqual(['112', 'Padma', 'Ravi'])
  })

  it('real mode: everyone gets the text right after 112, then the calls go out one by one in the founder\'s order', async () => {
    realMode()
    F.startEmergency('chest pain', true)
    await tick()
    expect(calls).toEqual(['dial 112'])
    F.skipWait() // back from the 112 call
    emit({ type: 'location', lat: 13.6288, lon: 79.4192, accuracy: 12, at: Date.now() })
    await tick()
    expect(calls).toEqual(['dial 112', 'sms Padma', 'sms Ravi']) // review point 5: a long call never holds back a text
    texted('Ravi'); texted('Padma')
    await tick()
    expect(calls.at(-1)).toBe('call Padma')
    emit({ type: 'call', phone: 'Padma', state: 'offhook' }) // dialing has started: not an answer
    busy = true
    await tick(120000) // a long call is never cut short
    expect(calls.at(-1)).toBe('call Padma')
    busy = false
    emit({ type: 'call', phone: 'Padma', state: 'ended', answered: true, durationSec: 30 })
    await tick()
    expect(calls.at(-1)).toBe('call Ravi')
    expect(F.getEmergency().steps[1]).toMatchObject({ status: 'answered', text: 'sent' })
  })

  // Balu, 12 Dec, after the real test: nobody heard her on the call, so she never speaks into one; the text carries it.
  it('real mode: Sara never speaks into a call', async () => {
    const said: string[] = []
    fake.speakIntoCall = (text: string) => { said.push(text) }
    await toCalls()
    emit({ type: 'call', phone: 'Padma', state: 'ended', answered: true, durationSec: 30 })
    await tick()
    emit({ type: 'call', phone: 'Ravi', state: 'ended', answered: false, durationSec: 0 })
    await tick()
    expect(F.getEmergency().phase).toBe('done')
    expect(said).toEqual([])
  })

  it('review point 6: a text report counts only for the text it belongs to', async () => {
    realMode()
    F.startEmergency('chest pain', true)
    await tick()
    F.skipWait()
    emit({ type: 'location', error: 'off' })
    await tick()
    emit({ type: 'sms', phone: 'Padma', ok: true, ref: 'old-run:Padma' }) // a late report of an earlier text
    emit({ type: 'sms', phone: 'Padma', ok: false }) // the missed-medicine text, no reference
    await tick(0)
    expect(F.getEmergency().steps.slice(1).map(s => s.text)).toEqual(['sending', 'sending'])
    texted('Ravi', false); texted('Padma')
    await tick(0)
    expect(F.getEmergency().steps.slice(1).map(s => s.text)).toEqual(['sent', 'failed'])
    emit({ type: 'sms-delivery', phone: 'Padma', ok: true, ref: refs.get('Padma') }) // review point 12
    await tick(0)
    expect(F.getEmergency().steps[1].text).toBe('delivered')
  })

  it('review point 5: when Android never reports the end of a call, the phone\'s own call state ends the wait', async () => {
    await toCalls()
    expect(calls.at(-1)).toBe('call Padma')
    emit({ type: 'call', phone: 'Padma', state: 'offhook' }) // ... and then no "ended" ever comes
    await tick(40000)
    expect(calls.at(-1)).toBe('call Ravi')
    expect(F.getEmergency().steps[1]).toMatchObject({ status: 'missed', note: 'Not sure whether the call was answered.' })
  })

  it('review point 11: while a call is going on (the one with 112), the texts go out and the calls wait for its end', async () => {
    realMode()
    F.startEmergency('chest pain', true)
    await tick()
    doc.visibilityState = 'hidden' // the 112 call is in front
    busy = true
    emit({ type: 'location', error: 'off' })
    await tick(41000) // the 40 s wait for the person to come back runs out
    expect(calls).toEqual(['dial 112', 'sms Padma', 'sms Ravi'])
    texted('Padma'); texted('Ravi')
    await tick(60000)
    expect(calls).toEqual(['dial 112', 'sms Padma', 'sms Ravi']) // no call cuts into the 112 call
    expect(F.getEmergency().steps[1].note).toBe('Waiting for your call to end.')
    busy = false
    await tick()
    expect(calls.at(-1)).toBe('call Padma')
  })

  it('review point 4: the 112 dialer opens within 3 s even when her voice never finishes', async () => {
    fake.speak = (text: string) => { spoken.push(text) } // the speech engine hangs
    realMode()
    F.startEmergency('chest pain', true)
    await tick(3000)
    expect(calls).toEqual(['dial 112'])
  })

  it('review point 2: an example number is never called or texted, the real people still are', async () => {
    S.upsertContact({ ...person('Son', 'family'), phone: '+91 90000 00002' })
    await toCalls()
    expect(calls.filter(c => c.includes('90000'))).toEqual([])
    const son = F.getEmergency().steps.find(s => s.contact?.name === 'Son')!
    expect([son.status, son.text]).toEqual(['skipped', undefined])
    expect(F.outcome(F.getEmergency().steps, false, 'en').text).toMatch(/Son has an example number, so I did not call or text\./)
  })

  it('review point 3: an old position is marked as old in the text', async () => {
    const sent: string[] = []
    fake.sendSmsRef = (p: string, text: string, ref: string) => { sent.push(text); refs.set(p, ref); return 'queued' }
    realMode()
    F.startEmergency('chest pain', true)
    await tick()
    F.skipWait()
    emit({ type: 'location', lat: 13.6288, lon: 79.4192, accuracy: 30, at: Date.now() - 20 * 60000, stale: true })
    await tick()
    expect(sent[0]).toMatch(/last known place \(from \d{1,2}:\d\d [AP]M, may be old\) https:\/\/maps\.google\.com\/\?q=13\.62880,79\.41920/)
    // Balu, 12 Dec: the "Hear Sara" link reads the same message aloud on the helper's phone
    const { readHear } = await import('./hear')
    const heard = readHear(sent[0].split('Hear Sara: ')[1].split('#')[1])!
    expect(heard).toMatchObject({ reason: 'chest pain', lat: 13.6288, lon: 79.4192, lang: 'en' })
    expect(heard.at - heard.placeAt!).toBeGreaterThan(2 * 60000) // the page too says the place may be old
    fake.sendSmsRef = (p: string, _t: string, ref: string) => { calls.push(`sms ${p}`); refs.set(p, ref); return 'queued' }
  })

  it('review point 7: stopping tells whoever already got a text, and nobody else', async () => {
    S.upsertContact(person('Anjali', 'family'))
    const sent: string[] = []
    fake.sendSms = (p: string, text: string) => { sent.push(`${p}: ${text}`); return 'queued' }
    await toCalls() // Padma and Ravi texted; Anjali's text has no report yet
    F.cancelEmergency()
    expect(sent.map(t => t.split(':')[0]).sort()).toEqual(['Anjali', 'Padma', 'Ravi'])
    expect(sent[0]).toMatch(/pressed "I'm OK" at \d{1,2}:\d\d [AP]M\. Please still check on/)
    fake.sendSms = (p: string) => { calls.push(`sms ${p}`); return 'queued' }
  })

  it('review point 8: after Android closed Sara mid-emergency, the next start goes on with what is left', async () => {
    await toCalls() // texts out, calling Padma
    const saved = mem.get('sara.emergency.v1')!
    expect(JSON.parse(saved).phase).toBe('running')
    F.cancelEmergency() // stands in for the closed app: its run is gone
    mem.set('sara.emergency.v1', saved)
    calls.length = 0
    expect(F.resumeEmergency()).toBe(true)
    await tick()
    expect(calls).toEqual(['call Padma']) // texts were sent already: not again; 112 was opened already: not again
    mem.set('sara.emergency.v1', JSON.stringify({ ...JSON.parse(saved), startedAt: Date.now() - 31 * 60000 }))
    F.cancelEmergency()
    mem.set('sara.emergency.v1', JSON.stringify({ ...JSON.parse(saved), startedAt: Date.now() - 31 * 60000 }))
    expect(F.resumeEmergency()).toBe(false) // more than 30 minutes ago: not taken up again
  })

  it('a ringing alarm gives way to an emergency, and shows its buttons only when there is none', () => {
    const asked: boolean[] = []
    fake.ringing = (show: boolean) => { asked.push(show) }
    emit({ type: 'reminder', id: 'own:1', kind: 'reminder', aloud: true, alarm: true })
    expect(asked).toEqual([true])
    F.startEmergency('fall')
    emit({ type: 'reminder', id: 'own:2', kind: 'reminder', aloud: true, alarm: true })
    expect(asked).toEqual([true, false, false])
  })

})

// Design review, 10 Dec: the last screen said "Help has been contacted" even when nobody was.
describe('emergency words say only what really happened', () => {
  const step = (name: string, status: Step['status'], text?: Step['text']): Step => ({ id: name, kind: 'contact', contact: person(name, 'family'), status, text })
  const ems = (status: Step['status']): Step => ({ id: 'ems', kind: 'ems', status })
  const CLAIMS = /help (has been|is) (contacted|coming|on the way)|getting help|ambulance (is|has)|సహాయం తీసుకొస్తున్నాను|అంబులెన్స్ వస్తోంది/i

  it('simulation: says at the start and at the end that nobody is called, and marks every line', async () => {
    F.startEmergency('chest pain', true)
    await tick(60000)
    const em = F.getEmergency()
    expect(em.phase).toBe('done')
    expect(spoken[0]).toBe('This is a simulation. I will not call or text anyone. If you really need help, call 112 now.')
    expect(spoken.at(-1)).toBe('This was a simulation. Nobody was called and no text was sent. If you really need help, call 112 now.')
    expect(spoken.slice(1, -1).every(t => t.startsWith('Simulation: '))).toBe(true)
    expect(em.log.every(l => l.text.startsWith('Simulation: '))).toBe(true)
    expect(spoken.join(' ')).not.toMatch(CLAIMS)
  })

  it('real mode, nobody reached: says so and sends the person to 112', async () => {
    realMode()
    F.startEmergency('chest pain', true)
    await tick()
    F.skipWait()
    emit({ type: 'location', error: 'off' })
    await tick()
    texted('Padma', false); texted('Ravi', false)
    for (let i = 0; i < 2; i++) { // Padma, then Ravi: no answer
      await tick()
      emit({ type: 'call', phone: 'x', state: 'ended', answered: false, durationSec: 0 })
    }
    await tick()
    expect(F.getEmergency().phase).toBe('done')
    expect(spoken.at(-1)).toMatch(/^I could not reach Padma and Ravi\. I opened the call to 112\. If you have not spoken to them yet, call 112 now\. Stay where you are and rest, unless the place is unsafe\./)
    expect(spoken.join(' ')).not.toMatch(/Simulation/)
    expect(spoken.join(' ')).not.toMatch(CLAIMS)
  })

  it.each([
    ['simulation', [ems('answered'), step('Ravi', 'answered')], true, 'Simulation finished. Nobody was called.', /^This was a simulation/],
    ['connected and texted', [ems('dialer'), step('Padma', 'missed', 'sent'), step('Ravi', 'answered', 'delivered')], false, 'Call connected: Ravi', /^I called Ravi and the call connected\. I sent a text to Padma and Ravi\. I opened the call to 112/],
    ['only a text', [ems('dialer'), step('Padma', 'missed', 'sent'), step('Ravi', 'failed', 'failed')], false, 'Text sent to Padma', /^I sent a text to Padma\. I could not reach Ravi\./],
    ['nobody', [ems('dialer'), step('Padma', 'failed', 'failed')], false, 'I could not reach anyone', /^I could not reach Padma\./],
    ['no contacts, 112 did not open', [ems('failed')], false, 'I could not reach anyone', /No neighbour or family member is saved.*I could not open the call to 112\. Call 112 now\.$/],
  ] as [string, Step[], boolean, string, RegExp][])('the end: %s', (_, steps, simulation, title, text) => {
    const en = F.outcome(steps, simulation, 'en')
    expect(en.title).toBe(title)
    expect(en.text).toMatch(text)
    const te = F.outcome(steps, simulation, 'te')
    expect(te.title + te.text).toMatch(/[\u0c00-\u0c7f]/)
    expect(te.text).toContain('112')
    expect(en.title + en.text + te.title + te.text).not.toMatch(CLAIMS)
  })
})
