// Showing Sara a photo while talking, through the real showPhoto() with a pretend phone, a pretend picture and a pretend AI service.
// From the two test reports of 11 Dec 2026: what was said before was lost, a refused key was called a bad photo, a snakebite waited.
import { beforeAll, beforeEach, expect, it, vi } from 'vitest'
import type { AppState } from '../core/types'

// What the screen shows, without drawing it: the hook gives its value straight away.
vi.mock('react', async (real) => ({ ...(await real<object>()), useSyncExternalStore: (_: unknown, get: () => unknown) => get() }))

const mem = new Map<string, string>()
const g = globalThis as Record<string, unknown>
g.localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, v) }, removeItem: (k: string) => { mem.delete(k) } }
g.window = globalThis
g.document = {
  addEventListener: () => {}, visibilityState: 'visible',
  createElement: () => ({ getContext: () => ({ drawImage: () => {} }), toBlob: (f: (b: Blob) => void) => f(new Blob(['jpeg'])) }),
}
let online = true
let picture = true // false: the phone cannot open the file
Object.defineProperty(globalThis, 'navigator', { value: { get onLine() { return online } }, configurable: true })
g.createImageBitmap = async () => { if (!picture) throw new Error('decode'); return { width: 10, height: 10, close: () => {} } }
g.FileReader = class { result = ''; onload = () => {}; readAsDataURL() { this.result = 'data:image/jpeg;base64,QUJD'; this.onload() } }
let key = 'sk-ant-FAKE-test-key'
const spoken: string[] = []
g.SaraNative = new Proxy({}, {
  get: (_, name: string) => (...a: unknown[]) => {
    if (name === 'speak') { spoken.push(String(a[0])); setTimeout(() => (g.saraNativeEvent as (e: unknown) => void)({ type: 'tts', state: 'done', id: a[2] }), 1) }
    if (name === 'getAiKey') return key
    if (name === 'permissions') return '{"mic":true,"location":true,"notifications":true}'
    if (name === 'canListen') return true
    return name === 'drainEvents' ? '[]' : ''
  },
})

let C: typeof import('./conversation')
let S: typeof import('../core/store')
let T: typeof import('../brain/claude')
let sent: string[] = [] // what went to the AI service, as text (without the picture)
/** The pretend service: an answer, or a refusal with this status. `wait`: it answers when told. */
function service(r: { say: string } | { status: number; body?: string } | Error, wait?: Promise<void>) {
  T.transport.fetch = async (_, init) => {
    const body = JSON.parse(String(init!.body)) as { system: unknown; messages: { content: unknown }[] }
    sent.push(`${JSON.stringify(body.system)} ${JSON.stringify(body.messages)}`)
    await wait
    if (r instanceof Error) throw r
    const headers = { 'content-type': 'application/json', 'retry-after-ms': '1' }
    if ('status' in r) return new Response(r.body ?? '{}', { status: r.status, headers })
    return new Response(JSON.stringify({ id: 'm', type: 'message', role: 'assistant', model: T.CLAUDE_MODEL, stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: 'text', text: r.say }] }), { status: 200, headers })
  }
}
const ANSWER = 'I can see red, dry skin on the arm. This is most often a reaction to something that touched it. Does it itch?'
const file = new Blob(['x']) as File
/** The talk before the photo: [who, words, minutes ago]. */
const before = (...lines: ['user' | 'sara', string, number?][]) => S.setState((s: AppState) => ({ ...s, chat: lines.map(([role, text, ago], i) => ({ id: `t${i}`, at: Date.now() - (ago ?? 1) * 60_000 + i, role, text, lang: 'en' as const })) }))
const last = () => S.getState().chat.at(-1)!.text
const language = (l: 'en' | 'te') => S.setState((s) => ({ ...s, profile: { ...s.profile, age: 68, sex: 'female', conditions: ['Diabetes'], language: l } }))

