// Founder rules that live in the data layer: emergency order, dose status, consent, reminders. Runs in Node with tiny browser shims.
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { addDays, dateKey, hhmm } from './time'
import type { Contact, DraftPlan } from './types'

const mem = new Map<string, string>()
const g = globalThis as Record<string, unknown>
g.localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => { mem.set(k, String(v)) },
  removeItem: (k: string) => { mem.delete(k) },
}
g.window = globalThis

let S: typeof import('./store')
beforeAll(async () => { S = await import('./store') })
beforeEach(() => { mem.clear(); S.resetAll() })

const person = (name: string, role: Contact['role'], extra: Partial<Contact> = {}): Contact =>
  ({ id: name, name, phone: '+91 90000 0000' + name.length, role, missedDoseAlerts: false, shareUpdates: false, ...extra })

describe('emergency order (112 → neighbour → family)', () => {
  it('puts neighbours before family whatever order they were added in', () => {
    S.upsertContact(person('Ravi', 'family'))
    S.upsertContact(person('Padma', 'neighbour'))
    S.upsertContact(person('Anjali', 'family'))
    expect(S.emergencyContacts(S.getState()).map(c => c.name)).toEqual(['Padma', 'Ravi', 'Anjali'])
  })

  it('moves someone up when their role changes to neighbour', () => {
    S.upsertContact(person('Ravi', 'family'))
    S.upsertContact(person('Kiran', 'family'))
    S.upsertContact({ ...person('Kiran', 'family'), role: 'neighbour' })
    expect(S.emergencyContacts(S.getState()).map(c => c.name)).toEqual(['Kiran', 'Ravi'])
  })

  it('never calls the doctor or "other" in the emergency chain', () => {
    S.upsertContact(person('Dr', 'doctor'))
    S.upsertContact(person('Milkman', 'other'))
    S.upsertContact(person('Ravi', 'family'))
    expect(S.emergencyContacts(S.getState()).map(c => c.name)).toEqual(['Ravi'])
  })

  it('removing a contact removes them from the order', () => {
    S.upsertContact(person('Ravi', 'family'))
    S.removeContact('Ravi')
    expect(S.getState().emergencyOrder).toEqual([])
  })
})

