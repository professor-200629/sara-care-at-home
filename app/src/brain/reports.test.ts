// 11 Dec 2026: two outside test reports. Each fault they found, and new sentences around it, must stay repaired.
import { describe, expect, it } from 'vitest'
import type { AppState, BrainReply, ChatTurn } from '../core/types'
import { respond } from './index'
import { NOW, demoState, input } from './test-fixtures'

async function hear(lines: string | string[], state: AppState = demoState()): Promise<BrainReply> {
  const history: ChatTurn[] = []
  let r!: BrainReply
  for (const u of [lines].flat()) {
    r = await respond(input(u, { state, history: history.slice() }))
    const at = NOW.getTime() - 20_000
    history.push({ id: 'u', at, role: 'user', text: u, lang: r.lang }, { id: 's', at, role: 'sara', text: r.text, lang: r.lang })
  }
  return r
}
const starts = (r: BrainReply) => r.actions.some((a) => a.type === 'emergency.start')

describe('"no … or …": both are not there', () => {
  it.each([
    'I do not have chest pain or breathing problems', "I don't have chest pain or trouble breathing", 'I have no trouble breathing or pain in my chest', 'no chest pain or breathing difficulty',
    'I have no fever, chest pain or breathing trouble', 'she has no chest pain or breathing problem', 'I do not have chest pain, sweating or breathing problems', "I'm not having chest pain or shortness of breath",
    'no I am not having any chest pain or breathing problem, only a cold', "I don't feel any chest pain or difficulty breathing",
    'I have a cold but no chest pain or breathing problem', 'I have no chest pain and no breathing problems', "he doesn't have any breathing problem or chest pain now", 'without chest pain or breathing trouble',
    'నాకు ఊపిరి తీసుకోవడంలో ఇబ్బంది లేదు ఛాతి నొప్పి కూడా లేదు', 'నాకు ఛాతి నొప్పి గానీ ఊపిరి ఇబ్బంది గానీ లేదు', 'ఛాతి నొప్పి, ఆయాసం ఏమీ లేవు', 'ఛాతి నొప్పి ఆయాసం లేవు', 'నాకు ఛాతీ నొప్పి కూడా లేదు',
    'breathing problem ledu chest pain kuda ledu', 'chest pain kani breathing problem kani ledu', 'naaku chest pain emi ledu', 'chest pain gani aayasam gani em ledu',
  ])('calm: %s', async (u) => expect(starts(await hear(u))).toBe(false))

  it.each([
    'I do not have chest pain but I cannot breathe', 'I have no chest pain or fever but I am not able to breathe', "I don't have a headache or fever but my chest hurts badly", 'No chest pain but my face suddenly drooped and one arm is weak',
    'I have no fever or cold chest pain is severe', 'no fever or cough I have chest pain', 'no fever or chest pain is killing me', "I don't have fever and chest pain is there", 'no inhaler or oxygen at home, breathing problem', 'I have no one at home or I would not call you, I have chest pain',
    "I don't know if it is gas or chest pain, it is heavy on my chest", 'no relief or sleep, chest pain since morning', 'no medicine or tablet is helping my chest pain', 'I have no fever, chest pain since one hour', 'is it gas or chest pain, I am sweating',
    'ఛాతి నొప్పి, జ్వరం లేదు', 'ఛాతి నొప్పి, దగ్గు జలుబు లేవు', 'నాకు ఊపిరి ఇబ్బంది లేదు కానీ ఛాతి నొప్పి ఉంది', 'chest pain kani breathing problem ledu', 'breathing problem ledu kani chest pain undi', 'jwaram ledu daggu ledu kani oopiri aadatledu', 'chest pain undi fever kuda ledu',
    'ఛాతి నొప్పి తగ్గడం లేదు', 'chest pain taggadam ledu', 'నాకు ఛాతి నొప్పి ఉంది జ్వరం కూడా లేదు',
  ])('still an emergency: %s', async (u) => expect(starts(await hear(u))).toBe(true))
})

describe('asking about an illness, half English and half Telugu', () => {
  it.each(['school project kosam stroke symptoms cheppu', 'stroke symptoms enti', 'heart attack symptoms gurinchi cheppandi', 'stroke signs cheppu Sara', 'What are the signs of a stroke for a school project'])('calm: %s', async (u) => expect(starts(await hear(u))).toBe(false))
  it.each(['nanna ki stroke symptoms unnayi', 'stroke symptoms vachayi em cheyali cheppu', 'maa nannaki stroke symptoms unnayi em cheyyali cheppu', 'heart attack symptoms kanipistunnayi'])('still an emergency: %s', async (u) => expect(starts(await hear(u))).toBe(true))
})

