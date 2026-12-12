import '@fontsource-variable/noto-sans-telugu'
import './styles.css'
import { MotionConfig } from 'motion/react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { getState } from './core/store'
import { partOfDay } from './core/time'
import { followEdges, prepareVoice } from './native/bridge'
import { warmUp } from './brain/health'

// A double tap presses once. The second tap can land on a different control that slid under the finger:
// the next medicine's "Taken", or "Delete" where "Save" was. Text fields keep double tap to pick a word.
// Timed here, because not every phone reports a click count for touch. Label clicks, keys and code have no pointerType.
let last = { t: -Infinity, x: 0, y: 0 }
addEventListener('click', e => {
  if (!(e as PointerEvent).pointerType) return
  const twice = e.timeStamp - last.t < 300 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 32
  last = { t: e.timeStamp, x: e.clientX, y: e.clientY }
  if (twice && !(e.target as Element).closest?.('input, textarea, select')) { e.stopPropagation(); e.preventDefault() }
}, true)

followEdges()

// The light of the hour: styles.css and voice/Light.tsx take their colours from this one word.
const light = () => { document.documentElement.dataset.day = partOfDay() }
light()
setInterval(light, 60_000)
document.addEventListener('visibilitychange', light) // hours later, before the eye sees the page

createRoot(document.getElementById('root')!).render(<MotionConfig reducedMotion="user"><App /></MotionConfig>)
// Once the first screen stands, the voice screen's glass is drawn unseen for a second (index.html says why).
// Not sooner: for the 0.6 s the phone needs for it the screen stands still, and at start that showed as a longer blank screen.
// In the same standstill the phone sets up Sara's voice: 0.1 s that the first answer would wait for otherwise.
requestAnimationFrame(() => setTimeout(() => {
  const glass = (document.getElementById('warm') as HTMLTemplateElement).content.firstElementChild!
  document.body.append(glass)
  setTimeout(() => { glass.remove(); warmUp() }, 1000)
  prepareVoice(getState().profile.language)
}, 700))