describe('dose status', () => {
  const plan: DraftPlan = {
    title: 'Test', medicines: [{ name: 'Metformin', strength: '500 mg', dose: '1 tablet', times: ['08:00'], withFood: 'after' }],
    precautions: [], nutrition: [], routines: [], followUps: [{ text: 'Review', at: '2099-01-01T10:00' }, { text: 'No date' }], unclear: [],
  }
  const at = (hm: string) => { const d = new Date(); const [h, m] = hm.split(':').map(Number); d.setHours(h, m, 0, 0); return d }

  /** These tests are about a whole day: the plan was there before it began. */
  const early = () => S.setState(s => ({ ...s, medicines: s.medicines.map(m => ({ ...m, addedAt: 1 })) }))

  it('upcoming → due → late through the day, taken once marked', () => {
    S.savePlan(plan, 'typed')
    early()
    const today = S.getState().medicines[0].startDate
    const status = (hm: string) => S.dosesFor(S.getState(), today, at(hm))[0].status
    expect(status('07:00')).toBe('upcoming')
    expect(status('07:45')).toBe('due')
    expect(status('09:59')).toBe('due')
    expect(status('10:01')).toBe('late')
    S.markDose(S.getState().medicines[0].id, '08:00', 'taken', today)
    expect(status('10:01')).toBe('taken')
  })

  it('a dose that had passed when the plan was saved is not late, not missed tomorrow and not reminded of', () => {
    S.savePlan({ ...plan, medicines: [{ ...plan.medicines[0], times: ['08:00', '20:00'] }] }, 'voice')
    const today = S.getState().medicines[0].startDate
    S.setState(s => ({ ...s, medicines: s.medicines.map(m => ({ ...m, addedAt: at('12:02').getTime() })) }))
    expect(S.dosesFor(S.getState(), today, at('12:03')).map(x => x.time)).toEqual(['20:00'])
    const tomorrow = new Date(at('12:03').getTime() + 86400000)
    expect(S.dosesFor(S.getState(), today, tomorrow).map(x => x.time)).toEqual(['20:00'])
    expect(S.dosesFor(S.getState(), addDays(today, 1), tomorrow).map(x => x.time)).toEqual(['08:00', '20:00'])
  })

  it('a medicine already in the list is found under another spelling, and the new one can take its place or stand beside it', () => {
    S.savePlan(plan, 'typed')
    const old = S.getState().medicines[0]
    for (const name of ['metformin', 'Metformin 500 mg', 'METFORMIN 500 Tab', 'Tab. Metformin']) expect(S.alreadyTaking(S.getState(), name)?.id, name).toBe(old.id)
    for (const name of ['Metoprolol', 'Vitamin D3', '']) expect(S.alreadyTaking(S.getState(), name), name).toBeUndefined()
    S.savePlan({ ...plan, medicines: [{ ...plan.medicines[0], replaces: '' }] }, 'voice')
    expect(S.getState().medicines.filter(m => m.active)).toHaveLength(2)
    S.savePlan({ ...plan, medicines: [{ ...plan.medicines[0], replaces: old.id }] }, 'voice')
    const now = S.getState().medicines
    expect(now.find(m => m.id === old.id)!.active).toBe(false)
    expect(now).toHaveLength(3)
    expect(now[2]).not.toHaveProperty('replaces')
  })

  it('a medicine the doctor stopped keeps its past days in the history but has no doses from today', () => {
    S.savePlan(plan, 'typed')
    early()
    const today = S.getState().medicines[0].startDate
    S.setState(s => ({ ...s, medicines: s.medicines.map(m => ({ ...m, startDate: addDays(today, -3) })) }))
    S.markDose(S.getState().medicines[0].id, '08:00', 'taken', addDays(today, -1))
    S.setState(s => ({ ...s, medicines: s.medicines.map(m => ({ ...m, active: false, endDate: today })) })) // as "My doctor stopped this medicine"
    expect(S.dosesFor(S.getState(), addDays(today, -1))[0].status).toBe('taken')
    expect(S.dosesFor(S.getState(), addDays(today, -2))[0].status).toBe('missed')
    expect(S.dosesFor(S.getState(), today)).toHaveLength(0)
  })

  it('keeps the dose exactly as written and only turns dated follow-ups into appointments', () => {
    S.savePlan(plan, 'photo')
    const s = S.getState()
    expect(s.medicines[0].dose).toBe('1 tablet')
    expect(s.medicines[0].planId).toBe(s.plans[0].id)
    expect(s.appointments).toHaveLength(1)
    expect(s.plans[0].followUps).toEqual(['Review', 'No date'])
  })

  it("ends a medicine on its own written course (Pan × 15 days), not on the plan's 30 days", () => {
    S.savePlan({ ...plan, durationDays: 30, medicines: [plan.medicines[0], { ...plan.medicines[0], name: 'Pan', days: 15 }] }, 'photo')
    const [met, pan] = S.getState().medicines
    expect(met.endDate).toBe(addDays(met.startDate, 29))
    expect(pan.endDate).toBe(addDays(pan.startDate, 14))
    expect(pan).not.toHaveProperty('days')
  })
})

describe('a dose marked by voice', () => {
  it('goes to the day it was for, and leaves today alone', () => {
    S.performAction({ type: 'dose.mark', medId: 'm1', time: '08:00', status: 'taken', date: '2026-12-07' })
    expect(S.getState().doseLog.filter(l => l.medId === 'm1').map(l => l.date)).toEqual(['2026-12-07'])
    S.performAction({ type: 'dose.mark', medId: 'm1', time: '08:00', status: 'skipped' })
    expect(S.getState().doseLog.filter(l => l.medId === 'm1').map(l => [l.date, l.status])).toEqual([['2026-12-07', 'taken'], [dateKey(), 'skipped']])
  })
  it('the helpline is not a thing the store can do: the page opens the phone', () => {
    expect(S.performAction({ type: 'helpline.call' })).toBe(false)
  })
})

describe('consent', () => {
  it('ignores memory.add unless memory consent is on', () => {
    S.performAction({ type: 'memory.add', text: 'likes tea' })
    expect(S.getState().memory).toHaveLength(0)
    S.setState(s => ({ ...s, settings: { ...s.settings, memoryConsent: true } }))
    S.performAction({ type: 'memory.add', text: 'likes tea' })
    expect(S.getState().memory).toHaveLength(1)
  })

  it('does not keep conversations on the phone without consent', () => {
    S.setState(s => ({ ...s, chat: [{ id: '1', at: 1, role: 'user', text: 'secret', lang: 'en' }] }))
    expect(mem.get('sara.state.v1')).not.toContain('secret')
    S.setState(s => ({ ...s, settings: { ...s.settings, memoryConsent: true } }))
    expect(mem.get('sara.state.v1')).toContain('secret')
  })
})

