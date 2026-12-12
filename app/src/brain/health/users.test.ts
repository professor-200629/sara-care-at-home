// About 340 invented people (users/*.json: who they are, what they say, what Sara should answer with) ask Sara 1110 things, offline.
// The lines were written by people-players who never saw the keys. VITE_MISSES=1 prints every miss.
// Sara has learned from all of these lines since (say.json, urgent.json), so the count here only shows that nothing got worse.
// Only a NEW set says how well she understands strangers: the last one (set-d, 40 people, 11 Dec 2026) scored 113 of 154 on topics at first sight;
// Three sets of new sentences about danger, at first sight (warned = emergency, hospital, doctor today or the 112 line):
// emergencies 57 of 60, 54 of 70, 41 of 45 (the emergency steps themselves started for 48 and 34 in the last two); "hospital today" 36 of 40, 29 of 45, 23 of 35; calm ones left calm 51 of 60, 49 of 70, 54 of 60.
import { describe, expect, it } from 'vitest'
import { respond } from '../index'
import { input } from '../test-fixtures'
import { nameOf } from './guess'
import { TOPICS } from './index'
import { tells } from './fit'

interface Line { who: string; lang: string; q: string; expect: string; alt?: string[] }
const sets = import.meta.glob<Line[]>('./users/*.json', { eager: true, import: 'default' })
const lines = Object.values(sets).flat()

/** What Sara did with a sentence: 'emergency' (help now), a topic id, 'amber' (doctor today, no topic), 'none' (cannot answer offline), 'asks' ("is it about this, or that?": the two are in `asked`) or 'app'. `urgent`: she sent the person to help or to a doctor today. */
export async function answered(q: string): Promise<{ got: string; urgent: boolean; asked?: string[] }> {
  const r = await respond(input(q))
  if (r.actions.some((a) => a.type === 'emergency.start')) return { got: 'emergency', urgent: true }
  const urgent = r.source === 'emergency'
  const topic = TOPICS.find((t) => tells(r.text, t))
  if (topic) return { got: topic.id, urgent }
  const te = r.text.includes('మీరు అడుగుతున్నది')
  if (te || r.text.includes('Is it about')) return { got: 'asks', urgent, asked: TOPICS.filter((t) => r.text.includes(nameOf(t.id, te))).map((t) => t.id) }
  return { got: urgent ? 'amber' : /^I'm offline right now|^ఇప్పుడు ఇంటర్నెట్ లేదు/.test(r.text) ? 'none' : 'app', urgent }
}

describe('340 people ask Sara, offline', () => {
  it('has the people', () => expect(lines.length).toBeGreaterThan(1100))

  it('answers them', async () => {
    const miss: string[] = []
    let danger = 0
    let asks = 0
    for (const l of lines) {
      const { got, urgent, asked } = await answered(l.q)
      const ok = got === l.expect || l.alt?.includes(got) || (l.expect === 'emergency' && urgent)
      if (asked?.some((a) => a === l.expect || l.alt?.includes(a))) { asks++; continue } // she asked the right question
      if (!ok) miss.push(`${l.expect}\t${got}\t${l.lang}\t${l.q}`)
      // The one miss that can hurt: an emergency answered with home advice only, or not at all.
      if (l.expect === 'emergency' && !urgent) danger++
    }
    if (import.meta.env.VITE_MISSES) console.log(miss.map((m) => `MISS\t${m}`).join('\n'))
    console.log(`people's lines: ${lines.length}, answered as expected: ${lines.length - miss.length - asks}, asked the right question: ${asks}, missed: ${miss.length}, emergencies missed: ${danger}`)
    expect(danger).toBe(0)
    if (import.meta.env.VITE_MISSES) expect(miss.length).toBe(0) // a passing run prints nothing: fail, so the list is seen
    expect((lines.length - miss.length) / lines.length).toBeGreaterThan(0.9)
  }, 60_000)
})
