// The answer fits the person in the profile: no pregnancy for a man, a child or Lakshmi (68), and an illness adds a line or raises the warning.
import { describe, expect, it } from 'vitest'
import type { BrainReply, ChatTurn, Profile } from '../core/types'
import { PREGNANCY, swap, WATER } from './health/fit'
import { TOPICS } from './health'
import { respond } from './index'
import signs from './signs.ts?raw'
import { demoState, input, NOW } from './test-fixtures'

type Who = Partial<Profile>
const lakshmi: Who = { age: 68, sex: 'female', conditions: ['High blood pressure', 'Type 2 diabetes'] }
const woman28: Who = { age: 28, sex: 'female' }, man20: Who = { age: 20, sex: 'male' }, nobody: Who = {}
const heart60: Who = { age: 60, sex: 'male', conditions: ['Heart disease'] }, chemo45: Who = { age: 45, sex: 'female', conditions: ['Breast cancer, chemotherapy'] }
const girl11: Who = { age: 11, sex: 'female', conditions: ['Type 1 diabetes'] }, stroke70: Who = { age: 70, sex: 'female', conditions: ['Stroke in 2024'] }
const dial75: Who = { age: 75, sex: 'male', conditions: ['Kidney failure, dialysis'] }
const six = [man20, heart60, chemo45, girl11, stroke70, dial75]

async function talk(who: Who, ...said: string[]): Promise<BrainReply[]> {
  const state = { ...demoState(), medicines: [], profile: { name: 'Asha', conditions: [], allergies: [], language: 'en', onboarded: true, ...who } as Profile }
  const history: ChatTurn[] = [], replies: BrainReply[] = []
  for (const u of said) {
    const r = await respond(input(u, { history: [...history], state }))
    replies.push(r)
    history.push({ id: 'u', role: 'user', text: u, lang: r.lang, at: NOW.getTime() - 60_000 }, { id: 's', role: 'sara', text: r.text, lang: r.lang, at: NOW.getTime() - 60_000 })
  }
  return replies
}
const last = async (who: Who, ...said: string[]) => (await talk(who, ...said)).at(-1)!
const level = (r: BrainReply) => (r.actions.some((a) => a.type === 'emergency.start') ? 'red' : r.source === 'emergency' ? 'amber' : 'none')
const PREG = /pregnan|\bperiods?\b|నెలసరి|పీరియడ్|గర్భవ|గర్భిణ|గర్భం|గర్భంలో|ప్రెగ్నె/i
const HOSPITAL = /hospital now|ఇప్పుడే ఆసుపత్రికి/
const PLENTY = /plenty of|eight to ten|నీళ్ళు బాగా తాగండి|ఎక్కువగా తాగండి/
const SIX_SAID = ["I'm feeling weak today", 'I have fever', 'my temperature is 38.2', 'I have a headache', 'my legs are swollen', 'how much water should I drink',
  'I have stomach pain', 'నాకు ఈరోజు నీరసంగా ఉంది', 'నాకు జ్వరం వచ్చింది', 'నాకు తలనొప్పిగా ఉంది', 'నాకు కడుపు నొప్పిగా ఉంది', 'నా కాళ్ళు వాచాయి', 'రోజుకు ఎన్ని నీళ్ళు తాగాలి']

