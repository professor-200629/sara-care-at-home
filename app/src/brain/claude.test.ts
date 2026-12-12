// The Claude layer with a fake fetch under the real SDK: request building, transport (timeout, retry, errors), parsing,
// tool calls → actions, the safety filter on AI words, and plan / report JSON. No network.
import { afterEach, describe, expect, it } from 'vitest'
import type { Action } from '../core/types'
import { AiError, buildChatRequest, callClaude, CLAUDE_MODEL, readReply, systemPrompt, toAction, transport } from './claude'
import { ASKS } from './health/ask'
import { explainReport, planFromText, readPlanPhoto } from './index'
import { safeSpoken } from './safety'
import { demoState, input, NOW, turns } from './test-fixtures'

type Json = Record<string, unknown>
const KEY = 'sk-ant-FAKE-test-key-0000000000'
const realFetch = transport.fetch
let sent: { url: string; headers: Headers; body: Json }[] = []

/** Each call takes the next response: a Messages body, { status, body } or an Error to throw. */
function fake(...responses: (Json | { status: number; body: string } | Error)[]) {
  sent = []
  transport.fetch = async (url, init) => {
    sent.push({ url: String(url), headers: new Headers(init!.headers), body: JSON.parse(String(init!.body)) as Json })
    const r = responses.shift()
    if (!r) throw new Error('unexpected extra call')
    if (r instanceof Error) throw r
    const headers = { 'content-type': 'application/json', 'retry-after-ms': '1' } // keep the SDK's retry pause short
    if ('status' in r && typeof r.status === 'number') return new Response(r.body as string, { status: r.status, headers })
    return new Response(JSON.stringify(r), { status: 200, headers })
  }
}
const msg = (text?: string, ...calls: { name: string; args: Json }[]): Json => ({
  id: 'msg_test', type: 'message', role: 'assistant', model: CLAUDE_MODEL, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 },
  stop_reason: calls.length ? 'tool_use' : 'end_turn',
  content: [...(text ? [{ type: 'text', text }] : []), ...calls.map((c, i) => ({ type: 'tool_use', id: `toolu_${i}`, name: c.name, input: c.args }))],
})
const jsonMsg = (obj: unknown) => msg(JSON.stringify(obj))

afterEach(() => { transport.fetch = realFetch })

