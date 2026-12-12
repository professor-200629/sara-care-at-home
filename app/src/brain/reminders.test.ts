// Reminders by voice: what, when, how often; never a second reminder for a medicine that has one; nothing said to be set that is not.
import { beforeEach, describe, expect, it } from 'vitest'
import { isAlarm, reminderTimes } from '../core/reminders'
import type { Action, AppState, ChatTurn, Reminder } from '../core/types'
import { detectEmergency, respond } from './index'
import { hear } from './reminders'
import { demoState, input, NOW, turns } from './test-fixtures'

const EVENING = new Date(2026, 11, 8, 18, 30) // Tuesday
const set = (u: string, now = NOW) => {
  const h = hear(u, now)
  return [h.text, h.ats.join(' + '), h.every]
}

describe('what and when, from one sentence', () => {
  it.each<[string, string, string, Reminder['every']?]>([
    ['remind me to drink water at 5 pm', 'drink water', '2026-12-08T17:00'],
    ['Remind me at 5 p.m. to drink water.', 'drink water', '2026-12-08T17:00'],
    ['at 5 pm remind me to drink water', 'drink water', '2026-12-08T17:00'],
    ['Hey Sara, can you please remind me to call my son tomorrow at 6 in the evening', 'call my son', '2026-12-09T18:00'],
    ['remind me tomorrow morning to call Ravi', 'call Ravi', '2026-12-09T08:00'],
    ['remind me drink water 5 pm', 'drink water', '2026-12-08T17:00'],
    ['remind me about the gas bill on Friday at 10 am', 'the gas bill', '2026-12-11T10:00'],
    ['set a reminder for 5:30 pm to check my BP', 'check my BP', '2026-12-08T17:30'],
    ['set a reminder to water the plants at 7 tonight', 'water the plants', '2026-12-08T19:00'],
    ['remind me to buy food for 2 people at 4 pm', 'buy food for 2 people', '2026-12-08T16:00'],
    ['remind me to pay the rent on 12th December at 11 am', 'pay the rent', '2026-12-12T11:00'],
    ["don't let me forget to lock the door at 10 pm", 'lock the door', '2026-12-08T22:00'],
    ['remind me in 10 minutes to turn off the stove', 'turn off the stove', '2026-12-08T09:10:00'],
    ['remind me after half an hour to take the rice off', 'take the rice off', '2026-12-08T09:30:00'],
    ['remind me to walk for 30 minutes in 2 hours', 'walk for 30 minutes', '2026-12-08T11:00:00'],
    ['in 1 hour 15 minutes remind me to call the bank', 'call the bank', '2026-12-08T10:15:00'],
    ['every day at 8 am remind me to check my sugar', 'check my sugar', '2026-12-09T08:00', 'day'],
    ['remind me every morning to do yoga', 'do yoga', '2026-12-09T08:00', 'day'],
    ['remind me daily at 6 pm to walk', 'walk', '2026-12-08T18:00', 'day'],
    ['remind me every Monday at 9 am to measure my weight', 'measure my weight', '2026-12-14T09:00', 'week'],
    ['remind me every Tuesday at 4 pm to call Anjali', 'call Anjali', '2026-12-08T16:00', 'week'],
    ['remind me to drink water every 2 hours', 'drink water', '2026-12-08T09:00', 2],
    ['every hour remind me to drink water', 'drink water', '2026-12-08T09:00', 1],
    ['can u remind me at evening 6 to go to temple', 'go to temple', '2026-12-08T18:00'],
    ['remind me to pay the bill tomorrow at 5 30 pm', 'pay the bill', '2026-12-09T17:30'],
    ['tell me at 5 pm to drink water', 'drink water', '2026-12-08T17:00'],
    ['remember to call the plumber at 5 pm', 'call the plumber', '2026-12-08T17:00'],
    ['need a reminder for my walk at 6', 'my walk', '2026-12-08T18:00'],
    ['do not forget to remind me to call my son at 5 pm', 'call my son', '2026-12-08T17:00'],
    ['remind me at 5 45 pm to leave', 'leave', '2026-12-08T17:45'],
    ['remind me at 5 45 to leave', 'leave', '2026-12-08T17:45'],
    ['baby ki paalu ivvali ani prati 3 gantalaki gurthu cheyyi', 'baby ki paalu ivvali', '2026-12-08T09:00', 3],
    ['10 minutes timer', '', '2026-12-08T09:10:00'],
    ['remind me thrice a day to do my eye exercise', 'do my eye exercise', '2026-12-09T09:00 + 2026-12-08T14:00 + 2026-12-08T19:00', 'day'],
    ['ఉదయం 5:30 కి అలారం పెట్టు', '', '2026-12-09T05:30'],
    ['alarm pettu 6 ki', '', '2026-12-08T18:00'],
    ['సాయంత్రం 5 గంటలకు నీళ్ళు తాగమని గుర్తు చెయ్యి', 'నీళ్ళు తాగమని', '2026-12-08T17:00'],
    ['రేపు ఉదయం 10 గంటలకు రవికి ఫోన్ చేయాలని నాకు గుర్తు చేయండి', 'రవికి ఫోన్ చేయాలని', '2026-12-09T10:00'],
    ['10 నిమిషాల తర్వాత స్టవ్ ఆపమని గుర్తు చెయ్యి', 'స్టవ్ ఆపమని', '2026-12-08T09:10:00'],
    ['అరగంటలో గుర్తు చెయ్యి బియ్యం దించాలి', 'బియ్యం దించాలి', '2026-12-08T09:30:00'],
    ['ప్రతిరోజూ ఉదయం 7 గంటలకు నడవమని గుర్తు చెయ్యి', 'నడవమని', '2026-12-09T07:00', 'day'],
    ['ప్రతి 2 గంటలకు నీళ్ళు తాగమని గుర్తు చెయ్యి', 'నీళ్ళు తాగమని', '2026-12-08T09:00', 2],
    ['saayantram 5 gantalaku neellu taagamani gurthu cheyyi', 'neellu taagamani', '2026-12-08T17:00'],
  ])('%s', (u, text, at, every) => expect(set(u)).toEqual([text, at, every]))

  it('"at 8" is the next 8 o\'clock', () => {
    expect(set('remind me to walk at 8', EVENING)).toEqual(['walk', '2026-12-08T20:00', undefined])
    expect(set('remind me to walk at 8', new Date(2026, 11, 8, 21, 0))).toEqual(['walk', '2026-12-09T08:00', undefined])
    expect(set('wake me up at 6', new Date(2026, 11, 8, 22, 0))).toEqual(['', '2026-12-09T06:00', undefined])
    expect(set('set an alarm for tomorrow at 5')).toEqual(['', '2026-12-09T05:00', undefined])
  })
  it('the same thing twice a day, and two different things', () => {
    expect(set('remind me every day at 8 am and 8 pm to check my sugar')).toEqual(['check my sugar', '2026-12-09T08:00 + 2026-12-08T20:00', 'day'])
    expect(set('remind me to buy milk and eggs at 5 pm')).toEqual(['buy milk and eggs', '2026-12-08T17:00', undefined])
    expect(hear('remind me at 1 pm to bathe and at 3 pm to eat', NOW).several).toBe(true)
  })
})

