// Papers and photos: the faults two test reports of 11 Dec 2026 found, each with a pretend AI service. No network.
import { afterEach, describe, expect, it } from 'vitest'
import { unsettled, setDraftReport, getDraftReport, clearDraftReport, correctedMed } from '../core/draft'
import type { AppState, HealthRecord, Lang } from '../core/types'
import { analyzeEmergency } from './emergency'
import { CLAUDE_MODEL, transport } from './claude'
import { explainReport, photoTrouble, planFromText, readPlanPhoto, respond } from './index'
import { needsNewPhoto, urgentBeforePhoto } from './photo'
import { demoState, input, NOW, turns } from './test-fixtures'

const KEY = 'sk-ant-FAKE-test-key-0000000000'
const realFetch = transport.fetch
afterEach(() => { transport.fetch = realFetch; clearDraftReport() })
let asked = ''
function reads(json: unknown, stop = 'end_turn') {
  transport.fetch = async (_, init) => {
    asked = String(init!.body)
    return new Response(JSON.stringify({ id: 'm', type: 'message', role: 'assistant', model: CLAUDE_MODEL, stop_reason: stop, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: 'text', text: typeof json === 'string' ? json : JSON.stringify(json) }] }), { status: 200, headers: { 'content-type': 'application/json' } })
  }
}
const profile = demoState().profile

describe('1. a long lab report', () => {
  const line = (i: number) => ({ name: `Test ${i}`, value: `${i}.50 mg/dL`, range: `0.${i}0 - 30.00`, note: 'a blood value', flag: 'normal' })
  const paper = (items: unknown[], more = {}) => ({ title: 'Full panel', kind: 'blood_test', summary: 'A long blood test.', items, questions: [], lines: items.length, missing: '', ...more })
  const long = [...Array.from({ length: 24 }, (_, i) => line(i + 1)), { ...line(25), name: 'Potassium', value: '6.10 mmol/L', range: '3.50 - 5.10', flag: 'high' }]

  it('25 lines in, 25 lines out; the only high one is the last', async () => {
    reads(paper(long))
    const r = await explainReport('QUJD', 'image/jpeg', KEY, 'en', profile)
    expect(r.items).toHaveLength(25)
    expect(r.items[24]).toEqual({ name: 'Potassium', value: '6.10 mmol/L', range: '3.50 - 5.10', note: 'a blood value', flag: 'high' })
    expect(r.items[4]).toMatchObject({ value: '5.50 mg/dL', range: '0.50 - 30.00' }) // every nought stays
    expect(r.missing).toBeUndefined()
  })
  it('80 lines too', async () => {
    reads(paper(Array.from({ length: 80 }, (_, i) => line(i + 1))))
    expect((await explainReport('QUJD', 'image/jpeg', KEY, 'en', profile)).items).toHaveLength(80)
  })
  it('she asks for every line, not for twelve', async () => {
    reads(paper(long))
    await explainReport('QUJD', 'image/jpeg', KEY, 'en', profile)
    expect(asked).not.toMatch(/at most 12\. |most useful lines/)
    expect(asked).toMatch(/every result line/i)
  })
  it.each<[Lang, RegExp]>([['en', /25 lines.*20/], ['te', /25.*20/]])('lines are missing: she says so (%s)', async (lang, words) => {
    reads(paper(long.slice(0, 20), { lines: 25, missing: '' }))
    expect((await explainReport('QUJD', 'image/jpeg', KEY, lang, profile)).missing).toMatch(words)
  })
  it('what she saw is cut off is passed on', async () => {
    reads(paper(long, { missing: 'The bottom of the page is cut off.' }))
    expect((await explainReport('QUJD', 'image/jpeg', KEY, 'en', profile)).missing).toBe('The bottom of the page is cut off.')
  })
  it('a line whose name cannot be read is shown, not dropped', async () => {
    reads(paper([line(1), { name: 'unreadable', value: '9.9', range: '', note: '', flag: 'high' }, { name: '', value: '5', range: '', note: '', flag: 'normal' }, { name: '', value: '', range: '', note: '', flag: 'unknown' }]))
    const r = await explainReport('QUJD', 'image/jpeg', KEY, 'en', profile)
    expect(r.items.map((i) => [i.name, i.value, i.flag])).toEqual([['Test 1', '1.50 mg/dL', 'normal'], ['Name not readable', '9.9', 'high'], ['Name not readable', '5', 'normal']])
  })
  it('a finding in many words is not cut in the middle', async () => {
    const value = 'Mild fatty change of the liver, grade one, no focal lesion seen, gall bladder normal, no stones'
    reads(paper([{ ...line(1), value }]))
    expect((await explainReport('QUJD', 'image/jpeg', KEY, 'en', profile)).items[0].value).toBe(value)
  })
  it('an answer that breaks off in the middle is "too long", never half a report', async () => {
    reads('{"title":"Full panel","items":[{"name":"Test 1"', 'max_tokens')
    await expect(explainReport('QUJD', 'image/jpeg', KEY, 'en', profile)).rejects.toMatchObject({ code: 'too_long' })
  })
})