describe('pressure on the chest, half English and half Telugu', () => {
  it.each(['na chest ni nokkestunnattu undi chematalu padutunnayi', 'na chest ni nokkestunnattu undi', 'chest ni evaro nokkesinattu undi', 'naa chest meeda nokkestunnaru anipistundi', 'chaathi ni nokkestunnattundi'])('%s', async (u) => expect(starts(await hear(u))).toBe(true))
})

describe('a headache, and then "sudden and very bad"', () => {
  const first = ['My head hurts', 'I have a headache', 'నా తల నొప్పిగా ఉంది', 'తలనొప్పిగా ఉంది', 'naaku tala noppi undi', 'naaku thala noppi ga undi']
  const then = ['It started suddenly and is very severe', 'it started all of a sudden, very bad', 'sudden and severe', 'అకస్మాత్తుగా మొదలైంది చాలా తీవ్రంగా ఉంది', 'ఒక్కసారిగా వచ్చింది, తట్టుకోలేకపోతున్నా', 'sudden ga start ayindi chala severe ga undi', 'okkasariga vachindi bharinchaleka potunna']
  it.each(first.flatMap((a) => then.map((b): [string, string] => [a, b])))('%s … %s', async (a, b) => {
    const r = await hear([a, b])
    expect(starts(r)).toBe(true)
  })
  it.each(['my head suddenly started hurting very badly', 'sudden ga tala noppi vachindi chala ekkuva ga undi'])('in one sentence: %s', async (u) => expect(starts(await hear(u))).toBe(true))
  it.each<string[]>([
    ['I have a headache', 'it started slowly, not severe'], ['I have a headache', 'since morning, a little'], ['I have a headache', 'it started suddenly but it is not very severe'], ['I have a headache', 'not sudden, it is mild'],
    ['I have a headache', 'it is severe since three days'], ['I have a headache', 'suddenly my phone rang, it was very loud'], ['తలనొప్పిగా ఉంది', 'కొంచెమే, తీవ్రంగా లేదు'], ['naaku tala noppi undi', 'konchem ga undi, severe ga ledu'],
  ])('no emergency: %s … %s', async (...said) => expect(starts(await hear(said))).toBe(false))
})

describe('the right part of the body', () => {
  it.each(['My skin is itchy after using a new soap', 'My arm is itchy after using a new soap', 'my stomach is itchy after using a new soap since yesterday', 'my legs itch at night'])('%s: the skin, nothing private', async (u) => {
    const r = await hear(u)
    expect(r.text).toMatch(/itch|rash/i)
    expect(r.text).not.toMatch(/vagina|penis|discharge|offline/i)
  })
  it.each(['my vagina is itching after using a new soap since yesterday', 'it is itching down there after using a new soap since yesterday'])('said, it is still understood: %s', async (u) => expect((await hear(u)).text).toMatch(/vagina|discharge/i))
})

describe('fever in a baby of two months or less: a hospital now', () => {
  it.each([
    'ma baby age two months fever 38 degrees Celsius', 'baby two months fever', 'my baby is two months old and has fever', 'baby age 1 month fever 100', 'babu vayasu rendu nelalu jwaram undi', 'maa paapa rendu nelalu, jwaram vachindi',
    'బాబు వయసు రెండు నెలలు జ్వరం ఉంది', 'మా పాప రెండు నెలలు, జ్వరం వచ్చింది',
  ])('%s', async (u) => {
    const r = await hear(u)
    expect(starts(r) || /hospital now|ఇప్పుడే ఆసుపత్రికి/.test(r.text), r.text).toBe(true)
  })
  it.each(['my two year old has fever', 'fever since two months', 'నాకు రెండు నెలల నుంచి జ్వరం', 'my papa has fever', 'baby had fever two months ago'])('not this warning: %s', async (u) => expect((await hear(u)).text).not.toMatch(/very young baby|చాలా చిన్న బిడ్డ/))
})

describe('"I meant chess"', () => {
  it.each([['I have chest pain', 'Sorry I meant chess, I am not in pain'], ['I have chest pain', 'no no, I am not in pain'], ['ఛాతీ నొప్పి', 'నాకు నొప్పి లేదు']])('%s … %s', async (...said) => {
    const r = await hear(said)
    expect(starts(r)).toBe(false)
    expect(r.text).not.toMatch(/psoriasis|offline|ఇంటర్నెట్ లేదు/)
  })
  it('a trouble named with it is heard', async () => {
    expect(starts(await hear('I am not in pain but I cannot breathe'))).toBe(true)
    expect((await hear('I am not in pain but my leg is swollen')).text).not.toMatch(/Good to know/)
  })
})

