// Writing down the doctor's words with one open microphone: no line may be lost, and it must close before Sara speaks or an emergency starts.
import { beforeAll, beforeEach, expect, it, vi } from 'vitest'
import type { Action, BrainReply } from '../core/types'

// A slow answer, as from Claude over a bad line: a sentence with "slowly" waits until the test lets it through.
let letThrough = () => {}
let slowReply: Partial<BrainReply> = {}
vi.mock('../brain', async (load) => {
  const real = await load<typeof import('../brain')>()
  return { ...real, respond: async (i: Parameters<typeof real.respond>[0]) => {
    if (!i.utterance.includes('slowly')) return real.respond(i)
    await new Promise<void>((r) => { letThrough = r })
    return { text: 'A late answer.', lang: 'en', actions: [], source: 'ai', listenAgain: false, ...slowReply }
  } }
})

const mem = new Map<string, string>()
const g = globalThis as Record<string, unknown>
g.localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, v) }, removeItem: (k: string) => { mem.delete(k) } }
g.window = globalThis
g.document = { addEventListener: () => {}, visibilityState: 'visible' }
const calls: string[] = []
const voices: string[] = [] // the language she spoke in
const screen: boolean[] = [] // keepScreenOn, as the phone got it
g.SaraNative = new Proxy({}, {
  get: (_, name: string) => (...a: unknown[]) => {
    if (name === 'startListening') calls.push(a[1] ? 'mic nonstop' : 'mic')
    if (name === 'startWaiting') calls.push('wait')
    if (name === 'startTalking') calls.push('talk')
    if (name === 'stopListening') calls.push('mic off')
    if (name === 'hearBoth') calls.push('both')
    if (name === 'keepScreenOn') screen.push(a[0] as boolean)
    if (name === 'speak') { voices.push(a[1] as string); calls.push('speak'); setTimeout(() => event({ type: 'tts', state: 'done', id: a[2] }), 5) }
    if (name === 'permissions') return '{"mic":true,"location":true,"notifications":true}'
    if (name === 'canListen') return true
    return name === 'drainEvents' ? '[]' : ''
  },
})
const event = (e: unknown) => (g.saraNativeEvent as (e: unknown) => void)(e)
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const until = async (ok: () => boolean) => { for (let i = 0; i < 400 && !ok(); i++) await wait(10) } // a busy laptop is slow
const listensAgain = () => until(() => calls.at(-1) === 'talk')
const mic = (state: string, text = '') => event({ type: 'stt', state, text, silent: true })

let C: typeof import('./conversation')
const done: Action[] = []
beforeAll(async () => { C = await import('./conversation') })
beforeEach(async () => {
  C.setUiHandlers({ onAction: (a) => { done.push(a) }, onWake: () => {}, canWait: () => false })
  await C.handleUtterance('the doctor is giving advice, remember it', true)
  await wait(20)
  mic('ready')
  calls.length = 0; done.length = 0
})

it('keeps every line while the microphone stays open, then closes it and shows the plan', async () => {
  for (const x of ['take less salt', 'walk every day', 'if you get chest pain come to the hospital']) { mic('segment', x); await wait(1) }
  expect(calls).toEqual([]) // never closed, never opened again, not a word over the doctor
  mic('segment', "that's all")
  await wait(30)
  expect(calls.slice(0, 2)).toEqual(['mic off', 'speak'])
  const plan = done.find((a) => a.type === 'plan.propose')
  expect(plan?.type === 'plan.propose' && plan.plan.notes).toBe('take less salt\nwalk every day\nif you get chest pain come to the hospital')
})

it('a phone without the nonstop way: the microphone opens again after each line', async () => {
  mic('final', 'take less salt'); await wait(1)
  expect(calls).toEqual(['mic nonstop'])
  await C.handleUtterance('throw it away', true)
})