describe('an alarm or a reminder', () => {
  const say = async (u: string) => respond(input(u, { state: demoState() }))
  const alarm = async (u: string) => { const a = (await say(u)).actions[0]; return a?.type === 'reminder.add' ? isAlarm(a.reminder) : null }
  it.each(['wake me up at 6 am', 'remind me to wake up at 7 am', 'set an alarm for 5 pm to take out the milk', 'set a timer for 10 minutes', 'remind me to wake my son up at 6 am',
    'ఉదయం 6 గంటలకు నన్ను లేపు', 'ఉదయం 5:30 కి అలారం పెట్టు', 'ఉదయం 6 గంటలకు నిద్ర లేవమని గుర్తు చెయ్యి'])('rings until Done: %s', async (u) => expect(await alarm(u)).toBe(true))
  it.each(['remind me to drink water at 5 pm', 'remind me every 2 hours to drink water', 'remind me to set up the bed at 9 pm', '5 గంటలకు నీళ్ళు తాగమని గుర్తు చెయ్యి'])('rings once: %s', async (u) => expect(await alarm(u)).toBe(false))
  it('she says that it rings until Done', async () => {
    expect((await say('set an alarm for 5 pm to take out the milk')).text).toBe('Okay. The alarm will ring today at 5 in the evening: take out the milk. It rings until you tap Done.')
    expect((await say('remind me to drink water at 5 pm')).text).not.toContain('Done')
  })
})

