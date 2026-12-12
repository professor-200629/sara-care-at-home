// "My sugar is 110": the number back, what it means, and "before food, or after it?" only when that changes the answer. Ranges: docs/HEALTH_SOURCES.md.
import { describe, expect, it } from 'vitest'
import type { AppState, BrainReply, ChatTurn } from '../../core/types'
import { detectEmergency } from '../emergency'
import { respond } from '../index'
import { demoState, input, NOW } from '../test-fixtures'

const diabetic: AppState = { ...demoState(), medicines: [] } // the profile says "Type 2 diabetes"
const nobody: AppState = { ...diabetic, profile: { ...diabetic.profile, conditions: [] } }
async function talk(state: AppState, ...said: string[]): Promise<BrainReply> {
  const history: ChatTurn[] = []
  let r!: BrainReply
  for (const u of said) {
    r = await respond(input(u, { history: [...history], state }))
    history.push({ id: 'u', role: 'user', text: u, lang: r.lang, at: NOW.getTime() - 60_000 }, { id: 's', role: 'sara', text: r.text, lang: r.lang, at: NOW.getTime() - 60_000 })
  }
  return r
}
const ASKED = /before food, or after it\?|తినక ముందు చూశారా/

describe('a number without danger', () => {
  it.each<[string, AppState, string[], RegExp, boolean]>([
    ['normal either way', nobody, ['my sugar is 90'], /A sugar of 90 is normal, before food and after it/, false],
    ['close to low', nobody, ['my sugar is 75'], /Below 70 is low, so do not skip a meal/, false],
    ['110: depends on the meal', nobody, ['my sugar is 110'], /110 is normal after food. Before food, normal is below 100/, true],
    ['110 in Telugu', nobody, ['నా షుగర్ 110'], /షుగర్ 110 అంటే తిన్న తర్వాత అయితే మామూలే/, true],
    ['after food', nobody, ['my sugar is 110', 'after food'], /110 after food is normal/, false],
    ['before breakfast', nobody, ['my sugar was 110 this morning', 'before breakfast'], /110 before food is a little above normal/, false],
    ['Telugu answer', nobody, ['నా షుగర్ 150', 'తిన్న తర్వాత'], /తిన్న తర్వాత షుగర్ 150 అంటే కొంచెం ఎక్కువ/, false],
    ['romanized answer', nobody, ['నా షుగర్ 150', 'tinaka mundu'], /తినక ముందు షుగర్ 150 అంటే ఎక్కువ/, false],
    ['does not know', nobody, ['my sugar is 150', "I don't remember"], /That is all right/, false],
    ['110 with diabetes is fine either way', diabetic, ['my sugar is 110'], /within the usual goal with diabetes/, false],
    ['150 with diabetes', diabetic, ['my sugar is 150'], /150 is fine after food. Before food it is above/, true],
    ['diabetes named in the talk', nobody, ['my father has diabetes', 'his sugar is 150', 'after lunch'], /150 after food is within the usual goal with diabetes/, false],
    ['"is that good?"', nobody, ['my sugar is 110', 'is that good'], /110 is normal after food. Before food/, true],
    ['"after two hours"', nobody, ['sugar 145 after two hours of lunch'], /145 after food is a little above normal/, false],
    ['it came down', nobody, ['my sugar dropped from 250 to 140'], /A sugar of 140/, true],
    ['diabetes known from the medicine named', nobody, ['I take metformin and my sugar is 155 after dinner'], /155 after food is within the usual goal with diabetes/, false],
    ['250', nobody, ['my sugar is 250'], /250 is high.*never extra.*Go to a hospital at once for vomiting/, false],
    ['a child', nobody, ['my daughter is 5 years old and her sugar is 260'], /in a child this needs a doctor today/, false],
    ['pregnant', nobody, ['I am pregnant', 'my sugar is 130'], /In pregnancy the usual goal is 95 or less before food/, false],
    ['130 by 85', nobody, ['my BP is 130 by 85'], /130 over 85 is a little above normal.*not yet high/, false],
    ['122 by 78', nobody, ['bp is 122 by 78 is that fine'], /122 over 78 is close to normal/, false],
    ['only the lower number is high', nobody, ['my BP is 136 by 92'], /136 over 92 is high.*or 90 for the lower one/, false],
    ['two numbers for sugar', nobody, ['my fasting sugar is 140 and after food it is 220'], /140 before food is above normal/, false],
    ['exactly 140', nobody, ['my sugar is 140 after food'], /140 after food is normal/, false],
    ['ate an hour ago', nobody, ['my sugar is 174 and I had food one hour back'], /174 after food is a little above normal/, false],
    ['has not eaten', nobody, ['my sugar is 112, I have not eaten yet'], /112 before food is a little above normal/, false],
    ['130 by 85 in Telugu', nobody, ['నా బీపీ 130 బై 85'], /బీపీ 130 బై 85 అంటే కొంచెం ఎక్కువే, కానీ హై బీపీ కాదు/, false],
    ['118 by 76', nobody, ['BP 118/76'], /118 over 76 is normal/, false],
    ['150 by 95', nobody, ['my BP is 150 by 95'], /150 over 95 is high.*measure again.*Call 112 at once for chest pain/, false],
    ['oxygen', nobody, ['my oxygen is 94'], /94 is a little low.*If it stays under 95, talk to a doctor today/, false],
    ['pulse', nobody, ['నా పల్స్ 72'], /పల్స్ 72 అంటే మామూలే/, false],
    ['a child has other limits', nobody, ['my son is 10 years old', 'his BP is 110 by 70'], /a child has other limits than an adult/, false],
    ['two numbers', nobody, ['sugar 90 BP 118 by 76'], /sugar of 90 is normal.*118 over 76 is normal/, false],
  ])('%s', async (_, state, said, has, asks) => {
    const r = await talk(state, ...said)
    expect(r.text).toMatch(has)
    expect(ASKED.test(r.text)).toBe(asks)
    expect(r.listenAgain).toBe(asks)
  })

  it('every number between the dangerous ones gets an answer with the number in it, and no dose', async () => {
    const ask = async (q: string, n: string, state = nobody) => {
      const r = await talk(state, q)
      expect(r.source, q).toBe('rules')
      expect(r.text, q).toContain(n)
      expect(r.text, q).not.toMatch(/\d+ ?(mg|units?|tablets?)\b|offline|undefined|ఇంటర్నెట్/)
      if (/[ఀ-౿]/.test(q)) expect(r.text.replace(/BP/g, ''), q).not.toMatch(/[a-z]{3}/i)
    }
    for (let n = 70; n < 300; n += 7) {
      for (const state of [nobody, diabetic]) for (const q of [`my sugar is ${n}`, `fasting sugar ${n}`, `my sugar after food is ${n}`, `నా షుగర్ ${n}`, `తినక ముందు నా షుగర్ ${n}`, `తిన్న తర్వాత నా షుగర్ ${n}`]) await ask(q, `${n}`, state)
      await ask(`I am pregnant and my sugar is ${n}`, `${n}`)
    }
    for (const [s, d] of [[90, 60], [99, 64], [120, 80], [121, 79], [139, 89], [140, 80], [135, 92], [160, 95], [179, 119]]) for (const q of [`my BP is ${s} by ${d}`, `నా బీపీ ${s} బై ${d}`]) await ask(q, `${s}`)
    for (const n of [93, 94, 95, 100]) for (const q of [`my oxygen is ${n}`, `నా ఆక్సిజన్ ${n}`]) await ask(q, `${n}`)
    for (const n of [41, 59, 60, 100, 101, 129]) for (const q of [`my pulse is ${n}`, `నా పల్స్ ${n}`]) await ask(q, `${n}`)
  })

  it('the dangerous numbers are not touched, also with the meal between the word and the number', () => {
    for (const q of ['my sugar is 69', 'my sugar is 300', 'BP 180/100', 'BP 150/120', 'BP 89/60', 'my oxygen is 92', 'my pulse is 130', 'my pulse is 40', 'my sugar after food is 320', 'my sugar before food is 55', 'my sugar dropped to 60', 'my sugar dropped to 85', 'my sugar went up to 320', 'నా షుగర్ తిన్న తర్వాత 320', 'I am pregnant and my BP is 145 by 95']) expect(detectEmergency(q).level, q).toBe('amber')
    for (const q of ['my sugar is 70', 'my sugar is 299', 'BP 179/119', 'BP 90/60', 'my oxygen is 93']) expect(detectEmergency(q).level, q).toBe('none')
    for (const q of ['my sugar is 280 and I am vomiting', 'నా షుగర్ 280, వాంతులు అవుతున్నాయి']) expect(detectEmergency(q).level, q).toBe('amber')
  })

  it('another trouble or question keeps its answer, with the number first', async () => {
    expect((await talk(nobody, 'my sugar is 250 and I am very tired')).text).toMatch(/^A sugar of 250 is high.*tired/i)
    expect((await talk(nobody, 'my sugar is 180 can I eat rice')).text).toMatch(/^A sugar of 180 is high.*white rice/)
    const r = await talk(nobody, 'my BP is 150 by 95 and I have a headache')
    expect(r.actions[0]).toMatchObject({ type: 'checkin.add', symptoms: ['Headache'] })
    expect(r.text.match(/not a doctor/g)).toHaveLength(1)
  })

  it('no extra tablet because a reading is high', async () => {
    for (const q of ['should I take one more tablet', 'should I increase my insulin']) expect((await talk(nobody, 'my sugar is 200', q)).text, q).toContain('never take an extra one because a reading is high')
    expect((await talk(nobody, 'నా షుగర్ 200', 'ఇంకో మాత్ర వేసుకోవచ్చా')).text).toContain('అదనంగా మాత్ర వేసుకోకండి')
  })

  it('a low pressure that is felt gets the lesson on low BP', async () => {
    expect((await talk(nobody, 'BP is 90 by 60 and my eyes go dark when I stand up')).text).toMatch(/90 over 60 is a little low.*raise your legs/)
  })

  it('is no food for the diary', async () => {
    expect((await talk(nobody, 'naa sugar 150 vachindi tinna tarvata')).actions).toEqual([])
    expect((await talk(nobody, 'I ate idli and my sugar is 160')).actions).toMatchObject([{ type: 'meal.add', text: 'idli' }])
    expect((await talk(nobody, 'I had lunch and my BP is 130 by 80')).actions).toMatchObject([{ type: 'meal.add', text: 'lunch' }])
  })

  it('other numbers are no readings', async () => {
    for (const q of ['buy 250 grams of sugar', 'remind me to check my sugar at 8 pm', 'my sugar tablets cost 250 rupees', 'I am 110 kg', 'add one spoon sugar 100 ml milk']) expect((await talk(nobody, q)).text, q).not.toMatch(/^A (sugar|blood)/)
  })
})