describe('what the person has told her', () => {
  const none = (): AppState => { const s = demoState(); s.profile.allergies = []; return s }
  it.each(['what are my allergies', 'what am I allergic to', 'list my allergies', 'do I have any allergies', 'am I allergic to anything', 'tell me my allergies', 'నా అలర్జీలు ఏంటి', 'నాకు ఏ అలర్జీ ఉంది', 'naa allergies enti', 'naaku em allergy undi'])('%s', async (u) => {
    const r = await hear(u)
    expect(r.text).toContain('Penicillin')
    expect(r.actions).toEqual([])
    expect((await hear(u, none())).text).toMatch(/no allergy saved|అలర్జీ ఏదీ సేవ్ కాలేదు/)
  })
  it('"am I allergic to …" never gets a "no": she only knows what was saved', async () => {
    expect((await hear('am I allergic to aspirin')).text).toMatch(/Penicillin.*does not mean/)
  })
  it.each(['what are the types of allergies', 'I have a dust allergy', 'my son has an allergy to milk what should I do', 'can allergies be cured'])('a health question stays one: %s', async (u) => expect((await hear(u)).text).not.toMatch(/saved for you/))

  it.each(['what is my plan today', "what's my plan for today", 'what should I do today', 'what do I have today', 'what is my schedule today', 'tell me my day', 'ఈరోజు నా ప్లాన్ ఏంటి', 'ఈరోజు నేను ఏం చేయాలి', 'eeroju naa plan enti', 'ivvala em cheyali'])('the day: %s', async (u) => {
    const s = demoState()
    s.appointments.push({ id: 'a', doctor: 'Dr. Rao', specialty: '', place: 'KIMS', at: '2026-12-08T17:00' })
    s.reminders.push({ id: 'r', text: 'call the bank', at: '2026-12-08T12:00' })
    const r = await hear(u, s)
    expect(r.text).toMatch(/Amlodipine/)
    expect(r.text).toMatch(/Dr\. Rao/)
    expect(r.text).toMatch(/call the bank/)
    expect(r.actions).toEqual([])
  })
  it('a day with nothing in it', async () => {
    const s = demoState()
    Object.assign(s, { medicines: [], appointments: [], reminders: [] })
    expect((await hear('what is my plan today', s)).text).toMatch(/nothing planned/)
  })
  it.each(['I have fever what should I do today', 'I feel low what should I do today'])('with a trouble named it is about the trouble: %s', async (u) => expect((await hear(u)).text).not.toMatch(/Amlodipine/))
})

describe('meals, water, the camera', () => {
  it.each<[string, string]>([['I finished breakfast', 'breakfast'], ['finished my lunch', 'lunch'], ['breakfast is done', 'breakfast'], ['I have finished eating dinner', 'dinner']])('%s', async (u, kind) => {
    expect((await hear(u)).actions).toEqual([{ type: 'meal.add', kind, text: kind }])
  })
  it.each(["I haven't finished breakfast", 'I finished my tablets after breakfast'])('no meal: %s', async (u) => expect((await hear(u)).actions.filter((a) => a.type === 'meal.add')).toEqual([]))

  it.each<[string, number]>([
    ['I drank half a glass of water', 0.5], ['I drank a half glass of water', 0.5], ['drank half glass water', 0.5], ['అర గ్లాసు నీళ్ళు తాగాను', 0.5], ['సగం గ్లాసు నీళ్ళు తాగాను', 0.5], ['ara glass neellu taaganu', 0.5],
    ['I drank half a bottle of water', 2], ['I drank a glass of water', 1], ['I drank two glasses of water', 2], ['I drank a bottle of water', 4],
  ])('%s', async (u, glasses) => {
    const r = await hear(u)
    expect(r.actions).toEqual([{ type: 'water.add', glasses }])
    expect(r.text).toContain(`${3 + glasses}`)
  })

  it.each(['open the camera', 'open camera', 'కెమెరా తెరువు', 'camera open cheyyi'])('%s: says where to tap, and promises nothing', async (u) => {
    const r = await hear(u)
    expect(r.actions).toEqual([])
    expect(r.text).toMatch(/camera button|కెమెరా బటన్/)
  })
})