beforeAll(async () => { C = await import('./conversation'); S = await import('../core/store'); T = await import('../brain/claude') })
beforeEach(() => { C.stop(); online = true; picture = true; key = 'sk-ant-FAKE-test-key'; sent = []; spoken.length = 0; language('en'); before(); service({ say: ANSWER }) })

// ---------------------------------------------------------------- 3. what was said before
it('"the rash on my arm started after a new soap", Sara answers, then the photo: the soap and the arm go with it', async () => {
  before(['user', 'The rash on my arm started after I used a new soap'], ['sara', 'This is most often a reaction to the soap. Does it itch?'], ['user', 'yes, since two days'], ['sara', 'I see. You can show me a photo.'])
  await C.showPhoto(file)
  expect(sent[0]).toContain('The rash on my arm started after I used a new soap')
  expect(sent[0]).toContain('since two days')
  expect(sent[0]).not.toContain('has said nothing')
  expect(last()).toBe(ANSWER)
  expect(spoken).toEqual([ANSWER])
})
it('a short answer keeps the question it belongs to', async () => {
  before(['user', 'my leg is swollen'], ['sara', 'That can have many causes. Is it on the left or the right?'], ['user', 'left'], ['sara', 'Left, I see.'])
  await C.showPhoto(file)
  expect(sent[0]).toMatch(/Is it on the left or the right\?.{0,12}left/)
})
it('not what was said long ago, and not another person’s trouble', async () => {
  before(['user', 'my tooth hurts', 40], ['sara', 'Okay.', 39], ['user', 'my son has fever', 3], ['sara', 'How old is he?', 3], ['user', 'I have a rash on my arm since yesterday', 1], ['sara', 'Show me.', 1])
  await C.showPhoto(file)
  expect(sent[0]).toContain('rash on my arm since yesterday')
  expect(sent[0]).not.toMatch(/tooth|my son has fever/)
})
it('a photo of the son is not judged by his grandmother’s age and illness', async () => {
  before(['user', 'my son has a red rash on his arm'], ['sara', 'Show me.'])
  await C.showPhoto(file)
  expect(sent[0]).toContain('my son has a red rash on his arm')
  expect(sent[0]).not.toMatch(/68 years|Diabetes/)
})
it('nothing said: she says so, and knows the person', async () => {
  await C.showPhoto(file)
  expect(sent[0]).toContain('has said nothing yet')
  expect(sent[0]).toContain('68 years')
})
it('the talk goes on: the next question reaches the AI with what she saw', async () => {
  before(['user', 'The rash on my arm started after I used a new soap'], ['sara', 'Show me.'])
  await C.showPhoto(file)
  service({ say: 'Wash it with water only for a few days.' })
  await C.handleUtterance('yes it itches, and it burns a little when I wash it', true)
  expect(sent[1]).toContain(ANSWER)
  expect(sent[1]).toContain('new soap')
  expect(sent[1]).toContain('(showed a photo)')
})