it('a reminder that rings while she listens: the microphone closes until it has been read, then opens again', async () => {
  await C.handleUtterance('throw it away', true)
  C.listen(); mic('ready'); calls.length = 0
  event({ type: 'reminder', id: 'own:1', kind: 'reminder', aloud: true })
  mic('error'); await wait(5)
  C.listen() // a tap, or her turn to listen again, meanwhile
  expect(calls).toEqual(['mic off'])
  event({ type: 'reminderSpoken' })
  expect(calls).toEqual(['mic off', 'talk'])
  // She was working out an answer: it comes after the reminder.
  calls.length = 0
  event({ type: 'reminder', id: 'own:2', kind: 'reminder', aloud: true })
  mic('final', 'what is my next medicine'); await wait(20)
  expect(calls).toEqual(['mic off'])
  event({ type: 'reminderSpoken' }); await wait(1)
  expect(calls).toEqual(['mic off', 'speak'])
  await wait(20); C.stop()
})

it('a real emergency in the middle closes the microphone and starts the flow at once', async () => {
  mic('segment', 'take less salt'); await wait(1)
  mic('segment', 'help me I have chest pain now'); await wait(10)
  expect(calls[0]).toBe('mic off')
  expect(done.map((a) => a.type)).toEqual(['emergency.start'])
})

it('a typed question is answered without a sound, and the microphone stays closed', async () => {
  await C.handleUtterance('throw it away', true); await wait(20); calls.length = 0
  await C.handleUtterance('what time is it', false, true); await wait(30)
  expect(calls.filter((c) => c === 'speak' || c.startsWith('mic n') || c === 'talk')).toEqual([])
  await C.handleUtterance('what time is it', true); await wait(30)
  expect(calls).toContain('speak')
})

it('a language the phone cannot hear offline: while waiting for her name she does not try again at once', async () => {
  await C.handleUtterance('throw it away', true); await wait(20)
  C.setUiHandlers({ onAction: () => {}, onWake: () => {}, canWait: () => true })
  C.stop(); await wait(500)
  expect(calls.at(-1)).toBe('wait') // she waits for "Hey Sara"
  mic('ready'); calls.length = 0
  event({ type: 'stt', state: 'error', error: 'silence' }); await wait(400)
  expect(calls).toEqual(['wait'])
  calls.length = 0
  event({ type: 'stt', state: 'error', error: 'language_unavailable' }); await wait(700)
  expect(calls).toEqual([])
})

// Opening the microphone again for every silence made a sound each time (Balu, 11 Dec): one session has to last.
it('waits for her name in one session: other talk is dropped, her name wakes her', async () => {
  await C.handleUtterance('throw it away', true); await wait(20)
  let woken = 0
  C.setUiHandlers({ onAction: () => {}, onWake: () => { woken++ }, canWait: () => true })
  const start = async () => { C.stop(); await until(() => calls.at(-1) === 'wait'); expect(calls.at(-1)).toBe('wait'); mic('ready'); calls.length = 0; woken = 0 }
  const lines = async () => (await import('../core/store')).getState().chat.length

  await start()
  const before = await lines()
  for (const x of ['let us go to the market', '', 'I have a headache']) { mic('partial', x); mic('segment', x); await wait(350) }
  expect([calls, woken, await lines()]).toEqual([[], 0, before])

  mic('partial', 'hey Sara'); mic('partial', 'hey Sara what time'); mic('segment', 'hey Sara what time is it'); await until(() => calls.includes('speak')); await wait(30)
  expect(woken).toBe(1)
  expect(calls).toEqual(['both', 'mic off', 'speak', 'talk']) // she listens on after the answer
  expect(await lines()).toBe(before + 2) // one question, one answer

  await start()
  mic('partial', 'Sara'); mic('segment', ''); await wait(5) // only her name: the same session goes on, now for the question
  expect([calls, woken]).toEqual([['both'], 1])
  mic('segment', 'what time is it'); await until(() => calls.includes('speak'))
  expect(calls).toEqual(['both', 'mic off', 'speak'])
  C.stop()
})

// Balu, 11 Dec: "sara i need press mic again again i want to contiously speak."
const store = () => import('../core/store')
const talk = async (handsFree = false) => {
  await C.handleUtterance('throw it away', true); await wait(20)
  const { setState } = await store()
  setState((s) => ({ ...s, settings: { ...s.settings, handsFree } }))
  slowReply = {}
  C.stop(); C.listen(); mic('ready'); calls.length = 0; done.length = 0; voices.length = 0
}

