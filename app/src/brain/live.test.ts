// Opt-in live smoke test against the real Claude API: at most 5 requests (10 with retries).
// Runs only with SARA_LIVE=1 and ANTHROPIC_API_KEY set:  SARA_LIVE=1 npx vitest run src/brain/live.test.ts
// The key is read from the environment and never printed.
import { describe, expect, it } from 'vitest'
import { chatReply } from './claude'
import { planFromText, respond } from './index'
import { input } from './test-fixtures'

const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {}
const KEY = env.ANTHROPIC_API_KEY?.trim() ?? ''
const live = (u: string) => input(u, { online: true, aiKey: KEY })
const show = (label: string, x: unknown) => console.log(`[live] ${label}:`, JSON.stringify(x))

describe.skipIf(env.SARA_LIVE !== '1' || !KEY)('live Claude smoke', { timeout: 180_000 }, () => {
  it('answers a health question in plain English (direct call, errors visible)', async () => {
    const r = await chatReply(live('What is cholesterol? Answer in two sentences.'), 'en')
    show('cholesterol', r)
    expect(r.text.length).toBeGreaterThan(20)
    expect(r.actions).toEqual([])
  })

  it('answers in Telugu, as a woman', async () => {
    const r = await respond(live('షుగర్ ఉన్నవాళ్ళు రాత్రి భోజనంలో ఏం తినాలి?'))
    show('telugu', r)
    expect(r).toMatchObject({ source: 'ai', lang: 'te' })
    expect(r.text).toMatch(/[\u0C00-\u0C7F]/)
    expect(r.text).not.toMatch(/సహాయకుడ/)
  })

  it('turns a request into an action', async () => {
    const r = await respond(live('Please remember that my daughter Anjali visits every Sunday.'))
    show('remember', r)
    expect(r.source).toBe('ai')
    expect(r.actions).toContainEqual({ type: 'memory.add', text: expect.stringMatching(/Sunday/i) })
  })

  it('AMBER with the AI: doctor today and an offer to call, or the AI escalates to help now', async () => {
    const r = await respond(live('my BP is 190/120 and I have a headache'))
    show('amber', r)
    if (r.actions.some((a) => a.type === 'emergency.start')) expect(r).toMatchObject({ text: "I'm starting the emergency steps for you now.", source: 'emergency' })
    else expect(r).toMatchObject({ source: 'ai', text: expect.stringContaining('Please talk to a doctor today, and if it gets worse, call 112 straight away.') })
  })

  it('reads dictated instructions into a draft plan, doses as said', async () => {
    const plan = await planFromText('Telma 40, one tablet every morning after breakfast. Glycomet 500, one tablet twice a day after food, for 3 months. Avoid extra salt. Review after 3 months.', KEY, 'en')
    show('plan', plan)
    const names = plan.medicines.map((m) => m.name.toLowerCase()).join(' ')
    expect(names).toContain('telma')
    expect(names).toContain('glycomet')
    for (const m of plan.medicines) for (const t of m.times) expect(t).toMatch(/^\d\d:\d\d$/)
  })
})
