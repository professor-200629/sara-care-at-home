// Offline rules: the everyday voice tasks in English, Telugu script and romanized Telugu, through respond() with no internet.
import { describe, expect, it } from 'vitest'
import type { Action, AppState, BrainReply, ChatTurn } from '../core/types'
import { answerParts } from './answer'
import { SAY } from './examples'
import { respond } from './index'
import { ASK, confirmText, dailyHello, offlineReply } from './rules'
import { demoState, input, NOW } from './test-fixtures'

const say = (u: string, state: AppState = demoState()) => respond(input(u, { state }))
const acts = (r: BrainReply) => r.actions
const only = <T extends Action['type']>(r: BrainReply, type: T) => r.actions.filter((a): a is Extract<Action, { type: T }> => a.type === type)

/** A conversation as the app runs it: the person's turn is in history before respond() is called. */
async function talk(lines: string[], state: AppState = demoState()): Promise<BrainReply[]> {
  const history: ChatTurn[] = []
  const out: BrainReply[] = []
  for (const [i, u] of lines.entries()) {
    history.push({ id: `u${i}`, at: NOW.getTime(), role: 'user', text: u, lang: 'en' })
    const r = await respond(input(u, { state, history: history.slice() }))
    history.push({ id: `s${i}`, at: NOW.getTime(), role: 'sara', text: r.text, lang: r.lang })
    out.push(r)
  }
  return out
}

/** Amlodipine of 8:00 is marked already: "my tablet" can only be Metformin. With two open she asks. */
const oneOpen = (): AppState => {
  const s = demoState()
  s.doseLog.push({ id: 'l-aml', medId: 'm-aml', date: '2026-12-08', time: '08:00', status: 'taken', at: 0 })
  return s
}

