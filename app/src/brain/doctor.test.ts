// "The doctor is giving some precautions, remember it": writing it down without losing or inventing anything, and giving it back.
import { afterEach, describe, expect, it } from 'vitest'
import type { AppState, BrainInput, BrainReply, DraftPlan, TreatmentPlan } from '../core/types'
import { transport } from './claude'
import { ASK_DOCTOR, sortAdvice, startNotes } from './doctor'
import { detectEmergency, respond } from './index'
import { demoState, input } from './test-fixtures'

const realFetch = transport.fetch
afterEach(() => { transport.fetch = realFetch })
const say = (u: string, o: Partial<BrainInput> = {}) => respond({ ...input(u), ...o })

/** Sara's side of the whole visit, the way conversation.ts drives it. */
async function visit(lines: string[], o: Partial<BrainInput> = {}) {
  let notes: string[] | null = []
  let last: BrainReply | null = null
  for (const u of lines) {
    last = await say(u, { ...o, notes })
    if (last.notes !== undefined) notes = last.notes
    if (!notes) break
    expect(last).toMatchObject({ text: '', quiet: true }) // she never talks over the doctor
  }
  return { notes, last: last! }
}
const planOf = (r: BrainReply): DraftPlan => { const a = r.actions[0]; if (a?.type !== 'plan.propose') throw new Error('no plan'); return a.plan }

describe('starting', () => {
  it.each(['doctor is giving some precautions remember it for me', 'The doctor is giving advice, remember it', 'doctor giving some precautions, remember it for me', 'remember what the doctor is saying',
    'note down what the doctor says', 'listen to the doctor and remember', 'write down the doctor instructions', 'please remember these precautions', 'hey Sara the doctor is telling me something, note it',
    'doctor cheppedi gurthu pettuko', 'డాక్టర్ చెప్పేది గుర్తు పెట్టుకో', 'డాక్టర్ జాగ్రత్తలు చెబుతున్నారు, రాసుకో'])('%s', async (u) => {
    expect(detectEmergency(u).level).toBe('none')
    const r = await say(u)
    expect(r.notes).toEqual([])
    expect(ASK_DOCTOR).toContain(r.text)
    expect(r.listenAgain).toBe(true)
  })
  it('what was already said is kept', async () => {
    const r = await say('the doctor said no salt and walk every day, remember it')
    expect(r.notes).toEqual(['no salt and walk every day'])
  })
  it.each(['what did the doctor say', 'do you remember what the doctor said?', 'remember my daughter is a doctor', 'call the doctor', 'remind me about the doctor', 'the doctor is good', 'డాక్టర్ ఏం చెప్పారు'])('%s does not start it', (u) => expect(startNotes(u, 'en')).toBeNull())
})