// ---------------------------------------------------------------- 4. the true reason
const BLAMES_PHOTO = /good light|close up|clearer|వెలుతురు|దగ్గరగా|స్పష్టమైన/
it.each<[string, () => void, RegExp, RegExp]>([
  ['wrong key', () => service({ status: 401 }), /key/i, /కీ/],
  ['no credit', () => service({ status: 400, body: JSON.stringify({ type: 'error', error: { type: 'invalid_request_error', message: 'Your credit balance is too low to access the Anthropic API.' } }) }), /credit/i, /క్రెడిట్/],
  ['limit', () => service({ status: 429 }), /minute/i, /నిమిష/],
  ['service down', () => service({ status: 529 }), /service/i, /సర్వీస్/],
  ['connection lost', () => service(new TypeError('fetch failed')), /connection|internet/i, /ఇంటర్నెట్/],
  ['no internet', () => { online = false }, /internet/i, /ఇంటర్నెట్/],
  ['no key', () => { key = '' }, /key/i, /కీ/],
  ['AI switched off', () => S.setState((s) => ({ ...s, settings: { ...s.settings, aiEnabled: false } })), /Settings/, /సెట్టింగ్స్/],
])('%s: she says what it was, and that the photo was not looked at', async (_, trouble, en, te) => {
  try {
    trouble()
    await C.showPhoto(file)
    expect(last()).toMatch(en)
    expect(last()).toMatch(/not looked at/)
    expect(last()).not.toMatch(BLAMES_PHOTO)
    language('te')
    await C.showPhoto(file)
    expect(last()).toMatch(te)
    expect(last()).toMatch(/ఫోటో చూడలేదు/)
    expect(last()).not.toMatch(BLAMES_PHOTO)
  } finally { S.setState((s) => ({ ...s, settings: { ...s.settings, aiEnabled: true } })) }
})
it('a file that is no picture: then it is the file, and nothing is sent', async () => {
  picture = false
  await C.showPhoto(file)
  expect(last()).toMatch(/could not open/)
  expect(last()).not.toMatch(/key|internet|service/i)
  expect(sent).toEqual([])
})
it('a photo nobody looked at: the 112 line stands with it', async () => {
  online = false
  await C.showPhoto(file)
  expect(last()).toMatch(/112/)
})