it('one tap, many questions: she listens again after every answer, also with Hands-free off, and closes the microphone while she speaks', async () => {
  await talk()
  for (let i = 0; i < 3; i++) {
    mic('partial', 'what time'); mic('segment', 'what time is it'); await until(() => calls.filter((x) => x === 'talk').length > i); mic('ready')
  }
  expect(calls).toEqual(['mic off', 'speak', 'talk', 'mic off', 'speak', 'talk', 'mic off', 'speak', 'talk'])
  calls.length = 0
  mic('segment', 'bye'); await until(() => calls.includes('speak')); await wait(30)
  expect(calls).toEqual(['mic off', 'speak']) // "bye" ends it
  mic('segment', 'what time is it'); await wait(10) // a last word of the closed session
  expect(calls).toEqual(['mic off', 'speak'])
})

it('a long pause to think does not end the talk, two and a half minutes of silence do, without a word', async () => {
  await talk()
  vi.useFakeTimers()
  try {
    vi.advanceTimersByTime(100_000)
    mic('segment', ''); event({ type: 'stt', state: 'error', error: 'silence' }) // the session ended by itself: the next one, no sound
    vi.advanceTimersByTime(300)
    expect(calls).toEqual(['talk'])
    mic('ready'); calls.length = 0
    event({ type: 'stt', state: 'error', error: 'network' }); vi.advanceTimersByTime(300) // a stumble: once more
    expect(calls).toEqual(['talk'])
    mic('ready'); calls.length = 0
    vi.advanceTimersByTime(40_000); mic('partial', 'well'); mic('segment', '') // somebody is there: the silence starts again
    vi.advanceTimersByTime(149_000)
    expect(calls).toEqual([])
    vi.advanceTimersByTime(2000)
    expect(calls).toEqual(['mic off'])
  } finally { vi.useRealTimers() }
})

it('on a phone that cannot listen without its sounds, silence ends the talk as before', async () => {
  await talk()
  event({ type: 'stt', state: 'ready' })
  event({ type: 'stt', state: 'error', error: 'silence' }); await wait(300)
  expect(calls).toEqual([])
})

it('a new sentence while she thinks: the late answer is not spoken and does nothing', async () => {
  await talk()
  slowReply = { actions: [{ type: 'navigate', to: 'meds' }] }
  mic('segment', 'answer this slowly'); await wait(5)
  expect(calls).toEqual([]) // the microphone stays open while she thinks
  const late = letThrough
  mic('segment', 'what time is it'); await listensAgain()
  expect(calls).toEqual(['mic off', 'speak', 'talk'])
  late(); await wait(20)
  expect([calls, done]).toEqual([['mic off', 'speak', 'talk'], []])
  expect((await store()).getState().chat.some((x) => x.text === 'A late answer.')).toBe(false)
})

it('she does not start to speak in the middle of his sentence', async () => {
  await talk()
  mic('segment', 'answer this slowly'); await wait(5)
  mic('partial', 'and'); letThrough(); await wait(250)
  expect(calls).toEqual([])
  mic('segment', ''); await listensAgain() // it was nothing after all
  expect(calls).toEqual(['mic off', 'speak', 'talk'])
})

it('Stop while she thinks: the late answer stays silent. An emergency the AI saw in it still starts', async () => {
  await talk()
  mic('segment', 'answer this slowly'); await wait(5)
  C.stop(); calls.length = 0; letThrough(); await wait(20)
  expect([calls, done]).toEqual([[], []])
  await talk()
  slowReply = { actions: [{ type: 'navigate', to: 'meds' }, { type: 'emergency.start', reason: 'x' }] }
  mic('segment', 'answer this slowly'); await wait(5)
  const late = letThrough
  mic('segment', 'what time is it'); await wait(20); late(); await wait(20)
  expect(done.map((a) => a.type)).toEqual(['emergency.start'])
})