describe('writing', () => {
  it('keeps every line, stays silent, and shows a plan to confirm at "that\'s all"', async () => {
    const { notes, last } = await visit(['Take less salt and avoid fried food', 'okay', 'walk thirty minutes every day', 'if you get chest pain come to the hospital immediately', 'take metformin 500 mg after breakfast', 'come back after two weeks', "okay that's all Sara"])
    expect(notes).toBeNull()
    const p = planOf(last)
    expect(p.nutrition).toEqual(['Take less salt and avoid fried food'])
    expect(p.routines).toEqual(['Walk thirty minutes every day'])
    expect(p.precautions).toEqual(['If you get chest pain come to the hospital immediately'])
    expect(p.followUps).toEqual([{ text: 'Come back after two weeks' }])
    expect(p.medicines).toEqual([]) // never guessed
    expect(p.unclear).toEqual([expect.stringContaining('take metformin 500 mg after breakfast')])
    expect(p.notes!.split('\n')).toHaveLength(5) // the nod "okay" is not advice
    expect(last.text).toMatch(/I wrote down 1 food rule, 1 precaution, 1 daily habit and 1 next visit or test\. Some of it was not clear to me/)
    expect(last.end).toBe(true)
  })
  it('the last words and the end in one breath', async () => {
    const { last } = await visit(["drink more water. that's all"])
    expect(planOf(last).nutrition).toEqual(['Drink more water'])
  })
  it('in Telugu', async () => {
    const { last } = await visit(['ఉప్పు తగ్గించండి', 'రోజూ అరగంట నడవండి', 'రెండు వారాల తర్వాత మళ్ళీ రండి', 'అంతే'], { state: { ...demoState(), profile: { ...demoState().profile, language: 'te' } } })
    expect(planOf(last)).toMatchObject({ nutrition: ['ఉప్పు తగ్గించండి'], routines: ['రోజూ అరగంట నడవండి'], followUps: [{ text: 'రెండు వారాల తర్వాత మళ్ళీ రండి' }] })
  })
  it.each(['stop if you feel dizzy', 'rest until the pain is over', 'no more sweets', 'stop smoking', "that's all right but reduce oil", 'one tablet is done in the morning', 'no pickles', "don't smoke", 'leave it for two days'])('%s is advice, not the end', async (u) => {
    expect((await say(u, { notes: [] })).notes).toEqual([u])
  })
  it('"yes" ends it only when she asked', async () => {
    expect((await say('yes', { notes: ['no salt'] })).notes).toEqual(['no salt'])
    expect((await say('yes', { notes: ['no salt'], askedAll: true })).notes).toBeNull()
    expect((await say('no', { notes: ['no salt'], askedAll: true })).notes).toEqual(['no salt'])
  })
  it('nothing said: nothing saved', async () => {
    const r = await say("that's all", { notes: [] })
    expect(r.actions).toEqual([])
    expect(r.notes).toBeNull()
    expect((await say('cancel', { notes: ['no salt'] })).actions).toEqual([])
  })
  it.each(['if chest pain comes call 112', 'watch for bleeding from the wound', 'dizziness can happen with this tablet', 'ఛాతీ నొప్పి వస్తే వెంటనే హాస్పిటల్‌కి రండి'])('the doctor warns: "%s" is written, no alarm', async (u) => {
    expect(detectEmergency(u, true).level).not.toBe('red')
    expect((await say(u, { notes: [] })).notes).toEqual([u])
  })
  it.each(['I have chest pain', 'help me I can\'t breathe', 'I have chest pain now, if it gets worse what should I do', 'నాకు ఛాతీలో నొప్పిగా ఉంది', 'my father is unconscious'])('someone is in trouble: "%s" still starts help', async (u) => {
    expect(detectEmergency(u, true).level).toBe('red')
    expect((await say(u, { notes: ['no salt'] })).actions[0].type).toBe('emergency.start')
  })
  it('Claude fails: the rules sort it, nothing is lost', async () => {
    transport.fetch = async () => new Response('{}', { status: 400, headers: { 'content-type': 'application/json' } })
    const { last } = await visit(['no pickles', "that's all"], { online: true, aiKey: 'sk-ant-FAKE-test-key-0000000000' })
    expect(planOf(last)).toMatchObject({ nutrition: ['No pickles'], notes: 'no pickles' })
  })
  it('a whole speech in one piece is split into its points', () => {
    const p = sortAdvice(['Avoid sugar and sweets, walk for 30 minutes daily, and then check your sugar every week. Drink three litres of water. Do blood test after 1 month'], 'en')
    expect(p.nutrition).toEqual(['Avoid sugar and sweets', 'Drink three litres of water'])
    expect(p.routines).toEqual(['Walk for 30 minutes daily', 'Check your sugar every week'])
    expect(p.followUps).toEqual([{ text: 'Do blood test after 1 month' }])
  })
})

const plan: TreatmentPlan = {
  id: 'p1', title: 'BP care', doctor: 'Dr. Ramesh Kumar', startDate: '2026-12-01', source: 'voice', confirmedAt: 1,
  precautions: ['Avoid lifting heavy weights'], nutrition: ['Less salt and no pickles', 'No sweets or sugar'], routines: ['Walk 30 minutes every day'], followUps: ['Come back in 4 weeks with a sugar test'],
}
const withPlan = (): AppState => ({ ...demoState(), plans: [plan] })