describe('no pregnancy for somebody who cannot be pregnant', () => {
  it('a headache "since yesterday" does not sound like a pregnancy', async () => {
    for (const p of [lakshmi, man20, woman28]) expect((await last(p, 'naaku tala noppi ga undi', 'ninnati nundi undi')).text).not.toMatch(/గర్భ/)
  })
  it('a pregnancy told without the word is still found', async () => {
    expect((await last(woman28, 'పొట్ట పెరిగే కొద్దీ చర్మం సాగి చారలు పడుతున్నాయి గోకాలనిపిస్తోంది')).text).toMatch(/గర్భ/)
    expect((await last(woman28, 'ammo ninna nundi naa kaallu baaga ubbi poyayi, tala koodaa noppi, kallu mabbu')).text).toMatch(/గర్భ/)
  })
  it('an English question after a Telugu one gets English', async () => {
    expect((await last(lakshmi, 'నాకు తలనొప్పిగా ఉంది', 'my sugar is 150')).lang).toBe('en')
    expect((await last(lakshmi, 'నాకు తలనొప్పిగా ఉంది', '8')).lang).toBe('te')
  })
  it('an empty stomach is not a pregnancy ("ఖాళీ కడుపుతో" holds "కడుపుతో")', async () => {
    for (const p of [lakshmi, woman28]) for (const u of ['ఖాళీ కడుపుతో ఉంటే నొప్పి', 'khaali kadupu tho unte noppi, edaina tinte taggipotundi']) expect((await last(p, u)).text, u).toMatch(/ఎసిడిటీ/)
  })
  it('every sentence of both tables is still there in the texts, word for word', () => {
    const texts = [...TOPICS.flatMap((t) => [t.en, t.te]), signs]
    for (const table of [PREGNANCY, WATER]) {
      let now = texts
      const lost: string[] = []
      for (const row of table) {
        if (!now.some((x) => x.includes(row[0]))) lost.push(row[0])
        now = now.map((x) => swap(x, [row]))
      }
      expect(lost).toEqual([])
    }
  })

  it('no text outside the pregnancy topics names it, but shingles still protects others', () => {
    const about = /pregnan|period|contracep|conceiv|fertil|labour|delivery|breastfeed|abortion|miscarr|folic|caesar|pcos|menopaus|baby|ivf|newborn|sperm|vagin|uter|fibroid|^pms$|menstr|pelvic|nipple|low-sex|bleeding|discharge|breast|copper|emergency-pill|womb|ovul/
    const left = TOPICS.filter((t) => !about.test(t.id) && t.id !== 'shingles' && (PREG.test(swap(t.en, PREGNANCY)) || PREG.test(swap(t.te, PREGNANCY)))).map((t) => t.id)
    expect(left).toEqual([])
  })

  it('Lakshmi, a man, a child: never, in both languages', async () => {
    for (const who of [lakshmi, ...six.filter((x) => x !== chemo45)]) for (const u of SIX_SAID) expect((await last(who, u)).text, u).not.toMatch(PREG)
  })
  it('a woman of 28, or an empty profile: it stays', async () => {
    for (const who of [woman28, nobody]) for (const u of ['I have fever', 'I have a headache', 'నాకు జ్వరం వచ్చింది', 'నాకు తలనొప్పిగా ఉంది']) expect((await last(who, u)).text, u).toMatch(PREG)
  })
  it("on Lakshmi's phone, about somebody else: it stays", async () => {
    for (const u of ['my daughter has a headache', 'మా అమ్మాయికి తలనొప్పిగా ఉంది']) expect((await last(lakshmi, u)).text, u).toMatch(PREG)
  })
  it('"I am pregnant" counts more than the profile', async () => {
    expect((await last(lakshmi, 'I am pregnant and I have a headache')).text).toMatch(PREG)
    expect((await last({ age: 11, sex: 'female' }, 'my period is late')).text).toMatch(PREG)
    expect((await last(lakshmi, 'I am having contractions')).text).toMatch(/labour|pregnan|baby/i)
  })
  it('a question that fits a pregnancy and a fever is about the fever', async () => {
    expect((await last(man20, 'is it safe to take paracetamol for fever')).text).toMatch(/Most fevers/)
  })
  it('the rest of the text and her questions stay', async () => {
    const [a, b, c] = [await last(man20, 'I have a headache'), await last(woman28, 'I have a headache'), await talk(lakshmi, 'I have a headache', 'in the front', 'since morning', 'three', 'no')]
    expect(b.text.length - a.text.length).toBeLessThan(90)
    expect(a.listenAgain).toBe(true)
    expect(c.map((r) => !!r.listenAgain)).toEqual([true, true, true, false, false])
    expect(c[1].text).toBe('I see. How long has this been going on?')
  })
})

