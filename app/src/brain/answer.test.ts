// A long answer on the screen: nothing lost, nothing reworded, the warning signs first.
import { describe, expect, it } from 'vitest'
import { answerParts, holdsNow } from './answer'
import { TOPICS } from './health'

const urgent = (text: string) => answerParts(text).filter(p => p.kind === 'urgent').flatMap(p => p.lines)
const kinds = (text: string) => answerParts(text).map(p => p.kind)

describe('answers in short parts', () => {
  it('keeps every sentence of every health text exactly once, word for word, in both languages', () => {
    for (const t of TOPICS) for (const text of [t.en, t.te]) {
      let left = text
      for (const line of answerParts(text).flatMap(p => p.lines)) {
        expect(left, t.id).toContain(line)
        left = left.replace(line, '')
      }
      expect(left.trim(), t.id).toBe('')
    }
  })

  it('finds the same warnings in English and in Telugu, and always shows them first', () => {
    for (const t of TOPICS) {
      expect(urgent(t.te).length, t.id).toBe(urgent(t.en).length)
      for (const text of [t.en, t.te]) {
        expect(kinds(text).lastIndexOf('urgent'), t.id).toBeLessThanOrEqual(0)
        for (const p of answerParts(text)) if (p.kind !== 'urgent') expect(p.lines.join(' '), t.id).not.toMatch(/\b112\b/)
      }
    }
  })

  it('keeps the parts short: no plain part longer than two sentences', () => {
    for (const t of TOPICS) for (const text of [t.en, t.te]) for (const p of answerParts(text)) if (p.kind === 'plain') expect(p.lines.length).toBeLessThanOrEqual(2)
  })

  it.each([
    ['names its reason', 'It is usually a cold. Call 112 if you cannot breathe. How long has this been going on?', ['Call 112 if you cannot breathe.']],
    ['brings its reason along', 'Rest today. Chest pain with sweating can be a heart attack. Call 112 now.', ['Chest pain with sweating can be a heart attack.', 'Call 112 now.']],
    ['points back', 'Drink water. Watch for confusion or a stiff neck. If you see any of these, go to a hospital at once.', ['Watch for confusion or a stiff neck.', 'If you see any of these, go to a hospital at once.']],
    ['Telugu', 'నీళ్ళు తాగండి. ఛాతీ నొప్పి గుండెపోటు కావచ్చు. వెంటనే 112 కి కాల్ చేయండి.', ['ఛాతీ నొప్పి గుండెపోటు కావచ్చు.', 'వెంటనే 112 కి కాల్ చేయండి.']],
    ['a reading is no warning', 'Your blood pressure was 112 over 70. That is normal. The test is free at government hospitals.', []],
  ])('a warning: %s', (_, text, lines) => expect(urgent(text)).toEqual(lines))

  it('puts the doctor line and the last question apart, and leaves names and times whole', () => {
    expect(answerParts('Most coughs pass. See a doctor if it lasts two weeks. How long has this been going on?').map(p => p.kind)).toEqual(['plain', 'doctor', 'ask'])
    expect(answerParts('Your visit is with Dr. Rao at 8 a.m. today. It takes 2.5 hours.')).toEqual([{ kind: 'plain', lines: ['Your visit is with Dr. Rao at 8 a.m. today.', 'It takes 2.5 hours.'] }])
  })
})

it.each([
  ['This needs attention. Please go to a hospital now, and if it gets worse, call 112 straight away.', true], ['Thank you for telling me. Please do not wait: go to a hospital now, and if it gets worse, call 112.', true],
  ['ఇది జాగ్రత్తగా చూడాల్సిన విషయం. దయచేసి ఇప్పుడే ఆసుపత్రికి వెళ్ళండి. ఎక్కువైతే వెంటనే 112కి ఫోన్ చేయండి.', true], ['Go to a hospital at once for a sudden, very severe headache.', false], ['If you are in danger now, call 112.', false],
] as const)('the heading says "do not wait" only when it holds now: "%s"', (text, want) => expect(answerParts(text).some(holdsNow)).toBe(want))
