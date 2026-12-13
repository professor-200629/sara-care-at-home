import { useEffect, useLayoutEffect } from 'react'
import { setDraftPlan } from './core/draft'
import { useT } from './core/i18n'
import { current, go, isTab, useNav, type Screen } from './core/nav'
import { getState, markDose, noteMissed, noteText, syncRemindersNow, useStore } from './core/store'
import { isNightHours } from './core/time'
import type { Route } from './core/types'
import { getEmergency, resumeEmergency, startEmergency, useEmergency } from './emergency/flow'
import * as native from './native/bridge'
import { Appointments } from './screens/Appointments'
import { CheckIn } from './screens/CheckIn'
import { Emergency } from './screens/Emergency'
import { Family } from './screens/Family'
import { Home } from './screens/Home'
import { Meds } from './screens/Meds'
import { NightGuide } from './screens/NightGuide'
import { Nutrition } from './screens/Nutrition'
import { Onboarding } from './screens/Onboarding'
import { BottomNav, callContact, tabRoutes } from './screens/parts'
import { Plan, PlanAdd, PlanConfirm } from './screens/Plan'
import { Profile } from './screens/Profile'
import { RecordView, Records } from './screens/Records'
import { Settings } from './screens/Settings'
import { Talk } from './screens/Talk'
import { Icon } from './ui/icons'
import { enterFrom, ToastHost, toast } from './ui/kit'
import { setUiHandlers, woken } from './voice/conversation'

const ROUTES: Route[] = ['home', 'talk', 'meds', 'plan', 'appointments', 'checkin', 'nutrition', 'records', 'family', 'emergency', 'night', 'profile', 'settings']

// What the brain asks for that only the UI can do.
setUiHandlers({
  onAction(a) {
    switch (a.type) {
      case 'navigate': if (ROUTES.includes(a.to)) go(a.to, a.params); break
      case 'emergency.start': startEmergency(a.reason); go('emergency'); break
      case 'contact.call': { const c = getState().contacts.find(x => x.id === a.contactId); if (c) callContact(c); break }
      case 'dial':
        if (!a.phone || native.dialEmergency(a.phone) !== 'ok') toast(getState().profile.language === 'te' ? `ఫోన్ తెరవలేకపోయాను. దయచేసి ${a.phone} మీరే డయల్ చేయండి.` : `I couldn't open the phone. Please dial ${a.phone} yourself.`)
        break
      case 'helpline.call':
        if (native.dialEmergency('14416') !== 'ok') toast(getState().profile.language === 'te' ? 'ఫోన్ తెరవలేకపోయాను. దయచేసి 14416 మీరే డయల్ చేయండి.' : 'Could not open the phone. Please dial 14416 yourself.')
        break
      case 'plan.propose': setDraftPlan(a.plan, 'voice'); go('plan-confirm'); break // confirm screen: nothing saved yet
      case 'nightguide.start': go('night'); break
      case 'maps.open': native.openUrl(a.url); break
      case 'share': native.share(a.text); break
    }
  },
  // "Hey Sara" brings the voice screen up, except where Sara already listens in place (Night Guide).
  onWake() { if (current().route !== 'talk' && current().route !== 'night') go('talk') },
  canWait: () => getState().profile.onboarded && !getEmergency().active,
})

// Events from the Android shell: dose buttons on reminder notifications, deep links.
function handleNative(e: native.NativeEvent) {
  // Only "taken" changes a dose: the app works out late and missed ones itself, with one rule. "Missed" only says what was rung and who was told.
  if (e.type === 'dose' && e.status === 'taken') markDose(e.medId, e.time, 'taken', e.date)
  else if (e.type === 'dose' && e.status === 'missed') noteMissed(e)
  else if (e.type === 'doseText') noteText(e)
  else if (e.type === 'open' && (ROUTES as string[]).includes(e.route)) { go(e.route as Route); if (e.wake) woken() }
}
native.onNative(handleNative)
const drain = () => native.drainEvents().forEach(handleNative)

let nightChecked = false