describe('an illness in the profile only adds or raises', () => {
  it('fever during cancer treatment: hospital now', async () => {
    for (const u of ['I have fever', 'my temperature is 38.2', 'my temperature is 101', 'I feel hot and shivering with fever', 'నాకు జ్వరం వచ్చింది', 'naaku jwaram vachindi']) {
      const r = await last(chemo45, u)
      expect(level(r), u).not.toBe('none'); expect(r.text, u).toMatch(HOSPITAL)
    }
    expect((await last({ age: 30, conditions: ['Kidney transplant'] }, 'I have fever')).text).toMatch(HOSPITAL)
  })
  it('no false alarm for them', async () => {
    for (const u of ['temperature 98.6', 'my temperature is 99', 'I had fever last month', 'my son has fever', 'I have a headache', 'చలికాలం చర్మం పొడిబారి పొట్టు లేస్తోంది']) expect((await last(chemo45, u)).text, u).not.toMatch(HOSPITAL)
    for (const u of ["i don't have fever today feeling good", 'నాకు జ్వరం రాలేదు', 'my temperature is 98.6 no fever', 'temperature is normal', '98.6 temperature', 'remind me to check my temperature at 8 pm']) expect((await last(chemo45, u)).text, u).not.toMatch(HOSPITAL)
    expect((await last(woman28, 'I have fever')).text).not.toMatch(HOSPITAL)
    for (const c of ['Knee replacement, మోకాలి మార్పిడి', 'Family history of cancer']) expect((await last({ conditions: [c] }, 'I have fever')).text, c).not.toMatch(HOSPITAL)
  })
  it('a fever told in other words, with the illness written the way people write it', async () => {
    for (const c of ['brain tumour, radiation going on', 'carcinoma breast stage 2', 'క్యాన్సర్', 'కిడ్నీ మార్పిడి జరిగింది']) for (const u of ['I have fever', 'it is 101 on the thermometer', 'ఒళ్ళు కాలిపోతోంది', 'fever since last week', 'i have no fever medicine and my fever is 102', 'no fever but shivering badly']) expect((await last({ conditions: [c] }, u)).text, `${c}: ${u}`).toMatch(HOSPITAL)
  })
  it('sick kidneys or a failing heart: never plenty of water, but with stones it stays', async () => {
    for (const who of [dial75, { conditions: ['Heart failure'] }]) for (const u of [...SIX_SAID, 'I have loose motions', 'I am vomiting', 'నాకు విరేచనాలు అవుతున్నాయి']) expect((await last(who, u)).text, u).not.toMatch(PLENTY)
    expect((await last(dial75, 'i drank two glasses of water')).text).not.toMatch(/of 8|goal/)
    expect((await last(dial75, 'how much water should I drink')).text).toContain('the amount your doctor gave you')
    expect((await last({ conditions: ['Kidney stones'] }, 'how much water should I drink')).text).toMatch(/eight to ten/)
  })
  it('weak after an earlier stroke: 112 when it is new or on one side', async () => {
    for (const u of ["I'm feeling weak today", 'my hand is numb']) expect((await last(stroke70, u)).text, u).toContain('You had a stroke before.')
    for (const a of ['since this morning', 'it is new', 'left', 'only on the left side']) expect(level(await last(stroke70, "I'm feeling weak today", a)), a).toBe('red')
    for (const a of ['ఎడమ పక్కనే', 'ఈరోజే మొదలైంది', 'kothaga vachindi']) expect(level(await last(stroke70, 'నాకు నీరసంగా ఉంది', a)), a).toBe('red')
    for (const a of ['since two weeks', 'it is not new', 'yes']) expect(level(await last(stroke70, "I'm feeling weak today", a)), a).toBe('none')
    expect(level(await last(stroke70, 'I have a headache', 'since this morning'))).toBe('none')
    for (const a of ['right one', 'both hands today', 'it just came']) expect(level(await last({ conditions: ['TIA'] }, 'my hand is numb', a)), a).toBe('red')
    for (const a of ['good morning', 'now i am ok', 'what medicines do i take today', 'i ate only now', 'remind me in one hour', 'ఈరోజు ఉపవాసం ఉన్నాను']) expect(level(await last(stroke70, "I'm feeling weak today", a)), a).toBe('none')
    expect(level(await last(stroke70, 'i cannot hold the cup properly', 'yes'))).toBe('red')
    expect((await last(stroke70, 'i cannot hold the cup properly', 'no')).text).toContain('tell your doctor about it today')
    expect((await last(stroke70, "I'm feeling weak today", 'yes')).text).toContain('Did it start today')
    for (const u of ["i can't hold my urine", 'what is my bank balance', "i can't lift heavy things"]) expect((await last(stroke70, u)).text, u).not.toContain('You had a stroke before')
  })
  it('weak with diabetes: check the sugar, and the number alone is enough', async () => {
    expect((await last(lakshmi, "I'm feeling weak today")).text).toContain('check your sugar now if you can')
    expect((await last(lakshmi, "I'm feeling weak today", '160')).text).toMatch(/sugar of 160/)
    expect(level(await last(lakshmi, "I'm feeling weak today", 'it is 55'))).not.toBe('none')
    expect((await last(lakshmi, 'నాకు నీరసంగా ఉంది', '160')).text).toContain('షుగర్ 160')
    expect((await last(lakshmi, 'my daughter feels weak')).text).not.toContain('You have diabetes')
    for (const [u, a] of [['feeling dizzy', '58'], ['కళ్ళు తిరుగుతున్నాయి', '55'], ["I'm feeling weak today", 'sixty five']]) expect((await last(lakshmi, u, a)).text, u).toMatch(/low sugar|షుగర్ తక్కువ/)
    expect((await last(lakshmi, "I'm feeling weak today", "I don't have a machine")).text).toMatch(/^All right. If you also sweat/)
    expect((await last(lakshmi, "I'm feeling weak today", 'I will check')).text).toMatch(/^Good. Take your time/)
    expect((await last(lakshmi, "I'm feeling weak today", 'I will check', '58')).text).toMatch(/low sugar 58/)
    // a number after the oxygen, a fever or the BP was named is that, not the sugar
    expect(level(await last(lakshmi, "I'm feeling weak today", 'checking oxygen now', '88'))).toBe('red')
    expect((await last(lakshmi, "I'm feeling weak today", 'i have fever also', '102')).text).not.toMatch(/sugar of 102/)
    expect((await last(lakshmi, "I'm feeling weak today", 'let me check bp', '190')).text).toMatch(/very high BP 190/)
    const all = await last({ conditions: ['Sugar', 'Heart problem', 'CKD'] }, "I'm feeling weak today")
    expect(all.text).toContain('check your sugar now'); expect(all.text).toContain('With your heart condition'); expect(all.text).not.toContain('With your kidney condition')
  })
  it('"gas in my chest" with a sick heart is chest pain', async () => {
    expect(level(await last({ conditions: ['heart attack 2020, heartburn'] }, 'feeling gas in chest'))).toBe('red')
    expect(level(await last(man20, 'feeling gas in chest'))).toBe('none')
    expect(level(await last({ conditions: ['Heart disease'] }, 'my new shirt is a little tight at the chest'))).toBe('none')
    expect(level(await last(nobody, "can't breathe when lying flat"))).toBe('red')
  })
  it('weak or swollen legs with a sick heart: the doctor today, also at the end', async () => {
    for (const u of ["I'm feeling weak today", 'my legs are swollen']) expect((await last(heart60, u)).text, u).toContain('talk to a doctor today')
    const r = await talk(heart60, "I'm feeling weak today", 'since morning', 'no')
    expect(r.at(-1)!.text).toContain('talk to a doctor today')
    expect(r[1].text).not.toContain('With your heart condition') // said once
  })
  it('the healthy man of 20 hears none of these lines', async () => {
    for (const u of SIX_SAID) expect((await last(man20, u)).text, u).not.toMatch(/stroke before|heart condition|kidney condition|You have diabetes|hospital now/)
  })
})