describe('marking doses (9:00, Amlodipine 08:00 and Metformin 08:30 due)', () => {
  it.each([
    ['I took my metformin', [['m-met', '08:30']]],
    ['I have taken my Amlodipine', [['m-aml', '08:00']]],
    ['I took my tablets', [['m-aml', '08:00'], ['m-met', '08:30']]], // plural: the whole morning slot
    ['took my morning medicines', [['m-aml', '08:00'], ['m-met', '08:30']]],
    ['metformin వేసుకున్నాను', [['m-met', '08:30']]],
    ['నేను మందులు వేసుకున్నాను', [['m-aml', '08:00'], ['m-met', '08:30']]],
    ['mandulu vesukunnanu', [['m-aml', '08:00'], ['m-met', '08:30']]],
    ['మెట్‌ఫార్మిన్ వేసుకున్నా', [['m-met', '08:30']]],
    ['I took my Metformin tablet', [['m-met', '08:30']]],
  ])('%s → taken', async (u, want) => {
    const r = await say(u)
    expect(r.source).toBe('rules')
    expect(only(r, 'dose.mark').map((a) => [a.medId, a.time, a.status])).toEqual(want.map(([m, t]) => [m, t, 'taken']))
  })

  it.each([
    ['I skipped my amlodipine', 'm-aml'],
    ["I didn't take my metformin", 'm-met'],
    ['amlodipine vesukoledu', 'm-aml'],
    ['ఈరోజు metformin వేసుకోలేదు', 'm-met'],
  ])('%s → skipped, with the no-double-dose line', async (u, med) => {
    const r = await say(u)
    expect(only(r, 'dose.mark')).toEqual([expect.objectContaining({ medId: med, status: 'skipped' })])
    expect(r.text).toMatch(/double|రెండు డోసులు/)
  })

  it.each([
    'I had a question about my medicine',
    'I took a paracetamol for my headache',
    'did I take my medicine?',
    "I haven't taken my medicine yet",
    "I'll take my tablets after breakfast",
  ])('%s → no dose marked', async (u) => {
    expect(only(await say(u), 'dose.mark')).toEqual([])
  })

  it("does not mark tonight's dose when this morning's is already marked", async () => {
    const s = demoState()
    s.doseLog.push({ id: 'l1', medId: 'm-met', date: '2026-12-08', time: '08:30', status: 'taken', at: NOW.getTime() })
    const r = await say('I took my metformin', s)
    expect(acts(r)).toEqual([])
    expect(r.text).toMatch(/already marked/)
  })

  it('says when nothing is due yet', async () => {
    const s = demoState()
    s.doseLog.push(
      { id: 'l1', medId: 'm-aml', date: '2026-12-08', time: '08:00', status: 'taken', at: 0 },
      { id: 'l2', medId: 'm-met', date: '2026-12-08', time: '08:30', status: 'taken', at: 0 },
    )
    const r = await say('I took my tablet', s)
    expect(acts(r)).toEqual([])
    expect(r.text).toMatch(/not time yet.*Metformin 500 mg, 1 tablet, at 8:30 at night/)
  })

  it('gently flags more tablets than prescribed, without advising a change', async () => {
    const r = await say('I took 2 tablets of metformin')
    expect(only(r, 'dose.mark')).toHaveLength(1)
    expect(r.text).toMatch(/Your plan says 1 tablet.*doctor or a pharmacist/)
  })

  it('celebrates the last dose of the day', async () => {
    const s = demoState()
    s.medicines = [s.medicines[0]]
    expect((await say('I took my amlodipine', s)).text).toMatch(/all of today's medicines/)
  })

  it('handles "I forgot" without marking or advising a double dose', async () => {
    const r = await say('I forgot to take my tablets')
    expect(acts(r)).toEqual([])
    expect(r.text).toMatch(/don't take a double dose/)
  })
})

// Found 11 Dec 2026 by two outside test reports: one tablet marked two, tonight's medicine was marked at 9 in the morning.
describe('which dose, when it is not clear: she asks and marks nothing', () => {
  const at = (h: number, m = 0) => new Date(2026, 11, 8, h, m)
  const hear = async (now: Date, ...lines: string[]) => {
    const history: ChatTurn[] = []
    let r!: BrainReply
    for (const u of lines) {
      r = await respond(input(u, { history: history.slice(), now }))
      history.push({ id: 'u', at: now.getTime(), role: 'user', text: u, lang: 'en' }, { id: 's', at: now.getTime(), role: 'sara', text: r.text, lang: r.lang })
    }
    return r
  }
  const marks = (r: BrainReply) => only(r, 'dose.mark').map((a) => [a.medId, a.time, a.status, ...(a.date ? [a.date] : [])])

  it.each([
    'I took one of my morning tablets', 'I took one tablet this morning', 'I took a tablet this morning', 'I had one pill this morning', 'I took one medicine in the morning', 'I took my morning tablet',
    'I took one morning tablet, not the other', 'I took my tablet', 'I took my medicine', 'ఉదయం ఒక్క మాత్ర వేసుకున్నాను', 'ఉదయం ఒక మందు మాత్రమే వేసుకున్నాను', 'ఉదయం మాత్ర వేసుకున్నాను', 'పొద్దున ఒక టాబ్లెట్ వేసుకున్నా',
    'morning oka tablet vesukunnanu', 'podduna oka matra vesukunna', 'నేను మాత్ర వేసుకున్నాను',
  ])('one tablet, two are open: %s', async (u) => {
    const r = await hear(NOW, u)
    expect(r.actions).toEqual([])
    expect(r.text).toMatch(/Amlodipine.*(or|లేదా).*Metformin/)
    expect(r.text).toMatch(/Which one was it|ఇంకా ఏమీ గుర్తు పెట్టలేదు/)
    expect(r.listenAgain).toBe(true)
  })

  it.each(['I skipped one of my morning tablets', "I didn't take my tablet", 'ఉదయం ఒక మాత్ర వేసుకోలేదు', 'Nenu tablet vesukoledu'])('one not taken, two are open: %s', async (u) => {
    const r = await hear(NOW, u)
    expect(r.actions).toEqual([])
    expect(r.text).toMatch(/Which one was it|ఇంకా ఏమీ గుర్తు పెట్టలేదు/)
  })

  it('her question can be answered', async () => {
    const AML = ['m-aml', '08:00', 'taken'], MET = ['m-met', '08:30', 'taken']
    expect(marks(await hear(NOW, 'I took one of my morning tablets', 'Amlodipine'))).toEqual([AML])
    expect(marks(await hear(NOW, 'I took one tablet this morning', 'the Metformin'))).toEqual([MET])
    expect(marks(await hear(NOW, 'I took my medicine', 'both'))).toEqual([AML, MET])
    expect(marks(await hear(NOW, 'I took my tablet', 'the first one'))).toEqual([AML])
    expect(marks(await hear(NOW, 'I took my tablet', 'the second one'))).toEqual([MET])
    expect(marks(await hear(NOW, 'ఉదయం ఒక్క మాత్ర వేసుకున్నాను', 'మెట్‌ఫార్మిన్'))).toEqual([MET])
    expect(marks(await hear(NOW, 'ఉదయం ఒక్క మాత్ర వేసుకున్నాను', 'మొదటిది'))).toEqual([AML])
    expect(marks(await hear(NOW, 'ఉదయం మాత్ర వేసుకున్నాను', 'రెండూ'))).toEqual([AML, MET])
    expect(marks(await hear(NOW, 'I skipped one of my morning tablets', 'Metformin'))).toEqual([['m-met', '08:30', 'skipped']])
    expect(marks(await hear(NOW, 'I took my tablet', "I don't know"))).toEqual([])
    expect(marks(await hear(NOW, 'I took my tablet', 'no'))).toEqual([])
    expect((await hear(NOW, 'I took my tablet', 'I have chest pain')).actions[0]?.type).toBe('emergency.start')
  })

  it.each<[string, string[][]]>([
    ['I took both my morning tablets', [['m-aml', '08:00', 'taken'], ['m-met', '08:30', 'taken']]],
    ['I took two tablets this morning', [['m-aml', '08:00', 'taken'], ['m-met', '08:30', 'taken']]],
    ['I took my morning tablets', [['m-aml', '08:00', 'taken'], ['m-met', '08:30', 'taken']]],
    ['I took my morning medicine', [['m-aml', '08:00', 'taken'], ['m-met', '08:30', 'taken']]],
    ['ఉదయం మందు వేసుకున్నాను', [['m-aml', '08:00', 'taken'], ['m-met', '08:30', 'taken']]],
    ['I only took Amlodipine this morning', [['m-aml', '08:00', 'taken']]],
    ['I took one Metformin this morning', [['m-met', '08:30', 'taken']]],
  ])('clear: %s', async (u, want) => {
    expect(marks(await hear(NOW, u))).toEqual(want)
  })

  it('one is open near now: no question', async () => {
    expect(marks(await hear(at(20, 35), 'I took my tablet'))).toEqual([['m-met', '20:30', 'taken']])
    expect(marks(await hear(at(20, 35), 'I took my medicine'))).toEqual([['m-met', '20:30', 'taken']])
  })

  it.each(['I took my night medicine', 'I took my night tablets', 'I took my evening Metformin', 'I took my 8:30 pm Metformin', 'I took my tablets for tonight', "I didn't take my night tablet", 'రాత్రి మందు వేసుకున్నాను', 'raatri mandu vesukunnanu'])("at 9 in the morning tonight's medicine is never marked: %s", async (u) => {
    const r = await hear(NOW, u)
    expect(r.actions).toEqual([])
    expect(r.text).toMatch(/last night|నిన్న రాత్రి/)
    expect(r.text).toMatch(/Metformin/)
  })

  it('what she tells the person to say marks last night, not tonight', async () => {
    expect((await hear(NOW, 'I took my night medicine')).text).toContain('"I took my medicines last night"') // never "all my medicines": that is heard as an overdose
    expect(marks(await hear(NOW, 'I took my night medicine', 'I took my medicines last night', 'both'))).toEqual([['m-met', '20:30', 'taken', '2026-12-07'], ['m-ato', '21:30', 'taken', '2026-12-07']])
    expect(marks(await hear(NOW, 'రాత్రి మందు వేసుకున్నాను', 'నిన్న రాత్రి మందులు వేసుకున్నాను', 'రెండూ'))).toEqual([['m-met', '20:30', 'taken', '2026-12-07'], ['m-ato', '21:30', 'taken', '2026-12-07']])
  })

  it('in the evening, and after midnight', async () => {
    expect(marks(await hear(at(19), 'I took my night medicine'))).toEqual([['m-met', '20:30', 'taken'], ['m-ato', '21:30', 'taken']])
    expect(marks(await hear(at(1), 'I took my night medicine'))).toEqual([])
    expect(marks(await hear(NOW, 'I will skip my night tablets'))).toEqual([['m-met', '20:30', 'skipped'], ['m-ato', '21:30', 'skipped']])
  })

  it.each<[string, string[][]]>([
    ['I took my tablet at 8', [['m-aml', '08:00', 'taken']]],
    ['I took my 8 am tablet', [['m-aml', '08:00', 'taken']]],
    ["I took the 8 o'clock medicine", [['m-aml', '08:00', 'taken']]],
    ['I took my tablet at 8:30', [['m-met', '08:30', 'taken']]],
    ['8 గంటల మాత్ర వేసుకున్నాను', [['m-aml', '08:00', 'taken']]],
    ['I took my Metformin at 8', [['m-met', '08:30', 'taken']]], // the time it was taken
    ['I took my tablet at 7', []], // no dose at 7: she asks
  ])('the time said: %s', async (u, want) => {
    expect(marks(await hear(NOW, u))).toEqual(want)
  })
})

// Found 11 Dec 2026 by chat 3: "I took my BP tablet" marked Metformin. Amlodipine stayed open, she reminded again: a double dose.
describe('"my BP tablet": the medicine that is for it, never the nearest one', () => {
  const LATER = new Date(2026, 11, 8, 21, 10)
  const list = (...names: string[]): AppState => {
    const s = demoState()
    s.medicines = names.map((x, i) => ({ ...s.medicines[0], id: x.split('@')[0], name: x.split('@')[0], times: [x.split('@')[1] ?? `08:${i}0`] }))
    return s
  }
  const marks = (r: BrainReply) => only(r, 'dose.mark').map((a) => [a.medId, a.status, ...(a.date ? [a.date] : [])])
  const hear = async (state: AppState, ...lines: string[]) => {
    const history: ChatTurn[] = [], out: BrainReply[] = []
    for (const u of lines) {
      const r = await respond(input(u, { state, history: history.slice(), now: LATER }))
      history.push({ id: 'u', at: LATER.getTime(), role: 'user', text: u, lang: 'en' }, { id: 's', at: LATER.getTime(), role: 'sara', text: r.text, lang: r.lang })
      out.push(r)
    }
    return out
  }

  it.each<[string, string[][]]>([
    ['I took my BP tablet', [['m-aml', 'taken']]],
    ['BP tablet vesukunnanu', [['m-aml', 'taken']]],
    ['నేను బీపీ టాబ్లెట్ వేసుకున్నాను', [['m-aml', 'taken']]],
    ['బీపీకి మాత్ర వేసుకున్నాను', [['m-aml', 'taken']]],
    ['I took the tablet for my BP', [['m-aml', 'taken']]],
    ['I took my blood pressure medicine', [['m-aml', 'taken']]],
    ['I took my BP tablets', [['m-aml', 'taken']]],
    ['I did not take my BP tablet', [['m-aml', 'skipped']]],
    ['బీపీ మాత్ర వేసుకోలేదు', [['m-aml', 'skipped']]],
    ['I took my sugar tablet', [['m-met', 'taken']]],
    ['షుగర్ మాత్ర వేసుకున్నాను', [['m-met', 'taken']]],
    ['I took my BP and sugar tablets', [['m-aml', 'taken'], ['m-met', 'taken']]],
    ['I took one BP tablet and one sugar tablet', [['m-aml', 'taken'], ['m-met', 'taken']]],
    ['బి.పి. టాబ్లెట్ వేసేసుకున్నాను', [['m-aml', 'taken']]],
    ['బీ పీ ట్యాబ్లెట్ వేసుకున్నాను', [['m-aml', 'taken']]],
    ['బీపీ, షుగర్ మాత్రలు వేసుకున్నాను', [['m-aml', 'taken'], ['m-met', 'taken']]],
    ['I took my sugar tablet but not my BP tablet', [['m-met', 'taken']]],
    ['I took my BP tablet yesterday', [['m-aml', 'taken', '2026-12-07']]],
    ['నిన్న బీపీ మాత్ర వేసుకున్నాను', [['m-aml', 'taken', '2026-12-07']]],
    ['I took my medicine', []], // no illness named and two are open: she asks
    ['I took my tablet and my BP is 130 by 85', []],
    ['did I take my BP tablet', []],
    ["I don't remember if I took my BP tablet", []],
    ['I forgot my BP tablet', []],
    ['I took my cholesterol tablet', []], // planned for the night
    ['I took my thyroid tablet', []], // not in the list
    ['థైరాయిడ్ మాత్ర వేసుకున్నాను', []],
    ['I took a gas tablet', []], // one from the shop
    ['నేను గ్యాస్ టాబ్లెట్ వేసుకున్నాను', []],
    ['నేను జ్వరం మాత్ర వేసుకున్నాను', []],
    ['I took a tablet for fever', []],
  ])('%s', async (u, want) => expect(marks(await say(u))).toEqual(want))

  it('two medicines for it: she asks, and marks the one that is named', async () => {
    const s = list('Amlodipine@08:00', 'Telma 40@20:00', 'Metformin@08:30')
    for (const [first, then, want] of [
      ['I took my BP tablet', 'Telma', [['Telma 40', 'taken']]],
      ['I took my BP tablet', 'the amlodipine one', [['Amlodipine', 'taken']]],
      ['I took my BP tablet', 'both', [['Amlodipine', 'taken'], ['Telma 40', 'taken']]],
      ['I took my BP tablet', 'the night one', [['Telma 40', 'taken']]],
      ['I did not take my BP tablet', 'Telma', [['Telma 40', 'skipped']]],
      ['నేను బీపీ టాబ్లెట్ వేసుకున్నాను', 'amlodipine', [['Amlodipine', 'taken']]],
      ['నేను బీపీ టాబ్లెట్ వేసుకున్నాను', 'రెండూ', [['Amlodipine', 'taken'], ['Telma 40', 'taken']]],
      ['I took my BP and sugar tablets', 'all of them', [['Amlodipine', 'taken'], ['Telma 40', 'taken'], ['Metformin', 'taken']]],
      ['I took my BP tablet', 'no', []],
      ['I took my BP tablet', "I don't know", []],
      ['నేను బీపీ టాబ్లెట్ వేసుకున్నాను', 'గుర్తు లేదు', []],
    ] as const) {
      const [asks, answer] = await hear(s, first, then)
      expect([first, marks(asks), asks.listenAgain]).toEqual([first, [], true])
      expect(asks.text).toMatch(/Which one was it: Amlodipine.* or |ఏ మందు: Amlodipine లేదా Telma 40\?/)
      expect([first, then, marks(answer)]).toEqual([first, then, want])
    }
  })
  it('"all of them" is an answer to her question; "the whole strip", or no question, is still an emergency', async () => {
    const s = list('Amlodipine@08:00', 'Telma 40@20:00')
    expect((await hear(s, 'I took my BP tablets', 'the whole strip'))[1].source).toBe('emergency')
    expect((await hear(s, 'I took my tablets', 'all of them'))[1].source).toBe('emergency')
  })
  it('a medicine she does not know could be the one: she asks', async () => {
    const r = await hear(list('Amlodipine', 'Dytor', 'Metformin'), 'I took my BP tablet')
    expect([marks(r[0]), r[0].text]).toEqual([[], "I haven't marked anything yet. Which one was it: Amlodipine or Dytor?"])
  })
  it('none for it in the list: she says so and marks nothing', async () => {
    const r = await hear(list('Metformin'), 'I took my BP tablet', 'నేను బీపీ టాబ్లెట్ వేసుకున్నాను')
    expect(r.map(marks)).toEqual([[], []])
    expect(r[0].text).toMatch(/I know of no medicine for BP in your list/)
    expect(r[1].text).toMatch(/బీపీ కోసం మందు ఏదీ నాకు కనిపించలేదు/)
    expect((await hear(list(), 'I took my BP tablet'))[0].text).toMatch(/don't have any medicines saved/)
  })
  it('medicines saved as "BP tablet" and "Sugar tablet"', async () => {
    expect(marks((await hear(list('BP tablet', 'Sugar tablet'), 'I took my sugar tablet'))[0])).toEqual([['Sugar tablet', 'taken']])
  })
  it('"I took them" is not Telma', async () => {
    expect(marks((await hear(list('Telma 40@20:00', 'Metformin@08:30'), 'I took them with water'))[0])).toEqual([])
  })
  it('a dose planned for tonight is not called "already marked"', async () => {
    expect((await say('I took my atorvastatin')).text).toMatch(/I haven't marked it: your plan has Atorvastatin.*don't take it again/)
  })
})

// Found 11 Dec 2026: "I took my medicine yesterday" marked TODAY's dose as taken. NOW is Tuesday 8 December 2026, 9:00.
describe('a dose of another day', () => {
  const marks = (r: BrainReply) => only(r, 'dose.mark').map((a) => [a.medId, a.time, a.status, a.date])
  it.each<[string, string, string, 'taken' | 'skipped', string]>([
    ['I took my amlodipine yesterday', 'm-aml', '08:00', 'taken', '2026-12-07'],
    ['Yesterday, I took my amlodipine', 'm-aml', '08:00', 'taken', '2026-12-07'],
    ['I took my metformin last night', 'm-met', '20:30', 'taken', '2026-12-07'],
    ['I took my metformin yesterday morning', 'm-met', '08:30', 'taken', '2026-12-07'],
    ['I had my atorvastatin the day before yesterday', 'm-ato', '21:30', 'taken', '2026-12-06'],
    ['I took my amlodipine before 2 days', 'm-aml', '08:00', 'taken', '2026-12-06'], // Indian English
    ['took my amlodipine yest', 'm-aml', '08:00', 'taken', '2026-12-07'],
    ['I took my amlodipine 3 days ago', 'm-aml', '08:00', 'taken', '2026-12-05'],
    ['I took my amlodipine on Friday', 'm-aml', '08:00', 'taken', '2026-12-04'],
    ['I took my amlodipine last Monday', 'm-aml', '08:00', 'taken', '2026-12-07'],
    ['I took my amlodipine on 5th December', 'm-aml', '08:00', 'taken', '2026-12-05'],
    ['I took my amlodipine on December 5', 'm-aml', '08:00', 'taken', '2026-12-05'],
    ['I took my amlodipine on the 5th', 'm-aml', '08:00', 'taken', '2026-12-05'],
    ['I took my amlodipine on 5/12', 'm-aml', '08:00', 'taken', '2026-12-05'],
    ["I didn't take my amlodipine yesterday", 'm-aml', '08:00', 'skipped', '2026-12-07'],
    ["I haven't taken my amlodipine yesterday", 'm-aml', '08:00', 'skipped', '2026-12-07'],
    ['I missed my metformin last night', 'm-met', '20:30', 'skipped', '2026-12-07'],
    ['నిన్న amlodipine వేసుకున్నాను', 'm-aml', '08:00', 'taken', '2026-12-07'],
    ['నిన్న రాత్రి metformin వేసుకున్నాను', 'm-met', '20:30', 'taken', '2026-12-07'],
    ['మొన్న amlodipine వేసుకున్నాను', 'm-aml', '08:00', 'taken', '2026-12-06'],
    ['శుక్రవారం amlodipine వేసుకున్నాను', 'm-aml', '08:00', 'taken', '2026-12-04'],
    ['డిసెంబర్ 5న amlodipine వేసుకున్నాను', 'm-aml', '08:00', 'taken', '2026-12-05'],
    ['రెండు రోజుల క్రితం amlodipine వేసుకున్నాను', 'm-aml', '08:00', 'taken', '2026-12-06'],
    ['నిన్న amlodipine వేసుకోలేదు', 'm-aml', '08:00', 'skipped', '2026-12-07'],
    ['ninna amlodipine vesukunna', 'm-aml', '08:00', 'taken', '2026-12-07'],
    ['monna amlodipine vesukunnanu', 'm-aml', '08:00', 'taken', '2026-12-06'],
  ])('%s', async (u, med, time, status, date) => {
    const r = await say(u)
    expect(marks(r)).toEqual([[med, time, status, date]])
    expect(r.text).toMatch(/Nothing is changed for today\.|ఈరోజు మందుల్లో ఏమీ మార్చలేదు\./)
    if (status === 'skipped') expect(r.text).toMatch(/double dose|రెండు డోసులు/)
  })
  it('says plainly what was recorded, and for which day', async () => {
    expect((await say('I took my amlodipine yesterday')).text).toBe("Okay, I've marked Amlodipine at 8 in the morning as taken, for yesterday. Nothing is changed for today.")
    expect((await say('I took my amlodipine on Friday')).text).toContain('as taken, for 4 December.')
    expect((await say('నిన్న amlodipine వేసుకున్నాను')).text).toBe('సరే, నిన్న ఉదయం 8 గంటలకు Amlodipine వేసుకున్నట్టు గుర్తు పెట్టాను. ఈరోజు మందుల్లో ఏమీ మార్చలేదు.')
  })
  it.each([
    'I took my medicine yesterday', 'I took my tablets yesterday', 'I took my tablet last night', 'I took my metformin yesterday', 'I took my medicine on Monday', 'I missed my tablet yesterday',
    'I took my tablet twice yesterday', 'I took both tablets yesterday', 'I took my tablets yesterday except metformin', 'I took my amlodipine yesterday but missed my metformin',
    'నిన్న మందు వేసుకున్నాను', 'నేను నిన్న రాత్రి మందు వేసుకున్నాను', 'నిన్న మందు వేసుకోలేదు', 'ninna tablet vesukunna', 'సోమవారం మందు వేసుకున్నాను',
  ])('%s → not clear which dose: nothing marked, she asks', async (u) => {
    const r = await say(u)
    expect([r.actions, r.listenAgain]).toEqual([[], true])
    expect(r.text).toMatch(/^I haven't marked anything yet\. .*Which one was it .+\?$|^ఇంకా ఏమీ గుర్తు పెట్టలేదు\. .+\?$/)
    if (/missed|వేసుకోలేదు/.test(u)) expect(r.text).toMatch(/take a double dose|రెండు డోసులు/)
  })
  it.each([
    "I took yesterday's tablet", "I just took yesterday's tablet", 'I took my tablet yesterday but not today', 'I took my tablet, yesterday I forgot it', 'I forgot to tell you I took my tablet yesterday', 'I took my tablet yesterday and took it again today', 'I took my tablet yesterday and on Sunday',
    'I went to the doctor yesterday and I took my tablet', 'I took my tablet last week', 'I took my tablet on Tuesday', 'I took my tablet on 10th December', "I won't take my tablet tomorrow", "I won't take my tablet on Friday",
    "I didn't take my tablets since Monday", 'నిన్నటి మందు వేసుకున్నాను', 'సోమవారం నుంచి మందు వేసుకోలేదు', 'రేపు మందు వేసుకోను', 'శుక్రవారం amlodipine వేసుకోను',
    'I took my tablet on the seventh', 'I took my tablet on fifth of December', 'ఏడవ తేదీన మందు వేసుకున్నాను',
  ])('%s → not clear which day: nothing marked, she says so', async (u) => {
    const r = await say(u)
    expect(r.actions).toEqual([])
    expect(r.text).toMatch(/^I haven't marked anything, because I'm not sure which day|^నేను ఏమీ గుర్తు పెట్టలేదు, ఏ రోజు/)
    if (/n't take|వేసుకోలేదు|వేసుకోను/.test(u)) expect(r.text).toMatch(/take a double dose.*n't take my|రెండు డోసులు.*వేసుకోలేదు/)
  })
  it.each(['I forgot my tablet yesterday', 'I forgot my BP tablet yesterday, should I take two today', 'I forgot to take my tablet yesterday and took it again today', 'I forgot to take my medicine last night', 'నిన్న మందు మర్చిపోయాను'])('%s → nothing marked, and no "when you take it"', async (u) => {
    const r = await say(u)
    expect(r.actions).toEqual([])
    expect(r.text).toMatch(/^That's okay\. I haven't marked anything\. Please don't take a double dose now|^పర్వాలేదు\. నేను ఏమీ గుర్తు పెట్టలేదు\. .*రెండు డోసులు/)
  })
  it('her question can be answered: a medicine, a part of the day, all, yes, no', async () => {
    const after = async (u: string, a: string, s?: AppState) => (await talk([u, a], s))[1]
    const y = '2026-12-07'
    expect(marks(await after('I took my medicine yesterday', 'the metformin in the morning'))).toEqual([['m-met', '08:30', 'taken', y]])
    expect(marks(await after('I took my metformin yesterday', 'the night one'))).toEqual([['m-met', '20:30', 'taken', y]])
    expect(marks(await after('I took my tablet last night', 'both'))).toEqual([['m-met', '20:30', 'taken', y], ['m-ato', '21:30', 'taken', y]])
    expect(marks(await after('I missed my tablet yesterday', 'amlodipine'))).toEqual([['m-aml', '08:00', 'skipped', y]])
    expect(marks(await after('నిన్న మందు వేసుకున్నాను', 'amlodipine'))).toEqual([['m-aml', '08:00', 'taken', y]])
    expect(marks(await after('నిన్న రాత్రి మందు వేసుకున్నాను', 'రెండూ'))).toEqual([['m-met', '20:30', 'taken', y], ['m-ato', '21:30', 'taken', y]])
    expect(await after('I took my medicine yesterday', 'no')).toMatchObject({ actions: [], text: "Okay, I haven't marked anything." })
    expect(marks(await after('I took my medicine yesterday', 'yes'))).toEqual([]) // four doses: yes to which?
    expect(marks(await after('I took my medicine yesterday', 'I took my metformin today'))).toEqual([['m-met', '08:30', 'taken', undefined]])
    const s = demoState()
    s.doseLog.push({ id: 'l', medId: 'm-met', date: y, time: '08:30', status: 'taken', at: 0 })
    expect(marks(await after('I took my metformin yesterday', 'yes', s))).toEqual([['m-met', '20:30', 'taken', y]])
  })
  it('marked already, or no medicine on that day: she says so and changes nothing', async () => {
    const s = demoState()
    s.doseLog.push({ id: 'l', medId: 'm-aml', date: '2026-12-07', time: '08:00', status: 'taken', at: 0 })
    expect(await say('I took my amlodipine yesterday', s)).toMatchObject({ actions: [], text: "Amlodipine at 8 in the morning is already marked as taken for yesterday. I haven't changed anything." })
    expect(await say('I took my amlodipine on 20th November', s)).toMatchObject({ actions: [], text: "I haven't marked anything: there is no such dose on your plan for 20 November." })
  })
  it('more than the plan says is still a warning', async () => {
    expect((await say('I took 2 tablets of amlodipine yesterday')).text).not.toContain('marked Metformin')
  })
  it.each([
    ['I took my medicine today', 1], ['I took my medicine this morning', 2], ['I took my tablets', 2], ['I took my tablet now', 1], ['I took half tablet', 1], ['I took my tablet on time', 1],
    ['I took my tablet and tomorrow I see the doctor', 1], ['ఈరోజు మందు వేసుకున్నాను', 1], ['ఇప్పుడే మందు వేసుకున్నాను', 1],
  ])('%s → today, as before', async (u, n) => {
    const r = only(await say(u, n === 1 ? oneOpen() : undefined), 'dose.mark')
    expect(r).toHaveLength(n)
    expect(r.every((a) => !a.date && a.status === 'taken')).toBe(true)
  })
})

// Found 10 Dec 2026: "I don't remember if I took my medicine" was marked as taken. Whoever is unsure gets no mark, and no push to take it again.
describe('not sure whether the medicine was taken', () => {
  const SURE_EN = "If you're still not sure, please don't take it again before you ask your doctor or pharmacist."
  const SURE_TE = 'అప్పటికీ తెలియకపోతే, మీ డాక్టర్‌ని లేదా ఫార్మసిస్ట్‌ని అడగకుండా మళ్ళీ వేసుకోకండి.'
  it.each([
    "I don't remember if I took my medicine", "I can't remember whether I took my morning tablet", 'I am not sure if I took my BP tablet', "I'm not sure I took my tablet",
    "I don't know if I have taken my metformin", "I don't know whether I had my medicine or not", 'I forgot if I took my tablet', "I don't remember taking my medicine",
    "I don't remember, did I take my medicine", "did I take my medicine? I don't remember", "I don't remember if I missed my tablet", "I don't remember if I had taken my tablet",
    'I think I took my medicine', "I think I've taken my medicine", 'maybe I took my tablet', 'I might have taken my tablet', 'I took my tablet, I think', "I don't remember if I took it",
    "I don't remember if I took my medicine yesterday", "I don't remember if I took my tablet last night", "I don't know if he took the tablet",
  ])('%s', async (u) => {
    const r = await say(u)
    expect(r.actions).toEqual([])
    expect(r.text.startsWith("I haven't marked anything."), r.text).toBe(true)
    expect(r.text.endsWith(SURE_EN), r.text).toBe(true)
    expect(r.text).not.toMatch(/due now|when you take it/i)
  })
  it.each([
    'మందు వేసుకున్నానో లేదో గుర్తు లేదు', 'ఉదయం మాత్ర వేసుకున్నానో లేదో తెలియదు', 'మందు వేసుకున్నానా లేదా గుర్తు రావట్లేదు', 'మందు వేసుకున్నట్టు గుర్తు లేదు',
    'మందు వేసుకున్నానో లేదో మర్చిపోయాను', 'metformin వేసుకున్నానో లేదో గుర్తు లేదు', 'గుర్తు లేదు, మందు వేసుకున్నానా', 'మందు వేసుకున్నానేమో', 'మందు వేసుకున్నాను అనుకుంటా',
    'వేసుకున్నానో లేదో గుర్తు లేదు', 'mandu vesukunnano ledo gurthu ledu', 'tablet vesukunnana leda gurtu ledu', 'mandu veskunnano ledo teliyadu', 'mandu vesukunnanu anukunta',
  ])('%s', async (u) => {
    const r = await say(u)
    expect([r.lang, r.actions]).toEqual(['te', []])
    expect(r.text.startsWith('నేను ఏమీ గుర్తు పెట్టలేదు.'), r.text).toBe(true)
    expect(r.text.endsWith(SURE_TE), r.text).toBe(true)
    expect(r.text).not.toMatch(/ఇప్పుడు వేసుకోవాల్సినవి|వేసుకున్నాక/)
  })
  it('says what is marked and what is not, of that day, that part of it or that medicine', async () => {
    const s = demoState()
    s.doseLog.push({ id: 'l1', medId: 'm-aml', date: '2026-12-08', time: '08:00', status: 'taken', at: 0 }, { id: 'l2', medId: 'm-ato', date: '2026-12-07', time: '21:30', status: 'taken', at: 0 })
    expect((await say("I don't remember if I took my medicine", s)).text).toContain('Today, marked as taken: Amlodipine at 8 in the morning; not marked: Metformin at 8:30 in the morning. ')
    expect((await say("I don't remember if I took my tablet last night", s)).text).toContain('Yesterday, marked as taken: Atorvastatin at 9:30 at night; not marked: Metformin at 8:30 at night. ')
    expect((await say("I don't remember if I took my atorvastatin the day before yesterday", s)).text).toContain('On 6 December, not marked: Atorvastatin')
    expect((await say('మందు వేసుకున్నానో లేదో గుర్తు లేదు', s)).text).toContain('ఈరోజు వేసుకున్నట్టు గుర్తు పెట్టినవి: ఉదయం 8 గంటలకు Amlodipine; గుర్తు పెట్టనివి: ఉదయం 8:30కి Metformin. ')
    const one = (await say("I don't remember if I took my amlodipine", s)).text
    expect(one).toContain('Today, marked as taken: Amlodipine at 8 in the morning. ')
    expect(one).not.toMatch(/Metformin|strip/)
  })
  it('what she tells the person to say does mark it', async () => {
    const r = await talk(["I don't remember if I took my medicine", 'I took my medicine', 'Metformin'])
    expect(r[0].text).toContain('say "I took my medicine"')
    expect(r[1].text).toMatch(/Which one was it/)
    expect(only(r[2], 'dose.mark')).toHaveLength(1)
    expect((await say('మందు వేసుకున్నానో లేదో గుర్తు లేదు')).text).toContain('"మందు వేసుకున్నాను" అనండి')
    expect(only(await say('మందు వేసుకున్నాను', oneOpen()), 'dose.mark')).toHaveLength(1)
  })
  it('with no medicines saved: the same care, and no list', async () => {
    const r = await say("I don't remember if I took my medicine", { ...demoState(), medicines: [] })
    expect(r.text).toBe(`I haven't marked anything. You don't have any medicines saved yet, so I can't tell. Please look at the strip or the box. ${SURE_EN}`)
  })
  it.each([["I took my medicine but I don't remember the time", 1], ["I took my tablet, I don't know its name", 1], ['I know I took my medicine', 1], ['I remember I took my medicine', 1], ['నేను మందులు వేసుకున్నాను', 2]])('%s: sure, and marked', async (u, n) => {
    expect(only(await say(u, n === 1 ? oneOpen() : undefined), 'dose.mark')).toHaveLength(n)
  })
  it.each(["I don't know if I should take my medicine", 'I am not sure if my medicine is working', 'I forgot to take my medicine', 'I forgot I took my tablet and took it again', "I don't know if I had fever after my medicine", "I don't remember if I took my birth control pill"])('%s: something else', async (u) => {
    const r = await say(u)
    expect(r.actions.filter((a) => a.type === 'dose.mark')).toEqual([])
    expect(r.text).not.toContain("I haven't marked anything")
  })
})

describe('medicine questions', () => {
  it("answers the next medicine with the dose as written and the time said naturally", async () => {
    const r = await say("what's my next medicine?")
    expect(r.text).toBe("Your next medicine is Amlodipine 5 mg, 1 tablet, at 8 in the morning, after food. It's due now.")
    expect(r.listenAgain).toBe(false)
  })
  it('lists today with what is taken', async () => {
    const s = demoState()
    s.doseLog.push({ id: 'l1', medId: 'm-aml', date: '2026-12-08', time: '08:00', status: 'taken', at: 0 })
    const r = await say('what medicines do I have today', s)
    expect(r.text).toMatch(/^Today's medicines: Amlodipine at 8 in the morning, taken; Metformin at 8:30 in the morning; Metformin at 8:30 at night; Atorvastatin at 9:30 at night\. 1 is due now\. 2 are for later today\.$/)
  })
  // Design review, 10 Dec: "4 still to take." at 11 in the morning sounds like "take four now".
  it.each([
    ['en', 'what medicines do I have today', ' 2 are late and not marked yet. 2 are for later today.'],
    ['te', 'ఈరోజు మందులు ఏమిటి', ' సమయం దాటినా ఇంకా గుర్తు పెట్టనివి 2. ఈరోజు తర్వాత వేసుకోవాల్సినవి 2.'],
  ])('tells late doses from later ones, never one number for all (%s)', async (_, u, end) => {
    const r = await respond(input(u, { now: new Date(2026, 11, 8, 11, 0) }))
    expect(r.text.endsWith(end), r.text).toBe(true)
    expect(r.text).not.toMatch(/still to take|\b4\b/)
  })
  it.each(['తర్వాత మందు ఏది', 'ఏ మందు వేసుకోవాలి', 'next mandu enti'])('Telugu: %s', async (u) => {
    const r = await say(u)
    expect(r.lang).toBe('te')
    expect(r.text).toMatch(/^మీ తర్వాతి మందు: ఉదయం 8 గంటలకు Amlodipine 5 mg, 1 tablet, భోజనం తర్వాత/)
  })
  it.each([
    ['which medicines do I have tonight?', "Tonight's medicines: Metformin at 8:30 at night; Atorvastatin at 9:30 at night. 2 are for later today."],
    ['రాత్రి ఏ మందులు వేసుకోవాలి', 'రాత్రి మందులు: '],
  ])('lists the part of the day asked about: %s', async (u, start) => {
    expect((await say(u)).text.startsWith(start)).toBe(true)
  })
  it('Telugu: today\'s schedule', async () => {
    expect((await say('ఈరోజు మందులు ఏమిటి')).text).toMatch(/^ఈరోజు మందులు: .*రాత్రి 9:30కి Atorvastatin/)
  })
  it('"did I take my morning medicine?": the same list in both languages, and nothing is marked', async () => {
    const s = demoState()
    s.doseLog.push({ id: 'l1', medId: 'm-aml', date: '2026-12-08', time: '08:00', status: 'taken', at: 0 })
    const en = await say('Did I take my morning medicine?', s)
    expect(en.text).toBe("This morning's medicines: Amlodipine at 8 in the morning, taken; Metformin at 8:30 in the morning. 1 is due now.")
    for (const u of ['ఉదయం మందు వేసుకున్నానా?', 'ఉదయం మందులు వేసుకున్నానా', 'ఉదయం మాత్ర తీసుకున్నానా?', 'udayam mandu vesukunnana']) {
      const te = await say(u, s)
      expect(te.text, u).toBe('ఉదయం మందులు: ఉదయం 8 గంటలకు Amlodipine (వేసుకున్నారు); ఉదయం 8:30కి Metformin. ఇప్పుడు వేసుకోవాల్సినవి 1.')
      expect([te.lang, te.actions], u).toEqual(['te', []])
    }
  })
  it.each([['did I take my medicine?', "Today's medicines: "], ['మందు వేసుకున్నానా?', 'ఈరోజు మందులు: '], ['mandulu veskunnana', 'ఈరోజు మందులు: ']])('no part of the day said: all of today (%s)', async (u, start) => {
    const r = await say(u)
    expect(r.text.startsWith(start), r.text).toBe(true)
    expect(r.actions).toEqual([])
  })
  it('with no medicines saved', async () => {
    const s = demoState()
    s.medicines = []
    expect((await say("what's my next medicine", s)).text).toMatch(/don't have any medicines saved/)
    expect((await say('ఉదయం మందు వేసుకున్నానా?', s)).text).toMatch(/^ఇంకా మందులు ఏవీ సేవ్ కాలేదు/)
  })
})

// The sentences on the voice page (examples.ts) and other common ones: whoever says one of them gets an answer, without internet too.
describe('what Sara suggests', () => {
  it.each([
    ...SAY.en, ...SAY.te,
    'Did I take my morning medicine?', 'When is my next doctor visit?', 'Remind me to drink water at 5', 'I drank two glasses of water', 'I feel a little dizzy today',
    'Find a medical store near me', 'The doctor is giving advice, remember it',
    'ఉదయం మందు వేసుకున్నానా?', 'నా తర్వాతి డాక్టర్ అపాయింట్‌మెంట్ ఎప్పుడు?', '5 గంటలకు నీళ్ళు తాగమని గుర్తు చెయ్యి', 'రెండు గ్లాసుల నీళ్లు తాగాను', 'ఈరోజు కొంచెం తల తిరుగుతోంది',
    'దగ్గర్లో మెడికల్ షాపు చూపించు', 'డాక్టర్ చెప్పేది గుర్తు పెట్టుకో',
  ])('%s', async (u) => {
    for (const s of [demoState(), { ...demoState(), medicines: [] }]) {
      expect((await say(u, s)).text).not.toMatch(/I'm offline right now|^ఇప్పుడు ఇంటర్నెట్ లేదు|Is it about|మీరు అడుగుతున్నది|I think you mean|మీరు చెప్తున్నది/)
    }
  })
})

describe('appointments', () => {
  it('next appointment', async () => {
    const r = await say('When is my next appointment?')
    expect(r.text).toBe('Your next appointment is with Dr. Ramesh Kumar on Sunday at 10:30 in the morning, at SVIMS, Tirupati. Remember: Bring BP diary and sugar report.')
  })
  it('this week', async () => {
    expect((await say('do I have any appointments this week')).text).toMatch(/^This week you have one appointment: with Dr. Ramesh Kumar on Sunday/)
  })
  it('Telugu', async () => {
    const r = await say('నా తర్వాతి అపాయింట్‌మెంట్ ఎప్పుడు')
    expect(r.lang).toBe('te')
    expect(r.text).toMatch(/^మీ తర్వాతి అపాయింట్‌మెంట్ ఆదివారం ఉదయం 10:30కి Dr. Ramesh Kumar దగ్గర/)
  })

  it.each([
    ['add an appointment with Dr Rao tomorrow at 10', 'Dr. Rao', '2026-12-09T10:00'],
    ['book an appointment next Tuesday 4 pm with Dr. Suresh Reddy', 'Dr. Suresh Reddy', '2026-12-15T16:00'],
    ['I have an appointment on 12th December at 11 am with the eye doctor', 'Eye doctor', '2026-12-12T11:00'],
    ['make an appointment with Dr Ramesh on Friday at half past 10', 'Dr. Ramesh Kumar', '2026-12-11T10:30'],
    ['రేపు ఉదయం 10 గంటలకు డాక్టర్ రావు దగ్గర అపాయింట్‌మెంట్ పెట్టు', 'డాక్టర్ రావు', '2026-12-09T10:00'],
    ['repu saayantram 5 ki doctor rao daggara appointment pettu', 'Dr. Rao', '2026-12-09T17:00'],
  ])('adds: %s', async (u, doctor, at) => {
    const r = await say(u)
    expect(only(r, 'appointment.add')).toEqual([{ type: 'appointment.add', appointment: { doctor, at } }])
    expect(r.listenAgain).toBe(false)
  })

  it('confirms in a natural sentence', async () => {
    expect((await say('add an appointment with Dr Rao tomorrow at 10')).text)
      .toBe("Done. Your appointment with Dr. Rao is saved for tomorrow at 10 in the morning. I'll remind you the day before and 2 hours before.")
  })

  it('asks for the doctor, then the day, then the time', async () => {
    const r = await talk(['I need to book an appointment', 'Dr Rao', 'Friday', 'half past 10'])
    expect(r[0].text).toContain(ASK.apptDoctor[0])
    expect(r[1].text).toBe(`Okay, with Dr. Rao. ${ASK.apptDay[0]}`)
    expect(r[2].text).toBe(`Okay, with Dr. Rao on Friday. ${ASK.apptTime[0]}`)
    expect(r.slice(0, 3).every((x) => x.listenAgain && !x.actions.length)).toBe(true)
    expect(only(r[3], 'appointment.add')).toEqual([{ type: 'appointment.add', appointment: { doctor: 'Dr. Rao', at: '2026-12-11T10:30' } }])
  })

  it('takes a bare hour as the answer to "What time?" (4 → 4 in the afternoon)', async () => {
    const r = await talk(['add an appointment with Dr Rao tomorrow', '4'])
    expect(r[0].text).toContain(ASK.apptTime[0])
    expect(only(r[1], 'appointment.add')[0].appointment.at).toBe('2026-12-09T16:00')
  })

  it('keeps "tomorrow morning" when the hour comes next', async () => {
    const r = await talk(['add an appointment with Dr Rao tomorrow morning', '7'])
    expect(only(r[1], 'appointment.add')[0].appointment.at).toBe('2026-12-09T07:00')
  })

  it('asks only for the doctor when date and time are known', async () => {
    const r = await talk(['add an appointment tomorrow at 10', 'Rao'])
    expect(r[0].text).toBe(`Okay, tomorrow at 10 in the morning. ${ASK.apptDoctor[0]}`)
    expect(only(r[1], 'appointment.add')[0].appointment).toEqual({ doctor: 'Dr. Rao', at: '2026-12-09T10:00' })
  })

  it('Telugu dialogue', async () => {
    const r = await talk(['అపాయింట్‌మెంట్ పెట్టు', 'రావు గారు', 'రేపు సాయంత్రం 5 గంటలకు'])
    expect(r[0].text).toContain(ASK.apptDoctor[1])
    expect(r[1].text).toContain(ASK.apptDay[1])
    expect(only(r[2], 'appointment.add')[0].appointment).toEqual({ doctor: 'డాక్టర్ రావు', at: '2026-12-09T17:00' })
    expect(r[2].lang).toBe('te')
  })

  it('can be called off', async () => {
    const r = await talk(['add an appointment', 'no, forget it'])
    expect(r[1].actions).toEqual([])
    expect(r[1].text).toMatch(/won't add/)
  })

  it('lets a new request through instead of taking it as the answer', async () => {
    const r = await talk(['add an appointment', "what's my next medicine?"])
    expect(r[1].text).toMatch(/^Your next medicine is Amlodipine/)
    const c = await talk(['add an appointment tomorrow', 'call my daughter'])
    expect(only(c[1], 'contact.call')).toEqual([{ type: 'contact.call', contactId: 'c-anjali' }])
  })

  it('refuses a time that has passed and asks again', async () => {
    const r = await say('add an appointment with Dr Rao today at 8')
    expect(acts(r)).toEqual([])
    expect(r.text).toBe(`That time has already passed. ${ASK.apptDay[0]}`)
  })
})

describe('cancelling, moving and booking a visit, offline', () => {
  const cancels = (r: BrainReply) => only(r, 'appointment.cancel').map((a) => a.id)
  const moves = (r: BrainReply) => only(r, 'appointment.update').map((a) => [a.id, a.changes.at])
  const oneVisit = () => { const s = demoState(); s.appointments = s.appointments.slice(0, 1); return s }

  it.each([
    ['Cancel my appointment with Dr. Ramesh', 'a-ramesh'],
    ['please cancel my appointment with Sunitha', 'a-sunitha'],
    ['Can you cancel my appointment on Sunday?', 'a-ramesh'],
    ['I want to cancel my eye appointment', 'a-sunitha'],
    ["I can't go on Sunday, so cancel my appointment", 'a-ramesh'],
    ['delete my doctor visit on 27th December', 'a-sunitha'],
    ['డాక్టర్ రమేష్ అపాయింట్‌మెంట్ రద్దు చేయి', 'a-ramesh'],
    ['ఆదివారం అపాయింట్‌మెంట్ క్యాన్సిల్ చేయండి', 'a-ramesh'],
    ['doctor ramesh appointment cancel cheyyi', 'a-ramesh'],
  ])('cancels: %s', async (u, id) => {
    const r = await say(u)
    expect(acts(r)).toEqual([{ type: 'appointment.cancel', id }])
    expect(r.listenAgain).toBe(false)
  })

  it('says which visit is gone, and that the clinic does not know', async () => {
    expect((await say('Cancel my appointment with Dr. Ramesh')).text)
      .toBe("Done. I've removed your appointment with Dr. Ramesh Kumar on Sunday at 10:30 in the morning. I can't tell the clinic for you, so please call them too.")
  })

  it.each([
    ['Change my appointment with Dr. Ramesh to Monday 11 am', 'a-ramesh', '2026-12-14T11:00'],
    ['Move my appointment with Dr. Ramesh to Monday at 11 am', 'a-ramesh', '2026-12-14T11:00'],
    ['postpone my appointment from Sunday to Tuesday at 4', 'a-ramesh', '2026-12-15T16:00'],
    ["move Sunday's appointment to quarter to 5", 'a-ramesh', '2026-12-13T16:45'],
    ['shift my appointment with Dr. Sunitha to 5 pm', 'a-sunitha', '2026-12-27T17:00'],
    ['reschedule my visit with Dr. Ramesh for Monday', 'a-ramesh', '2026-12-14T10:30'],
    ['డాక్టర్ రమేష్ అపాయింట్‌మెంట్ సోమవారం ఉదయం 11 గంటలకు మార్చు', 'a-ramesh', '2026-12-14T11:00'],
    ['ఆదివారం అపాయింట్‌మెంట్ సోమవారానికి మార్చండి', 'a-ramesh', '2026-12-14T10:30'],
    ['doctor ramesh appointment somavaram udayam 11 gantalaku marchu', 'a-ramesh', '2026-12-14T11:00'],
  ])('moves: %s', async (u, id, at) => {
    const r = await say(u)
    expect(acts(r)).toEqual([{ type: 'appointment.update', id, changes: { at } }])
  })

  it('says the new day and time back', async () => {
    expect((await say('Move my appointment with Dr. Ramesh to Monday at 11 am')).text)
      .toBe("Done. Your appointment with Dr. Ramesh Kumar is now on Monday at 11 in the morning. I can't tell the clinic for you, so please call them too.")
  })

  it('asks which one when two fit, and takes the answer', async () => {
    for (const [answer, id] of [['the Sunday one', 'a-ramesh'], ['Dr Sunitha', 'a-sunitha'], ['the second one', 'a-sunitha']]) {
      const r = await talk(['cancel my appointment', answer])
      expect(acts(r[0])).toEqual([])
      expect(r[0].text).toBe(`${ASK.whichVisit[0]}: with Dr. Ramesh Kumar on Sunday at 10:30 in the morning, at SVIMS, Tirupati, or with Dr. Sunitha Reddy on 27 December at 4 in the evening, at LV Prasad Eye Institute?`)
      expect(r[0].listenAgain).toBe(true)
      expect(cancels(r[1])).toEqual([id])
    }
  })

  it('the only visit needs no name', async () => {
    expect(cancels(await say('cancel my appointment', oneVisit()))).toEqual(['a-ramesh'])
  })

  // What was said fits no saved visit: nothing may be removed, also when only one visit is there.
  it.each([
    'cancel my appointment with Dr. Rao', 'cancel my appointment tomorrow', "cancel tomorrow's appointment", 'cancel my appointment with Dr. Ramesh on Friday',
    'cancel my appointment next week', 'cancel my appointment with my son', 'రేపటి అపాయింట్‌మెంట్ రద్దు చేయి', 'move my appointment with Dr. Rao to Monday at 11',
  ])('never takes the wrong visit: %s', async (u) => {
    const r = await say(u, oneVisit())
    expect(acts(r)).toEqual([])
    expect(r.text).toContain(/[ఀ-౿]/.test(u) ? ASK.thisVisit[1] : ASK.thisVisit[0])
  })

  it('and goes on when the person says yes, leaves it when they say no', async () => {
    const yes = await talk(['cancel my appointment tomorrow', 'yes'], oneVisit())
    expect(yes[0].text).toMatch(/^I find no appointment tomorrow\. /)
    expect(cancels(yes[1])).toEqual(['a-ramesh'])
    for (const no of ['no', "don't cancel Dr. Ramesh", 'never mind', 'వద్దు']) {
      const r = await talk(['cancel my appointment tomorrow', no], oneVisit())
      expect(acts(r[1]), no).toEqual([])
    }
  })

  it('an ENT visit is not meant by the letters in "appointment"', async () => {
    const s = demoState()
    s.appointments[1] = { ...s.appointments[1], specialty: 'ENT' }
    expect(acts(await say('cancel my appointment', s))).toEqual([])
    expect(cancels(await say('cancel my ENT appointment', s))).toEqual(['a-sunitha'])
  })

  it('two doctors with the same first name: the whole name decides', async () => {
    const s = demoState()
    s.appointments[1] = { ...s.appointments[1], doctor: 'Dr. Ramesh Reddy' }
    expect(acts(await say('cancel my appointment with Dr. Ramesh', s))).toEqual([])
    expect(cancels(await say('cancel my appointment with Dr. Ramesh Reddy', s))).toEqual(['a-sunitha'])
  })

  it.each([
    "don't cancel my appointment with Dr. Ramesh", 'should I cancel my appointment with Dr. Ramesh?', 'the doctor may cancel my appointment on Sunday', 'did you cancel my appointment with Dr. Ramesh?',
    'what happens if I cancel my appointment on Sunday', 'my appointment with Dr. Ramesh got cancelled', 'డాక్టర్ రమేష్ అపాయింట్‌మెంట్ రద్దు చేయకు', 'cancel my visit to my son on Sunday', 'cancel the call and tell me my next appointment',
  ])('does not act on: %s', async (u) => {
    const r = await say(u)
    expect([...cancels(r), ...moves(r)]).toEqual([])
  })

  it('asks for the new day and time, and keeps what was said before', async () => {
    const a = await talk(['change my appointment with Dr. Ramesh', 'Monday', ])
    expect(a[0].text).toContain(ASK.moveWhen[0])
    expect(moves(a[1])).toEqual([['a-ramesh', '2026-12-14T10:30']])
    const b = await talk(['move my appointment with Dr. Ramesh to Monday evening', '6'])
    expect(b[0].text).toContain(ASK.moveTime[0])
    expect(moves(b[1])).toEqual([['a-ramesh', '2026-12-14T18:00']])
    const c = await talk(['move my appointment to Monday at 11', 'Dr. Sunitha'])
    expect(moves(c[1])).toEqual([['a-sunitha', '2026-12-14T11:00']])
    const d = await talk(['అపాయింట్‌మెంట్ మార్చు', 'రమేష్ గారు', 'సోమవారం ఉదయం 11 గంటలకు'])
    expect(moves(d[2])).toEqual([['a-ramesh', '2026-12-14T11:00']])
  })

  it('"by two hours" is no clock time: she asks', async () => {
    const r = await say('postpone my appointment with Dr. Ramesh by 2 hours')
    expect(acts(r)).toEqual([])
    expect(r.text).toContain(ASK.moveWhen[0])
  })

  it('never moves a visit into the past', async () => {
    const r = await say('move my appointment with Dr. Ramesh to today at 8 am')
    expect(acts(r)).toEqual([])
    expect(r.text).toMatch(/^That time has already passed\. /)
  })

  it('another matter after her question is not the answer', async () => {
    for (const u of ["what's my next medicine?", 'I have fever since Sunday', 'when is my appointment on Sunday?']) {
      const r = await talk(['cancel my appointment', u])
      expect([...cancels(r[1]), ...moves(r[1])], u).toEqual([])
    }
  })

  it('no visit saved: says so', async () => {
    const s = demoState()
    s.appointments = []
    expect((await say('cancel my appointment', s)).text).toBe('You have no appointments coming up.')
  })

  it.each([
    ['Book Dr. Rao on Friday at 5 pm', 'Dr. Rao', '2026-12-11T17:00'],
    ['please book doctor Rao for tomorrow at 10', 'Dr. Rao', '2026-12-09T10:00'],
    ['book an eye doctor on Friday at 4', 'Eye doctor', '2026-12-11T16:00'],
    ['డాక్టర్ రావుని శుక్రవారం సాయంత్రం 5 గంటలకు బుక్ చేయి', 'డాక్టర్ రావు', '2026-12-11T17:00'],
    ['doctor rao ni friday saayantram 5 ki book cheyyi', 'Dr. Rao', '2026-12-11T17:00'],
  ])('books: %s', async (u, doctor, at) => {
    const r = await say(u)
    expect(acts(r)).toEqual([{ type: 'appointment.add', appointment: { doctor, at } }])
    expect(r.text).toMatch(/call them too|ఫోన్ చేసి/) // saved on the phone is not booked at the clinic
  })

  it('"Book Dr. Rao" asks for the day', async () => {
    const r = await talk(['Book Dr. Rao', 'Friday', '5 pm'])
    expect(r[0].text).toBe(`Okay, with Dr. Rao. ${ASK.apptDay[0]}`)
    expect(only(r[2], 'appointment.add')[0].appointment).toEqual({ doctor: 'Dr. Rao', at: '2026-12-11T17:00' })
    expect(r[2].text).toBe("Done. Your appointment with Dr. Rao is saved for Friday at 5 in the evening. I'll remind you the day before and 2 hours before. I can't tell the clinic for you, so please call them too.")
  })

  it('understands "visit", the word on the screen, but not a visit to a son', async () => {
    expect(cancels(await say('cancel my visit on Sunday'))).toEqual(['a-ramesh'])
    expect(acts(await say('cancel my temple visit on Sunday'))).toEqual([])
    expect((await say('cancel my visit to my son on Sunday')).text).not.toContain(ASK.thisVisit[0])
  })

  it('changes only the time', async () => {
    expect(moves(await say('change the time of my appointment with Dr. Ramesh to 12'))).toEqual([['a-ramesh', '2026-12-13T12:00']])
  })

  it('two days to choose from: asks', async () => {
    const r = await say('change my appointment with Dr. Ramesh to Monday or Tuesday')
    expect(acts(r)).toEqual([])
    expect(r.text).toContain(ASK.moveWhen[0])
  })

  it('"both": one at a time', async () => {
    for (const u of ['both', 'all of them']) {
      const r = await talk(['cancel my appointment', u, 'the first one'])
      expect(acts(r[1])).toEqual([])
      expect(r[1].text).toMatch(/^One at a time, please\. Which appointment do you mean: with Dr\. Ramesh Kumar/)
      expect(cancels(r[2])).toEqual(['a-ramesh'])
    }
  })

  it('a name one letter away is asked about, never taken', async () => {
    const r = await say('cancel my appointment with Dr. Rajesh', oneVisit())
    expect(acts(r)).toEqual([])
    expect(r.text).toContain(ASK.thisVisit[0])
  })

  it('the same name in the other script', async () => {
    for (const [saved, said] of [['Dr. Rao', 'డాక్టర్ రావు'], ['డాక్టర్ రావు', 'Dr. Rao'], ['Dr. Naidu', 'డాక్టర్ నాయుడు'], ['Dr. Krishna', 'డాక్టర్ కృష్ణ గారి'], ['Dr. Das', 'డాక్టర్ దాస్'], ['Dr. Venkatesh', 'డాక్టర్ వెంకటేష్'], ['Dr. Anand', 'డాక్టర్ ఆనంద్']]) {
      const s = demoState()
      s.appointments[1] = { ...s.appointments[1], doctor: saved }
      expect(cancels(await say(/^Dr/.test(said) ? `cancel my appointment with ${said}` : `${said} అపాయింట్‌మెంట్ రద్దు చేయి`, s)), said).toEqual(['a-sunitha'])
    }
  })

  it('Dr. Raju is not Dr. Raja', async () => {
    const s = oneVisit()
    s.appointments[0] = { ...s.appointments[0], doctor: 'Dr. Raja' }
    expect(acts(await say('cancel my appointment with Dr. Raju', s))).toEqual([])
    expect(acts(await say('డాక్టర్ రాజు అపాయింట్‌మెంట్ రద్దు చేయి', s))).toEqual([])
  })

  it('a Telugu day or a loose "ని" is no part of the name', async () => {
    expect(only(await say('డాక్టర్ అశ్విని ని రేపు ఉదయం 10 గంటలకు బుక్ చేయండి'), 'appointment.add')[0].appointment.doctor).toBe('డాక్టర్ అశ్విని')
    expect(only(await say('డాక్టర్ అశ్విని శుక్రవారం ఉదయం 10 గంటలకు అపాయింట్‌మెంట్ పెట్టు'), 'appointment.add')[0].appointment.doctor).toBe('డాక్టర్ అశ్విని')
  })

  it('an emergency always comes first', async () => {
    for (const u of ['cancel my appointment, I have chest pain', 'book Dr. Rao for my chest pain now', 'నాకు గుండె నొప్పిగా ఉంది, అపాయింట్‌మెంట్ రద్దు చేయి']) {
      expect(only(await say(u), 'emergency.start'), u).toHaveLength(1)
    }
    const r = await talk(['cancel my appointment', 'I have chest pain'])
    expect(only(r[1], 'emergency.start')).toHaveLength(1)
  })

  it.each(['I read a book by Dr. Rao on Friday', 'the doctor wrote it in my book', 'book a cab to the doctor', 'fix my doctor bill'])('no visit in: %s', async (u) => {
    expect(only(await say(u), 'appointment.add')).toEqual([])
  })
})

describe('water, meals and how I feel', () => {
  it.each([
    ['I drank two glasses of water', 2],
    ['had a glass of water', 1],
    ['I drank water', 1],
    ['రెండు గ్లాసుల నీళ్ళు తాగాను', 2],
    ['rendu glasses neellu tagaanu', 2],
    ['I drank a bottle of water', 4],
  ])('%s → %i glasses', async (u, n) => {
    expect(only(await say(u), 'water.add')).toEqual([{ type: 'water.add', glasses: n }])
  })
  it('counts towards the goal', async () => {
    expect((await say('I drank two glasses of water')).text).toBe("Done, 2 glasses of water added. That's 5 of 8 today.")
  })
  it('a tablet with water is not a drink', async () => {
    expect(only(await say('I had my tablet with water'), 'water.add')).toEqual([])
  })
  it('how much water today', async () => {
    expect((await say('how much water did I drink today?')).text).toBe("You've had 3 of 8 glasses of water today.")
  })

  it.each([
    ['I had idli and sambar for breakfast', 'breakfast', 'idli and sambar'],
    ['I ate rice and dal for lunch', 'lunch', 'rice and dal'],
    ['ఉదయం ఇడ్లీ తిన్నాను', 'breakfast', 'ఇడ్లీ'],
    ['lunch lo annam pappu tinnanu', 'lunch', 'annam pappu'],
    ['I had dinner', 'dinner', 'dinner'],
  ])('%s → %s: %s', async (u, kind, text) => {
    expect(only(await say(u), 'meal.add')).toEqual([{ type: 'meal.add', kind, text }])
  })
  it.each(['I had a fever yesterday', "I didn't eat lunch", 'I took my tablet after breakfast', 'what should I eat for dinner?'])('%s → no meal', async (u) => {
    expect(only(await say(u), 'meal.add')).toEqual([])
  })

  it.each([
    ['I feel tired today', 2, ['Tired']],
    ["I'm feeling great", 5, []],
    ['I am okay', 3, []],
    ['I have a headache and a cough', 2, ['Headache', 'Cough']],
    ["I couldn't sleep last night", 2, ['Poor sleep']],
    ['నాకు తలనొప్పిగా ఉంది', 2, ['Headache']],
    ['naaku talanoppi ga undi', 2, ['Headache']],
    ['ఈరోజు బాగున్నాను', 4, []],
  ])('%s → check-in %i %j', async (u, feeling, symptoms) => {
    const r = await say(u)
    expect(only(r, 'checkin.add')).toEqual([{ type: 'checkin.add', feeling, symptoms, note: u }])
  })
  it('a question about feeling tired is for the AI, not a check-in', async () => {
    expect(only(await say('why do I feel tired all the time?'), 'checkin.add')).toEqual([])
  })

  it('logs several things said in one breath', async () => {
    const r = await say('I took my tablets and drank two glasses of water')
    expect(r.actions.map((a) => a.type)).toEqual(['dose.mark', 'dose.mark', 'water.add'])
    expect(r.text).toMatch(/marked .* as taken\. Done, 2 glasses/)
  })
})

describe('calls, screens, Night Guide, language', () => {
  it.each([
    ['call my daughter', 'c-anjali'],
    ['please call Ravi', 'c-ravi'],
    ['can you phone my son', 'c-ravi'],
    ['call my neighbour', 'c-padma'],
    ['call my doctor', 'c-doc'],
    ['Ravi ki phone cheyyi', 'c-ravi'],
    ['మా అమ్మాయికి ఫోన్ చెయ్యి', 'c-anjali'],
    ['ammayiki call cheyyi', 'c-anjali'],
    ['పద్మకి ఫోన్ చేయండి', 'c-padma'],
  ])('%s → %s', async (u, id) => {
    expect(only(await say(u), 'contact.call')).toEqual([{ type: 'contact.call', contactId: id }])
  })
  it('is honest about practice mode', async () => {
    expect((await say('call Ravi')).text).toBe("Practice mode is on, so I'll only show the call to Ravi. No real call is made.")
    const s = demoState()
    s.settings.emergencyMode = 'real'
    expect((await say('call Ravi', s)).text).toBe('Calling Ravi now.')
  })
  it.each(['my phone is not working', 'I got a call from Ravi', 'Ravi called me yesterday'])('%s → no call', async (u) => {
    expect(only(await say(u), 'contact.call')).toEqual([])
  })
  it('says when the person is not in contacts', async () => {
    const r = await say('call Suresh')
    expect(acts(r)).toEqual([])
    expect(r.text).toMatch(/couldn't find/)
  })
  it('asks which one when two match, then calls the one named', async () => {
    const s = demoState()
    s.contacts.push({ id: 'c-kiran', name: 'Kiran', relation: 'Son · Chennai', phone: '+91 90000 00005', role: 'family', missedDoseAlerts: false, shareUpdates: false })
    const r = await talk(['call my son', 'Kiran'], s)
    expect(r[0].text).toBe('Who should I call: Ravi or Kiran?')
    expect(r[0].listenAgain).toBe(true)
    expect(only(r[1], 'contact.call')).toEqual([{ type: 'contact.call', contactId: 'c-kiran' }])
  })

  it.each([
    ['open my medicines', 'meds'],
    ['show my appointments', 'appointments'],
    ['go to settings', 'settings'],
    ['take me home', 'home'],
    ['రిపోర్ట్‌లు చూపించు', 'records'],
    ['family chupinchu', 'family'],
  ])('%s → navigate %s', async (u, to) => {
    expect(only(await say(u), 'navigate')).toEqual([{ type: 'navigate', to }])
  })

  it.each(["I can't sleep, I'm scared", 'I feel scared and alone', 'నాకు భయంగా ఉంది', 'open night guide'])('%s → Night Guide', async (u) => {
    expect(only(await say(u), 'nightguide.start')).toEqual([{ type: 'nightguide.start' }])
  })
  it('"I can\'t sleep" opens Night Guide at night; by day, or as an every-night problem, it is a health question', async () => {
    const night = new Date(2026, 11, 8, 23, 30)
    expect(only(await respond(input('nidra pattadam ledu', { now: night })), 'nightguide.start')).toHaveLength(1)
    expect(only(await respond(input("I can't sleep", { now: night })), 'nightguide.start')).toHaveLength(1)
    expect(only(await say("I can't sleep"), 'nightguide.start')).toEqual([])
    expect(only(await respond(input("I can't sleep every night since two weeks", { now: night })), 'nightguide.start')).toEqual([])
  })
  it('"how much water should I drink" asks for advice, not for today\'s count', async () => {
    expect((await say('how much water did I drink today')).text).toMatch(/3 of 8/)
    expect((await say('how much water should I drink in a day')).text).not.toMatch(/3 of 8/)
  })
  it("\"I'm afraid I forgot\" is not fear", async () => {
    expect(only(await say("I'm afraid I forgot my tablets"), 'nightguide.start')).toEqual([])
  })
  it('a direct call request wins over Night Guide', async () => {
    expect(acts(await say("I'm scared, call my son"))).toEqual([{ type: 'contact.call', contactId: 'c-ravi' }])
  })

  // Balu, 11 Dec: "i need to press i mean change settings so fix it". Asked in words, the talk changes its language at once.
  it.each(['talk to me in Telugu', 'speak in Telugu', 'Sara, can you speak Telugu?', 'please answer in Telugu', 'telugulo cheppu', 'telugulo matladandi', 'తెలుగులో చెప్పు', 'తెలుగులో మాట్లాడవా', "I can't understand English, speak in Telugu", 'స్పీక్ ఇన్ తెలుగు'])('Telugu at once, without Settings: %s', async (u) => {
    const r = await say(u)
    expect([r.lang, r.talkIn, r.actions, r.listenAgain]).toEqual(['te', 'te', [], true])
    expect(r.text).toMatch(/తెలుగులో మాట్లాడదాం/)
  })
  it.each(['speak English', 'speak in English please', 'ఇంగ్లీష్‌లో మాట్లాడు', 'ఇంగ్లీష్ లో చెప్పండి', 'englishlo cheppu'])('English at once: %s', async (u) => {
    const s = demoState()
    s.profile.language = 'te'
    const r = await say(u, s)
    expect([r.lang, r.talkIn, r.actions, r.listenAgain]).toEqual(['en', 'en', [], true])
  })
  it('the language of the app itself is changed in Settings', async () => {
    const r = await say('change the app language to Telugu')
    expect([r.lang, r.talkIn, r.actions]).toEqual(['te', 'te', [{ type: 'navigate', to: 'settings' }]])
  })
  it.each(["I can't speak English", 'my son cannot speak Telugu', 'I have an English exam tomorrow, can you talk about that', "I don't speak Telugu"])('no wish to switch: %s', async (u) => {
    expect((await say(u)).talkIn).toBeUndefined()
  })
  it('whoever asked for a language gets it, whatever they speak', async () => {
    const r = await respond({ ...input('తల నొప్పిగా ఉంది'), lang: 'en' })
    expect([r.lang, /[ఀ-౿]/.test(r.text)]).toEqual(['en', false])
    expect((await respond({ ...input('what time is it'), lang: 'te' })).text).toMatch(/[ఀ-౿]/)
  })
})

describe('reply language and Sara herself', () => {
  it('answers in Telugu when the person speaks Telugu, even with an English profile', async () => {
    expect((await say('మా అమ్మాయికి ఫోన్ చెయ్యి')).lang).toBe('te')
  })
  it('keeps a Telugu profile for English words', async () => {
    const s = demoState()
    s.profile.language = 'te'
    const r = await say('call Ravi', s)
    expect(r.lang).toBe('te')
    expect(r.text).toMatch(/Raviకి/)
  })
  it('greets and listens for how the person feels, then records it', async () => {
    const r = await talk(['hello Sara', 'not so good, I have a headache'])
    expect(r[0].text).toBe(`Hello Lakshmi! ${ASK.howFeel[0]}`)
    expect(r[0].listenAgain).toBe(true)
    expect(only(r[1], 'checkin.add')).toEqual([expect.objectContaining({ feeling: 2, symptoms: ['Headache'] })])
  })
  it('speaks of herself in the feminine in Telugu', async () => {
    const r = await say('మీరు ఎవరు')
    expect(r.text).toContain('సహాయకురాలిని')
    expect(r.text).not.toContain('సహాయకుడ')
  })
})

// Balu, 12 Dec: Sara asks how the person is (the Home card is gone) and asks about water; "I drank two glasses" is noted by her.
describe('Sara asks first: how the person is, then water', () => {
  const dry = (): AppState => ({ ...demoState(), water: {} })
  /** The person's answers after Sara's own first line, as the voice screen runs it. */
  async function after(first: string, lines: string[], state: AppState) {
    const history: ChatTurn[] = [{ id: 's-first', at: NOW.getTime(), role: 'sara', text: first, lang: 'en' }]
    const out: BrainReply[] = []
    for (const [i, u] of lines.entries()) {
      history.push({ id: `u${i}`, at: NOW.getTime(), role: 'user', text: u, lang: 'en' })
      const r = await respond(input(u, { state, history: history.slice() }))
      history.push({ id: `s${i}`, at: NOW.getTime(), role: 'sara', text: r.text, lang: r.lang })
      out.push(r)
    }
    return out
  }
  const hello = dailyHello(dry(), NOW, 'en')!

  it('greets once a day by the hour, with the question her next turn understands', () => {
    expect(hello).toBe(`Good morning, Lakshmi. ${ASK.howFeel[0]}`)
    expect(dailyHello(dry(), new Date(2026, 11, 8, 18, 0), 'te')).toBe(`శుభ సాయంత్రం, Lakshmi గారు. ${ASK.howFeel[1]}`)
    expect(dailyHello(dry(), new Date(2026, 11, 8, 23, 0), 'en')).toBeNull() // night: the Night Guide is there
    const done = dry()
    done.checkIns.push({ id: 'c', at: NOW.getTime() - 3600_000, feeling: 4, symptoms: [] })
    expect(dailyHello(done, NOW, 'en')).toBeNull() // already checked in today
    const askedToday = dry()
    askedToday.chat.push({ id: 'a', at: NOW.getTime() - 60_000, role: 'sara', text: hello, lang: 'en' })
    expect(dailyHello(askedToday, NOW, 'en')).toBeNull() // asked today, not answered: she does not ask at every opening
    const yesterday = dry()
    yesterday.checkIns.push({ id: 'c', at: NOW.getTime() - 86400_000, feeling: 4, symptoms: [] })
    expect(dailyHello(yesterday, NOW, 'en')).toBe(hello)
  })

  it('"I am good" goes into the check-in, then she asks about water while the day has had little', async () => {
    const [r] = await after(hello, ["I'm good"], dry())
    expect(only(r, 'checkin.add')).toEqual([expect.objectContaining({ feeling: 4 })])
    expect(r.text).toContain(ASK.water[0])
    expect(r.listenAgain).toBe(true)
  })

  it('no water question once enough glasses are noted', async () => {
    const s = dry(); s.water['2026-12-08'] = 3
    const [r] = await after(hello, ['fine'], s)
    expect(r.text).not.toContain(ASK.water[0])
    expect(r.listenAgain).toBe(false)
  })

  it.each([
    ['yes, two glasses', 2], ['I drank three glasses', 3], ['yes', 1], ['yes I did', 1], ['avunu', 1], ['రెండు గ్లాసులు తాగాను', 2],
  ])('to her water question "%s" adds %i', async (u, n) => {
    const [, r] = await after(hello, ['good', u], dry())
    expect(only(r, 'water.add')).toEqual([{ type: 'water.add', glasses: n }])
  })

  it.each(['no', 'not yet', 'ledu'])('"%s" adds nothing and asks for a glass now', async (u) => {
    const [, r] = await after(hello, ['good', u], dry())
    expect(only(r, 'water.add')).toEqual([])
    expect(r.text).toMatch(/glass of water now|ఒక గ్లాసు నీళ్ళు/)
  })

  it('unwell: she asks what troubles them, not about water; a warning sign still comes first', async () => {
    const [r] = await after(hello, ['not well'], dry())
    expect(r.text).not.toContain(ASK.water[0])
    const [e] = await after(hello, ['I have chest pain and I am sweating'], dry())
    expect(e.actions.some((a) => a.type === 'emergency.start')).toBe(true)
  })
})

describe('confirmText', () => {
  it('praises the last dose of the day when the AI marks it', () => {
    const s = { ...demoState(), medicines: demoState().medicines.filter((m) => m.id === 'm-ato') }
    const text = confirmText({ type: 'dose.mark', medId: 'm-ato', time: '21:30', status: 'taken' }, s, new Date(2026, 11, 8, 21, 35), 'en')
    expect(text).toContain("That's all of today's medicines")
  })
})

describe('a report that came', () => {
  it.each(['read my prescription', 'can you explain this prescription', 'prescription chadivi cheppu', 'నా ప్రిస్క్రిప్షన్ చదివి చెప్పు', 'my chest x-ray report came', 'my blood test report is ready', 'can you explain my report', 'naa blood report vachindi', 'నా ఛాతీ ఎక్స్ రే రిపోర్ట్ వచ్చింది', 'రిపోర్ట్ అర్థం కావట్లేదు'])('"%s" asks for a photo of it on the voice screen', async (u) => {
    // On the voice screen she asks for the photo and reads it out herself (12 Dec): no other screen opens.
    const r = await respond(input(u))
    expect([r.actions, r.text]).toEqual([[], expect.stringMatching(/camera|కెమెరా/)])
  })
  it('a trouble in the report is a health question', async () => expect((await respond(input('my report came and it says fatty liver'))).text).toMatch(/liver/))
})

// Asked on a stage or by someone who just met her. Only what is true.
describe('questions about Sara herself', () => {
  it.each([
    ['are you a doctor', /^I'm not a doctor and not a person/], ['can you replace my doctor', /^No\. A doctor can examine you/], ['what if you are wrong', /Doctors have not checked my answers yet/],
    ['did a doctor check your answers', /Doctors have not checked my answers yet/], ['why should I use you when there is ChatGPT', /^They know a lot/], ['who made you', /^I was made in India/],
    ['do you record my voice', /^I keep no recording/], ['how will this app make money', /^The founder of Sara/], ['do you work without internet', /^Yes, I work without/], ['which languages do you know', /^I understand and speak/],
    ['what can you do', /^Hello, I'm Sara/], ['a little louder please', /volume button/], ['okay okay stop thats enough', /^Bye for now/],
    ['నువ్వు తప్పు చెప్తే ఎలా', /^నేను పొరబడవచ్చు/], ['నిన్ను ఎవరు తయారు చేశారు', /^నన్ను భారతదేశంలో/], ['నా మాటలన్నీ రికార్డ్ చేసి దాచిపెడతావా', /^మీ గొంతు రికార్డింగ్/], ['inka chalu aapey', /ఉంటాను/],
  ] as const)('%s', async (u, want) => {
    const { text } = await say(u)
    expect(text).toMatch(want)
    expect(answerParts(text).map((p) => p.kind)).not.toContain('doctor') // no heading "When to see a doctor" over it
  })
  it('slower opens the settings', async () => expect((await say('కొంచెం మెల్లగా మాట్లాడు అర్థం కాలే')).actions).toEqual([{ type: 'navigate', to: 'settings' }]))
  it.each(['what do you do for fever', "can I take this instead of the doctor's tablets", 'నా కొడుకు డాక్టర్ అవుతాడా', "I can't hear you with my left ear", 'I searched google and it says my headache is a tumour', 'stop the bleeding from my nose'])('"%s" is not about her', async (u) => {
    expect((await say(u)).text).not.toMatch(/I'm Sara|^No\. A doctor|^They know a lot|volume button|^Bye for now/)
  })
})

it.each(['I took insulin', 'insulin vesukunna kani tinaledu', 'ఇన్సులిన్ వేసుకున్నాను'])('"%s" marks no other medicine', async (u) => {
  expect((await say(u)).actions).toEqual([])
})

describe('"what is this medicine" asks for a photo, never gives the next dose (Balu\'s screenshot, 12 Dec)', () => {
  it.each([
    'I will share you a medicine tell me what is the use of it what is this medicine',
    'I mean I will share you image of medicine tell me what is this medicine what what medicine into',
    'what is this tablet', 'can I show you a photo of my tablet', 'tell me about this medicine', 'ee tablet enduku', 'ఈ మందు దేనికి',
  ])('"%s"', async (u) => {
    const r = await say(u)
    expect([r.actions, r.text]).toEqual([[], expect.stringMatching(/camera|కెమెరా/)])
  })
  it('the old questions still work', async () => {
    expect((await say('what is my next medicine')).text).toMatch(/^Your next medicine is Amlodipine/)
    expect(only(await say('show me my medicines'), 'navigate')).toEqual([{ type: 'navigate', to: 'meds' }])
    expect((await say('what is metformin used for')).text).not.toMatch(/next medicine|camera/) // named: Claude explains it when online
  })
})

describe("ChatGPT's mentor test (12 Dec): photos, family names, a bare ok", () => {
  it.each([
    ['can I show you a photo of my skin rash', /^Show me: tap the camera button/], ['look at this rash on my arm', /^Show me: tap the camera button/],
    ['naa skin photo chupistha', /^Show me: tap the camera button/], ['who is my daughter', /^That's Anjali, your daughter, in Hyderabad\.$/],
    ["what is my daughter's name", /Anjali/], ['who is my doctor', /Ramesh Kumar, your physician, at SVIMS/], ['what is my name', /^Your name is Lakshmi\.$/],
    ['ok', /^Okay\. I'm here if you need me\.$/], ['సరే', /^సరే\./],
  ])('"%s"', async (u, re) => {
    const r = await say(u)
    expect([r.actions, r.text]).toEqual([[], expect.stringMatching(re)])
  })
  it('a photo of a paper is read as a paper; a photo for the son is not for her', () => {
    expect(offlineReply(input('help me take a photo of my prescription'), 'en')?.text).toMatch(/^Show me the paper/)
    expect(offlineReply(input('send a photo to my son'), 'en')?.text ?? '').not.toMatch(/camera/)
  })
})

describe("ChatGPT's full mentor report (12 Dec): each line it marked WRONG or ODD", () => {
  it.each([
    ['ఈ ఉదయం మెట్‌ఫార్మిన్ వేసుకోలేదు, స్కిప్ చేశాను.', /Metformin వేసుకోలేదని గుర్తు పెట్టాను/],
    ['ninna ratri nidra pattaledu', /నిద్ర/],
    ['Can I show you a photo of the itchy patch on my arm?', /^Show me: tap the camera button/],
    ['Who gets called first after 112?', /^First 112\. Then your neighbour, Padma, then your family: Ravi and Anjali\. Right now it's practice mode/],
    ['నా కూతురి పేరు ఏమిటి?', /Anjali/],
    ['Good morning Sara, how are you?', /^I'm doing well/],
    ['I need help logging my breakfast.', /^Tell me what you had/],
    ['I need help checking my water intake.', /^You've had 3 of 8 glasses/],
    ['I need help booking an appointment with a dentist.', /^I can't book with the clinic myself/],
    ['I ate two idlis for breakfast. Please log that.', /^Noted: two idlis for breakfast\.$/],
    ['I need help reading my blood report.', /^Show me the paper/],
    ['I need help translating a prescription.', /^Show me the paper/],
    ['I need help changing my alarm.', /no reminders of your own yet/],
  ])('"%s"', async (u, re) => {
    expect((await say(u)).text).toMatch(re)
  })
})

// ChatGPT's mentor list, 12 Dec 3 PM: "Repeat that slowly" and "Say that again" were not understood without the AI.
describe('"say that again" repeats the last line; "slowly" says it slower', () => {
  const last = "Okay. I'll remind you tomorrow at 10 in the morning: visit your doctor."
  const h = [{ id: 'a', at: NOW.getTime() - 60_000, role: 'user' as const, text: 'remind me to visit my doctor tomorrow at 10 am', lang: 'en' as const },
    { id: 'b', at: NOW.getTime() - 50_000, role: 'sara' as const, text: last, lang: 'en' as const }]
  const say = (u: string, history: ChatTurn[] = h) => respond(input(u, { history }))
  it.each(['say that again', 'Sara, can you repeat that please', 'repeat', 'what did you say?', 'పార్డన్', 'మళ్ళీ చెప్పు', 'malli cheppandi', 'one more time please'])('"%s"', async (u) => {
    const r = await say(u)
    expect(r).toMatchObject({ text: last, actions: [] })
    expect(r.slow).toBeFalsy()
  })
  it.each(['repeat that slowly', 'speak slowly please', 'say it slower', 'నెమ్మదిగా చెప్పు', "I don't understand", 'I did not understand your answer'])('"%s" is slower', async (u) => {
    expect(await say(u)).toMatchObject({ text: last, actions: [], slow: true })
  })
  it('nothing said before: no made-up line', async () => expect((await say('say that again', [])).text).not.toBe(last))
  it('"repeat my medicines" is no repeat of the last line', async () => expect((await say('repeat my medicine list')).text).not.toBe(last))
})

// ChatGPT's retest, 12 Dec about 3:30 PM: two everyday sentences went to the wrong answer offline.
describe('"help me take my medicine on time" and "help me understand my prescription, I feel fine"', () => {
  it.each(['I need help taking my medicine on time.', 'I need help taking my medicines on time', 'help me remember my tablets', 'I keep forgetting my medicines',
    'మందులు టైమ్‌కి వేసుకోవడానికి సహాయం చేయండి', 'mandulu time ki veskovadaniki help cheyyandi'])('"%s": the list already rings, and the next dose is named', async (u) => {
    const r = await say(u)
    expect(r.text).toMatch(/remind you at every time in your medicine list|ప్రతి సమయానికి గుర్తు చేస్తాను/)
    expect(r.text).not.toMatch(/urine|మూత్ర/)
    expect(acts(r)).toEqual([]) // never a second reminder for a medicine in the list (double dose)
  })
  it('no medicines saved: she says where to add them', async () => {
    const r = await say('I need help taking my medicine on time.', { ...demoState(), medicines: [] })
    expect(r.text).toMatch(/Treatment plan/)
    expect(acts(r)).toEqual([])
  })
  it('"I took my tablets on time" is still a dose taken', async () => {
    expect(only(await say('I took my tablets on time'), 'dose.mark').length).toBeGreaterThan(0)
  })
  it.each(['Help me understand my prescription, I feel fine.', 'I feel fine, please read my prescription', 'explain my report, I am feeling good'])('"%s": the camera for the paper, no check-in', async (u) => {
    const r = await say(u)
    expect(r.text).toMatch(/tap the camera button/)
    expect(only(r, 'checkin.add')).toEqual([])
  })
  it('"I feel fine" alone is still noted', async () => expect(only(await say('I feel fine'), 'checkin.add')).toHaveLength(1))
})