describe('1. what a paper says with few words', () => {
  it.each(['None', 'Nil', 'N/A', '-', 'Not clear', 'Unknown'])('"%s" is a result, not something unreadable', async (value) => {
    reads({ title: 'Urine', kind: 'other', summary: 'A urine test.', items: [{ name: 'Pus cells', value, range: '', note: '', flag: 'normal' }], questions: [], lines: 1, missing: '' })
    expect((await explainReport('QUJD', 'image/jpeg', KEY, 'en', profile)).items).toEqual([{ name: 'Pus cells', value, note: '', flag: 'normal' }])
  })
})

describe('2. a prescription', () => {
  const med = (m: object) => ({ name: 'Telma', strength: '40 mg', dose: '1 tablet', when: '8 am', times: ['08:00'], withFood: 'after', days: 0, unsure: [], ...m })
  const paper = (medicines: object[], unclear: string[] = []) => ({ title: 'BP', medicines, precautions: [], nutrition: [], routines: [], followUps: [], unclear })
  const read = async (medicines: object[], unclear?: string[], lang: Lang = 'en') => { reads(paper(medicines, unclear)); return readPlanPhoto('QUJD', 'image/jpeg', KEY, lang) }

  it('all read, with the hour on the paper: nothing to settle', async () => {
    const d = await read([med({})])
    expect(d.medicines[0]).toEqual({ name: 'Telma', strength: '40 mg', dose: '1 tablet', when: '8 am', times: ['08:00'], withFood: 'after' })
    expect(unsettled(d)).toBe(false)
  })
  it.each(['unreadable', 'not readable', '?', '4[?] mg unclear'])('strength "%s" must be settled, and is never shown as read', async (strength) => {
    const d = await read([med({ strength })])
    expect(d.medicines[0].strength).toBeUndefined()
    expect(d.medicines[0].unsure).toEqual(['strength'])
    expect(unsettled(d)).toBe(true)
  })
  it('a best reading the AI is not sure of is shown, and must be settled', async () => {
    const d = await read([med({ strength: '40 mg', dose: '1 tablet', unsure: ['strength', 'dose', 'nonsense'] })])
    expect(d.medicines[0]).toMatchObject({ strength: '40 mg', unsure: ['strength', 'dose'] })
    expect(unsettled(d)).toBe(true)
  })
  it('the warning only stands in the list above: it must be settled too', async () => {
    const d = await read([med({ strength: '' })], ['The strength of Telma is smudged'])
    expect(unsettled(d)).toBe(true)
    expect(unsettled({ ...d, unclear: [] })).toBe(false)
    expect(unsettled({ ...d, medicines: [] })).toBe(false) // a doctor's advice without medicines is saved as before
  })
  it.each<[string, string[], boolean]>([
    ['morning', ['08:00'], true], ['1-0-1', ['08:00', '20:00'], true], ['BD', ['08:00', '20:00'], true], ['ఉదయం', ['08:00'], true], ['', ['08:00'], true], ['5 ml morning', ['08:00'], true], ['8 am and at night', ['08:00', '20:00'], true],
    ['8 am', ['08:00'], false], ['8:30 AM and 9 pm', ['08:30', '21:00'], false], ['08:00, 20:00', ['08:00', '20:00'], false], ['ఉదయం 8 గంటలకు', ['08:00'], false],
  ])('"%s" → %j: a suggestion? %s', async (when, times, suggestion) => {
    const m = (await read([med({ when, times })])).medicines[0]
    expect(m.times).toEqual(times)
    expect(m.when).toBe(when || undefined) // the doctor's own word stays
    expect(m.unsure ?? []).toEqual(suggestion ? ['times'] : [])
  })
  it('a word in the place of the hour is a suggestion too, and the word stays', async () => {
    const m = (await read([med({ when: undefined, times: ['morning'] })])).medicines[0]
    expect(m).toMatchObject({ when: 'morning', times: ['08:00'], unsure: ['times'] })
  })
  it('dictated, not photographed: the same', async () => {
    reads(paper([med({ when: 'ఉదయం', times: ['08:00'] })]))
    expect((await planFromText('టెల్మా ఉదయం ఒకటి', KEY, 'te')).medicines[0].unsure).toEqual(['times'])
  })
  it('she asks for the doctor’s own words and for what could not be read', async () => {
    await read([med({})])
    expect(asked).toMatch(/"when"/)
    expect(asked).toMatch(/"unsure"/)
  })
  it('nothing at all could be read: that is no plan', async () => {
    await expect(read([])).rejects.toThrow('unreadable')
  })
})