it('an emergency in the middle of a talk closes the microphone and the talk is over', async () => {
  await talk()
  mic('segment', 'help me I have chest pain now'); await wait(30)
  expect(calls[0]).toBe('mic off')
  expect(calls).not.toContain('talk')
  expect(done.map((a) => a.type)).toEqual(['emergency.start'])
})

it('a reminder that rings while she thinks in a talk: the microphone closes, the answer comes after it, then she listens on', async () => {
  await talk()
  mic('segment', 'answer this slowly'); await wait(5)
  event({ type: 'reminder', id: 'own:3', kind: 'reminder', aloud: true }); event({ type: 'stt', state: 'error', error: 'interrupted' })
  letThrough(); await wait(10)
  expect(calls).toEqual(['mic off'])
  event({ type: 'reminderSpoken' }); await listensAgain()
  expect(calls).toEqual(['mic off', 'speak', 'talk'])
})

it('she has opened another app: no microphone behind it', async () => {
  await talk()
  mic('segment', 'what time is it'); await wait(1)
  ;(g.document as { visibilityState: string }).visibilityState = 'hidden'
  await wait(20)
  expect(calls).toEqual(['mic off', 'speak'])
  ;(g.document as { visibilityState: string }).visibilityState = 'visible'
  C.stop()
})

// Balu, 11 Dec: "when i speaking English suddenly i speak Telugu sara didn't understand. again i need to … change settings so fix it"
let n = 0
/** One sentence as the two recognizers of the phone write it. */
const hears = async (en: string, te: string) => {
  const spoken = voices.length
  event({ type: 'stt', state: 'partial', lang: 'te', text: te, n: ++n })
  event({ type: 'stt', state: 'segment', lang: 'en', text: en, others: [en] })
  await until(() => voices.length > spoken && calls.at(-1) === 'talk'); mic('ready')
}
// Heard on the A36 (12 Dec): Telugu had the last seconds before her name was found, and wrote her name as "కీసర" or "రారా".
it('"Hey Sara" and a Telugu question in one breath: her name as Telugu writes it is not part of the question', async () => {
  await talk(true)
  C.setUiHandlers({ onAction: () => {}, onWake: () => {}, canWait: () => true })
  const said = async () => (await import('../core/store')).getState().chat.filter((x) => x.role === 'user').at(-1)?.text
  for (const name of ['కీసర', 'హే సారా', 'రారా']) {
    C.stop(); await until(() => calls.at(-1) === 'wait'); mic('ready')
    mic('partial', 'Sara')
    event({ type: 'stt', state: 'segment', lang: 'en', text: 'Sara', others: [] })
    event({ type: 'stt', state: 'partial', lang: 'te', text: `${name} నాకు తలనొప్పిగా ఉంది`, n: ++n, done: true })
    await until(() => calls.includes('speak')); await wait(20)
    expect(await said()).toBe('నాకు తలనొప్పిగా ఉంది')
  }
  await listensAgain(); mic('ready') // the next sentence keeps all its words
  event({ type: 'stt', state: 'segment', lang: 'en', text: 'sare', others: [] })
  event({ type: 'stt', state: 'partial', lang: 'te', text: 'సరే ధన్యవాదాలు', n: ++n, done: true })
  await until(() => calls.filter((x) => x === 'speak').length > 3); await wait(20)
  expect(await said()).toBe('సరే ధన్యవాదాలు')
  C.stop()
})