export function App() {
  const nav = useNav()
  const s = useStore(x => x)
  const { t, tx, lang } = useT()
  const em = useEmergency()
  const top = nav[nav.length - 1]

  useEffect(() => {
    drain()
    const onVis = () => { if (document.visibilityState === 'visible') { drain(); syncRemindersNow(getEmergency().active) } }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  // Reminders live in Android's alarm manager; keep them in step with the data.
  useEffect(() => { syncRemindersNow(em.active) }, [s.medicines, s.appointments, s.reminders, s.plans, s.doseLog, s.missed, s.contacts, s.settings.missedTextTo, s.profile.name, em.active, lang])

  // "Hey Sara" with Sara closed (Android): only with Hands-free, after the first steps.
  useEffect(() => { native.wakeWhenClosed(!!(s.profile.onboarded && s.settings.handsFree && s.settings.wakeClosed)) }, [s.profile.onboarded, s.settings.handsFree, s.settings.wakeClosed])

  useEffect(() => {
    document.documentElement.style.setProperty('--scale', String(s.settings.textScale))
    document.documentElement.lang = lang
  }, [s.settings.textScale, lang])

  // A new page opens at its top, and Back returns to the place where the page was left.
  useLayoutEffect(() => { window.scrollTo(0, top.y ?? 0) }, [top])

  // At night, open the calm Night Guide once per launch. Not after the first steps: a new person sees Home first.
  useEffect(() => {
    if (nightChecked) return
    nightChecked = true
    if (resumeEmergency()) go('emergency') // Android closed Sara during the emergency steps: they go on first
    else if (s.profile.onboarded && s.settings.nightGuideAuto && isNightHours()) go('night')
  }, [s.profile.onboarded, s.settings.nightGuideAuto])

  // The phone's own bars take the colour of the page: light pages with dark signs, the dark screens with white ones.
  // The emergency page sets its own red; this runs after it has gone and puts the right colour back.
  // Only when the colour changes: the call runs on Android's screen thread, and a page is moving in just then.
  useEffect(() => {
    if (top.route === 'emergency') { bars = ''; return }
    const c = top.route === 'talk' ? TALK_DARK : top.route === 'night' ? native.PAGE : PAGE_LIGHT
    if (c !== bars) native.setBarColors(bars = c, c, c !== PAGE_LIGHT)
  }, [top.route])

  useEffect(swipes, [])

  if (!s.profile.onboarded) return <div className={`app lang-${lang}`}><Onboarding /><ToastHost /></div>

  return (
    <div className={`app lang-${lang}${isTab(top.route) ? ' tabbed' : ''}`}>
      {render(top)}
      {isTab(top.route) && <BottomNav />}
      {em.active && top.route !== 'emergency' && (
        <button className="em-banner" onClick={() => go('emergency')}><Icon n="sos" size={26} />{em.simulation ? t('sim_badge') : tx('Emergency help is running', 'అత్యవసర సహాయం నడుస్తోంది')}<Icon n="next" size={24} /></button>
      )}
      <ToastHost />
    </div>
  )
}

const PAGE_LIGHT = '#F2F2F5' // styles.css --paper
const TALK_DARK = '#07080C' // styles.css .talk --paper
let bars = ''

/** A swipe on a page: left and right between the tabs, or to the right for Back on an inner page (the same as its back key).
 *  Not where a finger means something else: a field, a slider, something that scrolls sideways, an open sheet or menu, the dark
 *  screens (the voice screen, Night Guide, the emergency page). Not from the very edge either: that is Android's own back gesture. */
function swipes() {
  let from: { x: number; y: number; t: number } | null = null
  const sideways = (el: Element | null) => {
    for (; el && el !== document.body; el = el.parentElement)
      if (el.scrollWidth > el.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true
    return false
  }
  const down = (e: TouchEvent) => {
    const p = e.touches[0], el = e.target as Element
    from = e.touches.length === 1 && p.clientX > 28 && p.clientX < innerWidth - 28 && !el.closest?.('input, textarea, select, [role=slider], .no-swipe') && !sideways(el)
      ? { x: p.clientX, y: p.clientY, t: e.timeStamp } : null
  }
  const up = (e: TouchEvent) => {
    if (!from) return
    const p = e.changedTouches[0], dx = p.clientX - from.x, dy = p.clientY - from.y, quick = e.timeStamp - from.t < 700
    from = null
    if (!quick || Math.abs(dx) < 72 || Math.abs(dx) < 2.2 * Math.abs(dy) || document.querySelector('.scrim, .hold-scrim')) return
    const r = current().route
    if (isTab(r)) {
      const tabs = tabRoutes(), next = tabs[tabs.indexOf(r as Route) + (dx < 0 ? 1 : -1)]
      if (next) { enterFrom(dx < 0 ? 1 : -1); go(next) }
    } else if (dx > 0 && !['talk', 'night', 'emergency', 'onboarding'].includes(r)) {
      enterFrom(-1)
      document.querySelector<HTMLButtonElement>('.topbar .back')?.click()
    }
  }
  const cancel = () => { from = null }
  addEventListener('touchstart', down, { passive: true })
  addEventListener('touchend', up, { passive: true })
  addEventListener('touchcancel', cancel, { passive: true })
  return () => { removeEventListener('touchstart', down); removeEventListener('touchend', up); removeEventListener('touchcancel', cancel) }
}

function render(sc: Screen) {
  switch (sc.route) {
    case 'home': return <Home />
    case 'talk': return <Talk key={sc.params?.type ?? ''} type={sc.params?.type === '1'} />
    case 'meds': return <Meds />
    case 'plan': return <Plan />
    case 'plan-add': return <PlanAdd />
    case 'plan-confirm': return <PlanConfirm />
    case 'appointments': return <Appointments />
    case 'checkin': return <CheckIn feeling={sc.params?.feeling} />
    case 'nutrition': return <Nutrition />
    case 'records': return <Records />
    case 'record-view': return <RecordView key={sc.params?.id ?? 'draft'} id={sc.params?.id} draft={sc.params?.draft === '1'} />
    case 'family': return <Family missed={sc.params?.missed === '1'} />
    case 'emergency': return <Emergency />
    case 'night': return <NightGuide />
    case 'profile': return <Profile />
    case 'settings': return <Settings />
    case 'onboarding': return <Onboarding />
  }
}
