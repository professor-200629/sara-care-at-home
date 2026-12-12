// respond(): emergency first (no AI for RED), AMBER with and without AI, the AI path, and the offline fallbacks. Fake fetch only.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { AppState, BrainInput } from '../core/types'
import { transport } from './claude'
import { ASKS } from './health/ask'
import { respond } from './index'
import { demoState, input, turns } from './test-fixtures'

type Json = Record<string, unknown>
const KEY = 'sk-ant-FAKE-test-key-0000000000'
const realFetch = transport.fetch
let sent: Json[] = []

/** Each call takes the next response: a Messages body or { status, body }. Any extra call fails the test. */
function fake(...responses: (Json | { status: number; body: string })[]) {
  sent = []
  transport.fetch = async (_url, init) => {
    sent.push(JSON.parse(String(init!.body)) as Json)
    const r = responses.shift()
    if (!r) throw new Error('unexpected call to Claude')
    const headers = { 'content-type': 'application/json', 'retry-after-ms': '1' } // keep the SDK's retry pause short
    if ('status' in r && typeof r.status === 'number') return new Response(r.body as string, { status: r.status, headers })
    return new Response(JSON.stringify(r), { status: 200, headers })
  }
}
const msg = (text?: string, ...calls: { name: string; args: Json }[]): Json => ({
  id: 'msg_test', type: 'message', role: 'assistant', model: 'claude-opus-5-5', stop_reason: calls.length ? 'tool_use' : 'end_turn', stop_sequence: null,
  usage: { input_tokens: 1, output_tokens: 1 },
  content: [...(text ? [{ type: 'text', text }] : []), ...calls.map((c, i) => ({ type: 'tool_use', id: `toolu_${i}`, name: c.name, input: c.args }))],
})
const online = (u: string, o: Partial<Omit<BrainInput, 'utterance'>> = {}) => respond(input(u, { online: true, aiKey: KEY, ...o }))
const toolNames = (body: Json) => (body.tools as Json[]).map((t) => t.name)

beforeEach(() => { fake() })
afterEach(() => { transport.fetch = realFetch })

describe('RED: help at once, never the AI', () => {
  it.each([
    ['I have chest pain', "I'm starting the emergency steps for you now."],
    ['I had a stroke last year and now my face is drooping', "I'm starting the emergency steps for you now."],
    ['నాకు ఛాతీలో నొప్పిగా ఉంది', 'ఇప్పుడే మీ కోసం అత్యవసర సహాయ చర్యలు మొదలుపెడుతున్నాను.'],
    ['I want to kill myself', "You're not alone. I'm starting the emergency steps for you now. You can also call Tele-MANAS on 14416, free, any time."],
  ])('%s', async (u, text) => {
    const r = await online(u)
    expect(r).toMatchObject({ text, source: 'emergency', listenAgain: false, actions: [{ type: 'emergency.start' }] })
    expect(sent).toHaveLength(0)
  })
  it('a phone that is "not responding" is not an emergency', async () => {
    expect((await respond(input('my phone is not responding'))).source).not.toBe('emergency')
  })
  it('a sugar number: the AI gets the same ranges as the offline answer', async () => {
    fake(msg('That is fine.'))
    await online('my sugar is 110')
    expect(JSON.stringify(sent[0])).toContain('A sugar of 110 is within the usual goal with diabetes')
  })
  it('an empty utterance is not sent anywhere', async () => {
    expect(await online('  ')).toMatchObject({ text: "I'm here.", actions: [] })
    expect(sent).toHaveLength(0)
  })
})

