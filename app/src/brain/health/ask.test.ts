// One question at a time, like a doctor. The warnings come first: at every answer, and over everything said so far.
import { describe, expect, it } from 'vitest'
import type { BrainReply, ChatTurn } from '../../core/types'
import { respond } from '../index'
import { demoState, input, NOW } from '../test-fixtures'
import { ASKS, factsIn, type Ask } from './ask'
import { TOPICS } from './index'
import { tells } from './fit'

const state = { ...demoState(), medicines: [] }
/** Says one sentence after another, and gives back every reply. */
async function talk(...said: string[]): Promise<BrainReply[]> {
  const history: ChatTurn[] = []
  const replies: BrainReply[] = []
  for (const u of said) {
    const r = await respond(input(u, { history: [...history], state }))
    replies.push(r)
    history.push({ id: 'u', role: 'user', text: u, lang: r.lang, at: NOW.getTime() - 60_000 }, { id: 's', role: 'sara', text: r.text, lang: r.lang, at: NOW.getTime() - 60_000 })
  }
  return replies
}
const asked = (r: BrainReply) => (Object.keys(ASKS) as Ask[]).filter((a) => ASKS[a].some((q) => r.text.includes(q)))
const about = (r: BrainReply) => TOPICS.find((t) => tells(r.text, t))?.id
const level = (r: BrainReply) => (r.actions.some((a) => a.type === 'emergency.start') ? 'red' : r.source === 'emergency' ? 'amber' : 'none')