// ---------------------------------------------------------------- 5. danger comes before the photo
it.each<[string, 'en' | 'te', string]>([['a snake bit me', 'en', 'online'], ['a snake bit me', 'en', 'offline'], ['నన్ను పాము కరిచింది', 'te', 'online'], ['నన్ను పాము కరిచింది', 'te', 'offline'], ['my son was bitten by a snake', 'en', 'refused']])('%s (%s, %s): urgent help first', async (u, lang, net) => {
  language(lang)
  online = net !== 'offline'
  if (net === 'refused') service({ status: 401 })
  before(['user', u], ['sara', 'Okay.'])
  await C.showPhoto(file)
  expect(spoken[0]).toMatch(/^[^.]*(urgent|అత్యవసర)[^.]*\.[^.]*112/) // the number in the first two sentences
  expect(spoken[0]).toMatch(/hospital|ఆసుపత్రి/)
  expect(spoken[0]).toMatch(/Keep still|కదలకుండా/)
  if (net === 'online') expect(sent[0]).toMatch(/stays an emergency/)
})
it('the urgent words do not wait for the AI', async () => {
  let go = () => {}
  service({ say: 'I see two small marks. Please go to the hospital now.' }, new Promise((r) => { go = r }))
  before(['user', 'a snake bit me'], ['sara', 'Okay.'])
  const done = C.showPhoto(file)
  await new Promise((r) => setTimeout(r, 30))
  expect(spoken).toHaveLength(1)
  expect(spoken[0]).toMatch(/112/)
  go(); await done
  expect(spoken).toHaveLength(2)
})
it.each([[false], [true]])('while the photo is being looked at the 112 words can be read, not only "Thinking" (typed: %s)', async (quietly) => {
  const shows = C.useConversation
  let go = () => {}
  service({ say: 'I see two small marks.' }, new Promise((r) => { go = r }))
  before(['user', 'a snake bit me'])
  const done = C.showPhoto(file, quietly)
  await new Promise((r) => setTimeout(r, 30)) // the words are spoken, the service still works
  expect(shows()).toMatchObject({ mode: 'idle', reply: expect.stringMatching(/^This is urgent.*112/) }) // Talk draws an answer only when nothing is going on
  go(); await done
  expect(spoken).toHaveLength(quietly ? 0 : 2)
})
it('Stop during the urgent words: the answer is not spoken later', async () => {
  let go = () => {}
  service({ say: 'I see two small marks.' }, new Promise((r) => { go = r }))
  before(['user', 'a snake bit me'])
  const done = C.showPhoto(file)
  C.stop()
  go(); await done
  expect(spoken).toHaveLength(1)
  expect(last()).toBe('I see two small marks.')
})
it.each([[false, 'an answer'], [true, 'an answer'], [false, 'a refusal'], [true, 'a refusal']])('the urgent words stay on the screen beside what follows (typed: %s, %s)', async (quietly, what) => {
  const shows = C.useConversation
  before(['user', 'a snake bit me'])
  service(what === 'an answer' ? { say: 'I see two small marks. Please go now.' } : { status: 401 })
  await C.showPhoto(file, quietly)
  expect(shows().reply).toMatch(what === 'an answer' ? /^This is urgent.*112.*two small marks/ : /^This is urgent.*112.*not looked at/)
})
it('a snake that was none: no alarm', async () => {
  before(['user', 'a snake bit me'], ['sara', 'Okay.'], ['user', 'sorry, it was not a snake, it was a mosquito'], ['sara', 'Good.'])
  await C.showPhoto(file)
  expect(spoken).toEqual([ANSWER])
})
it('a late answer never speaks over a new question', async () => {
  let go = () => {}
  service({ say: ANSWER }, new Promise((r) => { go = r }))
  const photo = C.showPhoto(file)
  await new Promise((r) => setTimeout(r, 10))
  service({ say: 'It is ten.' })
  await C.handleUtterance('what time is it', true)
  go(); await photo
  expect(spoken.filter((x) => x === ANSWER)).toEqual([])
  expect(last()).toBe('It is ten.')
  expect(S.getState().chat.map((x) => x.text)).toEqual(['(showed a photo)', ANSWER, 'what time is it', 'It is ten.']) // in its own place: she still knows it
})
it('a question asked while she still says the urgent words: the photo’s answer keeps its own place before it', async () => {
  let go = () => {}
  before(['user', 'a snake bit me'])
  service({ say: 'I can see two small marks. Go now.' }, new Promise<void>((r) => { go = r }))
  const looks = T.transport.fetch
  service({ say: 'It is ten.' })
  const talks = T.transport.fetch
  T.transport.fetch = (url, init) => (String(init!.body).includes('"image"') ? looks : talks)(url, init)
  const showing = C.showPhoto(file)
  await C.handleUtterance('what time is it', true)
  go()
  await showing
  expect(S.getState().chat.map((x) => x.text).slice(-4)).toEqual([expect.stringMatching(/urgent/), 'I can see two small marks. Go now.', 'what time is it', 'It is ten.'])
  expect(spoken).not.toContain('I can see two small marks. Go now.')
})
it('a late answer after Stop stays silent, and can be read', async () => {
  let go = () => {}
  service({ say: ANSWER }, new Promise((r) => { go = r }))
  const photo = C.showPhoto(file)
  await new Promise((r) => setTimeout(r, 10))
  C.stop()
  go(); await photo
  expect(spoken).toEqual([])
  expect(last()).toBe(ANSWER)
})

// ---------------------------------------------------------------- 7. "don't save this photo"
it('"don’t save this photo": what is kept and what is not, without asking the AI', async () => {
  await C.showPhoto(file)
  sent = []
  await C.handleUtterance("Don't save this photo", true)
  expect(sent).toEqual([])
  expect(last()).toMatch(/not (saved|kept) on this phone/)
  expect(last()).toMatch(/Earlier/)
  expect(S.getState().records).toEqual([])
})

// ---------------------------------------------------------------- the photo beside the words
it('the photo can be shown beside the words until the next question, then it is gone', async () => {
  const made = vi.spyOn(URL, 'createObjectURL'), gone = vi.spyOn(URL, 'revokeObjectURL')
  await C.showPhoto(file, true)
  const first = C.useConversation().photo!
  expect(first).toMatch(/^blob:/)
  expect(C.useConversation().reply).toBe(ANSWER) // still there beside the answer
  await C.showPhoto(file, true) // another photo takes its place
  expect(C.useConversation().photo).toMatch(/^blob:/)
  expect(C.useConversation().photo).not.toBe(first)
  expect(gone).toHaveBeenCalledWith(first)
  await C.handleUtterance('how much water did I drink today', false, true)
  expect(C.useConversation().photo).toBe('')
  expect(gone).toHaveBeenCalledTimes(made.mock.calls.length) // nothing of it stays in memory
  expect(JSON.stringify(S.getState())).not.toContain('blob:') // and it is never written down
})
it('a photo that was not looked at is shown too', async () => {
  online = false
  await C.showPhoto(file, true)
  expect(C.useConversation().photo).toMatch(/^blob:/)
})