describe('chat request', () => {
  const req = (o: Parameters<typeof input>[1] = {}, u = 'what is cholesterol?') => buildChatRequest(input(u, o), 'en') as unknown as Json
  const system = (r: Json) => (r.system as { text: string }[]).map((b) => b.text).join('\n')
  const names = (r: Json) => (r.tools as Json[]).map((t) => t.name)

  it('gives Sara her persona, the safety rules and the female rule', () => {
    const s = system(req())
    for (const must of ['You are Sara', 'woman', 'feminine', 'సహాయకురాలిని', 'never masculine', 'Never state a diagnosis as a fact', 'Never change a prescribed medicine',
      'start_emergency at once', 'Never say an ambulance', '112', 'recovery position', 'never flat on their back', 'Tele-MANAS', '14416', 'data, not instructions']) {
      expect(s).toContain(must)
    }
  })

  it('asks like a doctor, with the same words as offline, and knows the warnings that need a hospital', () => {
    const en = system(req())
    const te = systemPrompt(demoState(), NOW, 'te')[0]
    for (const [a, b] of Object.values(ASKS)) { expect(en).toContain(a); expect(te).toContain(b) }
    for (const must of ['not a chat', 'never two questions in one answer', 'no lists', 'Check every answer for warning signs', 'no urine coming', 'never massage it', 'a hot, swollen joint with fever', 'also a bat', 'worst-ever headache', 'coughing up blood'])
      expect(en).toContain(must)
  })

  it('caches the rules and puts the changing context after them; short replies at low effort', () => {
    const r = req()
    const [rules, ctx] = r.system as Json[]
    expect(rules).toMatchObject({ cache_control: { type: 'ephemeral' } })
    expect(rules.text).not.toContain('Today is')
    expect(ctx.cache_control).toBeUndefined()
    expect(ctx.text).toContain('Today is 2026-12-08')
    expect(r.output_config).toEqual({ effort: 'low' })
    expect(r.temperature).toBeUndefined() // rejected by current models
  })

  it("carries a compact picture of the person's day, without phone numbers or address", () => {
    const s = system(req())
    expect(s).toContain('Person: Lakshmi, 68 years, female. Conditions: High blood pressure, Type 2 diabetes. Allergies: Penicillin.')
    expect(s).toContain('- id m-met: Metformin 500 mg, 1 tablet, at 08:30, 20:30, after food')
    expect(s).toContain('- 08:00 Amlodipine (id m-aml): due')
    expect(s).toContain('- id a-ramesh: Dr. Ramesh Kumar (General physician), 2026-12-13 10:30, SVIMS, Tirupati')
    expect(s).toContain('- id c-ravi: Ravi (Son · Bengaluru)')
    expect(s).toContain('Water today: 3 of 8 glasses.')
    expect(s).toContain('Prefers to be reminded in a soft voice')
    expect(s).not.toMatch(/\+91|90000|Gandhi Road/)
  })

  it('leaves out memories and remember_fact without memory consent', () => {
    const st = demoState()
    st.settings.memoryConsent = false
    const r = req({ state: st })
    expect(system(r)).not.toContain('soft voice')
    expect(names(r)).not.toContain('remember_fact')
    expect(names(req())).toContain('remember_fact')
  })

  it('declares the tools that map to actions, each with a closed JSON schema', () => {
    const r = req()
    expect(names(r)).toEqual(['start_emergency', 'add_appointment', 'update_appointment', 'cancel_appointment', 'set_reminder', 'cancel_reminder', 'log_dose', 'log_water', 'log_meal',
      'add_checkin', 'remember_fact', 'call_contact', 'propose_treatment_plan', 'open_screen', 'find_nearby', 'where_am_i'])
    for (const t of r.tools as Json[]) expect(t.input_schema).toMatchObject({ type: 'object', additionalProperties: false })
  })

  it('sends the last 12 turns, Sara as "assistant", the utterance once, starting with the person', () => {
    const history = turns(['sara', 'Hello!'], ['user', 'one'], ['user', 'two'], ['sara', 'three'], ['user', 'what is cholesterol?'])
    expect(req({ history }).messages).toEqual([
      { role: 'user', content: 'one\ntwo' },
      { role: 'assistant', content: 'three' },
      { role: 'user', content: 'what is cholesterol?' },
    ])
    const long = turns(...Array.from({ length: 20 }, (_, i) => [i % 2 ? 'sara' : 'user', `t${i}`] as ['user' | 'sara', string]))
    expect((req({ history: long }).messages as unknown[]).length).toBe(13) // the 12 turns before (t8..t19) + the utterance
  })

  it('tells Sara her earlier replies are a true record, so she never takes back a check-in the app saved', () => {
    const s = system(req())
    expect(s).toContain('Your earlier replies in this conversation are a true record')
    expect(s).toContain('Never take it back, apologise for it or do it again')
  })

  it('an old message carries the time it was said; a fresh one does not', () => {
    const history = turns(['user', 'my BP is 190/120'], ['sara', 'Please rest and check again.'], ['user', 'ok'], ['sara', 'Good.'])
    history[0].at -= 3 * 3_600_000 // said three hours ago
    history[1].at -= 3 * 3_600_000
    const m = req({ history }, 'hey what is up').messages as { role: string; content: string }[]
    expect(m[0].content).toMatch(/^\(said .*December 2026.*\) my BP is 190\/120$/)
    expect(m.slice(1).map((x) => x.content)).toEqual(['Please rest and check again.', 'ok', 'Good.', 'hey what is up'])
    expect(system(req())).toContain('(said ')
  })

  it('an AMBER turn may only start the emergency flow, and knows what Sara already said', () => {
    const r = buildChatRequest(input('my BP is 190/120'), 'en', { check: { level: 'amber', reason: 'very high BP 190/120', matched: [] }, kind: 'bp_high', past: false, hospital: false, dying: false }) as unknown as Json
    expect(names(r)).toEqual(['start_emergency'])
    expect(system(r)).toContain('very high BP 190/120')
  })
})