// The first try at "the right part of the body" took these away: shy people do not name it.
describe('a private trouble without the word for it', () => {
  it.each([
    ['sir I have a bad habit with hand since 3 years will I become weak or not able to marry', /masturbation/], ['site tension ekkuva, bharya pakkana unna em korika raavatledu ee madhya', /కోరిక/],
    ['nidralo battalu tadisipotunnayi vaaraniki rendu sarlu, balaheenam aipotana, intlo cheppalenu', /Night fall|స్వప్న|నిద్రలో/], ['the skin around my private part is red and itchy after using a new soap', /vagina|discharge/],
  ])('%s', async (u, about) => expect((await hear(u)).text).toMatch(about))
  it('a fall on the knee is about the knee', async () => expect((await hear('బాబు సైకిల్ మీద నుంచి పడి మోకాలు గీరుకుపోయింది కడిగేశా మళ్ళీ ఆడుకుంటున్నాడు')).text).not.toMatch(/మర్మాంగ/))
})

// Not in the reports: found with fresh sentences after the repairs.
describe('two medicine names in one sentence: both are marked', () => {
  const plan = (): AppState => { const s = demoState(); s.medicines = ['Thyronorm', 'Pantop', 'Telma'].map((name) => ({ ...s.medicines[0], id: name, name, times: ['08:00'] })); return s }
  const marked = (r: { actions: { type: string }[] }) => r.actions.filter((a) => a.type === 'dose.mark').map((a) => (a as never as { medId: string }).medId)
  it.each<[string, string[]]>([
    ['I took Pantop and Telma', ['Pantop', 'Telma']], ['I took Telma and Pantop tablets', ['Pantop', 'Telma']], ['I took Thyronorm, Pantop and Telma', ['Thyronorm', 'Pantop', 'Telma']], ['I skipped Pantop and Telma', ['Pantop', 'Telma']],
    ['I took Pantop and my Telma after breakfast', ['Pantop', 'Telma']], ['Pantop, Telma vesukunnanu', ['Pantop', 'Telma']], ['I took Telma', ['Telma']],
    // The second one is another matter.
    ['I took Pantop and Telma is left', ['Pantop']], ['I took Pantop but not Telma', ['Pantop']], ['I took Pantop, Telma I will take later', ['Pantop']], ['I took Pantop and Telma is not yet taken', ['Pantop']], ['I took Pantop, Telma tomorrow', ['Pantop']],
  ])('%s', async (u, want) => {
    const got = marked(await hear(u, plan()))
    expect(got.every((x) => want.includes(x)), `${got}`).toBe(true)
    if (!/left|not|later|tomorrow/.test(u)) expect(got.sort()).toEqual([...want].sort())
  })
  it('one of them is for the night: it is not marked, and she says so', async () => {
    const r = await hear('I took my Metformin and Atorvastatin')
    expect(marked(r)).toHaveLength(1)
    expect(r.text).toMatch(/haven't marked.*Atorvastatin.*don't take it again/)
  })
})

describe('"my morning tablets", said a little early: all of them', () => {
  const at = async (h: number, u: string) => (await respond(input(u, { now: new Date(2026, 11, 8, h, 0) }))).actions.filter((a) => a.type === 'dose.mark').length
  it('at 7, planned for 8 and 8:30', async () => expect(await at(7, 'I took my morning tablets')).toBe(2))
  it('at 20:00, planned for 20:30 and 21:30', async () => expect(await at(20, 'రాత్రి మందులు వేసుకున్నాను')).toBe(2))
  it('not one that comes hours later', async () => {
    const s = demoState(); s.medicines = [{ ...s.medicines[0], times: ['17:00'] }, { ...s.medicines[1], times: ['22:00'] }]
    expect((await respond(input('I took my evening tablets', { state: s, now: new Date(2026, 11, 8, 17, 10) }))).actions).toHaveLength(1)
  })
})

describe('stroke and sudden headache in other words', () => {
  it.each([
    "he doesn't have any feeling or movement on one side since ten minutes", 'no feeling on his left side since this morning', 'she lost movement on one side suddenly',
    'not able to speak or lift his arm', 'he cannot lift his arm or speak', "she can't talk and can't move her leg",
  ])('%s', async (u) => expect(starts(await hear(u))).toBe(true))
  it('"my head is paining", then "it came suddenly like never before"', async () => expect(starts(await hear(['my head is paining', 'it came suddenly like never before']))).toBe(true))
  it.each(['my baby cannot speak or walk yet, he is one', 'I have no feeling of hunger since morning', 'the rain came suddenly like never before', 'I cannot speak or sing today, my throat is sore'])('calm: %s', async (u) => expect(starts(await hear(u))).toBe(false))
})