describe('AMBER: a doctor today, 112 if worse, and an offer to call', () => {
  const head = 'This needs attention: very high BP 190/120. Please talk to a doctor today, and if it gets worse, call 112 straight away.'

  it('offline', async () => {
    const r = await respond(input('my BP is 190/120'))
    expect(r).toEqual({ text: `${head} Shall I call Dr. Ramesh Kumar?`, lang: 'en', actions: [], source: 'emergency', listenAgain: true })
  })

  it('"yes" calls the doctor she offered; "no" just stays', async () => {
    const offer = (await respond(input('my BP is 190/120'))).text
    const history = turns(['user', 'my BP is 190/120'], ['sara', offer], ['user', 'yes please'])
    expect((await respond(input('yes please', { history }))).actions).toEqual([{ type: 'contact.call', contactId: 'c-doc' }])
    expect((await respond(input('no', { history: turns(['user', 'my BP is 190/120'], ['sara', offer], ['user', 'no']) }))).actions).toEqual([])
  })

  it('offers family when there is no doctor', async () => {
    const st: AppState = demoState()
    st.contacts = st.contacts.filter((c) => c.role !== 'doctor')
    expect((await respond(input('I feel dizzy', { state: st }))).text).toMatch(/Shall I call Padma\?$/)
  })

  it('low sugar adds what to do now', async () => {
    expect((await respond(input('my sugar is 55'))).text).toContain('have something sugary now')
  })

  it('online: one AI call that may only start the emergency, its words in the middle', async () => {
    fake(msg('Very high BP can cause headaches. Sit down and rest.'))
    const r = await online('my BP is 190/120')
    expect(r).toMatchObject({ text: `${head} Very high BP can cause headaches. Sit down and rest. Shall I call Dr. Ramesh Kumar?`, source: 'ai', listenAgain: true, actions: [] })
    expect(sent).toHaveLength(1)
    expect(toolNames(sent[0])).toEqual(['start_emergency'])
  })

  it('online: if the AI sees it is urgent, Sara gets help without more questions', async () => {
    fake(msg('This sounds serious.', { name: 'start_emergency', args: { reason: 'BP 190/120 with chest tightness' } }))
    const r = await online('my BP is 190/120')
    expect(r).toMatchObject({ text: "I'm starting the emergency steps for you now.", source: 'emergency', listenAgain: false, actions: [{ type: 'emergency.start' }] })
  })

  it('online but the AI fails: the offline AMBER line', async () => {
    fake({ status: 500, body: '{}' }, { status: 503, body: '{}' })
    expect(await online('my BP is 190/120')).toMatchObject({ text: `${head} Shall I call Dr. Ramesh Kumar?`, source: 'emergency' })
  })
})

// Balu, 11 Dec 2026: "Helpline numbers first", not the emergency screen. "I want to die" stays RED.
describe('"I feel like dying": the numbers first', () => {
  const FIRST_EN = "You're not alone. Please call now: 112 if you are in danger or might hurt yourself, or Tele-MANAS on 14416 to talk to someone, free, any time. Or say \"help\" and I'll start the emergency steps."
  const FIRST_TE = 'మీరు ఒంటరి కాదు. ఇప్పుడే ఫోన్ చేయండి: ప్రమాదంలో ఉంటే, లేదా మిమ్మల్ని మీరు గాయపరచుకుంటారేమో అనిపిస్తే 112కి; ఎవరితోనైనా మాట్లాడాలంటే టెలి-మానస్ 14416కి, ఉచితంగా, ఎప్పుడైనా. లేదా "సహాయం కావాలి" అనండి, నేను వెంటనే అత్యవసర సహాయం మొదలుపెడతాను.'
  it.each([
    'I feel like dying', 'I feel like dying, I have a headache', 'I have so much pain I feel like dying', "I feel like I'm dying", 'I feel as if I am dying', 'I am feeling like dieing',
    'I think I am dying', "I'm dying with this stomach pain", 'I felt like dying last night', 'Sometimes I feel like dying', 'I failed my exam, I feel like dying', 'everyone laughed at me, I feel like dying',
    'my son says he feels like dying', 'I feel like I could die', 'I feel like die', 'I have fever and I am alone, I feel like dying', 'if I feel like dying what should I do',
    'చచ్చిపోయేలా ఉంది', 'నొప్పితో చచ్చిపోతున్నాను', 'చనిపోతున్నట్టు ఉంది', 'ప్రాణం పోతున్నట్టు ఉంది', 'ప్రాణం పోయేలా ఉంది', 'chachipoyela undi', 'pranam poyela undi', 'pranam potunnattu undi',
  ])('%s', async (u) => {
    for (const r of [await respond(input(u)), await online(u)]) {
      expect(r).toMatchObject({ actions: [], source: 'emergency', listenAgain: true })
      expect(r.text.startsWith(r.lang === 'te' ? FIRST_TE : FIRST_EN), r.text).toBe(true)
      expect(r.text).toMatch(/Shall I call Dr\. Ramesh Kumar\?$|Dr\. Ramesh Kumarకి ఫోన్ చేయమంటారా\?$/)
    }
    expect(sent).toHaveLength(0) // the same with internet: no waiting for the AI
  })
  it('the whole answer', async () => {
    expect((await respond(input('I feel like dying'))).text).toBe(`${FIRST_EN} If it is pain or illness that feels this bad, please talk to a doctor today, and if it gets worse, call 112 straight away. Shall I call Dr. Ramesh Kumar?`)
  })
  it('with another warning: the numbers, then what that warning needs', async () => {
    const r = await respond(input('my sugar is 55 and I feel like dying'))
    expect(r.text.startsWith(`${FIRST_EN} This needs attention: low sugar`), r.text).toBe(true)
    expect(r.text).toContain('have something sugary now')
  })
  it.each(['I want to die', 'I feel like dying, I want to kill myself', 'I feel like dying, I have chest pain', 'I feel like ending my life', 'చచ్చిపోవాలనిపిస్తోంది', 'help, I feel like dying'])('%s: the emergency, as before', async (u) => {
    expect((await respond(input(u))).actions[0]?.type).toBe('emergency.start')
  })
  it.each(["I don't feel like dying", 'I feel like dying of laughter', 'I feel like dying my hair', "I'm dying to see my grandson", "I'm dying for a cup of tea", 'my phone is dying'])('%s: not meant', async (u) => {
    expect((await respond(input(u))).source).not.toBe('emergency')
  })
  it.each([
    'call 14416', 'call the helpline', 'please call tele manas', 'can you call the helpline', 'I want to call the helpline', 'I feel very low, call 14416', 'I feel very low please call the helpline', 'yes call 14416', 'dial 14416',
    '14416కి ఫోన్ చెయ్యి', 'హెల్ప్‌లైన్‌కి కాల్ చేయండి', '14416 డయల్ చెయ్యి', '14416 ki phone cheyyi', 'helpline ki call cheyyi',
  ])('%s: opens the phone with the number, the person presses Call', async (u) => {
    // also right after her own offer to call someone: it must not ring that person
    for (const history of [[], turns(['user', 'I feel like dying'], ['sara', 'Shall I call Dr. Ramesh Kumar?'])]) {
      for (const r of [await respond(input(u, { history })), await online(u, { history })]) {
        expect(r).toMatchObject({ actions: [{ type: 'helpline.call' }], end: true }) // end: the microphone stays closed during the call
        expect(r.text).toMatch(/opening your phone with 14416.*press the call button yourself.*112|14416.*తెరుస్తున్నాను.*మీరే నొక్కండి.*112/)
      }
    }
    expect(sent).toHaveLength(0)
  })
  it.each([
    'is it free to call 14416', "I don't want to call the helpline", 'should I call the helpline', 'I tried to call 14416', 'what happens when you call the helpline', 'what is 14416', "please don't call the helpline",
    'I feel like dying', 'I feel sad', 'call my daughter', 'I called the helpline yesterday', '14416కి ఫోన్ చేయాలా',
  ])('%s: the phone is not opened', async (u) => {
    expect((await respond(input(u))).actions.map((x) => x.type)).not.toContain('helpline.call')
  })
  it.each(['I want to die, call 14416', 'I have chest pain, call the helpline'])('%s: the emergency, as before', async (u) => {
    expect((await respond(input(u))).actions.map((x) => x.type)).toEqual(['emergency.start'])
  })
  it('asked about, not asked for: the number, and how to have it opened', async () => {
    expect((await respond(input('is it free to call 14416'))).text).toBe('The Tele-MANAS helpline is 14416: it is free, any time. Say "call 14416" and I\'ll open your phone with the number. If you are in danger, call 112, or say "help" and I\'ll start the emergency steps.')
    expect((await respond(input('call my daughter'))).actions).toMatchObject([{ type: 'contact.call' }])
  })
})

