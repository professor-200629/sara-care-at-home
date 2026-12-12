// A medicine nobody confirms: what the phone is told to do, who gets the one text, its words, and what the person sees of it.
// When it rings and that a text goes out only once is the phone's part: android/test/MissedTest.java.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { addDays, dateKey } from './time'
import type { AppState, Contact } from './types'

const mem = new Map<string, string>()
const g = globalThis as Record<string, unknown>
g.localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => { mem.set(k, String(v)) },
  removeItem: (k: string) => { mem.delete(k) },
}
g.window = globalThis

let S: typeof import('./store')
let M: typeof import('./missed')
beforeAll(async () => { S = await import('./store'); M = await import('./missed') }, 60_000)

const person = (name: string, role: Contact['role'], extra: Partial<Contact> = {}): Contact =>
  ({ id: name, name, phone: '+91 90000 10002', role, missedDoseAlerts: false, shareUpdates: false, ...extra })
const at = (hm: string, day = 0) => { const d = new Date(); const [h, m] = hm.split(':').map(Number); d.setDate(d.getDate() + day); d.setHours(h, m, 0, 0); return d }
const today = dateKey()
const set = (p: Partial<AppState['settings']>) => S.setState(s => ({ ...s, settings: { ...s.settings, ...p } }))
const items = (now = at('07:00'), emergency = false) => S.reminderPayload(S.getState(), now, emergency)
const dose = (now?: Date, emergency?: boolean) => items(now, emergency).find(r => r.kind === 'med' && r.date === today && r.time === '08:00')!
const ID = `med:m1:${today}:08:00`
const missed = (extra: object = {}) => S.noteMissed({ type: 'dose', status: 'missed', medId: 'm1', date: today, time: '08:00', at: at('08:45').getTime(), rang: [at('08:00').getTime(), at('08:10').getTime()], ...extra })
const text = (state: 'sent' | 'failed' | 'test', extra: object = {}) => S.noteText({ type: 'doseText', ids: [ID], back: false, state, reason: '', at: at('08:46').getTime(), ...extra })

beforeEach(() => {
  mem.clear()
  S.resetAll()
  S.setState(s => ({
    ...s, profile: { ...s.profile, name: 'Lakshmi' },
    contacts: [person('Padma', 'neighbour', { phone: '+91 90000 10001' }), person('Ravi', 'family', { missedDoseAlerts: true }), person('Dr. Rao', 'doctor')],
    medicines: [{ id: 'm1', name: 'Metformin', strength: '500 mg', dose: '1 tablet', times: ['08:00', '20:30'], withFood: 'any', startDate: addDays(today, -5), active: true }],
  }))
})

describe('who gets the text', () => {
  it('nobody at first, also in real emergency mode and with the old "text them" mark on a person', () => {
    expect(S.emptyState().settings.missedTextTo).toBeUndefined()
    set({ emergencyMode: 'real' })
    expect(items().some(r => r.escalate)).toBe(false)
  })
  it('the one person chosen, whatever the emergency mode says', () => {
    set({ missedTextTo: 'Ravi' })
    for (const emergencyMode of ['simulation', 'real'] as const) {
      set({ emergencyMode })
      expect(dose().escalate).toMatchObject({ name: 'Ravi', phone: '+91 90000 10002', what: 'Metformin 500 mg (8 AM)' })
    }
    expect(S.getState().settings.emergencyMode).toBe('real') // choosing somebody changed nothing about emergencies
  })
  it('nobody when the chosen person has an example number: it belongs to a stranger (review of 12 Dec)', () => {
    set({ missedTextTo: 'Ravi' })
    S.upsertContact({ ...S.getState().contacts.find(c => c.id === 'Ravi')!, phone: '+91 90000 00002' })
    expect(dose().escalate).toBeUndefined()
  })
  it('nobody when that person was removed, has no number, or is no longer family or a neighbour', () => {
    set({ missedTextTo: 'Ravi' })
    const back = S.getState().contacts
    S.removeContact('Ravi')
    expect(dose().escalate).toBeUndefined()
    for (const change of [{ phone: '' }, { role: 'doctor' as const }]) {
      S.setState(s => ({ ...s, contacts: back.map(c => (c.id === 'Ravi' ? { ...c, ...change } : c)) }))
      expect(dose().escalate, JSON.stringify(change)).toBeUndefined()
    }
  })
  it('nobody while an emergency runs', () => {
    set({ missedTextTo: 'Ravi' })
    expect(dose(at('07:00'), true).escalate).toBeUndefined()
    expect(dose(at('07:00'), true).at).toBe(at('08:00').getTime()) // the reminder itself stays booked
  })
  it('every medicine carries the times from one place', () => {
    expect(M.MISSED).toEqual({ againMin: 10, textMin: 45 })
    expect(items().filter(r => r.kind === 'med').every(r => r.againMin === 10 && r.missedMin === 45)).toBe(true)
  })
})

