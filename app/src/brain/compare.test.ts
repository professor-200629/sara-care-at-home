// The weak answers found when ChatGPT and Sara were asked the same questions (11 Dec 2026, docs/finale/compare-result.md).
import { describe, expect, it } from 'vitest'
import { respond } from './index'
import { painTablet } from './person'
import { buildChatRequest } from './claude'
import { analyzeEmergency } from './emergency'
import { ASKS } from './health/ask'
import { demoState, input, NOW, turns } from './test-fixtures'

const night = new Date(2026, 11, 8, 22, 30)
const person = (p: Partial<ReturnType<typeof demoState>['profile']>) => { const s = demoState(); return { ...s, medicines: [], profile: { ...s.profile, conditions: [], allergies: [], age: 21, sex: 'male' as const, ...p } } }
const student = person({})

describe('a worry with a name gets an answer, also at night', () => {
  it.each(['I am stressed about my exams and I cannot sleep.', "I can't sleep, I have an interview tomorrow", 'పరీక్షల వల్ల టెన్షన్ గా ఉంది, నిద్ర పట్టడం లేదు', 'exams tension, nidra pattadam ledu'])('%s', async (u) => {
    const r = await respond(input(u, { now: night, state: student }))
    expect(r.actions).toEqual([])
    expect(r.text).toMatch(/slow breathing|breath|ఊపిరి|నిద్ర|sleep/i)
  })
  it.each(["I can't sleep", "I can't sleep, I'm scared", 'నాకు భయంగా ఉంది', 'open night guide'])('%s still opens Night Guide', async (u) => {
    expect((await respond(input(u, { now: night }))).actions).toEqual([{ type: 'nightguide.start' }])
  })
})

describe('"I am not feeling well": noted, and she asks what it is', () => {
  it.each([['I am not feeling well.', /What is troubling you the most/], ['నాకు బాగోలేదు', /ఏం ఇబ్బందిగా ఉంది/]])('%s', async (u, q) => {
    const r = await respond(input(u))
    expect(r.actions[0]).toMatchObject({ type: 'checkin.add', feeling: 2 })
    expect(r.text).toMatch(q)
    expect(r.listenAgain).toBe(true)
  })
  it('the answer to it is understood, and danger still goes first', async () => {
    const h = turns(['user', 'I am not feeling well'], ['sara', (await respond(input('I am not feeling well'))).text])
    expect((await respond(input('fever', { history: h }))).text).toMatch(/fever/i)
    expect((await respond(input('chest pain', { history: h }))).actions[0]?.type).toBe('emergency.start')
  })
})