describe('one question at a time', () => {
  it('place, side, since when, how strong, does it stop you, and then what to do', async () => {
    const r = await talk('my leg hurts', 'the calf', 'left', 'three days', 'six', 'no')
    expect(r.map(asked)).toEqual([['place'], ['side'], ['since'], ['strong'], ['stops'], []])
    expect(r.map(about)).toEqual([undefined, 'calf-pain', undefined, undefined, undefined, undefined])
    expect(r[5].text).toContain('on the left, for 3 days, 6 out of 10')
    expect(r.slice(0, 5).every((x) => x.listenAgain)).toBe(true)
  })

  it('the same in Telugu, also when the answers are typed in English letters', async () => {
    const r = await talk('నా కాలు నొప్పిగా ఉంది', 'మోకాలు', 'kudi', 'రెండు వారాలుగా', 'aaru', 'అవును, మెట్లు ఎక్కలేకపోతున్నాను')
    expect(r.map(asked)).toEqual([['place'], ['side'], ['since'], ['strong'], ['stops'], []])
    expect(r.every((x) => x.lang === 'te')).toBe(true)
    expect(about(r[1])).toBe('knee-joint-pain')
    expect(r[5].text).toContain('కుడి వైపు, 2 వారాలుగా, నొప్పి పదికి 6')
    expect(r[5].text).toContain('డాక్టర్')
  })

  it('never asks what was already said', async () => {
    expect((await talk('my left knee hurts since two months')).map(asked)).toEqual([['strong']])
    const r = await talk('I have loose motions for five days')
    expect(asked(r[0])).toEqual([])
    expect(r[0].text).toContain('a doctor should look at it')
  })

  it('an age or a month of pregnancy is not how long it lasts', async () => {
    expect(factsIn('my 3 year old has ear pain', NOW).since).toBeUndefined()
    expect(factsIn('6 months pregnant with back pain', NOW).since).toBeUndefined()
    expect(factsIn('3 సంవత్సరాల పాపకు చెవి నొప్పి', NOW).since).toBeUndefined()
    expect(factsIn('3 సంవత్సరాల పాపకు రెండు రోజులుగా చెవి నొప్పి', NOW).since).toBe(2)
  })

  it.each<[string, Ask, object]>([
    ['left side', 'side', { side: 'left' }], ['రెండు వైపులా', 'side', { side: 'both' }], ['rendu', 'side', { side: 'both' }], ['edama', 'side', { side: 'left' }],
    ['since Sunday', 'since', { since: (NOW.getDay() + 7) % 7 || 7 }], ['ninnati nunchi', 'since', { since: 1 }], ['fifteen days', 'since', { since: 15 }], ['in the morning it started', 'since', { since: 0 }],
    ['maybe 6 or 7', 'strong', { strong: 7 }], ['ఎనిమిది', 'strong', { strong: 8 }], ['8 out of 10', 'strong', { strong: 8 }], ['a little', 'strong', { strong: 2 }], ['chala ekkuva', 'strong', { strong: 8 }], ['bharinchaleka pothunna', 'strong', { strong: 10 }],
    ['no, I can walk', 'stops', { stops: false }], ["yes, I can't sleep", 'stops', { stops: true }], ['పెద్దగా లేదు', 'stops', { stops: false }], ['avunu', 'stops', { stops: true }],
  ])('"%s" to "%s" is understood', (said, ask, facts) => expect(factsIn(said, NOW, ask)).toMatchObject(facts))

  it('"two days" is no strength of pain', () => expect(factsIn('since two days', NOW, 'strong').strong).toBeUndefined())

  it('weak pain needs no last question; very strong pain, or pain that stops them, needs a doctor today', async () => {
    const weak = await talk('I have toothache', 'since yesterday', 'two')
    expect(asked(weak[2])).toEqual([])
    expect(weak[2].text).toContain('That is not long yet')
    expect((await talk('I have toothache', 'since yesterday', 'ten'))[2].text).toContain('needs a doctor today')
    expect((await talk('I have back pain', 'lower back', 'since yesterday', '8', 'yes'))[4].text).toContain('needs a doctor today')
    expect((await talk('I have back pain', 'lower back', 'since yesterday', '5', 'yes'))[4].text).toContain('in the next day or two')
  })

  it('the place can lead to another answer', async () => {
    expect(about((await talk('my stomach hurts', 'lower right side'))[1])).toBe('appendix-pain')
    expect(about((await talk('my stomach hurts', 'on the right under the ribs'))[1])).toBe('gallbladder-pain')
    expect(about((await talk('కడుపు నొప్పిగా ఉంది', 'కుడి వైపు కింద'))[1])).toBe('appendix-pain')
    expect(about((await talk('my stomach hurts', 'in the middle', 'I am pregnant'))[2])).toBe('pregnancy-danger-signs')
  })

  it('a place she did not catch is asked once more, then she goes on', async () => {
    const r = await talk('my leg hurts', 'hmm that thing', 'the knee')
    expect(r.map(asked)).toEqual([['place'], ['place'], ['side']])
    expect(about((await talk('my leg hurts', 'hmm that thing', 'that thing'))[2])).toBeTruthy()
  })

  it('the person can leave, not know, or be better', async () => {
    const left = await talk('my ear hurts', 'left', 'stop')
    expect(asked(left[2])).toEqual([])
    expect(left[2].listenAgain).toBe(false)
    expect(asked((await talk('నా చెవి నొప్పిగా ఉంది', 'చాలు'))[1])).toEqual([])
    expect(asked((await talk('my ear hurts', "I don't know"))[1])).toEqual(['since'])
    expect((await talk('my ear hurts', 'left', 'it is gone now'))[2].text).toContain("I'm glad")
  })

  it('a new trouble or a wish of their own wins over her question', async () => {
    expect(about((await talk('my ear hurts', 'I also have loose motions'))[1])).toBe('loose-motions')
    expect((await talk('my ear hurts', 'left', 'call my son'))[2].actions[0]?.type).toBe('contact.call')
    expect((await talk('my ear hurts', 'remind me to drink water at 7'))[1].actions[0]?.type).toBe('reminder.add')
    expect((await talk('my ear hurts', 'left', 'what should I eat today'))[2].text).not.toContain('not long yet')
  })

  it('never more than one question in an answer, for every topic, in both languages', async () => {
    for (const lang of ['en', 'te'] as const) for (const t of TOPICS) {
      const r = await respond(input(t.keys.find((k) => !k.includes('+') && !k.includes('*') && /[ఀ-౿]/.test(k) === (lang === 'te')) ?? t.id, { state }))
      if (level(r) === 'none') expect((r.text.match(/\?/g) ?? []).length, t.id).toBeLessThanOrEqual(1)
    }
  }, 60_000)
})