it('English, then Telugu, then English: she answers in the language he has just used, without Settings', async () => {
  await talk()
  await hears('what time is it now', 'వాట్ టైం ఇస్ ఇట్ నౌ')
  await hears('time', 'ఇప్పుడు టైం ఎంత')
  await hears('my stomach is paining', 'మై స్టమక్ ఇస్ పెయినింగ్')
  expect(voices).toEqual(['en', 'te', 'en'])
  expect((await store()).getState().chat.slice(-6).map((x) => x.lang)).toEqual(['en', 'en', 'te', 'te', 'en', 'en'])
  C.leave()
})
it('a talk forgets its language when it ends: the next talk starts afresh', async () => {
  await talk()
  await hears('speak in Telugu', 'స్పీక్ ఇన్ తెలుగు')
  await talk() // Stop, silence or "bye" ended it
  await hears('yes', 'ఎస్')
  expect(voices).toEqual(['en'])
  C.leave()
})
// Talk becomes the first page (new look, 12 Dec): the page shows what the microphone does from one value, and keeps no rules of its own.
it('one honest value for the microphone: open, closed while she speaks, muted, no permission, no speech service', async () => {
  const state = () => C.micState(C.getConversation())
  await talk(); mic('ready')
  expect(state()).toBe('open')
  event({ type: 'stt', state: 'muted', muted: true }); expect(state()).toBe('muted')
  event({ type: 'stt', state: 'muted', muted: false }); expect(state()).toBe('open')
  event({ type: 'stt', state: 'level', level: 0.8 }); expect(C.level.current).toBe(0.8)
  mic('segment', 'what time is it'); await until(() => calls.includes('speak'))
  expect([state(), C.level.current]).toEqual(['closed', 0]) // the light does not move to an old sound
  C.stop()
  mic('error'); event({ type: 'stt', state: 'error', error: 'no_permission' }); expect(state()).toBe('closed') // nothing was asked: the old talk ended
  C.listen(); event({ type: 'stt', state: 'error', error: 'no_permission' }); expect(state()).toBe('no_permission')
  C.listen(); event({ type: 'stt', state: 'error', error: 'unavailable' }); expect(state()).toBe('no_service')
  C.stop()
})
it('the screen stays on for a whole talk; an emergency or Night Guide that holds it too keeps it on', async () => {
  const native = await import('../native/bridge')
  screen.length = 0
  await talk(); expect(screen.at(-1)).toBe(true)
  native.keepScreenOn(true) // an emergency starts
  C.stop(); expect(screen.at(-1)).toBe(true)
  native.keepScreenOn(false); expect(screen.at(-1)).toBe(false)
})
it('"speak in Telugu": she answers in Telugu from then on, also to English, until he speaks Telugu himself', async () => {
  await talk()
  await hears('speak in Telugu', 'స్పీక్ ఇన్ తెలుగు')
  await hears('what time is it now', 'వాట్ టైం ఇస్ ఇట్ నౌ')
  await hears('time', 'ఇప్పుడు టైం ఎంత')
  await hears('what time is it now', 'వాట్ టైం ఇస్ ఇట్ నౌ')
  expect(voices).toEqual(['te', 'te', 'te', 'en'])
  expect(done).toEqual([]) // Settings stay closed
  C.leave()
})
it.each([['na Kuchh Chhati lo napika undi chamat', 'నాకు చాతిలో నొప్పిగా ఉంది చెమటలు పడుతున్నాయి'], ['', 'నాకు ఊపిరి ఆడటం లేదు'], ['I cannot breathe', 'హాయ్ కెన్ యూట్రీ'], ['please help me', 'ప్లీజ్ హెల్ప్ మీ']])('an emergency in either language, with the app in either language: %s', async (en, te) => {
  const { setState } = await store()
  for (const language of ['en', 'te'] as const) {
    await talk()
    setState((s) => ({ ...s, profile: { ...s.profile, language } }))
    event({ type: 'stt', state: 'partial', lang: 'te', text: te, n: ++n }); event({ type: 'stt', state: 'segment', lang: 'en', text: en, others: [en] })
    await until(() => done.length > 0)
    expect(done.map((a) => a.type)).toEqual(['emergency.start'])
  }
  setState((s) => ({ ...s, profile: { ...s.profile, language: 'en' } })); C.leave()
})
it('an emergency that was only the second guess of the recognizer counts', async () => {
  await talk()
  event({ type: 'stt', state: 'segment', lang: 'en', text: 'my father failed and he is not breaking up', others: ['my father failed and he is not breaking up', 'my father failed and he is not waking up'] })
  await until(() => done.length > 0)
  expect(done.map((a) => a.type)).toEqual(['emergency.start'])
  C.leave()
})