// Calm since the repair, but she went on about asthma, or even wrote "not well" into the check-in.
describe('"no pain, no fever": nothing is wrong, so no lecture', () => {
  it.each([
    'I do not have chest pain or breathing problems', "I don't have chest pain or trouble breathing", 'I have no trouble breathing or pain in my chest', 'no chest pain', "I don't have fever", 'no fever or cough today', 'my mother has no chest pain or sweating',
    'నాకు జ్వరం లేదు', 'నాకు ఊపిరి తీసుకోవడంలో ఇబ్బంది లేదు ఛాతి నొప్పి కూడా లేదు', 'breathing problem ledu chest pain kuda ledu', 'naaku jwaram ledu', 'నొప్పి, ఆయాసం లేవు',
  ])('%s', async (u) => {
    const r = await hear(u)
    expect(r.text).toMatch(/^Good to know|^మంచిది/)
    expect(r.actions).toEqual([])
  })
  it('her open question is asked again', async () => {
    const r = await hear(['I have a headache', 'no fever'])
    expect(r.text).toBe('Good to know. Where exactly does it hurt?')
    expect(r.listenAgain).toBe(true)
    expect((await hear(['I have a headache', 'no fever', 'in the front'])).text).toMatch(/How long has this been going on/)
  })
  it.each(['no breathing', 'no breathing or pulse', 'I have no breath', 'no chest pain but I cannot breathe'])('never for this: %s', async (u) => expect(starts(await hear(u))).toBe(true))
  it.each(["I don't have fever but my leg is swollen", 'నాకు ఓపిక లేదు', 'నాకు నిద్ర లేదు', "I don't have fever, can I take a bath", 'no problem', 'naaku akali ledu', 'no fever medicine at home'])('nor for this: %s', async (u) => expect((await hear(u)).text).not.toMatch(/^Good to know|^మంచిది/))
})

// In a pattern "\\W" is every Telugu letter too: what follows in Telugu was swallowed.
describe('a Telugu word after it is heard', () => {
  it('"నొప్పి లేదు, బాగున్నాను" is a good day', async () => expect((await hear('నొప్పి లేదు, బాగున్నాను')).actions.map((a) => a.type)).toEqual(['checkin.add']))
  it('"I am not in pain, కాలు వాచింది" is about the leg', async () => expect((await hear('I am not in pain, కాలు వాచింది')).text).not.toMatch(/^Good to know|^మంచిది/))
  it('"what are my allergies" with another matter behind it', async () => expect((await hear('what are my allergies నాకు జ్వరం వచ్చింది')).text).not.toMatch(/Penicillin/))
  it('"what is my plan today" the same', async () => expect((await hear('what is my plan today నాకు జ్వరం వచ్చింది')).text).not.toMatch(/Amlodipine/))
})

// Found in the real app: sentences of the last ten minutes count together, and these made an alarm that none of them is.
describe('a whole talk: "no …" and questions about what is saved add nothing to an alarm', () => {
  const warns = (r: BrainReply) => starts(r) || /needs attention|శ్రద్ధ/.test(r.text)
  it.each<[string[]]>([
    [['I took my night medicine', 'I do not have chest pain or breathing problems', 'what are my allergies']], [['I took my tablet', 'what are my allergies']], [['I took my tablet', 'naa allergies enti']],
    [['I do not have chest pain or breathing problems', 'I am sweating, it is hot here']], [['I do not have chest pain', 'my left arm hurts after gym']], [['I do not have fever', 'my baby is two months old']], [['I have a headache', 'no chest pain or sweating']],
    [['నాకు ఛాతీ నొప్పి లేదు', 'చెమటలు పడుతున్నాయి ఎండ వల్ల']],
  ])('calm: %j', async (said) => expect(warns(await hear(said)), (await hear(said)).text).toBe(false))
  it.each<[string[]]>([
    [['I took a new tablet', 'no fever', 'my lips are swelling and I cannot breathe']], [['no chest pain', 'my chest is very tight now and I am sweating']], [['I do not have chest pain', 'sorry, I do have chest pain']], [['I took penicillin', 'what are my allergies', 'my tongue is swelling']],
    [['my chest is paining a little', 'no fever', 'now sweating a lot and my left arm hurts']], [['what are my allergies', 'I ate prawns and my throat is closing']], [['my chest', 'it is paining']],
  ])('still an emergency: %j', async (said) => expect(starts(await hear(said))).toBe(true))
})

it('her open question is asked again whole, with "Dr." in it', async () => {
  const history: ChatTurn[] = [{ id: 'u', at: NOW.getTime() - 40_000, role: 'user', text: 'my ear hurts', lang: 'en' }, { id: 's', at: NOW.getTime() - 20_000, role: 'sara', text: 'Please talk to a doctor today. Shall I call Dr. Ramesh Kumar?', lang: 'en' }]
  expect((await respond(input('I do not have chest pain', { history }))).text).toBe('Good to know. Shall I call Dr. Ramesh Kumar?')
})