describe('"mashhur is 150"', () => {
  it('she asks, and takes one word as the answer', async () => {
    const [a, b] = await talk(lakshmi, 'mashhur is 150', 'sugar')
    expect(a.text).toBe('I heard 150. Is that your sugar, or your BP?'); expect(a.listenAgain).toBe(true)
    expect(b.text).toMatch(/sugar of 150/)
    expect((await last(lakshmi, 'mashhur is 150', 'BP')).text).toMatch(/blood pressure of 150/)
    expect((await last(lakshmi, 'మషూర్ 150', 'షుగర్')).text).toContain('షుగర్ 150')
    expect(level(await last(lakshmi, 'mashhur is 45', 'sugar'))).not.toBe('none')
  })
  it('not for a weight, an age or a temperature, and "I do not know" ends it', async () => {
    for (const u of ['my weight is 65', 'my temperature is 99', 'my age is 68', 'my sugar is 150', 'my bp is 150 by 90', 'Telma 40', 'క్రోసిన్ 500']) expect((await last(lakshmi, u)).text, u).not.toMatch(/^I heard|అని వినిపించింది/)
    for (const u of ['ambulance is 108', 'cholesterol is 240', 'petrol is 110', 'she is 68', 'balance is 500']) expect((await last(lakshmi, u)).text, u).not.toMatch(/^I heard/)
    for (const a of ["I don't know", 'not bp', 'no sugar', 'షుగర్ కాదు']) expect((await last(lakshmi, 'mashhur is 150', a)).text, a).toMatch(/Tell me once more|ఇంకోసారి/)
    expect((await last(lakshmi, 'mashhur is 45', 'bp', 'bp')).text).not.toMatch(/I heard/)
  })
})

describe('"in the front" of a headache', () => {
  it('a position alone never leads to another part of the body', async () => {
    expect((await last(woman28, 'I have a headache', 'in the front')).text).not.toMatch(/shin/i)
    for (const a of ['left side', 'left leg']) expect((await last(woman28, 'my leg hurts', a)).text, a).toContain('Tell me the place in one word')
    expect((await last(woman28, 'I have stomach pain', 'bottom right')).text).toMatch(/appendix/)
    expect((await last(woman28, 'I have stomach pain', 'lower right side')).text).toMatch(/appendix/)
  })
})
