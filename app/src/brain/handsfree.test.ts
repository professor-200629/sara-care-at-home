// Hands-free talk: greetings the recognizer mishears, goodbye that ends the conversation, and Sara's name as the wake word.
import { describe, expect, it } from 'vitest'
import { detectEmergency, respond } from './index'
import { ASK } from './rules'
import { demoState, input } from './test-fixtures'
import { afterWake } from './text'

const say = (u: string, state = demoState()) => respond(input(u, { state }))

describe("what's up", () => {
  it.each(["hey buddy what's up", 'Hey buddy WhatsApp', 'hey buddy, whats app?', "What's up Sara", 'how are you', 'Hey Sara, how are you doing?', 'ela unnavu', 'ఎలా ఉన్నారు'])('%s: Sara answers and asks back', async (u) => {
    const r = await say(u)
    expect(r.source).toBe('rules')
    expect(r.text).toContain(ASK.howFeel[r.lang === 'te' ? 1 : 0]) // romanized Telugu is answered in Telugu
    expect(r.listenAgain).toBe(true)
    expect(r.actions).toEqual([])
  })
  it.each(['hey buddy', 'hi dear', 'Hello Sara'])('%s is a greeting', async (u) => expect((await say(u)).text).toBe(`Hello Lakshmi! ${ASK.howFeel[0]}`))
  it('her name alone: she listens', async () => {
    const r = await say('Sara')
    expect(r.text).toBe("Yes, Lakshmi, I'm listening.")
    expect(r.listenAgain).toBe(true)
  })
  it.each(['how is my mother', 'open WhatsApp and message Ravi', 'మా అమ్మ ఎలా ఉన్నారు'])('%s is not small talk', async (u) => expect((await say(u)).text).not.toContain(ASK.howFeel[0]))
})

describe('goodbye', () => {
  it.each(['bye', 'Bye Sara', 'ok bye', 'goodbye', 'thank you, bye', "that's all", 'see you later', 'stop', 'good night Sara', 'బై', 'ఇక చాలు', 'ika chalu'])('%s ends the conversation', async (u) => {
    const r = await say(u)
    expect(r.end).toBe(true)
    expect(r.listenAgain).toBe(false)
    expect(r.actions).toEqual([])
    expect(r.text).toMatch(/Hey Sara|హే సారా/)
  })
  it('does not promise the wake word when hands-free is off', async () => {
    const s = demoState()
    s.settings.handsFree = false
    expect((await say('bye', s)).text).toBe("Bye for now, Lakshmi. I'm here whenever you need me.")
  })
  it.each(['thank you', 'I took my tablets', 'goodbye to my headache at last', 'stop my metformin'])('%s does not end it', async (u) => expect((await say(u)).end).toBeUndefined())
})

describe('Sara\'s name wakes her', () => {
  it.each([
    ['Hey Sara', ''],
    ['hey Sarah.', ''],
    ['Sara, what medicines do I take today?', 'what medicines do I take today?'],
    ['Hey Sara call my son', 'call my son'],
    ['help me Sara', 'help me'],
    ['హే సారా', ''],
    ['సారా, ఈరోజు నా మందులు ఏమిటి', 'ఈరోజు నా మందులు ఏమిటి'],
  ])('%s -> "%s"', (heard, rest) => expect(afterWake(heard)).toBe(rest))
  it.each(['what medicines do I take today', 'the saree is nice', 'Saratoga', 'సారాంశం చెప్పు', ''])('%s is not for her', (heard) => expect(afterWake(heard)).toBeNull())
  it('"Sara, help me" still starts emergency help once her name is taken off', () => {
    expect(detectEmergency(afterWake('Sara, help me')!).level).toBe('red')
  })
})
