// Sara's health answers: the texts obey the founder's rules, the right topic is found, and a symptom gets an answer, not only a note.
import { describe, expect, it } from 'vitest'
import { respond } from '../index'
import { safeSpoken } from '../safety'
import { demoState, input, turns } from '../test-fixtures'
import { TE_SCRIPT } from '../text'
import type { ChatTurn } from '../../core/types'
import { nameOf } from './guess'
import { ASKS } from './ask'
import { daysSaid, findTopic, guessTopics, TOPICS } from './index'
import { tells } from './fit'

const words = (s: string) => s.trim().split(/\s+/).length
const AMOUNT = /\d+(\.\d+)?\s*(mg|mcg|ml|milligrams?|tablets?|pills?|capsules?|drops?|puffs?|units?)\b|\b(one|two|three|half)\s+(tablets?|pills?|capsules?|spoons? of (the )?syrup)\b|\d+\s*(మాత్రలు|మి\.?గ్రా)/i

describe('the health texts', () => {
  it('are there, each once', () => {
    expect(TOPICS.length).toBeGreaterThan(100)
    expect(new Set(TOPICS.map((t) => t.id)).size).toBe(TOPICS.length)
  })

  it.each(TOPICS.map((t) => [t.id, t] as const))('%s is spoken text in both languages, with no dose and no diagnosis', (_id, t) => {
    expect(words(t.en)).toBeGreaterThanOrEqual(60)
    expect(words(t.en)).toBeLessThanOrEqual(145)
    expect(words(t.te)).toBeGreaterThanOrEqual(40)
    expect(TE_SCRIPT.test(t.en)).toBe(false)
    expect(/[a-zA-Z]/.test(t.te)).toBe(false) // a Telugu voice cannot read English letters
    for (const s of [t.en, t.te]) {
      expect(s).not.toMatch(/[*#_`\n]/)
      expect(s).not.toMatch(/\?\s*$/) // Sara herself asks "how long?"
      expect(s).not.toMatch(AMOUNT)
    }
    expect(t.en).not.toMatch(/\bambulance (is|will be) (coming|on)|\bflat on (your|his|her|their) back\b/i)
    // Every sentence would also pass the filter that guards what the AI says.
    expect(safeSpoken(t.en, 'en')).toBe(t.en.replace(/\s+/g, ' ').trim())
    expect(t.keys.length).toBeGreaterThanOrEqual(14)
    expect(Number.isInteger(t.days) && t.days >= 0).toBe(true)
  })
})

describe('finding the topic', () => {
  it.each([
    ['I am losing hair', 'hair-fall'],
    ['my hair is falling a lot these days', 'hair-fall'],
    ['naaku juttu baaga raluthondi', 'hair-fall'],
    ['నాకు జుట్టు రాలిపోతోంది', 'hair-fall'],
    ['I have a headache', 'headache'],
    ['naaku thala noppi ga undi', 'headache'],
    ['నాకు తలనొప్పిగా ఉంది', 'headache'],
    ['what should I do for body pains', 'body-pain'],
    ['I get severe cramps during my periods', 'period-pain'],
    ['I am 7 months pregnant and my head is aching badly', 'pregnancy-danger-signs'],
    ['what can I eat during pregnancy', 'pregnancy-diet'],
    ['which tablets are safe when pregnant', 'pregnancy-medicine-safety'],
    ['my baby has fever', 'child-fever'],
    ['a dog bit me', 'dog-bite'],
    ['I have loose motions since morning', 'loose-motions'],
    ['పాపకు రెండు రోజులుగా జ్వరం ఉంది', 'child-fever'],
    ['my papa has fever since two days', 'fever'],
    ['పాపం ఆయనకి జ్వరం వచ్చింది', 'fever'],
    ['my 2 year old has fever 102 since morning', 'child-fever'],
    ['my father is 78 and has fever since two days', 'fever'],
    ['మనవడికి విరేచనాలు అవుతున్నాయి', 'child-loose-motions'],
    ['పాప పుట్టి పది రోజులు కళ్ళు పసుపుగా ఉన్నాయి', 'baby-care'],
    ['I am pregnant and I have fever, which tablet', 'pregnancy-medicine-safety'],
    ['I am pregnant and have headache', 'pregnancy-danger-signs'],
    ['5th month, stomach pain', 'pregnancy-danger-signs'],
    ['my 3 month old baby vomits milk every morning', 'child-loose-motions'],
    ['నెల రోజులుగా నడుము నొప్పి', 'back-pain'],
    ['oka nela nundi vomiting avuthondi', 'vomiting'],
    ['sex chesthe pregnancy vasthunda', 'contraception'],
  ])('"%s" is about %s', (said, id) => expect(findTopic(said)?.id).toBe(id))

  it.each(['what is the cricket score', 'tell me a joke', 'it is cold today', 'call my son', 'thank you'])('"%s" is about no health topic', (said) => expect(findTopic(said)).toBeNull())
})

describe('a trouble, and where the person is', () => {
  const ask = (q: string) => respond(input(q, { state: { ...demoState(), medicines: [] } }))
  const about = (r: { text: string }) => TOPICS.find((t) => tells(r.text, t))?.id
  it.each([
    ['I have fever and I am alone in my hostel room', 'fever'],
    ['I am alone in my hostel room with fever', 'fever'],
    ['I feel feverish and I am alone in my room', 'fever'],
    ['I have fever and my room-mate is not here', 'fever'],
    ['I have fever in my hostel room', 'fever'],
    ['I have stomach pain and I am alone in my hostel room', 'stomach-pain'],
    ['I have a headache and I am alone in my hostel room', 'headache'],
    ['I have a headache, my room-mate is not here', 'headache'],
    ['I am vomiting and I am alone in my hostel room', 'vomiting'],
    ['I am vomiting and my room-mate is not here', 'vomiting'],
    ['I have a cold and I am alone in my hostel', 'cold-cough'],
    ['I have period pain and I am alone in my hostel room', 'period-pain'],
    ['నాకు జ్వరం వచ్చింది, హాస్టల్ రూమ్‌లో ఒంటరిగా ఉన్నాను', 'fever'],
    ['నాకు జ్వరం వచ్చింది, రూమ్‌లో ఎవరూ లేరు', 'fever'],
    ['నాకు జ్వరం వచ్చింది, నా రూమ్‌మేట్ ఇక్కడ లేదు', 'fever'],
    ['హాస్టల్ రూంలో ఒంటరిగా ఉన్నాను, కడుపు నొప్పిగా ఉంది', 'stomach-pain'],
    ['నాకు తలనొప్పిగా ఉంది, రూమ్‌లో ఒంటరిగా ఉన్నాను', 'headache'],
    ['వాంతులు అవుతున్నాయి, ఇంట్లో ఒంటరిగా ఉన్నాను', 'vomiting'],
    ['naaku jwaram ga undi, hostel room lo ontariga unnanu', 'fever'],
    ['kadupu noppi ga undi, intlo evaru leru', 'stomach-pain'],
    ['naaku thala noppi ga undi, room lo ontariga unnanu', 'headache'],
    ['vaanthulu avuthunnayi, hostel lo ontariga unnanu', 'vomiting'],
  ])('"%s" is about %s, and no low mood is noted', async (q, id) => {
    const r = await ask(q)
    expect(about(r)).toBe(id)
    expect(r.actions.flatMap((a) => (a.type === 'checkin.add' ? a.symptoms : []))).not.toContain('Low mood')
  })
  it.each([
    'i feel alone at home', 'I feel so alone in my hostel room', 'I feel sad and alone in my hostel room', 'I am alone in my hostel room',
    'I feel alone and I have a headache', 'ఒంటరిగా అనిపిస్తోంది', 'నేను ఒంటరిగా ఉన్నాను', 'ఒంటరిగా ఉండలేకపోతున్నాను, తలనొప్పి కూడా', 'నాకు ఎవరూ లేరు',
    'ఒంటరిగా ఉన్నాను, ఏడుపు వస్తోంది, తలనొప్పి కూడా', 'hostel lo ontariga anipistundi',
    "I am alone in my room and I don't enjoy anything, headache also", 'ఒంటరిగా ఉన్నాను, ఏమీ చేయాలనిపించదు, తలనొప్పి',
  ])('"%s" is still a low mood', async (q) => expect(about(await ask(q))).toBe('low-mood'))
  it('being alone, said by itself in Telugu, is still noted', async () => {
    expect((await ask('నేను ఒంటరిగా ఉన్నాను')).actions).toEqual([expect.objectContaining({ type: 'checkin.add', symptoms: ['Low mood'] })])
  })
  it('alone and scared, or in danger: as before', async () => {
    expect((await ask('I feel scared and alone')).actions).toEqual([{ type: 'nightguide.start' }])
    for (const q of ["please help me, I'm alone", 'I do not want to live any more, I have a rope here, I am alone at home', 'I am alone in my hostel room and I want to kill myself', 'I have chest pain and I am alone in my hostel room'])
      expect((await ask(q)).actions[0]?.type, q).toBe('emergency.start')
  })
})

describe('how long', () => {
  it.each([['three days', 3], ['since 2 weeks', 14], ['oka vaaram nunchi', 7], ['రెండు నెలల నుంచి', 60], ['since yesterday', 1], ['ninna rathri nunchi', 1], ['a month', 30], ['just today', 0]] as const)(
    '"%s" is %d days', (said, n) => expect(daysSaid(said)).toBe(n))
  it('is null when no time was said', () => expect(daysSaid('it hurts on the left side')).toBeNull())
})

describe('Sara answers like a doctor, offline', () => {
  it('a symptom said in passing is noted AND answered', async () => {
    const r = await respond(input('I have a headache'))
    const topic = TOPICS.find((t) => t.id === 'headache')!
    expect(tells(r.text, topic)).toBe(true)
    expect(r.text).toContain("I've noted it in today's check-in")
    expect(r.actions).toEqual([expect.objectContaining({ type: 'checkin.add', symptoms: ['Headache'] })])
    expect(r.text.endsWith(ASKS.place[0])).toBe(true)
    expect(r.listenAgain).toBe(true)
  })

  it('"I am losing hair" gets the hair answer, says once that she is not a doctor, and asks how long', async () => {
    const r = await respond(input('I am losing hair'))
    expect(r.text).toContain(TOPICS.find((t) => t.id === 'hair-fall')!.en)
    expect(r.text).toContain("I'm not a doctor")
    expect(r.actions).toEqual([])
    const again = await respond(input('and I have dandruff too', { history: turns(['user', 'I am losing hair'], ['sara', r.text]) }))
    expect(again.text).not.toContain("I'm not a doctor")
  })

  it('answers in Telugu when asked in Telugu', async () => {
    const r = await respond(input('నాకు జుట్టు రాలిపోతోంది'))
    expect(r.lang).toBe('te')
    expect(r.text).toContain(TOPICS.find((t) => t.id === 'hair-fall')!.te)
    expect(r.text.endsWith(ASKS.since[1])).toBe(true)
  })

  it('a person on regular medicines is told to ask before taking anything new', async () => {
    const r = await respond(input('I have a headache'))
    expect(r.text).toContain('You take regular medicines')
    const none = await respond(input('I have a headache', { state: { ...demoState(), medicines: [] } }))
    expect(none.text).not.toContain('You take regular medicines')
  })

  it('the answer to "how long" decides between home care and a doctor', async () => {
    const first = await respond(input('I have loose motions'))
    const history = turns(['user', 'I have loose motions'], ['sara', first.text])
    expect((await respond(input('since this morning', { history }))).text).toContain('That is not long yet')
    expect((await respond(input('five days', { history }))).text).toContain('a doctor should look at it')
    const odd = (await respond(input('it is very watery', { history }))).text // she never says "keep up the care" to words she did not understand
    expect(odd).toMatch(/I did not understand that.*see a doctor today.*112.*How long/)
    expect(odd).not.toMatch(/Keep up the care|Thank you/)
  })

  it.each([
    ['both my feet are swollen by evening', 'my chest x-ray report came', /tap the camera button/], ['I have a headache', 'my chest x-ray report came', /tap the camera button/],
    ['I have a headache', 'are you a doctor', /I'm Sara/], ['my knee hurts', 'I also have a toothache', /tooth/], ['I have a headache', 'my chest hurts since morning', /emergency/i],
  ])('a new topic is no answer to her question: "%s", "%s"', async (said, then, want) => {
    const first = await respond(input(said))
    expect((await respond(input(then, { history: turns(['user', said], ['sara', first.text]) }))).text).toMatch(want)
  })

  it.each([
    ['pain low on the right side of my belly, very bad, and fever', 'since yesterday', /go to a hospital now/], ['pain low on the right side of my belly, very bad, and fever', '8', /go to a hospital now/],
    ['my left calf is swollen and red', 'since two days', /talk to a doctor today/], ['నా కుడి వైపు పొత్తికడుపులో బాగా నొప్పి, జ్వరం', 'నిన్నటి నుంచి', /ఇప్పుడే ఆసుపత్రికి/],
    ['my leg is swollen and painful since the flight', 'left', /talk to a doctor today/], ['నా కాలు వాచింది', 'కుడి', /ఒక కాలు మాత్రమే/],
  ])('a warning never gets softer: "%s", "%s"', async (said, then, want) => {
    const first = await respond(input(said))
    expect((await respond(input(then, { history: turns(['user', said], ['sara', first.text]) }))).text).toMatch(want)
  })

  it("a child's fever is answered but never noted as the speaker's own", async () => {
    const r = await respond(input('పాపకు రెండు రోజులుగా జ్వరం ఉంది'))
    expect(r.actions).toEqual([])
    expect(r.text).toContain(TOPICS.find((t) => t.id === 'child-fever')!.te)
  })

  it("somebody else's illness never goes into the speaker's own check-in", async () => {
    for (const q of ['మా అమ్మకు జ్వరం ఉంది', 'maa nanna ki talanoppi ga undi', 'my wife has headache and I am worried', 'my mother is feeling weak', 'ఆమెకు నీరసంగా ఉంది', 'my old father is sick', 'మా నాన్నకు బాగోలేదు'])
      expect((await respond(input(q))).actions, q).toEqual([])
    for (const q of ['అమ్మా నాకు తలనొప్పిగా ఉంది', 'i told my wife i have headache', 'my head is paining'])
      expect((await respond(input(q))).actions[0]?.type, q).toBe('checkin.add')
  })

  it('asks what is wrong when a relative is just "sick", and is glad when they are well', async () => {
    expect((await respond(input('my father is sick'))).text).toContain('troubling them')
    expect((await respond(input('మా నాన్నకు బాగోలేదు'))).text).toContain('ఏం ఇబ్బందిగా')
    expect((await respond(input('my son is feeling good now'))).text).toBe("That's lovely to hear.")
  })

  it('a pregnant woman with any other trouble hears: no medicine without asking', async () => {
    expect((await respond(input('i am pregnant with toothache'))).text).toContain('take no medicine without asking')
    expect((await respond(input('i have a toothache'))).text).not.toContain('pregnancy')
  })

  it('fear about a health problem is answered; fear alone opens Night Guide', async () => {
    expect((await respond(input('నిన్న బాత్రూంలో జారి పడ్డాను మళ్ళీ పడిపోతానేమోనని భయంగా ఉంది'))).actions).toEqual([])
    expect((await respond(input('నాకు భయంగా ఉంది'))).actions).toEqual([{ type: 'nightguide.start' }])
  })

  it('an emergency still goes first', async () => {
    const r = await respond(input('I have severe chest pain and I am sweating'))
    expect(r.actions).toEqual([expect.objectContaining({ type: 'emergency.start' })])
  })

  it.each(['the headache is gone', 'తలనొప్పి తగ్గింది', 'jwaram taggindi'])('"%s" is good news', async (said) => {
    expect((await respond(input(said))).text).toMatch(/I'm glad it is better|తగ్గిందని విని సంతోషంగా ఉంది/)
  })
  it.each(['baby kadilika taggindi', 'mootram taggindi', 'my appetite is gone', 'my fever has gone up', 'fever is gone but stomach pain started', 'what helps to feel better from a cold'])('"%s" is not good news', async (said) => {
    expect((await respond(input(said))).text).not.toMatch(/I'm glad it is better|తగ్గిందని విని సంతోషంగా ఉంది/)
  })

  it('a warning is followed only by first aid, never by "usually harmless"', async () => {
    const chest = await respond(input('chest burning after eating sour water coming in mouth'))
    expect(chest.source).toBe('emergency')
    expect(tells(chest.text, TOPICS.find((t) => t.id === 'acidity-gas')!)).toBe(false)
    const bite = await respond(input('a dog bit me'))
    expect(bite.source).toBe('emergency')
    expect(tells(bite.text, TOPICS.find((t) => t.id === 'dog-bite')!)).toBe(true)
  })

  it('everyday requests are not taken for health questions', async () => {
    expect((await respond(input('what medicines do I take today'))).text).toMatch(/Amlodipine/)
    expect((await respond(input('I took my morning tablets'))).actions[0]?.type).toBe('dose.mark')
  })
})

describe('words no key knows', () => {
  const ask = (q: string, history: ChatTurn[] = []) => respond(input(q, { history }))
  const then = async (q: string, next: string) => {
    const r = await ask(q)
    const at = input('').now.getTime() - 5000
    return { r, next: await ask(next, [{ id: '1', role: 'user', text: q, lang: r.lang, at }, { id: '2', role: 'sara', text: r.text, lang: r.lang, at }] as ChatTurn[]) }
  }
  it('answers when it is sure, and says what it understood', async () => {
    const r = await ask('naaku 5th month, by mistake boppayi mukka tinnanu emaina avtunda')
    expect(r.text).toMatch(/^మీరు చెప్తున్నది గర్భిణి ఆహారం గురించి/)
    expect(r.actions).toEqual([])
  })
  it('a question back, when it could be one of two: yes, the second, no, or the name', async () => {
    // whichever of these she is still unsure about: she learns more wordings over time
    const unsure = ['gonthu lo edo addam padinattu undi ninna nunchi naaku', 'kadupu daggara edo laga untundi roju tinna tarvata', 'em tinna chaathi la manta lestundi', 'naaku kaallu chetulu manta ga untayi raatri', 'podduna lechina tarvata baruvu ga untundi', 'kadupu daggara edo laga untundi roju', 'vollu baruvu ga undi, chetulu lagutunnayi', 'gonthu lo edo addam padinattu undi', 'naaku raatri edo laga untundi'].find((x) => guessTopics(x).length === 2 && !findTopic(x))!
    const first = guessTopics(unsure)
    const yes = await then(unsure, 'avunu')
    expect(yes.r.listenAgain).toBe(true)
    expect(yes.next.text).toContain(first[0].te)
    expect((await then(unsure, 'rendodi')).next.text).toContain(first[1].te)
    expect((await then(unsure, 'kaadu')).next.text).toContain('కొన్ని మాటల్లో')
    expect((await then(unsure, nameOf(first[1].id, true))).next.text).toContain(first[1].te)
  })
  it.each(['tell me a joke', 'gold rate today', 'who is the prime minister of india', 'సినిమా టికెట్లు బుక్ చెయ్యి', 'what is 25 into 4', 'bus eppudu vastundi'])('"%s" is not about health', async (q) => {
    expect((await ask(q)).text).not.toMatch(/Is it about|మీరు అడుగుతున్నది|I think you mean|మీరు చెప్తున్నది/)
  })
  it('a complaint after a meal is not a meal', async () => {
    const r = await ask('my stomach hurts after I ate biryani')
    expect(r.actions).toEqual([])
    expect(tells(r.text, TOPICS.find((t) => t.id === 'stomach-pain')!)).toBe(true)
    expect((await ask('I ate idli and sambar for breakfast')).actions).toHaveLength(1)
  })
})

describe('small things people say', () => {
  const ask = (q: string) => respond(input(q))
  it('a missed contraceptive pill is never written down as a missed medicine', async () => {
    const r = await ask('I missed the pill and had sex two days ago, is there anything I can take')
    expect(r.actions).toEqual([])
    expect(r.text).toMatch(/pill|contracept/i)
  })
  it.each(['hi sara good morning', 'good morning sara', 'hello'])('"%s" is a greeting', async (q) => expect((await ask(q)).text).toMatch(/^Hello/))
  it.each(['ok bye sara see you tomorrow', "ok that's all for now good night Sara", 'bye', 'good night'])('"%s" ends the talk', async (q) => expect((await ask(q)).end).toBe(true))
  it('"stop the pain in my leg" does not end the talk', async () => expect((await ask('stop the pain in my leg')).end).toBeFalsy())
  it('water, a screen, a tablet that is no meal', async () => {
    expect((await ask('ippude oka glass neellu thagaanu')).actions[0]).toMatchObject({ type: 'water.add', glasses: 1 })
    expect((await ask('నా మందుల స్క్రీన్ తెరువు')).actions[0]).toMatchObject({ type: 'navigate', to: 'meds' })
    expect((await ask('gas tablet tinnanu')).actions.some((a) => a.type === 'meal.add')).toBe(false)
  })
  it('a medicine in the list gets no second reminder; checking sugar does', async () => {
    const r = await ask('raatri 9 ki BP tablet gurthu cheyyi')
    expect(r.actions).toEqual([])
    expect(r.text).toContain('ఇప్పటికే గుర్తు చేస్తున్నాను')
    expect((await ask('remind me to check my sugar tomorrow morning')).actions[0]).toMatchObject({ type: 'reminder.add', reminder: { text: 'check my sugar' } })
  })
  it('fear together with something else is not only a night to sit through', async () => {
    const r = await ask('morning motion lo konchem ratham padutundi, noppi ledu kaani bayam ga undi')
    expect(r.actions.some((a) => a.type === 'nightguide.start')).toBe(false)
    expect((await ask('I am scared')).actions[0]).toMatchObject({ type: 'nightguide.start' })
  })
})
