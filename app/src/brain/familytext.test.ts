// "Tell my son if I miss my medicine": Sara opens the page with the switch. She never switches it on by herself and never says a text will go.
import { describe, expect, it } from 'vitest'
import { respond } from './index'
import { demoState, input } from './test-fixtures'

const ASK = [
  'tell my son if I miss my medicine', 'Text my daughter when I forget my tablet', 'if I miss my medicine, inform my family',
  "send a message to my son if I don't take my medicine", 'let my son know if I forget my tablets', 'can you alert Ravi when I miss a dose',
  'Remind my son if I miss my medicine', 'I want my family to know if I miss my medicine', 'my son should get a message if I miss my tablet', 'call my son if I miss my medicine',
  'నేను మందు మర్చిపోతే మా అబ్బాయికి చెప్పు', 'మందు వేసుకోకపోతే రవికి మెసేజ్ పంపు', 'nenu mandu marchipothe maa abbayiki cheppu', 'mandu vesukokapote Ravi ki message pampu',
  'మందులు మర్చిపోతే మా అబ్బాయికి మెసేజ్ పెట్టు', 'tablet vesukokapothe ma ammayiki message cheyyi',
]
const OTHER = [
  'tell me if I miss my medicine', 'I missed my medicine', 'did I miss my tablet today', 'what if I miss my medicine', 'call my son', 'I forgot my tablet, what should I do',
  'my son missed his medicine', 'remind me to tell my son about the medicine at 5 pm',
  'if I miss my medicine what should I tell my doctor', 'my son told me to ask if I miss my tablet is it dangerous', 'tell Ravi I missed my medicine',
  'నాన్న మందు వేసుకోకపోతే ఏం చేయాలి చెప్పు', 'మా అబ్బాయి మందు వేసుకోకపోతే ఏం చెయ్యాలి చెప్పు', 'mandu marchipothe em cheyali cheppu',
]
const opens = async (u: string, state = demoState()) => {
  const r = await respond(input(u, { state }))
  return { ...r, page: r.actions.find((a) => a.type === 'navigate') }
}

describe('a text to the family when a medicine is not confirmed, asked for by voice', () => {
  it.each(ASK)('opens the page: %s', async (u) => {
    const r = await opens(u)
    expect(r.page).toEqual({ type: 'navigate', to: 'family', params: { missed: '1' } })
    expect(r.actions).toHaveLength(1) // no dose is marked, nobody is called
    expect(r.text).not.toMatch(/I('ll| will) (tell|text)|undefined/)
  })
  it('says whom she understood, and that the person switches it on', async () => {
    expect((await opens(ASK[0])).text).toMatch(/Ravi.*switch it on/i)
    expect((await opens(ASK[1])).text).toMatch(/Anjali/)
    expect((await opens(ASK.find((x) => x.startsWith('నేను'))!)).text).toMatch(/Ravi.*ఆన్ చేయండి/)
  })
  it('says so when it is on already', async () => {
    const s = demoState()
    s.settings.missedTextTo = 'c-ravi'
    const r = await opens(ASK[0], s)
    expect(r.text).toMatch(/already.*Ravi/i)
    expect(r.page).toBeDefined()
  })
  it('without a saved medicine there is nothing to confirm', async () => {
    const r = await opens(ASK[0], { ...demoState(), medicines: [] })
    expect(r.page).toBeUndefined()
    expect(r.text).toMatch(/save/i)
  })
  it.each(OTHER)('leaves alone: %s', async (u) => {
    expect((await opens(u)).page).toBeUndefined()
  })
  it.each(["don't tell my son if I miss my medicine", 'stop telling my son if I miss my medicine', 'నేను మందు మర్చిపోతే మా అబ్బాయికి చెప్పకు'])('is asked not to: %s', async (u) => {
    const off = await opens(u)
    expect(off.page).toBeUndefined()
    expect(off.text).toMatch(/It is off: no text|ఆఫ్‌లో ఉంది/)
    const s = demoState()
    s.settings.missedTextTo = 'c-ravi'
    const on = await opens(u, s)
    expect(on.page).toBeDefined()
    expect(on.text).toMatch(/Ravi.*(switch it off|ఆఫ్ చేయండి)/)
  })
  it('danger comes first', async () => {
    const r = await opens('tell my son if I miss my medicine, I have severe chest pain and sweating')
    expect(r.source).toBe('emergency')
  })
})