describe('the words of the text', () => {
  const words = () => { const e = dose().escalate!; return [e.text, e.back].map(x => x.replace('{what}', e.what)) }
  it('English: not confirmed, never "did not take"; one text long', () => {
    set({ missedTextTo: 'Ravi' })
    const [first, back] = words()
    expect(first).toBe('Sara (health app): Lakshmi has not confirmed Metformin 500 mg (8 AM) yet. I reminded twice. It may be taken but not marked. Please call and ask.')
    expect(first.length).toBeLessThanOrEqual(160)
    expect(back).toBe('Sara (health app): Good news, Lakshmi has now confirmed Metformin 500 mg (8 AM).')
    for (const x of [first, back]) expect(x).not.toMatch(/did ?n.t take|not taken|missed|forgot/i)
  })
  it('Telugu, and without a name', () => {
    set({ missedTextTo: 'Ravi' })
    S.setState(s => ({ ...s, profile: { ...s.profile, language: 'te', name: '' } }))
    const [first, back] = words()
    expect(first).toMatch(/^సారా \(హెల్త్ యాప్\): మీ కుటుంబ సభ్యులు Metformin 500 mg \(ఉదయం 8\) వేసుకున్నట్టు ఇంకా గుర్తు పెట్టలేదు\./)
    expect(back).toMatch(/ఇప్పుడు గుర్తు పెట్టారు/)
    expect(first + back).not.toMatch(/undefined|\{|వేసుకోలేదు/)
  })
})

describe('what the person sees of it', () => {
  it('rang twice and nobody told, then handed to the phone, sent, or failed with its reason', () => {
    missed()
    expect(S.getState().missed).toEqual([{ id: ID, medId: 'm1', date: today, time: '08:00', rang: [at('08:00').getTime(), at('08:10').getTime()] }])
    missed({ to: 'Ravi', text: 'handed' })
    expect(S.getState().missed).toHaveLength(1)
    expect(S.getState().missed[0]).toMatchObject({ to: 'Ravi', text: { state: 'handed', at: at('08:45').getTime() } })
    text('sent')
    expect(S.getState().missed[0].text).toMatchObject({ state: 'sent', at: at('08:46').getTime() })
    text('failed', { reason: 'no_service' })
    expect(S.getState().missed[0].text).toMatchObject({ state: 'failed', reason: 'no_service' })
  })
  it('an answer about the second text stands beside the first one', () => {
    missed({ to: 'Ravi', text: 'handed' })
    text('sent')
    text('sent', { back: true, at: at('09:05').getTime() })
    expect(S.getState().missed[0]).toMatchObject({ text: { state: 'sent', at: at('08:46').getTime() }, back: { state: 'sent', at: at('09:05').getTime() } })
  })
  it('an answer for a dose she has no line of is dropped, and the list does not grow for ever', () => {
    text('sent')
    expect(S.getState().missed).toEqual([])
    for (let i = 0; i < 80; i++) missed({ date: addDays(today, -i) })
    expect(S.getState().missed).toHaveLength(60)
    expect(S.getState().missed.at(-1)!.date).toBe(addDays(today, -79))
  })
})

describe('marked as taken after the text went out', () => {
  const taken = (now: Date) => items(now).filter(r => r.kind === 'taken')
  beforeEach(() => { set({ missedTextTo: 'Ravi' }); missed({ to: 'Ravi', text: 'handed' }) })

  it('the phone is told, with the moment it was marked, so the family can learn it too', () => {
    expect(taken(at('09:00'))).toEqual([])
    S.markDose('m1', '08:00', 'taken')
    const [t] = taken(at('09:00'))
    expect(t).toMatchObject({ id: ID, at: S.getState().doseLog[0].at, escalate: { name: 'Ravi' } })
    expect(dose(at('09:00'))).toBeUndefined() // it does not ring any more
    S.undoDose('m1', '08:00')
    expect(taken(at('09:00'))).toEqual([])
    expect(dose(at('09:00'))).toBeDefined()
  })
  it('not when it was skipped, the first text failed, the family knows already, or the switch is off', () => {
    S.markDose('m1', '08:00', 'skipped')
    expect(taken(at('09:00'))).toEqual([])
    S.markDose('m1', '08:00', 'taken')
    set({ missedTextTo: undefined })
    expect(taken(at('09:00'))).toEqual([])
    set({ missedTextTo: 'Ravi' })
    expect(taken(at('09:00'))).toHaveLength(1)
    text('sent', { back: true })
    expect(taken(at('09:00'))).toEqual([])
    S.setState(s => ({ ...s, missed: [] }))
    missed({ to: 'Ravi', text: 'handed' })
    text('failed', { reason: 'no_service' })
    expect(taken(at('09:00'))).toEqual([])
  })
  it('not a day later: "8 AM" would be read as today', () => {
    S.markDose('m1', '08:00', 'taken')
    expect(taken(at('07:30', 1))).toHaveLength(1)
    expect(taken(at('08:30', 1))).toEqual([])
  })
})

describe('the line under the medicine', () => {
  const line = (n: object, lang: 'en' | 'te' = 'en') => M.noteLine({ id: ID, medId: 'm1', date: today, time: '08:00', rang: [at('08:00').getTime(), at('08:10').getTime()], ...n }, lang)
  const told = (state: string, reason?: string) => ({ to: 'Ravi', text: { state, reason, at: at('08:45').getTime() } })
  it('says what was rung, and only what is known about the text', () => {
    expect(line({})).toBe('Rang at 8 AM and 8:10 AM. No text was sent.')
    expect(line(told('handed'))).toBe('Rang at 8 AM and 8:10 AM. At 8:45 AM I gave a text for Ravi to the phone. I do not know yet if it went out.')
    expect(line(told('sent'))).toBe('Rang at 8 AM and 8:10 AM. Text to Ravi sent at 8:45 AM.')
    expect(line(told('test'))).toMatch(/Test: no text was sent to Ravi/)
    for (const s of ['handed', 'sent', 'failed']) expect(line(told(s))).not.toMatch(/deliver|received|knows|read it/i)
  })
  it('says why a text did not go out, in plain words', () => {
    expect(line(told('failed', 'no_permission'))).toMatch(/The text to Ravi did not go out: Sara is not allowed to send texts\.$/)
    expect(line(told('failed', 'no_service'))).toMatch(/no signal/)
    expect(line(told('failed', 'radio_off'))).toMatch(/no signal/)
    expect(line(told('failed', 'bad_input'))).toMatch(/number is not right/)
    expect(line(told('failed', 'generic'))).toMatch(/balance/)
  })
  it('says that the family heard of the late answer too, or not', () => {
    const back = (state: string, reason = '') => line({ ...told('sent'), back: { state, reason, at: at('09:05').getTime() } })
    expect(back('sent')).toMatch(/Text that it is confirmed now sent at 9:05 AM\.$/)
    expect(back('failed', 'no_service')).toMatch(/Text that it is confirmed now did not go out: the phone has no signal\.$/)
  })
  it('Telugu', () => {
    expect(line({}, 'te')).toBe('ఉదయం 8, ఉదయం 8:10 కి మోగింది. ఎవరికీ మెసేజ్ పంపలేదు.')
    for (const s of ['handed', 'sent', 'failed', 'test']) expect(line({ ...told(s), back: { state: s, reason: '', at: 1 } }, 'te')).not.toMatch(/undefined|[a-z]{4,}/)
  })
})

describe('a state saved by the Sara of before', () => {
  it('loads with the text switched off, and keeps every old value', async () => {
    const old = { ...S.getState(), settings: { ...S.getState().settings, emergencyMode: 'real' } } as Partial<AppState>
    delete old.missed
    old.contacts = old.contacts!.map(c => ({ ...c, shareUpdates: true }))
    mem.set('sara.state.v1', JSON.stringify(old))
    vi.resetModules()
    const fresh = await import('./store')
    const s = fresh.getState()
    expect(s.missed).toEqual([])
    expect(s.settings.missedTextTo).toBeUndefined()
    expect(s.settings.emergencyMode).toBe('real')
    expect(s.contacts.map(c => [c.missedDoseAlerts, c.shareUpdates])).toEqual([[false, true], [true, true], [false, true]])
    expect(fresh.reminderPayload(s, at('07:00')).some(r => r.escalate)).toBe(false)
  }, 60_000)
})