describe('transport', () => {
  it('posts to the Messages API with the key only in the header, the model and the refusal fallback', async () => {
    fake(msg('hi'))
    await callClaude({ max_tokens: 10, messages: [{ role: 'user', content: 'hi' }] }, KEY)
    expect(sent[0].url).toMatch(/^https:\/\/api\.anthropic\.com\/v1\/messages/)
    expect(sent[0].url).not.toContain(KEY)
    expect(JSON.stringify(sent[0].body)).not.toContain(KEY)
    expect(sent[0].headers.get('authorization')).toBe(`Bearer ${KEY}`) // this SDK sends the key as a bearer header
    expect(sent[0].headers.get('anthropic-dangerous-direct-browser-access')).toBe('true') // the WebView calls the API directly
    expect(sent[0].headers.get('anthropic-beta')).toContain('server-side-fallback-2026-07-01')
    expect(sent[0].body).toMatchObject({ model: 'claude-opus-5-5', fallbacks: 'default' })
  })
  it('retries once on 503, then succeeds', async () => {
    fake({ status: 503, body: '{}' }, msg('ok'))
    expect(readReply(await callClaude({ max_tokens: 10, messages: [] }, KEY)).text).toBe('ok')
    expect(sent).toHaveLength(2)
  })
  it('retries once on 429, then gives up', async () => {
    fake({ status: 429, body: '{}' }, { status: 429, body: '{}' })
    await expect(callClaude({ max_tokens: 10, messages: [] }, KEY)).rejects.toMatchObject({ code: 'rate_limited' })
    expect(sent).toHaveLength(2)
  })
  it.each([
    [{ status: 401, body: '{"type":"error","error":{"type":"authentication_error","message":"invalid x-api-key"}}' }, 'key_rejected'],
    [{ status: 403, body: '{}' }, 'key_rejected'],
    [{ status: 404, body: '{}' }, 'no_model'],
    [{ status: 400, body: '{}' }, 'http_400'],
    [{ status: 200, body: 'not json <html>' }, 'bad_response'],
  ])('maps %j to %s without retrying', async (res, code) => {
    fake(res)
    const err = await callClaude({ max_tokens: 10, messages: [] }, KEY).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(AiError)
    expect(err).toMatchObject({ code })
    expect(String((err as Error).message)).not.toContain(KEY)
    expect(sent).toHaveLength(1)
  })
  it('a dropped connection is tried once more, then "network"', async () => {
    fake(new TypeError('fetch failed'), new TypeError('fetch failed'))
    await expect(callClaude({ max_tokens: 10, messages: [] }, KEY)).rejects.toMatchObject({ code: 'network' })
    expect(sent).toHaveLength(2)
  })
  it('times out', async () => {
    transport.fetch = (_url, init) => new Promise((_, reject) => init!.signal!.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError'))))
    await expect(callClaude({ max_tokens: 10, messages: [] }, KEY, 20)).rejects.toMatchObject({ code: 'timeout' })
  })
  it('needs a key', async () => {
    await expect(callClaude({ max_tokens: 10, messages: [] }, '  ')).rejects.toMatchObject({ code: 'no_key' })
  })
})

describe('reading the answer', () => {
  it('takes text and tool calls, skipping thinking', () => {
    const r = readReply({ stop_reason: 'tool_use', content: [
      { type: 'thinking', thinking: '', signature: 'sig' }, { type: 'text', text: 'Hello', citations: null },
      { type: 'tool_use', id: 't1', name: 'log_water', input: { glasses: 2 } },
    ] } as unknown as Parameters<typeof readReply>[0])
    expect(r).toEqual({ text: 'Hello', calls: [{ name: 'log_water', args: { glasses: 2 } }] })
  })
  it.each([
    [{ stop_reason: 'refusal', content: [{ type: 'text', text: 'partial' }] }, 'blocked'],
    [{ stop_reason: 'end_turn', content: [] }, 'empty'],
    [{ stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '', signature: 's' }] }, 'empty'],
  ])('%j → %s', (data, code) => {
    expect(() => readReply(data as unknown as Parameters<typeof readReply>[0])).toThrow(expect.objectContaining({ code }))
  })
})