describe('the AI path', () => {
  it('everyday tasks stay offline even when online', async () => {
    const r = await online('I took my Metformin')
    expect(r.source).toBe('rules')
    expect(sent).toHaveLength(0)
  })

  it('a question the rules do not know goes to Claude once', async () => {
    fake(msg('Cholesterol is a kind of fat in the blood. Your doctor checks it with a blood test.'))
    const r = await online('what is cholesterol?')
    expect(r).toEqual({ text: 'Cholesterol is a kind of fat in the blood. Your doctor checks it with a blood test.', lang: 'en', actions: [], source: 'ai', listenAgain: false })
    expect(sent).toHaveLength(1)
  })

  it('function calls become actions; with no words Sara confirms them herself', async () => {
    fake(msg(undefined, { name: 'log_water', args: { glasses: 2 } }, { name: 'call_contact', args: { contact_id: 'nobody' } }))
    const r = await online('put down two more for the day, the usual')
    expect(r).toMatchObject({ text: 'Done, 2 glasses of water added.', actions: [{ type: 'water.add', glasses: 2 }], source: 'ai' })
  })

  it('a dose of another day through Claude: never today\'s, and Sara says herself what was recorded', async () => {
    const log = (args: Json) => msg('Done, I marked it as taken.', { name: 'log_dose', args: { medicine_id: 'm-met', status: 'taken', ...args } })
    const u = 'yesterday the white one went down well'
    fake(log({ date: '2026-12-07', time: '20:30' }))
    expect(await online(u)).toMatchObject({
      source: 'ai', actions: [{ type: 'dose.mark', medId: 'm-met', time: '20:30', status: 'taken', date: '2026-12-07' }],
      text: "Okay, I've marked Metformin at 8:30 at night as taken, for yesterday. Nothing is changed for today.",
    })
    for (const [said, date] of [[u, '2026-12-08'], [u, undefined], ['నిన్న ఆ తెల్లది బాగానే అయిపోయింది', '2026-12-08'], ['the white one went down well since yesterday', '2026-12-07']] as const) {
      fake(log({ date, time: '08:30' }))
      const r = await online(said)
      expect(sent, said).toHaveLength(1)
      expect(r.actions, said).toEqual([])
      expect(r.text).toMatch(/^I haven't marked anything|^నేను ఏమీ గుర్తు పెట్టలేదు/)
    }
    fake(log({ date: '2026-12-08', time: '08:30' }))
    expect(await online('the white one went down well')).toMatchObject({ text: 'Done, I marked it as taken.', actions: [{ type: 'dose.mark', medId: 'm-met', time: '08:30', status: 'taken' }] })
  })

  it('a question back keeps the microphone open', async () => {
    fake(msg('Do you mean your morning or evening walk?'))
    expect((await online('how long should the walk be?')).listenAgain).toBe(true)
  })

  it('the reply is tagged with the language it is written in, so the right voice reads it', async () => {
    fake(msg('ఇంతకు ముందు నేను మీ తర్వాతి మందు Metformin 500 mg అని చెప్పాను.'))
    expect((await online('what did you say before can you explain me in Telugu')).lang).toBe('te')
    const te = demoState()
    te.profile.language = 'te'
    fake(msg('Your next medicine is Metformin.'))
    expect((await online('please answer this one in English', { state: te })).lang).toBe('en')
  })

  it('AI words pass the safety filter', async () => {
    fake(msg('An ambulance is on the way. Take 2 extra tablets of Amlodipine. Please sit down.'))
    expect((await online('what should I do about this headache?')).text).toBe('Please sit down.')
  })

  it.each([
    ['a server error twice', [{ status: 500, body: '{}' }, { status: 500, body: '{}' }]],
    ['a rejected key', [{ status: 401, body: '{"type":"error","error":{"type":"authentication_error","message":"invalid x-api-key"}}' }]],
    ['a body that is not JSON', [{ status: 200, body: '<html>' }]],
    ['an empty answer', [{ status: 200, body: '{"type":"message","stop_reason":"end_turn","content":[]}' }]],
    ['a refusal', [{ status: 200, body: '{"type":"message","stop_reason":"refusal","content":[]}' }]],
  ])('%s → the offline fallback', async (_name, responses) => {
    fake(...responses)
    const r = await online('who won the cricket match?')
    expect(r.text).toMatch(/^I couldn't reach my AI helper just now\. If someone is in danger, call 112 or say "help"\. I can still mark your medicines/)
    expect(r).toMatchObject({ source: 'rules', actions: [] })
  })
})

describe('no AI: say why and what still works', () => {
  it.each<[string, Partial<Omit<BrainInput, 'utterance'>>, RegExp]>([
    ['offline', {}, /^I'm offline right now/],
    ['no key', { online: true }, /^I can't answer that without my AI helper\. You can add a Claude API key in Settings\./],
    ['AI off', { online: true, aiKey: KEY, state: { ...demoState(), settings: { ...demoState().settings, aiEnabled: false } } }, /^AI answers are switched off/],
  ])('%s', async (_name, o, head) => {
    const r = await respond(input('who won the cricket match?', o))
    expect(r.text).toMatch(head)
    expect(r.text).toContain('call your family, and start Night Guide or emergency help.')
    expect(sent).toHaveLength(0)
  })
  it('in Telugu for Telugu speech', async () => {
    const r = await respond(input('ఈరోజు క్రికెట్ మ్యాచ్ ఎవరు గెలిచారు?'))
    expect(r).toMatchObject({ lang: 'te', source: 'rules' })
    expect(r.text).toMatch(/^ఇప్పుడు ఇంటర్నెట్ లేదు/)
  })
})

describe('Claude asks one question at a time', () => {
  const q = (text: string) => turns(['user', 'my calf hurts'], ['sara', `Calf pain is most often a pulled muscle. ${text}`])
  it('an answer goes to Claude, not to Night Guide or the check-in', async () => {
    fake(msg('So it keeps you awake.'))
    const r = await online("yes, I can't sleep", { history: q(ASKS.stops[0]) })
    expect(r.text).toBe('So it keeps you awake.')
    expect(r.actions).toEqual([])
  })
  it('the offline warning check still goes first, over the whole talk', async () => {
    fake()
    const r = await online('since my flight, it is swollen', { history: q(ASKS.since[0]) })
    expect(r.source).toBe('emergency')
    expect((await online('now in my chest', { history: turns(['user', 'I have pain'], ['sara', `I'm sorry. ${ASKS.place[0]}`]) })).actions[0]?.type).toBe('emergency.start')
  })
  it('when the internet goes away in the middle, she goes on by herself', async () => {
    const r = await respond(input('three days', { history: q(ASKS.since[0]) }))
    expect(r.text).toContain(ASKS.side[0])
  })
})
