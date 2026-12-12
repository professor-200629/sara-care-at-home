import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { grow } from '../core/grow'
import { useT } from '../core/i18n'
import { go, setBackGuard, takesMedicines, useNav } from '../core/nav'
import { isExampleNumber } from '../core/missed'
import { getState } from '../core/store'
import type { Contact, Route } from '../core/types'
import * as native from '../native/bridge'
import { Icon, type IconName } from '../ui/icons'
import { enterFrom, toast } from '../ui/kit'
import { begin, showPhoto, useConversation, type ConvState } from '../voice/conversation'

export function useOnline() {
  const [on, setOn] = useState(navigator.onLine)
  useEffect(() => {
    const up = () => setOn(true), down = () => setOn(false)
    window.addEventListener('online', up); window.addEventListener('offline', down)
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down) }
  }, [])
  return on
}

/** Why Sara can do less right now. Shown only then: all is well needs no badge. */
export function NetState() {
  const { t } = useT()
  const on = useOnline()
  return <span className="state warn" role="status"><Icon n={on ? 'net' : 'nonet'} size={22} />{on ? t('ai_off') : t('offline')}</span>
}

/** What Sara is doing, as a sign: a red dot records, a ring turns while she thinks, bars move while she speaks. */
export const ModeSign = ({ mode }: { mode: ConvState['mode'] }) =>
  mode === 'listening' ? <span className="rec-dot" /> : mode === 'thinking' ? <span className="talk-spin" /> : mode === 'speaking' ? <span className="talk-bars" aria-hidden><i /><i /><i /></span> : null

/** The big black key on Home ("Tap 'Talk to Sara'" in the finale speech): the voice screen grows out of its microphone, already listening. */
export function TalkKey() {
  const { t, tx } = useT()
  const conv = useConversation()
  return (
    <button className="talk-cta" onClick={e => grow(() => { go('talk'); begin() }, e.currentTarget)}>
      <span className="mini-orb"><span className="orb"><Icon n="mic" size={30} /></span></span>
      {/* While the microphone is open for her name, the key says so. */}
      <span>{t('talk_to_sara')}{conv.waiting && <small>{tx('or say “Hey Sara”', 'లేదా “హే సారా” అనండి')}</small>}</span>
    </button>
  )
}

/** The tabs in the bar, in their order. Whoever takes no medicine has Reminders there (the same list as isTab in core/nav.ts). */
export const tabRoutes = (): Route[] => ['home', takesMedicines() ? 'meds' : 'appointments', 'family', 'profile']

const SPRING = { type: 'spring', stiffness: 420, damping: 36 } as const

/** A floating pill with the tabs, and a round microphone beside it. The pill shrinks to the chosen tab while the page scrolls down. */
export function BottomNav() {
  const { t, tx, lang } = useT()
  const nav = useNav()
  const route = nav[nav.length - 1].route
  const names: Record<string, [string, IconName]> = { home: [t('home'), 'home'], meds: [t('medicines'), 'pill'], appointments: [t('reminders'), 'clock'], family: [t('family'), 'family'], profile: [t('me'), 'me'] }
  const tabs = tabRoutes()
  // The chosen tab shows its name only when the whole name fits (a small phone, Telugu, large letters): otherwise just its drawing.
  const name = useRef<HTMLSpanElement>(null)
  const [bare, setBare] = useState('')
  // Tabs fade in only when they come back after scrolling: never on the first picture (the A36 froze a fade half pale at start).
  const shown = useRef(false)
  useEffect(() => { shown.current = true }, [])

  // Down: only the chosen tab stays. Up, or back at the top: all of them again.
  const [small, setSmall] = useState(false)
  useEffect(() => {
    setSmall(false)
    let last = scrollY
    const f = () => {
      const y = scrollY
      if (y < 24) setSmall(false)
      else if (y > last + 8) setSmall(true)
      else if (y < last - 8) setSmall(false)
      if (y < 24 || Math.abs(y - last) > 8) last = y
    }
    addEventListener('scroll', f, { passive: true })
    return () => removeEventListener('scroll', f)
  }, [route])
  const at = `${route} ${small} ${lang}`
  useLayoutEffect(() => { if (bare !== at && name.current && name.current.offsetTop > 20) setBare(at) }) // a name that does not fit wraps under the drawing

  return (
    <nav className="dock" aria-label={tx('Main', 'ముఖ్యమైనవి')}>
      {/* Moves by transform only (motion's layout), so the A36 draws no new size in between. */}
      <motion.div className="pill" layout transition={SPRING} style={{ borderRadius: 33, overflow: 'hidden' }}>
        {tabs.filter(r => !small || r === route).map(r => {
          const on = r === route, [label, icon] = names[r]
          return (
            <motion.button key={r} layout="position" transition={SPRING} initial={shown.current ? { opacity: 0 } : false} animate={{ opacity: 1 }} className={`tab${on ? ' on' : ''}`}
              onClick={() => { if (!on) { enterFrom(tabs.indexOf(r) > tabs.indexOf(route as Route) ? 1 : -1); go(r) } }} aria-current={on ? 'page' : undefined} aria-label={label}>
              {on && <motion.span layoutId="tab-on" className="tab-bg" transition={SPRING} style={{ borderRadius: 28 }} />}
              <Icon n={icon} on={on} size={26} />
              {on && bare !== at && <span ref={name} className="tab-name" aria-hidden>{label}</span>}
            </motion.button>
          )
        })}
      </motion.div>
      <MicKey />
    </nav>
  )
}