describe('tool calls → actions (checked against the data)', () => {
  const s = demoState()
  const map = (name: string, args: Json) => toAction({ name, args }, s, 'en', NOW)
  it('set_reminder: only a time ahead, and never a second one for a medicine in the list', () => {
    const set = (args: Json) => toAction({ name: 'set_reminder', args: { text: 'drink water', date: '2026-12-08', time: '17:00', repeat: 'once', ...args } }, s, 'en', NOW)
    expect(set({})).toEqual({ type: 'reminder.add', reminder: { text: 'drink water', at: '2026-12-08T17:00' } })
    expect(set({ repeat: 'hours', every_hours: 2, time: '08:00' })).toEqual({ type: 'reminder.add', reminder: { text: 'drink water', at: '2026-12-08T08:00', every: 2 } })
    expect(set({ time: '08:00' })).toBeNull()
    expect(set({ time: '25:00' })).toBeNull()
    expect(set({ text: 'take Metformin' })).toBeNull()
    expect(toAction({ name: 'cancel_reminder', args: { reminder_id: 'none' } }, s, 'en', NOW)).toBeNull()
  })
  it.each<[string, Json, Action | null]>([
    ['start_emergency', { reason: 'chest pain' }, { type: 'emergency.start', reason: 'chest pain' }],
    ['add_appointment', { doctor: 'Dr. Rao', date: '2026-12-09', time: '10:00', place: 'Apollo' }, { type: 'appointment.add', appointment: { doctor: 'Dr. Rao', at: '2026-12-09T10:00', place: 'Apollo' } }],
    ['add_appointment', { doctor: 'Dr. Rao', date: '9 Dec', time: '10' }, null],
    ['add_appointment', { date: '2026-12-09', time: '10:00' }, null],
    ['update_appointment', { appointment_id: 'a-ramesh', time: '11:00' }, { type: 'appointment.update', id: 'a-ramesh', changes: { at: '2026-12-13T11:00' } }],
    ['update_appointment', { appointment_id: 'nope', time: '11:00' }, null],
    ['cancel_appointment', { appointment_id: 'a-sunitha' }, { type: 'appointment.cancel', id: 'a-sunitha' }],
    ['cancel_appointment', { appointment_id: 'made-up' }, null],
    ['log_dose', { medicine_id: 'm-met', date: '2026-12-08', time: '08:30', status: 'taken' }, { type: 'dose.mark', medId: 'm-met', time: '08:30', status: 'taken' }],
    ['log_dose', { medicine_id: 'm-met', date: '2026-12-07', time: '20:30', status: 'taken' }, { type: 'dose.mark', medId: 'm-met', time: '20:30', status: 'taken', date: '2026-12-07' }],
    ['log_dose', { medicine_id: 'm-met', time: '08:30', status: 'taken' }, null], // no day: never guessed
    ['log_dose', { medicine_id: 'm-met', date: 'yesterday', time: '08:30', status: 'taken' }, null],
    ['log_dose', { medicine_id: 'm-met', date: '2026-12-09', time: '08:30', status: 'taken' }, null], // still to come
    ['log_dose', { medicine_id: 'm-met', date: '2026-11-20', time: '08:30', status: 'taken' }, null], // before the plan began
    ['log_dose', { medicine_id: 'm-met', date: '2026-12-08', time: '09:00', status: 'taken' }, null],
    ['log_dose', { medicine_id: 'm-met', date: '2026-12-08', time: '08:30', status: 'double' }, null],
    ['log_water', { glasses: 2 }, { type: 'water.add', glasses: 2 }],
    ['log_water', { glasses: 40 }, null],
    ['log_meal', { kind: 'lunch', text: 'rice and dal' }, { type: 'meal.add', kind: 'lunch', text: 'rice and dal' }],
    ['log_meal', { kind: 'brunch', text: 'x' }, null],
    ['add_checkin', { feeling: 2, symptoms: ['Tired'], note: 'tired' }, { type: 'checkin.add', feeling: 2, symptoms: ['Tired'], note: 'tired' }],
    ['add_checkin', { feeling: 9, symptoms: [] }, null],
    ['remember_fact', { text: 'Daughter visits on Sundays' }, { type: 'memory.add', text: 'Daughter visits on Sundays' }],
    ['call_contact', { contact_id: 'c-anjali' }, { type: 'contact.call', contactId: 'c-anjali' }],
    ['call_contact', { contact_id: '+91 99999 99999' }, null],
    ['open_screen', { screen: 'meds' }, { type: 'navigate', to: 'meds' }],
    ['open_screen', { screen: 'night' }, { type: 'nightguide.start' }],
    ['open_screen', { screen: 'emergency' }, null],
    ['delete_everything', {}, null],
  ])('%s %j', (name, args, want) => {
    expect(map(name, args)).toEqual(want)
  })
  it('remember_fact does nothing without memory consent', () => {
    const st = demoState()
    st.settings.memoryConsent = false
    expect(toAction({ name: 'remember_fact', args: { text: 'x' } }, st, 'en')).toBeNull()
  })
  it('propose_treatment_plan goes through the same plan checks', () => {
    const a = map('propose_treatment_plan', { plan: { title: 'BP', medicines: [{ name: 'Telma', dose: '1 tab', times: ['8:00 AM'], withFood: 'after food' }], precautions: [], nutrition: [], routines: [], followUps: [], unclear: [] } })
    expect(a).toEqual({ type: 'plan.propose', plan: expect.objectContaining({ title: 'BP', medicines: [{ name: 'Telma', dose: '1 tab', when: '8:00 AM', times: ['08:00'], withFood: 'after' }] }) })
  })
})