describe('4. why a paper was not read', () => {
  const nothing = { key_rejected: /key/, rate_limited: /minute/, offline: /internet/, network: /connection|internet/, http_500: /service/, timeout: /too long/ }
  it.each(Object.entries(nothing))('%s: not the photo’s fault, and nothing was saved', (code, words) => {
    for (const what of ['report', 'prescription'] as const) {
      const en = photoTrouble(code, what, 'en')
      expect(en).toMatch(words)
      expect(en).toMatch(/not read/)
      expect(en).not.toMatch(/good light|clearer/)
      expect(photoTrouble(code, what, 'te')).toMatch(/చదవలేదు/)
    }
  })
  it('the service looked and gave no answer: not "I have not looked"', () => {
    for (const code of ['blocked', 'empty', 'bad_response']) {
      expect(photoTrouble(code, 'photo', 'en')).toMatch(/service.*say nothing about your photo/)
      expect(photoTrouble(code, 'photo', 'en')).not.toMatch(/not looked|good light/)
      expect(photoTrouble(code, 'photo', 'te')).toMatch(/ఏమీ చెప్పలేను/)
    }
  })
  it('only an unreadable picture is the picture’s fault', async () => {
    reads({ title: '', kind: 'other', summary: '', items: [], questions: [] })
    const e = await explainReport('QUJD', 'image/png', KEY, 'en', profile).catch((x: unknown) => x)
    expect(photoTrouble(e, 'report', 'en')).toMatch(/good light/)
    expect(photoTrouble(new Error('decode'), 'report', 'en')).toMatch(/could not open/)
  })
})

describe('5. danger words that go with a photo', () => {
  it.each([
    'look at this snake bite', 'here is the photo, snake bit my foot', 'this mark is from a snake', 'the wound in front is from a snake', 'the rash on my leg is from a snake', 'is this a snake bite', 'పాము కరిచిన చోటు చూడు', 'ఈ ఫోటో చూడు పాము కరిచింది', 'ఇది పాము కాటా', 'ఇది పాము కాటు', 'paamu karichindi photo chudu', 'idi paamu kaata',
    'scorpion stung me, see the photo', 'తేలు కుట్టింది ఫోటో చూడు', 'this photo is of a deep cut, blood is not stopping',
  ])('%s', (u) => expect(analyzeEmergency(u).check.level).toBe('red'))
  it.each(['it was not a snake, it was a mosquito', 'look at this photo of my snake plant', 'this bag is from snake skin', 'this rash is not from a snake', "this mark isn't from a snake", 'a mark from the cobra yoga pose', 'I have a rash from snake gourd', 'I got a rash from a snake plant', 'a mark from a snake tattoo', 'పాము బొమ్మ ఫోటో చూడు', 'look at this rash on my arm'])('calm: %s', (u) => expect(analyzeEmergency(u).check.level).not.toBe('red'))
})