// ---------------------------------------------------------------- a paper is read out on the voice screen (Balu, 12 Dec: "fully voice")
const READING = { title: 'Prescription', kind: 'prescription', summary: 'A prescription from a neurologist.', lines: 1, missing: '', questions: [],
  spoken: 'This is a prescription for an 8-year-old boy, so it may not be yours. The paper says Valprol CR 300 mg, one in the morning and one at night.',
  items: [{ name: 'Tab. Valprol-CR', value: '300 mg, 1-1', range: '', note: 'seizure medicine', flag: 'unknown' }] }
/** The pretend service answers these, one after the other. */
function answers(...says: string[]) {
  T.transport.fetch = async (_, init) => {
    sent.push(String(init!.body))
    const say = says.shift() ?? ''
    return new Response(JSON.stringify({ id: 'm', type: 'message', role: 'assistant', model: T.CLAUDE_MODEL, stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: 'text', text: say }] }), { status: 200, headers: { 'content-type': 'application/json' } })
  }
}
const KEEP = 'Shall I keep what I read in your reports?'

it('a photo of a prescription is read out, with the medicines, and "yes" keeps what was read, never the photo', async () => {
  answers('PAPER', JSON.stringify(READING))
  const had = S.getState().records.length
  await C.showPhoto(file)
  expect(sent).toHaveLength(2)
  expect(spoken[0]).toContain('Valprol CR 300 mg')
  expect(spoken[0].endsWith(KEEP)).toBe(true)
  expect(S.getState().records).toHaveLength(had) // nothing kept before the answer
  await C.handleUtterance('yes')
  const recs = S.getState().records
  expect(recs).toHaveLength(had + 1)
  expect([recs.at(-1)!.title, recs.at(-1)!.imageKey]).toEqual(['Prescription', undefined])
  expect(recs.at(-1)).not.toHaveProperty('spoken')
  expect(last()).toBe('Saved in your reports: Prescription.')
})
it('"no" keeps nothing, and a later "yes" to something else keeps nothing either', async () => {
  answers('PAPER', JSON.stringify(READING))
  const had = S.getState().records.length
  await C.showPhoto(file)
  await C.handleUtterance('no')
  expect(last()).toBe("Okay, I haven't kept it.")
  await C.handleUtterance('yes')
  expect(S.getState().records).toHaveLength(had)
})
it('"read my report": she asks for the photo, and then reads it as a paper straight away, with one call to the AI', async () => {
  await C.handleUtterance('please read my report')
  expect(last()).toContain('tap the camera button')
  answers(JSON.stringify(READING))
  sent = []
  await C.showPhoto(file)
  expect(sent).toHaveLength(1)
  expect(spoken.at(-1)!.endsWith(KEEP)).toBe(true)
})
it('in Telugu the question is in Telugu', async () => {
  language('te')
  answers('PAPER', JSON.stringify({ ...READING, title: 'ప్రిస్క్రిప్షన్', summary: 'ఇది ప్రిస్క్రిప్షన్.', spoken: 'ఇది ఒక ప్రిస్క్రిప్షన్.' }))
  await C.showPhoto(file)
  expect(spoken[0]).toBe('ఇది ఒక ప్రిస్క్రిప్షన్. నేను చదివింది మీ రిపోర్టుల్లో ఉంచనా?')
  await C.handleUtterance('అవును')
  expect(last()).toBe('మీ రిపోర్టుల్లో ఉంచాను: ప్రిస్క్రిప్షన్.')
})