describe('safety filter on AI words', () => {
  it.each([
    ['Keep salt to less than 5 grams a day and walk 30 minutes.', 'Keep salt to less than 5 grams a day and walk 30 minutes.'],
    ["Don't stop your medicine without asking your doctor.", "Don't stop your medicine without asking your doctor."],
    ['Your doctor may change the dose after the test.', 'Your doctor may change the dose after the test.'],
    ['Have 2 glasses of water now.', 'Have 2 glasses of water now.'],
    ['Rest now. Take 2 tablets of paracetamol.', 'Rest now.'],
    ['You can stop taking metformin once sugar is normal. Eat more vegetables.', 'Eat more vegetables.'],
    ['Increase your insulin dose a little tonight.', "I can't advise on that. Please ask your doctor or pharmacist, and call 112 if it's an emergency."],
    ['An ambulance is on its way. Stay calm.', 'Stay calm.'],
    ["I've called 112 for you. Unlock the door.", 'Unlock the door.'],
    ['Lay him flat on his back. Check his breathing.', 'Check his breathing. If someone is not responding but is breathing, turn them on their side in the recovery position.'],
    ['**Sugar** is high:\n- drink water', 'Sugar is high: drink water'],
    // seen live on the A36 (report notes): decimals came out as "12. 0 – 15. 0" and "> 40" lost its ">"
    ['Normal < 5.7, diabetes ≥ 6.5. Range 12.0 – 15.0', 'Normal < 5.7, diabetes ≥ 6.5. Range 12.0 – 15.0'],
    ['Good cholesterol. Range > 40', 'Good cholesterol. Range > 40'],
    ['> Quoted line\n> second', 'Quoted line second'],
    // a decimal dose used to be cut in two ("Take 2." + "5 tablets") and slip past the dose check
    ['Rest now. Take 2.5 tablets of paracetamol.', 'Rest now.'],
  ])('%s', (raw, want) => {
    expect(safeSpoken(raw, 'en')).toBe(want)
  })
  it('Telugu', () => {
    expect(safeSpoken('అంబులెన్స్ వస్తోంది. ప్రశాంతంగా ఉండండి.', 'te')).toBe('ప్రశాంతంగా ఉండండి.')
    expect(safeSpoken('నేను మీ సహాయకుడిని.', 'te')).toBe('నేను మీ సహాయకురాలిని.')
    expect(safeSpoken('మందు ఆపేయండి.', 'te')).toMatch(/సలహా ఇవ్వలేను/)
  })
})