describe('5. what was said just before the photo', () => {
  const urgent = (...said: string[]) => urgentBeforePhoto(turns(...said.map((x): ['user', string] => ['user', x])), 'en', NOW.getTime())
  it.each([
    ['a snake bit me yesterday'], ['my brother got bitten by a snake', 'I have a cut on my finger too'], ['a snake bit me', 'I think it was not a snake'], ['a snake bit me', 'it was not a snake, it was a scorpion'], ['నన్ను పాము కరిచింది', 'అది పాము కాదు, తేలు'],
    ['a snake bit me', 'it is not a cobra, it was small and brown'], ['a snake bit me', 'it was not a viper'], ['a snake bit me', 'it was not a scorpion'], ['a snake bit me', 'I am not a snake expert'], ['పాము కరిచింది', 'అది నాగుపాము కాదు'], ['పాము కరిచింది', 'అది నాగు పాము కాదు'], ['paamu karichindi', 'nagu paamu kaadu'], ['a cobra bit me', 'it was not a cobra'],
    ['my chest is paining', 'and I am sweating'], ['my chest is paining and I am sweating', 'it was not a snake'], ['acid fell on my hand'], ['I want to die'],
  ])('urgent: %s / %s', (...said) => expect(urgent(...said)).toMatch(/112/))
  it.each([['Sara, help me', 'my arm is red'], ['what to do if a snake bites', 'I have a rash'], ['my father had a heart attack last year', 'my leg has a rash'], ['పాము కాదు, చీమ కుట్టింది'], ['పాము కరిచింది', 'అది పాము కాదు'], ['paamu karichindi', 'adi paamu kaadu'], ['a snake bit me', "it wasn't a snake"], ['a scorpion stung me', 'it was not a scorpion, it was an ant'], ['a snake bit me', 'false alarm, only testing'], ['my skin is itching', 'it is red']])('calm: %s / %s', (...said) => expect(urgent(...said)).toBe(''))
  it('old words make no alarm', () => expect(urgentBeforePhoto(turns(['user', 'a snake bit me']), 'en', NOW.getTime() + 11 * 60_000)).toBe(''))
})

describe('2. not for every day', () => {
  const read = async (m: object) => {
    reads({ title: 'x', medicines: [{ name: 'Methotrexate', strength: '7.5 mg', dose: '1 tablet', when: '8 am', times: ['08:00'], withFood: 'any', days: 0, unsure: [], ...m }], precautions: [], nutrition: [], routines: [], followUps: [], unclear: [] })
    return (await readPlanPhoto('QUJD', 'image/jpeg', KEY, 'en')).medicines[0]
  }
  it.each(['every Sunday 8 am', 'once a week 8 am', '8 am on alternate days', 'Mon Wed Fri 8 am', '8 am only if pain', '8 am SOS', 'every other day 8 am', 'వారానికి ఒకసారి ఉదయం 8 గంటలకు', 'ప్రతి ఆదివారం ఉదయం 8 గంటలకు', 'రోజు విడిచి రోజు ఉదయం 8 గంటలకు', 'నొప్పి ఉంటే ఉదయం 8 గంటలకు', 'weekly', 'one time only, 8 am'])('%s: a daily reminder would be wrong, so it waits for the person', async (when) => {
    const m = await read({ when })
    expect(m.when).toBe(when)
    expect(m.unsure).toContain('daily')
  })
  it('it can also stand in the instructions', async () => expect((await read({ instructions: 'only on Sundays' })).unsure).toContain('daily'))
  it.each(['8 am', 'daily 8 am', 'every day at 8 am', '8 am for 2 weeks', '8 am for a week', 'ఉదయం 8 గంటలకు', 'వారం రోజులు ఉదయం 8 గంటలకు', '8 am after breakfast', '1-0-0', 'once a day, morning', 'only once a day'])('%s: every day', async (when) => expect((await read({ when })).unsure ?? []).not.toContain('daily'))
  it('a single dose for one day is no daily medicine either way', async () => expect((await read({ when: '8 am, single dose', days: 1 })).unsure ?? []).not.toContain('daily'))
})

describe('2. what the person corrects', () => {
  const med = { name: 'Telma', dose: '1 tablet', times: [] as string[], withFood: 'any' as const, replaces: 'old1', unsure: ['name' as const, 'dose' as const, 'times' as const] }
  it('only what they changed is settled', () => expect(correctedMed(med, { ...med, dose: '2 tablets' }).unsure).toEqual(['name', 'times']))
  it('another name is another medicine: the answer about the old one is asked again', () => {
    expect(correctedMed(med, { ...med, name: 'Tellzy' }).replaces).toBeUndefined()
    expect(correctedMed(med, { ...med, dose: '2 tablets' }).replaces).toBe('old1')
  })
})

