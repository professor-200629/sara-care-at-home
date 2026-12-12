import { AnimatePresence, motion, useDragControls, useIsPresent } from 'motion/react'
import { useEffect, useState, type ReactNode } from 'react'
import { growing } from '../core/grow'
import { back, setBackGuard } from '../core/nav'
import { useT } from '../core/i18n'
import { Icon, type IconName } from './icons'

/** The page's name, large, under a bar with round keys. Once it has scrolled away, a small one fades into the bar.
 *  `tab`: the page is one of the names in the bar, so there is nothing to go back to. */
export function TopBar({ title, right, onBack, tab }: { title: string; right?: ReactNode; onBack?: () => void; tab?: boolean }) {
  const { t } = useT()
  const [low, setLow] = useState(false)
  useEffect(() => {
    const f = () => setLow(scrollY > 40) // React skips the render while the answer stays the same
    f()
    addEventListener('scroll', f, { passive: true })
    return () => removeEventListener('scroll', f)
  }, [])
  return (
    <>
      <header className={`topbar${low ? ' low' : ''}`}>
        {tab ? <span /> : <button className="round back" onClick={onBack ?? back} aria-label={t('back')}><Icon n="back" /></button>}
        <span className="tb-title" aria-hidden>{title}</span>
        {right ?? <span />}
      </header>
      <h1 className="big-title">{title}</h1>
    </>
  )
}

export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button role="switch" aria-checked={on} aria-label={label} className={`switch${on ? ' on' : ''}`} onClick={() => onChange(!on)} />
}

export function Sheet({ open, onClose, children, title }: { open: boolean; onClose: () => void; children: ReactNode; title?: string }) {
  useEffect(() => {
    if (!open) return
    setBackGuard(() => { onClose(); return true })
    return () => setBackGuard(null)
  }, [open, onClose])
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div className="scrim" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
          <SheetPanel onClose={onClose} title={title}>{children}</SheetPanel>
        </>
      )}
    </AnimatePresence>
  )
}

function SheetPanel({ onClose, children, title }: { onClose: () => void; children: ReactNode; title?: string }) {
  const drag = useDragControls()
  const present = useIsPresent()
  return (
    <motion.div
      className="sheet"
      role="dialog"
      aria-label={title}
      // A closing sheet takes no taps: a second tap on Save must not save twice.
      style={present ? undefined : { pointerEvents: 'none' }}
      initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
      transition={{ type: 'spring', damping: 32, stiffness: 320 }}
      // Swipe down to close. Only the handle drags, so a long form inside still scrolls.
      drag="y" dragControls={drag} dragListener={false} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 1 }}
      onDragEnd={(_, i) => { if (i.offset.y > 100 || i.velocity.y > 500) onClose() }}
    >
      <div className="sheet-handle" onPointerDown={e => drag.start(e)}>
        <div className="grabber" />
        {title && <h2 className="sheet-title">{title}</h2>}
      </div>
      {children}
    </motion.div>
  )
}

// ---------- toast ----------
type ToastMsg = { id: number; text: string; top: boolean; action?: { label: string; run: () => void } }
let pushToast: (m: Omit<ToastMsg, 'id' | 'top'>) => void = () => {}
export function toast(text: string, action?: ToastMsg['action']) { pushToast({ text, action }) }

export function ToastHost() {
  const [msg, setMsg] = useState<ToastMsg | null>(null)
  useEffect(() => {
    let timer: number
    // The message shows in the half of the screen the finger is not in, so it never covers the button the person presses next.
    let tapY = 0
    const onDown = (e: PointerEvent) => { tapY = e.clientY }
    addEventListener('pointerdown', onDown, true)
    // The next tap, wherever it is, sends the message away: it never lies over a button for long, and its Undo never belongs to an older step.
    const onTap = (e: MouseEvent) => { if (!(e.target as Element).closest?.('.toast button')) setMsg(null) }
    addEventListener('click', onTap, true)
    pushToast = m => {
      window.clearTimeout(timer)
      setMsg({ ...m, id: Date.now(), top: tapY > innerHeight / 2 })
      timer = window.setTimeout(() => setMsg(null), m.action ? 7000 : 2800) // long enough to read it and reach Undo
    }
    return () => { removeEventListener('pointerdown', onDown, true); removeEventListener('click', onTap, true) }
  }, [])
  return (
    <AnimatePresence>
      {msg && (
        <motion.div key={msg.id} className={`toast${msg.top ? ' top' : ''}`} role="status" initial={{ opacity: 0, y: msg.top ? -16 : 16, x: '-50%' }} animate={{ opacity: 1, y: 0, x: '-50%' }} exit={{ opacity: 0, y: 10, x: '-50%' }}>
          <span>{msg.text}</span>
          {msg.action && <button onClick={() => { msg.action!.run(); setMsg(null) }}>{msg.action.label}</button>}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** Gentle entrance for screens. The first one after a start stands at once: the phone halts over a second while it draws it, and a fade froze half pale. */
let started = false
let from = 0
/** The next page comes in from the right (1) or the left (-1): a swipe, or a tab further on in the bar. */
export const enterFrom = (side: number) => { from = side }
export function Page({ children, className = '' }: { children: ReactNode; className?: string }) {
  useEffect(() => { started = true; from = 0 }, [])
  return (
    <motion.main
      className={`screen ${className}`}
      // Uncovered by the voice screen as it shrinks away, the page is already in its place.
      initial={growing() || !started ? false : from ? { opacity: 0, x: from * 28 } : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, x: 0, y: 0 }}
      transition={{ duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}
    >
      {children}
    </motion.main>
  )
}

/** The shape of the answer that is coming, shown while Sara reads a photo (a calmer wait than a spinner). */
export function Skeleton() {
  return <section className="card col skeleton" aria-hidden>{[36, 100, 92, 60, 100, 78].map((w, i) => <i key={i} style={{ width: `${w}%` }} />)}</section>
}

export function Empty({ icon, title, hint, children }: { icon: IconName; title: string; hint?: string; children?: ReactNode }) {
  return (
    <section className="card col">
      <Icon n={icon} size={38} />
      <h2>{title}</h2>
      {hint && <p className="muted">{hint}</p>}
      {children}
    </section>
  )
}