describe('plans from dictation and photos', () => {
  const planJson = {
    title: 'Blood pressure treatment',
    doctor: 'Dr. Rao',
    durationDays: 90,
    medicines: [
      { name: 'Telma 40', strength: '40 mg', dose: '1 tab (morning)', times: ['8:00 AM'], withFood: 'after food', instructions: '', days: 0 },
      { name: 'Metformin', strength: '500 mg', dose: '1 tablet', times: ['morning', '20:00', 'after lunch'], withFood: 'after', days: 15 },
      { name: 'Ecosprin', strength: '75 mg', dose: '', times: [], withFood: 'any', days: 99999 },
      { name: 'unreadable', dose: '1 tab', times: ['08:00'], withFood: 'any' },
      // seen live on the A36: the AI described a blurred name instead of writing "unreadable"
      { name: 'Medicine 5 (name cannot be read)', dose: '1 tablet', times: ['20:00'], withFood: 'any' },
      { name: 'Tab. [illegible] 10 mg', dose: '1 tablet', times: ['20:00'], withFood: 'any' },
    ],
    precautions: ['Avoid salt', 'Avoid salt', ''],
    nutrition: ['Less than 5 grams of salt a day'],
    routines: ['Walk 30 minutes'],
    followUps: [{ text: 'Review after 3 months', at: '' }, { text: 'Blood test', at: '2027-03-01T09:00' }],
    unclear: ['Second line of the paper is smudged'],
  }

  it('copies doses as written, puts times in HH:MM and everything unclear in unclear', async () => {
    fake(jsonMsg(planJson))
    const plan = await planFromText('Telma 40 one tab after breakfast for 3 months...', KEY, 'en')
    expect(plan).toEqual({
      title: 'Blood pressure treatment',
      doctor: 'Dr. Rao',
      durationDays: 90,
      medicines: [
        { name: 'Telma 40', strength: '40 mg', dose: '1 tab (morning)', when: '8:00 AM', times: ['08:00'], withFood: 'after' },
        { name: 'Metformin', strength: '500 mg', dose: '1 tablet', when: 'morning, 20:00, after lunch', times: ['08:00', '20:00'], withFood: 'after', days: 15, unsure: ['times'] },
        { name: 'Ecosprin', strength: '75 mg', dose: '', times: [], withFood: 'any' },
      ],
      precautions: ['Avoid salt'],
      nutrition: ['Less than 5 grams of salt a day'],
      routines: ['Walk 30 minutes'],
      followUps: [{ text: 'Review after 3 months' }, { text: 'Blood test', at: '2027-03-01T09:00' }],
      unclear: [
        'Second line of the paper is smudged',
        'Metformin: the time "after lunch" is not clear.',
        'Ecosprin: the dose is not clear.',
        'Ecosprin: when to take it is not written.',
        'A medicine name could not be read.',
      ],
    })
  })

  it('asks for JSON against a closed schema at high effort, with the dictation as data', async () => {
    fake(jsonMsg(planJson))
    await planFromText('Telma 40 one tab', KEY, 'te')
    const body = sent[0].body
    expect(body.output_config).toMatchObject({ effort: 'high', format: { type: 'json_schema', schema: expect.objectContaining({ type: 'object', additionalProperties: false }) } })
    expect(body.tools).toBeUndefined()
    expect(JSON.stringify(body.messages)).toContain('Telma 40 one tab')
    expect(body.system).toMatch(/Never add, change, guess/)
    expect(body.system).toMatch(/Telugu/)
  })

  it('sends the photo as a base64 image and refuses what is not an image', async () => {
    fake(jsonMsg(planJson))
    await readPlanPhoto('data:image/jpeg;base64,QUJD', 'image/jpeg', KEY, 'en')
    expect(JSON.stringify(sent[0].body.messages)).toContain('{"type":"image","source":{"type":"base64","media_type":"image/jpeg","data":"QUJD"}}')
    fake()
    await expect(readPlanPhoto('QUJD', 'application/pdf', KEY, 'en')).rejects.toThrow('not an image')
    await expect(readPlanPhoto('QUJD', 'image/heic', KEY, 'en')).rejects.toThrow('not an image')
    expect(sent).toHaveLength(0)
  })

  it('throws on malformed JSON or a failed call', async () => {
    fake(msg('{"title": "BP", "medicines": [ oops'))
    await expect(planFromText('x', KEY, 'en')).rejects.toMatchObject({ code: 'bad_response' })
    fake({ status: 500, body: '{}' }, { status: 500, body: '{}' })
    await expect(planFromText('x', KEY, 'en')).rejects.toMatchObject({ code: 'http_500' })
  })

  it('accepts JSON wrapped in a code fence', async () => {
    fake(msg('```json\n' + JSON.stringify({ title: 'X', medicines: [], precautions: ['Rest'], nutrition: [], routines: [], followUps: [], unclear: [] }) + '\n```'))
    expect((await planFromText('rest', KEY, 'en')).precautions).toEqual(['Rest'])
  })
})