/** Tap: the voice screen grows out of it, already listening. Hold: two more ways to Sara, typing and a photo. */
function MicKey() {
  const { t, tx } = useT()
  const [menu, setMenu] = useState(false)
  const held = useRef(false)
  const timer = useRef(0)
  const photo = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!menu) return
    setBackGuard(() => { setMenu(false); return true })
    return () => setBackGuard(null)
  }, [menu])
  const open = () => { held.current = true; setMenu(true) }
  const lift = () => window.clearTimeout(timer.current)
  return (
    <>
      <button className="speak" aria-label={t('talk_to_sara')} aria-haspopup="menu" aria-expanded={menu}
        onPointerDown={() => { held.current = false; lift(); timer.current = window.setTimeout(() => { native.vibrate(20); open() }, 450) }}
        onPointerUp={lift} onPointerCancel={lift} onPointerLeave={lift}
        onContextMenu={e => { e.preventDefault(); lift(); open() }}
        onClick={e => { if (held.current) held.current = false; else grow(() => { go('talk'); begin() }, e.currentTarget) }}>
        <span className="mini-orb"><span className="orb"><Icon n="mic" size={30} /></span></span>
      </button>
      <AnimatePresence>
        {menu && <div key="scrim" className="hold-scrim" onClick={() => setMenu(false)} />}
        {menu && (
          <motion.div key="menu" className="hold" role="menu" initial={{ opacity: 0, scale: .9, y: 8 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: .96 }} transition={{ duration: .18 }}
            onKeyDown={e => { if (e.key === 'Escape') setMenu(false) }}>
            <button role="menuitem" autoFocus onClick={() => { setMenu(false); go('talk', { type: '1' }) }}><span className="ico"><Icon n="keys" size={24} /></span>{tx('Type to Sara', 'సారాకు టైప్ చేయండి')}</button>
            <button role="menuitem" onClick={() => { setMenu(false); photo.current?.click() }}><span className="ico"><Icon n="camera" size={24} /></span>{tx('Show Sara a photo', 'సారాకు ఫోటో చూపించండి')}</button>
          </motion.div>
        )}
      </AnimatePresence>
      {/* The same way in as the camera key on the voice screen: Sara looks at it there. */}
      <input ref={photo} type="file" accept="image/*" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) { go('talk'); void showPhoto(f) } }} />
    </>
  )
}

/** Call someone from the family list. In simulation mode nothing is dialled. */
export function callContact(c: Contact) {
  const s = getState()
  const te = s.profile.language === 'te'
  if (s.settings.emergencyMode !== 'real') {
    toast(te ? `సిమ్యులేషన్: ఇప్పుడు ${c.name} కి కాల్ చేసేదాన్ని` : `Simulation: Sara would call ${c.name} now`)
    return
  }
  if (isExampleNumber(c.phone)) { // review point 2: it belongs to a stranger
    toast(te ? `${c.name} కి ఉదాహరణ నంబర్ ఉంది. కుటుంబం పేజీలో నిజమైన నంబర్ పెట్టండి.` : `${c.name} has an example number. Put the real number on the Family page.`)
    return
  }
  if (native.placeCall(c.phone, false) !== 'ok') toast(te ? 'కాల్ మొదలవలేదు' : 'Could not start the call')
}