describe('reminders', () => {
  it('keeps a dose that just rang (the phone would cancel its repeat and family text) and books two weeks ahead', () => {
    S.savePlan({ title: 'T', medicines: [{ name: 'A', dose: '1', times: ['08:00'], withFood: 'any' }], precautions: [], nutrition: [], routines: [], followUps: [], unclear: [] }, 'typed')
    S.setState(s => ({ ...s, medicines: s.medicines.map(m => ({ ...m, addedAt: 1 })) }))
    const today = S.getState().medicines[0].startDate
    const fiveAfter = new Date(); fiveAfter.setHours(8, 5, 0, 0)
    const dates = S.reminderPayload(S.getState(), fiveAfter).filter(r => r.kind === 'med').map(r => r.date)
    expect(dates).toContain(today)
    expect(dates).toContain(addDays(today, 13))
  })

  it('starts in simulation mode', () => {
    expect(S.emptyState().settings.emergencyMode).toBe('simulation')
    expect(S.getState().settings.emergencyMode).toBe('simulation')
  })
})

describe('reminders the person set', () => {
  const at = (h: number, m = 0) => { const d = new Date(); d.setHours(h, m, 0, 0); return d }
  const local = (d: Date) => `${dateKey(d)}T${hhmm(d)}`
  const own = (now: Date) => S.reminderPayload(S.getState(), now).filter(r => r.kind === 'reminder')
  const add = (text: string, when: Date, every?: 'day' | 'week' | number) => S.performAction({ type: 'reminder.add', reminder: { text, at: local(when), ...(every ? { every } : {}) } })

  it('rings once, is said back to the person, and stays 2 hours so Snooze keeps working', () => {
    S.setState(s => ({ ...s, profile: { ...s.profile, name: 'Lakshmi', language: 'en' } }))
    add('call my son', at(17))
    const r = own(at(9))
    expect(r).toHaveLength(1)
    expect(r[0]).toMatchObject({ at: at(17).getTime(), title: 'Call your son', spoken: 'Lakshmi, a reminder: call your son.', lang: 'en' })
    expect(own(at(18, 50))).toHaveLength(1)
    expect(own(at(19, 10))).toHaveLength(0)
  })
  it('an alarm rings until it is stopped: asked for, plain, or "wake up"; the switch wins', () => {
    S.setState(s => ({ ...s, profile: { ...s.profile, name: 'Lakshmi', language: 'en' } }))
    add('wake up', at(17))
    expect(own(at(9))[0]).toMatchObject({ alarm: true, title: 'Wake up', spoken: 'Lakshmi, this is your alarm for 5 in the evening. Wake up.' })
    const { id } = S.getState().reminders[0]
    S.performAction({ type: 'reminder.update', id, changes: { alarm: false } })
    expect(own(at(9))[0].alarm).toBeUndefined()
    S.performAction({ type: 'reminder.update', id, changes: { text: '', alarm: undefined } })
    expect(own(at(9))[0]).toMatchObject({ alarm: true, title: 'Alarm', spoken: 'Lakshmi, this is your alarm for 5 in the evening.' })
    S.performAction({ type: 'reminder.update', id, changes: { text: 'drink water' } })
    expect(own(at(9))[0].alarm).toBeUndefined()
    S.performAction({ type: 'reminder.update', id, changes: { alarm: true } })
    expect(own(at(9))[0].alarm).toBe(true)
  })
  it('the same one twice is one; changing and cancelling reach the phone', () => {
    add('drink water', at(17), 'day')
    add('Drink water', at(17), 'day')
    expect(S.getState().reminders).toHaveLength(1)
    const { id } = S.getState().reminders[0]
    S.performAction({ type: 'reminder.update', id, changes: { at: local(at(18)) } })
    expect(own(at(9)).every(r => new Date(r.at).getHours() === 18)).toBe(true)
    S.performAction({ type: 'reminder.cancel', id })
    expect(own(at(9))).toEqual([])
  })
  it('medicines come first and the nearest rings come first, whatever the phone can hold', () => {
    S.savePlan({ title: 'T', medicines: [{ name: 'A', dose: '1', times: ['23:59'], withFood: 'any' }], precautions: [], nutrition: [], routines: [], followUps: [], unclear: [] }, 'typed')
    add('drink water', at(8), 1)
    add('stretch', at(8), 1)
    const kinds = S.reminderPayload(S.getState(), at(9)).map(r => r.kind)
    expect(kinds.lastIndexOf('med')).toBeLessThan(kinds.indexOf('reminder'))
    const times = own(at(9)).map(r => r.at)
    expect(times).toEqual([...times].sort((a, b) => a - b))
  })
})