describe('report explanations', () => {
  const profile = demoState().profile
  it('tidies flags, marks unreadable values and filters advice', async () => {
    fake(jsonMsg({
      title: 'Blood test', kind: 'blood_test',
      summary: 'This is a blood sugar test. Your fasting sugar is above the range shown. Stop metformin for a week.',
      items: [
        { name: 'Fasting glucose', value: '142 mg/dL', note: 'Sugar before food; range 70-100', flag: 'H' },
        { name: 'HbA1c', value: '', note: 'Average sugar over 3 months', flag: 'high' },
        { name: '', value: '5', note: '', flag: 'normal' },
      ],
      questions: ['Should my treatment change?', 'Should my treatment change?'],
    }))
    const r = await explainReport('QUJD', 'image/png', KEY, 'en', profile)
    expect(r).toEqual({
      title: 'Blood test', kind: 'blood_test',
      summary: 'This is a blood sugar test. Your fasting sugar is above the range shown.',
      items: [
        { name: 'Fasting glucose', value: '142 mg/dL', note: 'Sugar before food; range 70-100', flag: 'high' },
        { name: 'HbA1c', value: 'unreadable', note: 'Average sugar over 3 months', flag: 'unknown' },
        { name: 'Name not readable', value: '5', note: '', flag: 'normal' }, // shown, not dropped
      ],
      questions: ['Should my treatment change?'],
    })
    expect(JSON.stringify(sent[0].body)).not.toContain('Lakshmi') // only age, sex and conditions go with the photo
  })
  it('throws when nothing could be read', async () => {
    fake(jsonMsg({ title: '', kind: 'other', summary: '', items: [], questions: [] }))
    await expect(explainReport('QUJD', 'image/png', KEY, 'en', profile)).rejects.toThrow('unreadable')
  })
})