describe('"Can I take a painkiller?" fits the person', () => {
  const ask = async (u: string, state = demoState()) => (await respond(input(u, { state }))).text
  it('high BP: which ones to leave, and who decides', async () => {
    for (const u of ['Can I take a painkiller?', 'Can I take Combiflam?', 'Which painkiller is safe for me?', 'Can I take ibuprofen?']) expect(await ask(u), u).toMatch(/high blood pressure[^]*ibuprofen[^]*doctor or pharmacist/)
    expect(await ask('నొప్పి మాత్ర వేసుకోవచ్చా')).toMatch(/బీపీ[^]*డాక్టర్/)
  })
  it('with a place named: that line first, then the answer about the knee', async () => {
    expect(await ask('Can I take a painkiller for my knee pain?')).toMatch(/ibuprofen[^]*[Kk]nee/)
  })
  it.each([['Kidney disease', /kidney/], ['Heart failure', /heart/], ['Stomach ulcer', /stomach/], ['Liver disease', /liver/]])('%s', async (c, re) => {
    const t = await ask('Can I take a painkiller?', person({ conditions: [c], age: 50 }))
    expect(t).toMatch(re)
    expect(t).not.toMatch(/paracetamol as the pack says/)
  })
  it('a healthy student may take paracetamol as the pack says', async () => {
    const t = await ask('Can I take a painkiller?', student)
    expect(t).toMatch(/paracetamol as the pack says/)
    expect(t).not.toMatch(/\d|\bmg\b/)
  })
  it('pregnant: no medicine is named as fine', async () => {
    const t = await ask('Can I take a painkiller?', person({ sex: 'female', age: 28, conditions: ['Pregnant'] }))
    expect(t).toMatch(/doctor/)
    expect(t).not.toMatch(/paracetamol/i)
    expect(await ask('I am pregnant, can I take a painkiller?', person({ sex: 'female', age: 28 }))).not.toMatch(/paracetamol as the pack says/i)
  })
  it('an allergy to one is said first, and nothing is named as fine', async () => {
    const t = await ask('Can I take a painkiller?', person({ allergies: ['Paracetamol'] }))
    expect(t).toMatch(/allerg/)
    expect(t).not.toMatch(/as the pack says/)
  })
  it('for a child or somebody else: never this person\'s illnesses, and ask first', async () => {
    const t = await ask('Can I give my son a painkiller?')
    expect(t).not.toMatch(/your high blood pressure/)
    expect(t).toMatch(/doctor or pharmacist/)
  })
  it('in the middle of her questions she goes back to the open one', async () => {
    const h = turns(['user', 'my knee hurts'], ['sara', `Knee pain is very common. ${ASKS.since[0]}`])
    expect((await respond(input('can I take a painkiller for it?', { history: h }))).text).toMatch(/ibuprofen[^]*How long has this been going on\?$/)
  })
  it('after some were taken: no more now', async () => {
    expect(await ask('I took three painkillers, can I take one more painkiller?')).toMatch(/^Please take no more now/)
  })
  it('a pregnancy in the profile counts in the answer about the knee too', async () => {
    const s = person({ sex: 'female', age: 28, conditions: ['Pregnant'] })
    expect(await ask('my knee hurts', s)).toMatch(/take no medicine without asking/)
    expect(await ask("my father's knee hurts", s)).not.toMatch(/Because of the pregnancy/)
  })
  it('a dose that was taken, too many tablets and other talk are not this question', () => {
    for (const u of ['I took my painkiller', 'I took ten painkillers', 'remind me to buy a painkiller', 'I have a headache', 'my knee hurts']) expect(painTablet(input(u)), u).toBeNull()
  })
})

it('Claude hears what she has already said beside a warning, so it is not said twice', () => {
  const a = analyzeEmergency('My baby is two months old and has fever')
  const sys = JSON.stringify(buildChatRequest(input('My baby is two months old and has fever', { now: NOW }), 'en', a))
  expect(sys).toContain('Under three months, every fever needs a doctor at once')
})

describe('"okay bye" ends the talk, whatever she asked last', () => {
  const asked = ['Shall I call Padma?', 'పద్మకి ఫోన్ చేయమంటారా?', 'Did you take Metformin 500 mg?', 'Shall I open the way to Apollo Pharmacy?', 'Is it on the left side or the right side?', 'Since when do you have it?', 'Is the knee swollen or warm?', 'What shall I remind you of?']
  const byes = ['okay bye', 'ok bye', 'okay thank you bye', 'okay good night', 'sare bye', 'సరే బై']
  it.each(asked.flatMap((q) => byes.map((b) => [q, b])))('%s … %s', async (q, b) => {
    const r = await respond(input(b, { history: turns(['user', 'my knee hurts'], ['sara', q]) }))
    expect(r.actions).toEqual([])
    expect(r.end).toBe(true)
  })
  it('"okay", "yes call her" still call', async () => {
    for (const u of ['okay', 'yes call her', 'ok thank you']) expect((await respond(input(u, { history: turns(['user', 'I feel alone'], ['sara', 'Shall I call Padma?']) }))).actions[0]).toMatchObject({ type: 'contact.call' })
  })
})