describe('the warnings come first, also when they are spread over several answers', () => {
  it.each<[string[], 'red' | 'amber']>([
    [['I have pain', 'in my chest'], 'red'],
    [['naaku noppi ga undi', 'gunde lo'], 'red'],
    [['నాకు నొప్పిగా ఉంది', 'ఛాతీలో'], 'red'],
    [['I have pain', 'in my jaw and left arm'], 'red'],
    [['my shoulder hurts', 'left', 'since an hour and I am sweating'], 'red'],
    [['my shoulder hurts', 'left', 'today', 'yes and my jaw too'], 'red'],
    [['naa cheyyi noppi', 'edama cheyyi, chamata padutundi'], 'red'],
    [['I have back pain', 'between the shoulders, tearing'], 'red'],
    [['I have a headache', 'whole head', 'sudden one hour back', '10'], 'red'],
    [['I have a headache', 'all over', 'one hour', 'ten, worst of my life'], 'red'],
    [['I have fever', 'three days, and red spots and my neck is stiff'], 'red'],
    [['my stomach hurts', 'middle', 'two days', '9', 'yes and I vomited blood'], 'red'],
    [['I feel tired', 'since a week', 'yes I fainted twice'], 'red'],
    [['my ear hurts', 'left', 'since yesterday', '8', 'my face is drooping'], 'red'],
    [['my stomach hurts', 'I think about ending my life'], 'red'],
    [['my leg hurts', 'calf', 'left', 'two days, it is swollen and warm'], 'amber'],
    [['నా కాలు నొప్పిగా ఉంది', 'పిక్క', 'ఎడమ', 'రెండు రోజులు, వాచి ఎర్రగా ఉంది'], 'amber'],
    [['my stomach hurts', 'the whole belly, it is hard like a board'], 'amber'],
    [['my stomach hurts', 'right side down and I vomit'], 'amber'],
    [['I have back pain', 'lower', 'two days', '7', 'yes I cannot hold my urine'], 'amber'],
    [['I have back pain', 'lower back', 'my legs are numb'], 'amber'],
    [['nadumu noppi', 'kinda', 'rendu rojulu', '8', 'kaallu thimmiri ga unnayi'], 'amber'],
    [['my knee hurts', 'right', 'since yesterday', '6', 'it is red and hot and I have fever'], 'amber'],
    [['I have cough', 'two days, now blood is coming'], 'amber'],
    [['I have a headache', 'back of the head', 'since I fell and hit my head'], 'amber'],
  ])('%j ends in %s', async (said, want) => {
    const r = await talk(...said)
    expect(r.slice(0, -1).map(level)).toEqual(r.slice(0, -1).map(() => 'none')) // it is the last answer that makes it dangerous
    expect(level(r.at(-1)!)).toBe(want)
    expect(asked(r.at(-1)!)).toEqual([]) // and the questions end
  })

  it('ordinary answers are no emergency', async () => {
    for (const said of [['my calf is paining', 'both', 'since my run yesterday', 'five', 'a little'], ['my shoulder hurts', 'right', 'since the gym on Monday', '6', 'no'],
      ['I have a headache', 'forehead', 'since morning', '9'], ['నడుము నొప్పి', 'కింద', 'వారం రోజులుగా', 'ఏడు', 'లేదు'], ['my ear hurts', 'left', 'since a cold last week', '4', 'no']])
      expect((await talk(...said)).map(level), said.join(' / ')).toEqual(said.map(() => 'none'))
  })
})
