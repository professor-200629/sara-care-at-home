// One move: the voice screen opens out of the microphone that was tapped and closes back into it.
// The browser's view transition draws it; the layers and their timing live in styles.css (.vt).
import { flushSync } from 'react-dom'

let live: ViewTransition | null = null

/** True while a screen arrives this way, so it leaves out its own entrance. */
export const growing = () => live !== null

/** Runs fn once the move has ended: a speak call during it held the A36's pictures back 0.25 s (12 Dec, filmed). */
export function afterMove(fn: () => void) { if (live) live.finished.then(fn, fn); else fn() }

/**
 * Changes the screen. With `tapped` (a button with a .mini-orb in it) the voice screen grows out of that place;
 * without, it shrinks back into the one in the bar. With reduced motion, or in a browser without view transitions,
 * the screen simply changes, as it always did.
 */
export function grow(change: () => void, tapped?: Element) {
  const pick = (button?: Element | null) => button?.querySelector<HTMLElement>('.mini-orb') ?? null
  let small = pick(tapped)
  if (!('startViewTransition' in document) || matchMedia('(prefers-reduced-motion: reduce)').matches || (tapped && !small)) return change()
  const root = document.documentElement
  const box = (el: Element) => { const b = el.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, w: b.width } }
  let a = small ? box(small) : undefined // where the microphone is

  // The disc is a layer behind it (styles.css); the class has to be there before the old screen's picture is taken.
  small?.classList.add('vt-orb')
  root.classList.add('vt')
  root.classList.toggle('vt-back', !tapped)
  const t = live = document.startViewTransition(() => {
    flushSync(change)
    if (!tapped && (small = pick(document.querySelector('.speak')))) { small.classList.add('vt-orb'); a = box(small) }
    if (!a) return
    // Past the farthest corner: the move slows down at its end, and a sliver of the old screen would sit in that corner for a long time.
    const far = 1.15 * Math.hypot(Math.max(a.x, innerWidth - a.x), Math.max(a.y, innerHeight - a.y))
    root.style.setProperty('--vt-s', String(far / (a.w * 0.3))) // the disc is solid to 60% of the place's size (styles.css)
  })
  const done = () => {
    if (live !== t) return // a newer move owns the classes now
    live = null
    root.classList.remove('vt', 'vt-back')
    small?.classList.remove('vt-orb')
  }
  t.finished.then(done, done)
}