describe('giving it back', () => {
  it('a noted meal brings up each thing the doctor said no to, not the salt twice', async () => {
    const state = { ...demoState(), plans: [plan, { ...plan, id: 'p2', nutrition: ['Take less salt', 'No fried food'] }] }
    const r = (await say('I had samosa and pickle for lunch', { state })).text
    expect(r).toContain('No fried food')
    expect(r.match(/salt/gi)).toHaveLength(1)
  })
  it('everything, or one part, in the doctor\'s words', async () => {
    const all = (await say('what did the doctor say', { state: withPlan() })).text
    for (const x of [...plan.nutrition, ...plan.precautions, ...plan.routines, ...plan.followUps]) expect(all).toContain(x)
    expect(all).toMatch(/^This is what Dr\. Ramesh Kumar said\./)
    const food = (await say('what did the doctor say about food?', { state: withPlan() })).text
    expect(food).toContain('Less salt')
    expect(food).not.toContain('Walk')
    expect((await say('tell me my precautions', { state: withPlan() })).text).toContain('Avoid lifting')
    expect((await say('డాక్టర్ ఏం చెప్పారు', { state: withPlan() })).text).toContain('Less salt')
    expect((await say('what did the doctor say')).text).toContain('no doctor\'s advice saved yet')
  })
  it('can I eat this?', async () => {
    expect((await say('can I eat jalebi', { state: withPlan() })).text).toBe("Your doctor's advice says: No sweets or sugar. If you are not sure, ask your doctor.")
    expect((await say('can I eat avakaya pickle today', { state: withPlan() })).text).toContain('Less salt and no pickles')
    expect((await say('can I eat mirchi', { state: withPlan() })).text).toBe("Your doctor's advice does not mention that. About food it says: Less salt and no pickles. No sweets or sugar. If you are not sure, ask your doctor.")
    expect((await say('can I take two tablets today', { state: withPlan() })).text).not.toContain('does not mention')
  })
  it('explain it, without the AI: the words again; two plans: both', async () => {
    const two = { ...demoState(), plans: [{ ...plan, id: 'p0', doctor: 'Dr. Sunitha Reddy', nutrition: ['More vegetables'] }, plan] }
    const t = (await say('explain what the doctor said', { state: two })).text
    expect(t).toMatch(/^This is what Dr\. Ramesh Kumar said\..*This is what Dr\. Sunitha Reddy said\./)
  })
  it('a meal against the advice gets a gentle reminder, another one does not', async () => {
    const sweet = await say('I ate two laddus', { state: withPlan() })
    expect(sweet.actions[0].type).toBe('meal.add')
    expect(sweet.text).toContain('your doctor said: No sweets or sugar.')
    expect((await say('I ate idli for breakfast', { state: withPlan() })).text).not.toContain('your doctor said')
  })
  it('an ended plan is not read out', async () => {
    const s = { ...demoState(), plans: [{ ...plan, endDate: '2026-12-05' }] }
    expect((await say('what did the doctor say', { state: s })).text).toContain('no doctor\'s advice saved yet')
  })
  it('Claude gets the confirmed advice with the question', async () => {
    let body = ''
    transport.fetch = async (_u, init) => { body = String(init!.body); return new Response('{}', { status: 400, headers: { 'content-type': 'application/json' } }) }
    await say('explain in simple words why I should avoid pickles at all', { state: withPlan(), online: true, aiKey: 'sk-ant-FAKE-test-key-0000000000' })
    expect(body).toContain('Less salt and no pickles')
  })
})

it.each(['take metformin five hundred after breakfast', 'use these drops at night', 'ఉదయం ఈ మాత్ర వేసుకోండి'])('"%s" is a medicine: shown as unclear, never sorted as food', (u) => {
  const p = sortAdvice([u], 'en')
  expect(p.unclear).toHaveLength(1)
  expect(p.nutrition).toEqual([])
})
it.each([['take milk after dinner', 'nutrition'], ['take a walk after dinner', 'routines'], ['eat dinner before 8', 'nutrition'], ['take rest with your leg up', 'routines']] as const)('"%s" is no medicine', (u, where) => expect(sortAdvice([u], 'en')[where]).toHaveLength(1))