describe('when it rings', () => {
  const times = (r: Partial<Reminder>, now = NOW, days = 2) => reminderTimes({ id: 'r', text: 'x', at: '2026-12-08T09:00', ...r }, now, days).map((t) => new Date(t).toTimeString().slice(0, 5))
  it('every few hours only by day, from the moment it was set', () => {
    expect(times({ every: 2 })).toEqual(['10:00', '12:00', '14:00', '16:00', '18:00', '20:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00'])
  })
  it('every week on that day only', () => {
    const r: Reminder = { id: 'r', text: 'x', at: '2026-12-08T10:00', every: 'week' }
    expect(reminderTimes(r, NOW).map((t) => new Date(t).getDate())).toEqual([8, 15])
  })
})

describe('the talk', () => {
  let s: AppState
  beforeEach(() => { s = demoState() })
  const say = async (u: string, history: ChatTurn[] = []) => respond(input(u, { state: s, history }))
  const own = (text: string, at: string, every?: Reminder['every']): Reminder => ({ id: text, text, at, ...(every ? { every } : {}) })

  it('sets it and says the day, the time and the words back', async () => {
    const r = await say('remind me to call my son at 5 pm')
    expect(r.text).toBe("Okay. I'll remind you today at 5 in the evening: call your son.")
    expect(r.actions).toEqual([{ type: 'reminder.add', reminder: { text: 'call my son', at: '2026-12-08T17:00' } }]) // and nobody is called now
  })
  it('asks for the time, then for nothing more', async () => {
    const q = await say('remind me to drink water')
    expect(q).toMatchObject({ actions: [], listenAgain: true })
    const r = await say('5', turns(['user', 'remind me to drink water'], ['sara', q.text]))
    expect(r.actions).toEqual([{ type: 'reminder.add', reminder: { text: 'drink water', at: '2026-12-08T17:00' } }])
    expect((await say('in 20 minutes', turns(['user', 'remind me to drink water'], ['sara', q.text]))).text).toBe("Okay. I'll remind you in 20 minutes: drink water.")
    expect((await say('no, leave it', turns(['user', 'remind me to drink water'], ['sara', q.text]))).actions).toEqual([])
  })
  it('keeps the day that was said before the time', async () => {
    const q = await say('remind me tomorrow to pay the electricity bill')
    const r = await say('10 am', turns(['user', 'remind me tomorrow to pay the electricity bill'], ['sara', q.text]))
    expect(r.actions).toEqual([{ type: 'reminder.add', reminder: { text: 'pay the electricity bill', at: '2026-12-09T10:00' } }])
    const w = await say('4 pm', turns(['user', 'remind me next week to visit the bank'], ['sara', 'Sure. What time should I remind you?']))
    expect(w.actions).toEqual([{ type: 'reminder.add', reminder: { text: 'visit the bank', at: '2026-12-15T16:00' } }])
  })
  it('asks what for, then when', async () => {
    const q1 = await say('set a reminder')
    const h1 = turns(['user', 'set a reminder'], ['sara', q1.text])
    const q2 = await say('call my daughter', h1)
    expect(q2).toMatchObject({ actions: [], listenAgain: true }) // a reminder, not a phone call
    const r = await say('tomorrow at 10 am', turns(['user', 'set a reminder'], ['sara', q1.text], ['user', 'call my daughter'], ['sara', q2.text]))
    expect(r.actions).toEqual([{ type: 'reminder.add', reminder: { text: 'call my daughter', at: '2026-12-09T10:00' } }])
  })
  it('a new question in between is answered, not taken as the time', async () => {
    const r = await say('what is my next medicine', turns(['user', 'remind me to drink water'], ['sara', 'Sure. What time should I remind you?']))
    expect(r.actions).toEqual([])
    expect(r.text).toContain('Amlodipine')
  })
  it('says what she cannot do, only when it was asked', async () => {
    expect((await say('remind me to drink water every 20 minutes')).text).toContain('Every hour is the most often')
    expect((await say('remind me every hour to walk for 10 minutes')).text).not.toContain('most often')
    expect((await say('remind me every month to pay the rent at 10 am')).text).toContain('for one time')
    expect((await say('Reminder: gas booking at 4 pm')).actions).toHaveLength(1)
  })
  it('a time gone by is asked again', async () => expect((await say('remind me today at 8 am to walk')).text).toBe('That time has already passed. What time should I remind you?'))
  it('never a second reminder for a medicine in the list', async () => {
    for (const u of ['remind me to take metformin at 9 pm', 'remind me to take my BP tablet at 9 pm', 'రాత్రి 9 గంటలకు మందు వేసుకోమని గుర్తు చెయ్యి']) expect((await say(u)).actions).toEqual([])
    expect((await say('remind me to take metformin at 9 pm')).text).toContain('Metformin at 8:30 in the morning and 8:30 at night')
    expect((await say('remind me to buy my tablets at 5 pm')).actions).toHaveLength(1)
    expect((await say('remind me to give my mother her tablet at 5 pm')).actions).toHaveLength(1)
    s.medicines = []
    expect((await say('remind me to take my vitamin tablet at 9 pm')).actions).toHaveLength(1)
  })
  it('lists, cancels and changes', async () => {
    expect((await say('what reminders do I have')).text).toContain('You have no reminders')
    s.reminders = [own('drink water', '2026-12-08T09:00', 2), own('call Ravi', '2026-12-08T17:00'), own('walk', '2026-12-07T08:00')]
    expect((await say('what are my reminders')).text).toBe('You have 2 reminders: drink water, every 2 hours, from 8 in the morning to 9 at night; call Ravi, today at 5 in the evening.')
    expect((await say('cancel the water reminder')).actions).toEqual([{ type: 'reminder.cancel', id: 'drink water' }])
    expect((await say('stop reminding me to drink water')).actions).toEqual([{ type: 'reminder.cancel', id: 'drink water' }])
    expect((await say('cancel the 5 pm reminder')).actions).toEqual([{ type: 'reminder.cancel', id: 'call Ravi' }])
    const q = await say('cancel my reminder')
    expect(q).toMatchObject({ actions: [], listenAgain: true })
    expect((await say('the water one', turns(['user', 'cancel my reminder'], ['sara', q.text]))).actions).toEqual([{ type: 'reminder.cancel', id: 'drink water' }])
    s.reminders.push({ ...own('do yoga', '2026-12-08T10:00', 'day'), id: 'y1' }, { ...own('do yoga', '2026-12-08T19:00', 'day'), id: 'y2' })
    const y = await say('cancel the yoga reminder') // one thing, two times
    expect(y.actions).toHaveLength(2)
    expect(y.text).toBe("Okay, I've cancelled it: do yoga, every day at 10 in the morning and 7 at night.")
    s.reminders.splice(-2)
    expect((await say('cancel all my reminders')).actions).toHaveLength(2)
    expect((await say('change the Ravi reminder to 6 pm')).actions).toEqual([{ type: 'reminder.update', id: 'call Ravi', changes: { at: '2026-12-08T18:00', every: undefined } }])
    expect((await say('stop the metformin reminder')).actions).toEqual([]) // only a doctor stops a medicine
  })
  // ChatGPT's mentor list, 12 Dec 3 PM: "Which reminder?" after a change cancelled the reminder, and so did any new question naming it.
  it('after "Which reminder?" a change stays a change, and a new question cancels nothing', async () => {
    s.reminders = [own('visit my doctor', '2026-12-09T10:00'), own('call Ravi', '2026-12-08T17:00')]
    const q = await say('change my reminder to Friday')
    expect(q).toMatchObject({ actions: [], listenAgain: true })
    expect(q.text).toMatch(/^Which reminder do you mean\?/)
    const asked = turns(['user', 'change my reminder to Friday'], ['sara', q.text])
    expect((await say('the doctor one', asked)).actions).toEqual([{ type: 'reminder.update', id: 'visit my doctor', changes: { at: '2026-12-11T10:00', every: undefined } }])
    expect((await say('What did my doctor tell me yesterday?', asked)).actions.filter((a: Action) => a.type.startsWith('reminder'))).toEqual([])
    const c = await say('cancel my reminder')
    expect((await say('what did my doctor tell me yesterday?', turns(['user', 'cancel my reminder'], ['sara', c.text]))).actions.filter((a: Action) => a.type.startsWith('reminder'))).toEqual([])
    expect((await say('the doctor one', turns(['user', 'cancel my reminder'], ['sara', c.text]))).actions).toEqual([{ type: 'reminder.cancel', id: 'visit my doctor' }])
  })
  it('a moved reminder keeps its day and its half of the day when only a time is said, and its time when only a day is said', async () => {
    s.reminders = [own('visit my doctor', '2026-12-09T10:00')]
    const to = async (u: string) => (await say(u)).actions
    expect(await to('move my reminder to 11:30')).toEqual([{ type: 'reminder.update', id: 'visit my doctor', changes: { at: '2026-12-09T11:30', every: undefined } }])
    expect(await to('change my reminder to 6 pm')).toEqual([{ type: 'reminder.update', id: 'visit my doctor', changes: { at: '2026-12-09T18:00', every: undefined } }])
    expect(await to('change my reminder to 12:30')).toEqual([{ type: 'reminder.update', id: 'visit my doctor', changes: { at: '2026-12-09T12:30', every: undefined } }])
    expect(await to('change my reminder to Friday')).toEqual([{ type: 'reminder.update', id: 'visit my doctor', changes: { at: '2026-12-11T10:00', every: undefined } }])
    s.reminders = [own('call Ravi', '2026-12-08T17:00')]
    expect(await to('move my reminder to tomorrow')).toEqual([{ type: 'reminder.update', id: 'call Ravi', changes: { at: '2026-12-09T17:00', every: undefined } }])
    expect(await to('change my reminder to 7')).toEqual([{ type: 'reminder.update', id: 'call Ravi', changes: { at: '2026-12-08T19:00', every: undefined } }])
  })
  it('"Actually, make it 11:30" right after a reminder is set changes that reminder', async () => {
    s.reminders = [own('call Ravi', '2026-12-08T17:00'), own('visit my doctor', '2026-12-09T10:00')]
    const set = await say('remind me to visit my doctor tomorrow at 10 am')
    const just = turns(['user', 'remind me to visit my doctor tomorrow at 10 am'], ['sara', set.text])
    for (const u of ['Actually, make it 11:30', 'no, change it to 11:30', 'sorry, I meant 11:30'])
      expect((await say(u, just)).actions).toEqual([{ type: 'reminder.update', id: 'visit my doctor', changes: { at: '2026-12-09T11:30', every: undefined } }])
    expect((await say('make it 11:30')).actions).toEqual([]) // nothing was just set: no guess
  })
  it.each(['remind me what the doctor said', 'why did you not remind me', 'remind me about my doctor appointment tomorrow at 10 am', 'what is the time', 'the doctor is giving some precautions, remember it for me', 'I drank two glasses of water', 'call my son', 'నా మందులు గుర్తు పెట్టుకో'])('"%s" sets no reminder', async (u) => {
    expect((await say(u)).actions.filter((a: Action) => a.type.startsWith('reminder'))).toEqual([])
  })
  it('an emergency is never turned into a reminder', async () => {
    expect(detectEmergency('remind me I have chest pain right now').level).toBe('red')
    expect((await say('I have chest pain, remind me at 5 pm to call the doctor')).actions[0].type).toBe('emergency.start')
  })
})