describe('4. when a new photo helps', () => {
  it('a file the phone cannot open, in a browser too', () => {
    expect(needsNewPhoto(new DOMException('The source image could not be decoded.', 'InvalidStateError'))).toBe(true)
    expect(needsNewPhoto(new Error('unreadable'))).toBe(true)
    expect(needsNewPhoto({ code: 'too_long' })).toBe(true)
    expect(needsNewPhoto({ code: 'key_rejected' })).toBe(false)
    expect(needsNewPhoto({ code: 'http_529' })).toBe(false)
  })
})

describe('7. "don’t save this photo"', () => {
  const shown = () => turns(['user', 'I have a rash'], ['sara', 'Show me.'], ['user', '(showed a photo)'], ['sara', 'I can see red skin. Does it itch?'])
  const rec = (o: Partial<HealthRecord> = {}): HealthRecord => ({ id: 'r1', at: NOW.getTime() - 60_000, kind: 'blood_test', title: 'Blood test', imageKey: 'k1', summary: 'A blood test.', items: [], ...o })
  const hear = (u: string, o: { state?: AppState; history?: ReturnType<typeof turns> } = {}) => respond(input(u, { history: shown(), ...o }))
  const withRecord = (...r: HealthRecord[]): AppState => ({ ...demoState(), records: r })

  it.each(["Don't save this photo", 'do not keep this picture', 'delete the photo', 'please delete that photo now', "don't store my photos", 'forget this photo'])('%s', async (u) => {
    const r = await hear(u)
    expect(r.text).toMatch(/not saved on this phone/)
    expect(r.text).toMatch(/AI service/) // it did leave the phone once: she says so
    expect(r.text).toMatch(/Earlier/)
    expect(r.actions).toEqual([])
  })
  it.each(['ఈ ఫోటో సేవ్ చేయకు', 'ఫోటో సేవ్ చేయొద్దు', 'ఈ ఫోటో దాచకండి', 'ఫోటో డిలీట్ చేయి', 'ఫోటో తీసేయండి', 'ఫోటోని సేవ్ చేసుకోకు', 'నా ఫోటో ఎక్కడ సేవ్ అయింది', 'ee photo save cheyyaku', 'photo save cheyyoddu', 'photo delete cheyyi'])('%s', async (u) => {
    const r = await hear(u)
    expect(r.text).toMatch(/ఫోన్‌లో సేవ్ కాలేదు|not saved on this phone/)
    expect(r.actions).toEqual([])
  })
  it('her question was open: it is still understood as a wish', async () => {
    const history = turns(['user', 'my arm hurts'], ['sara', 'How long has this been going on?'])
    expect((await hear("don't save this photo", { history })).text).toMatch(/not saved on this phone/)
  })
  it('"did you save my photo" is only a question', async () => {
    const r = await hear('did you save my photo')
    expect(r.text).toMatch(/not saved on this phone/)
    const saved = await hear('is the photo saved', { state: withRecord(rec()), history: [] })
    expect(saved.text).toMatch(/Blood test is saved on this phone/)
    expect(saved.actions).toEqual([])
  })
  it('a report that was just saved: its photo is deleted, the reading stays', async () => {
    const r = await hear("don't save this photo", { state: withRecord(rec()), history: [] })
    expect(r.actions).toEqual([{ type: 'photo.forget', recordId: 'r1' }])
    expect(r.text).toMatch(/deleted the photo.*Blood test.*What I read from it stays/)
    expect((await hear('can I delete the photo', { state: withRecord(rec()), history: [] })).actions).toEqual([]) // a question is no order
    expect((await hear("don't save this photo", { state: withRecord(rec({ summary: undefined, items: undefined })), history: [] })).text).toMatch(/Nothing of it is left/)
  })
  const DELETES = ["don't save this photo", 'delete the photo', 'Sara, please delete this photo', 'can you delete the photo', 'delete the photo from my phone', 'ఈ ఫోటో డిలీట్ చేయి', 'సారా ఆ ఫోటోను తొలగించు', 'ఫోటో తీసేయండి', 'ఫోటో సేవ్ చేయకు', 'photo delete cheyyi', 'photo delete cheyandi']
  it.each(DELETES)('deletes: %s', async (u) => expect((await hear(u, { state: withRecord(rec()), history: [] })).actions).toEqual([{ type: 'photo.forget', recordId: 'r1' }]))
  it.each(['ఫోటో డిలీట్ చేయకండి', 'ఆ ఫోటో తొలగించకండి', 'ఫోటో తీసేయకు', 'photo delete cheyyaku', "I don't want to delete the photo", "don't delete the photo", 'do not delete this photo', 'ఫోటో డిలీట్ చేయొచ్చా', 'ఫోటో డిలీట్ చేస్తే ఏమవుతుంది', 'what happens if I delete the photo', 'did you delete the photo', "what happens if I don't save the photo", "why don't you save the photo", 'should I delete the photo', 'ఫోటో సేవ్ చేయకపోతే ఏమవుతుంది', 'ఫోటో సేవ్ చేయకుండా ఉండకు', 'photo delete cheyoddu', 'never delete my photos', 'delete the photo tomorrow if my doctor has seen it'])('deletes nothing: %s', async (u) => {
    const r = await hear(u, { state: withRecord(rec()), history: [] })
    expect(r.actions).toEqual([])
    expect(r.text).not.toMatch(/have deleted|తొలగించాను/)
  })
  it.each(['ఈ ఫోటోలో ఉన్న మచ్చలు తొలగించడం ఎలా', 'how to remove spots in the photo', 'remove the spots in this photo', 'I do not keep well see the photo'])('a question about the skin, not about the photo: %s', async (u) => expect((await hear(u)).text).not.toMatch(/on this phone|ఫోన్‌లో సేవ్/))
  it('a photo that is saved already and is being read now: she does not say it is not saved', async () => {
    setDraftReport({ title: 'Blood test', kind: 'blood_test', summary: 'x', items: [], questions: [] }, new Blob(['x']), 'r1')
    const state = withRecord(rec({ summary: undefined, items: undefined, at: NOW.getTime() - 86_400_000 }))
    const asked = await hear('did you save my photo', { state, history: [] })
    expect(asked.text).toMatch(/Blood test is saved on this phone/)
    const wish = await hear("don't save this photo", { state, history: [] })
    expect(wish.actions).toEqual([{ type: 'photo.forget' }])
    expect(wish.text).toMatch(/deleted the photo/)
  })
  it('an old report is not touched by it', async () => {
    const r = await hear('delete the photo', { state: withRecord(rec({ at: NOW.getTime() - 86_400_000 })), history: [] })
    expect(r.actions).toEqual([])
    expect(r.text).toMatch(/Records/)
  })
  it('the photo she was shown after the report counts', async () => {
    expect((await hear("don't save this photo", { state: withRecord(rec({ at: NOW.getTime() - 600_000 })) })).actions).toEqual([])
  })
  it('a reading that waits for Save: it will be saved without the photo', async () => {
    setDraftReport({ title: 'Scan', kind: 'scan', summary: 'A scan.', items: [], questions: [] }, new Blob(['x']))
    const r = await hear("don't save this photo", { history: [] })
    expect(r.actions).toEqual([{ type: 'photo.forget' }])
    expect(r.text).toMatch(/will not be saved/)
    expect(getDraftReport()?.photo).toBeDefined() // the app does it, not the brain
  })
  it.each(['I keep getting a rash, see the photo', 'I have a rash on my arm', 'save this report', 'take a photo of my tablet', 'do I have to take a picture of it, or does it go away', 'ఫోటో తీయండి', "don't forget this photo"])('nothing of this: %s', async (u) => expect((await hear(u)).text).not.toMatch(/on this phone|ఫోన్‌లో సేవ్/))
  it('"don’t save it" right after the photo means the photo', async () => {
    expect((await hear("don't save it", { history: turns(['user', '(showed a photo)'], ['sara', 'I can see red skin.']) })).text).toMatch(/not saved on this phone/)
    expect((await hear("don't save it", { history: turns(['user', 'my appointment is tomorrow']) })).text).not.toMatch(/photo/)
  })
})