describe("the doctor's advice", () => {
  const draft: DraftPlan = { title: 'BP care', medicines: [], precautions: ['Avoid lifting heavy weights'], nutrition: ['Less salt and no pickles'], routines: ['Walk 30 minutes every day'], followUps: [], unclear: [], notes: 'no salt' }
  it('keeps the words Sara heard, and gives one quiet reminder a day while the plan runs', () => {
    S.savePlan({ ...draft, durationDays: 3 }, 'voice')
    expect(S.getState().plans.at(-1)!.notes).toBe('no salt')
    const now = new Date(); now.setHours(7, 0, 0, 0)
    const r = S.reminderPayload(S.getState(), now).filter(x => x.kind === 'advice')
    expect(r).toHaveLength(3)
    expect(r[0]).toMatchObject({ spoken: '', body: 'Less salt and no pickles. Avoid lifting heavy weights. Walk 30 minutes every day' })
    expect(new Date(r[0].at).getHours()).toBe(9)
  })
  it('no advice, no reminder', () => {
    S.savePlan({ ...draft, precautions: [], nutrition: [], routines: [] }, 'voice')
    expect(S.reminderPayload(S.getState()).some(x => x.kind === 'advice')).toBe(false)
  })
})

describe('a medicine that could not be read for sure', () => {
  const med = { name: 'Telma', dose: '1 tablet', times: ['08:00'], withFood: 'any' as const }
  const draft = (m: object, unclear: string[] = []): DraftPlan => ({ title: 'x', medicines: [{ ...med, ...m }], precautions: [], nutrition: [], routines: [], followUps: [], unclear })
  it('never becomes a reminder before the person has settled it', () => {
    const n = S.getState().medicines.length
    expect(() => S.savePlan(draft({ unsure: ['strength'] }), 'photo')).toThrow()
    expect(() => S.savePlan(draft({}, ['The strength of Telma is smudged']), 'photo')).toThrow()
    expect(S.getState().medicines).toHaveLength(n)
  })
  it('settled: it is saved with the doctor’s own word for the time', () => {
    S.savePlan(draft({ when: 'morning', unsure: [] }), 'photo')
    const m = S.getState().medicines.at(-1)!
    expect(m).toMatchObject({ name: 'Telma', times: ['08:00'], when: 'morning', active: true })
    expect(m).not.toHaveProperty('unsure')
  })
})

describe('"don’t save this photo"', () => {
  const rec = (id: string, summary?: string) => ({ id, at: 1, kind: 'other' as const, title: id, imageKey: `k-${id}`, summary })
  it('the photo goes, what she read from it stays; a photo she never read goes whole', () => {
    S.setState(s => ({ ...s, records: [rec('read', 'A blood test.'), rec('unread')] }))
    expect(S.performAction({ type: 'photo.forget', recordId: 'read' })).toBe(true)
    S.performAction({ type: 'photo.forget', recordId: 'unread' })
    expect(S.getState().records.map(r => [r.id, r.imageKey])).toEqual([['read', undefined]])
  })
  it('a reading that waits for Save loses its photo', async () => {
    const D = await import('./draft')
    D.setDraftReport({ title: 'x', kind: 'scan', summary: 'y', items: [], questions: [] }, new Blob(['x']))
    S.performAction({ type: 'photo.forget' })
    expect(D.getDraftReport()).toMatchObject({ photo: undefined, reading: { title: 'x' } })
  })
  it('was it saved unread before, then the saved photo goes too', async () => {
    const D = await import('./draft')
    S.setState(s => ({ ...s, records: [rec('unread'), rec('other')] }))
    D.setDraftReport({ title: 'x', kind: 'scan', summary: 'y', items: [], questions: [] }, new Blob(['x']), 'unread')
    S.performAction({ type: 'photo.forget' })
    expect(S.getState().records.map(r => r.id)).toEqual(['other'])
    expect(D.getDraftReport()).toMatchObject({ photo: undefined, reading: { title: 'x' } })
    D.clearDraftReport()
  })
})
