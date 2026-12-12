import { expect, test } from 'vitest'
import html from '../index.html?raw'
import talk from './screens/Talk.tsx?raw'
import parts from './screens/parts.tsx?raw'
import answer from './ui/Answer.tsx?raw'

// index.html draws the voice screen's glass once at start (the comment there says why).
// That only helps while it is the same glass: every class it uses must still be one the voice screen uses.
test('the glass drawn at start is the voice screen’s glass', () => {
  const warm = html.slice(html.indexOf('id="warm"'), html.indexOf('id="root"'))
  const classes = [...new Set([...warm.matchAll(/class="([^"]+)"/g)].flatMap(m => m[1].split(' ')))]
  expect(classes.length).toBeGreaterThan(15)
  for (const c of classes) expect(talk + answer + parts, `the voice screen does not use ${c}`).toMatch(new RegExp(`\\b${c}\\b`))
})
