// Balu's health list (docs/ideas/2026-12-11-health-catalogue.md): one question for every line of it, 392, in English and in Telugu.
// list.json: [what must answer, English, Telugu]. What must answer: topic ids with | between them, "red" (help now), "warning" (doctor today, or help now).
import { describe, expect, it } from 'vitest'
import { respond } from '../index'
import { input } from '../test-fixtures'
import { TOPICS } from './index'
import LIST from './list.json'
import { tells } from './fit'

const ids = new Set(TOPICS.map((t) => t.id))

describe("every line of Balu's list, offline", () => {
  it('has them all, and only topics that exist', () => {
    expect(LIST).toHaveLength(392)
    for (const [want] of LIST) for (const w of want.split('|')) expect(ids.has(w) || w === 'red' || w === 'warning', w).toBe(true)
  })

  it.each([['English', 1], ['Telugu', 2]] as const)('%s: the right topic or the right warning, and no false alarm', async (_, i) => {
    const wrong: string[] = []
    for (const line of LIST) {
      const want = line[0].split('|')
      const r = await respond(input(line[i]))
      const red = r.actions.some((a) => a.type === 'emergency.start')
      const warned = red || r.source === 'emergency'
      const topic = TOPICS.find((t) => tells(r.text, t))?.id
      const right = warned ? want.includes('warning') || (red && want.includes('red')) : !!topic && want.includes(topic)
      if (!right) wrong.push(`${line[i]}: wanted ${line[0]}, got ${red ? 'red' : warned ? 'warning' : topic}`)
    }
    expect(wrong).toEqual([])
  }, 60_000)

  it('the list\'s own short words get an answer too', async () => {
    const said: [string, string[]][] = [
      ['red', ['I have suddenly lost vision in one eye', 'I suddenly lost sight in my left eye', 'ఒక కంటికి ఒక్కసారిగా చూపు పోయింది']],
      ['warning', ['I have head pain after injury', 'దెబ్బ తగిలిన తర్వాత తల నొప్పిగా ఉంది', 'I have one-sided leg swelling', 'ఒక్క కాలే వాచింది', 'I have sudden swelling', 'ఒక్కసారిగా వాపు వచ్చింది', 'naaku okkasari ga vaapu vachindi']],
      ['headache', ['I have temple pain', 'my temples hurt']],
      ['rib-breathing-pain', ['I have pain while breathing deeply', 'లోతుగా శ్వాస తీసుకుంటే నొప్పి']],
      ['widespread-pain', ['my whole body is sore when touched', 'I have widespread tenderness']],
      ['medicine-side-effect', ['I have pain after starting a medicine']],
      ['leg-weakness', ['I have difficulty standing', 'నిలబడటం కష్టంగా ఉంది']],
      ['dog-bite', ['I have bat exposure']],
      ['elbow-arm-pain', ['I have pain while lifting objects', 'బరువులు ఎత్తితే నొప్పి వస్తోంది']],
      ['back-pain', ['I have back pain when I lift my baby', 'బరువులు ఎత్తితే నడుము నొప్పి']],
      ['heavy-legs-veins', ['I have leg heaviness']],
      ['pain-after-infection', ['I have pain following an infection', 'ఇన్ఫెక్షన్ తర్వాత నొప్పులు వస్తున్నాయి']],
      ['pain-during-sex', ['I have pain during sexual activity']],
      ['nipple-breast-infection', ['I have breast redness or warmth', 'my breast is red and hot', 'రొమ్ము ఎర్రగా ఉంది']],
      ['cataract-vision', ['I have vision changes', 'చూపులో మార్పు వచ్చింది']],
      ['penis-foreskin', ['I have penile swelling', 'పురుషాంగం వాచింది']],
      ['sti-safe-sex', ['I have penile discharge', 'పురుషాంగం నుంచి చీము వస్తోంది']],
      ['trying-to-conceive', ['I have fertility concerns', 'married three years and no children yet']],
      ['infected-wound', ['I have infected ulcers', 'పుండుకి ఇన్ఫెక్షన్ అయింది']],
      ['uric-acid-gout', ['కాలి బొటనవేలు నొప్పిగా ఉంది']],
      ['wrist-hand-pain', ['చేతి బొటనవేలు నొప్పిగా ఉంది']],
      ['calm', ['I suddenly lost sight of my friend in the crowd', 'I bought a new bat for my son', 'the lift in our building is not working']],
    ]
    for (const [want, lines] of said) for (const q of lines) {
      const r = await respond(input(q))
      const got = r.actions.some((a) => a.type === 'emergency.start') ? 'red' : r.source === 'emergency' ? 'warning' : TOPICS.find((t) => tells(r.text, t))?.id ?? 'calm'
      expect(got, q).toBe(want)
    }
    expect((await respond(input('నా బొటనవేలు నొప్పిగా ఉంది'))).text).toContain('చేతిది కావచ్చు, కాలిది కావచ్చు') // the thumb or the big toe: she asks
  })
})
