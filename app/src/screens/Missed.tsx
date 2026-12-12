// The text to the family when a medicine is not confirmed: its card with the switch (Family), and what became of one (Medicines).
import { useEffect, useRef, useState } from 'react'
import { useT } from '../core/i18n'
import { go } from '../core/nav'
import { canBeTold, example, MISSED, missedLately, noteLine, textGoesTo } from '../core/missed'
import { setState, useStore } from '../core/store'
import { atTime, shortTime } from '../core/time'
import type { AppState } from '../core/types'
import * as native from '../native/bridge'
import { Icon } from '../ui/icons'
import { Sheet, Switch, toast } from '../ui/kit'

const choose = (id?: string) => setState(s => ({ ...s, settings: { ...s.settings, missedTextTo: id } }))
/** Whoever takes no medicine has nothing to confirm. Switched on it always shows, so it can be switched off. */
const concerns = (s: AppState) => s.medicines.some(m => m.active) || !!textGoesTo(s)

/** What the phone allows, also after a visit to its own settings. null in a browser: from there no text can go out. */
function usePerms() {
  const [perms, setPerms] = useState(native.permissions)
  useEffect(() => {
    const look = () => setPerms(native.permissions())
    const off = native.onNative(e => { if (e.type === 'permissions') look() })
    document.addEventListener('visibilitychange', look)
    return () => { off(); document.removeEventListener('visibilitychange', look) }
  }, [])
  return perms
}

/** `show`: opened by voice or from Settings: the card comes into view. */
export function MissedCard({ show, addPerson }: { show: boolean; addPerson: () => void }) {
  const { tx } = useT()
  const s = useStore(x => x)
  const perms = usePerms()
  const [open, setOpen] = useState(false)
  const [asked, setAsked] = useState(false)
  const card = useRef<HTMLElement>(null)
  useEffect(() => { if (show) card.current?.scrollIntoView({ block: 'center' }) }, [show])
  if (!concerns(s)) return null

  const to = textGoesTo(s)
  const title = tx('Text when a medicine is not confirmed', 'మందు వేసుకున్నట్టు చెప్పకపోతే మెసేజ్')
  // Android asks twice at most, then never again: the second tap opens the phone's own page for Sara.
  const allow = () => { if (asked) native.openSettings('app'); else { setAsked(true); native.requestPermissions(['sms', 'notifications']) } }
  const warn = !to || (perms?.sms && perms.notifications) ? ''
    : !perms ? tx(`Set for ${to.name}, but no text can go out from here. That needs the Sara app on the phone.`, `${to.name} కోసం పెట్టారు, కానీ ఇక్కడి నుంచి మెసేజ్ వెళ్ళదు. ఫోన్‌లో సారా యాప్ కావాలి.`)
    : !perms.sms ? tx(`Set for ${to.name}, but no text is sent: the phone does not allow Sara to send texts yet.`, `${to.name} కోసం పెట్టారు, కానీ మెసేజ్ వెళ్ళదు: సారా మెసేజ్‌లు పంపడానికి ఫోన్ ఇంకా అనుమతించలేదు.`)
    : tx(`On: ${to.name} gets the text. But the phone does not show Sara's reminders: you can only hear them.`, `ఆన్: ${to.name} కి మెసేజ్ వెళ్తుంది. కానీ సారా రిమైండర్లను ఫోన్ చూపించడం లేదు: అవి వినిపిస్తాయి మాత్రమే.`)
  return (
    <>
    <section ref={card} className="card col" style={{ gap: 14 }}>
      <div className="split">
        <h2>{title}</h2>
        {canBeTold(s).length > 0 && <Switch on={!!to} label={title} onChange={on => { if (on) setOpen(true); else { choose(); toast(tx('Off. No text is sent.', 'ఆఫ్. ఎవరికీ మెసేజ్ వెళ్ళదు.')) } }} />}
      </div>
      {!to ? <p>{tx('Off: no text is sent to anyone.', 'ఆఫ్: ఎవరికీ మెసేజ్ వెళ్ళదు.')}</p>
        : !warn ? <p className="state ok"><Icon n="check" size={24} />{tx(`On: ${to.name} gets the text.`, `ఆన్: ${to.name} కి మెసేజ్ వెళ్తుంది.`)}</p>
        : <p className="state warn" style={{ alignItems: 'flex-start' }}><Icon n="warn" size={24} />{warn}</p>}
      {warn && perms && <button className="btn primary block" onClick={allow}>{tx('Allow it', 'అనుమతించు')}</button>}
      <p className="muted">{tx(
        `Sara reminds you at the time, and again after ${MISSED.againMin} minutes. If you have not answered ${MISSED.textMin} minutes after the time, ${to?.name ?? 'one person you choose'} gets one text.`,
        `సారా ఆ సమయానికి గుర్తు చేస్తుంది, ${MISSED.againMin} నిమిషాల తర్వాత మళ్ళీ గుర్తు చేస్తుంది. ${MISSED.textMin} నిమిషాలైనా మీరు జవాబు చెప్పకపోతే, ${to ? `${to.name} కి` : 'మీరు ఎంచుకున్న ఒకరికి'} ఒక మెసేజ్ వెళ్తుంది.`)}</p>
      {canBeTold(s).length === 0 ? <button className="btn secondary block" onClick={addPerson}><Icon n="plus" size={24} />{tx('First add a person', 'ముందు ఒకరిని జోడించండి')}</button>
        : to && s.medicines.some(m => m.active) && <button className="btn secondary block" onClick={() => setOpen(true)}>{tx('See the text, or change the person', 'మెసేజ్ చూడండి, లేదా వ్యక్తిని మార్చండి')}</button>}
    </section>
    <Sheet open={open} onClose={() => setOpen(false)} title={tx('Who gets the text?', 'మెసేజ్ ఎవరికి వెళ్ళాలి?')}>
      <Choice done={() => setOpen(false)} />
    </Sheet>
    </>
  )
}

/** Nothing is switched on before the person has seen who gets it and the exact words. */
function Choice({ done }: { done: () => void }) {
  const { t, tx } = useT()
  const s = useStore(x => x)
  const people = canBeTold(s), now = textGoesTo(s)
  const [id, setId] = useState((now ?? people.find(c => c.missedDoseAlerts) ?? people.find(c => c.role === 'family') ?? people[0])?.id)
  const who = people.find(c => c.id === id)
  if (!who) return null
  const on = () => {
    choose(who.id)
    if (native.permissions()?.sms === false) native.requestPermissions(['sms'])
    toast(tx('Saved', 'సేవ్ అయింది'))
    done()
  }
  return (
    <div className="col" style={{ gap: 14 }}>
      <div className="seg wrap">{people.map(c => <button key={c.id} className={c.id === id ? 'on' : ''} aria-pressed={c.id === id} onClick={() => setId(c.id)}>{c.name}</button>)}</div>
      <p>{tx(`${who.name} gets exactly these words:`, `${who.name} కి సరిగ్గా ఈ మాటలే వెళ్తాయి:`)} <span className="muted nowrap tnum">{who.phone}</span></p>
      <p className="summary">{example(s)}</p>
      <p>{tx('One text, even for several medicines. None if you tap “I took it”, Skip or Snooze in time. Marked as taken later: one more text says so.',
        'ఎన్ని మందులు ఉన్నా ఒకే మెసేజ్. సమయానికి “వేసుకున్నాను”, “వదిలేయి” లేదా “10 నిమిషాల తర్వాత” నొక్కితే వెళ్ళదు. తర్వాత వేసుకున్నట్టు గుర్తు పెడితే, అది చెప్పే ఇంకో మెసేజ్ వెళ్తుంది.')}</p>
      <p className="muted">{tx('A real text from your SIM, also while emergencies are in Simulation. It can cost money, and the phone needs signal.',
        'మీ సిమ్ నుంచి వెళ్ళే నిజమైన మెసేజ్, అత్యవసరం సిమ్యులేషన్‌లో ఉన్నా వెళ్తుంది. దీనికి డబ్బు పడవచ్చు, ఫోన్‌కి సిగ్నల్ కావాలి.')}</p>
      <button className="btn primary block" onClick={on}>{now?.id === who.id ? tx(`Keep ${who.name}`, `${who.name} నే ఉంచు`) : now ? tx(`Change to ${who.name}`, `${who.name} కి మార్చు`) : tx(`Switch on for ${who.name}`, `${who.name} కోసం ఆన్ చేయి`)}</button>
      <button className="btn ghost block" onClick={done}>{t('cancel')}</button>
    </div>
  )
}

/** In Settings, beside the emergency choice it is so easily mixed up with. */
export function MissedLink() {
  const { tx } = useT()
  const s = useStore(x => x)
  const perms = usePerms()
  if (!concerns(s)) return null
  const to = textGoesTo(s), may = perms?.sms
  return (
    <button className="split" style={{ width: '100%', minHeight: 56 }} onClick={() => go('family', { missed: '1' })}>
      <span className="grow">
        <h3>{tx('Text when a medicine is not confirmed', 'మందు వేసుకున్నట్టు చెప్పకపోతే మెసేజ్')}</h3>
        <span className={to && !may ? 'warn' : 'muted'}>{!to ? tx('Off: no text is sent', 'ఆఫ్: మెసేజ్ వెళ్ళదు') : may ? tx(`On: ${to.name} gets one`, `ఆన్: ${to.name} కి వెళ్తుంది`) : tx(`Set for ${to.name}, but the phone does not allow texts`, `${to.name} కోసం పెట్టారు, కానీ ఫోన్ అనుమతించలేదు`)}</span>
      </span>
      <Icon n="next" size={24} />
    </button>
  )
}

/** Medicines, History: what rang twice without an answer, and whether the family was told. */
export function MissedHistory() {
  const { tx, lang } = useT()
  const s = useStore(x => x)
  const list = missedLately(s).slice(0, 20)
  if (!list.length) return null
  return (
    <>
      <h2 className="over">{tx('Rang twice, no answer', 'రెండుసార్లు మోగింది, జవాబు లేదు')}</h2>
      <section className="card list">
        {list.map(n => (
          <div key={n.id} className="list-row" style={{ display: 'block' }}>
            <div className="title">{s.medicines.find(m => m.id === n.medId)?.name ?? tx('A medicine', 'ఒక మందు')}</div>
            <div className="muted">{atTime(n.date, n.time).toLocaleDateString(lang === 'te' ? 'te-IN' : 'en-IN', { day: 'numeric', month: 'long' })}, {shortTime(n.time, lang)}</div>
            <p>{noteLine(n, lang)}</p>
          </div>
        ))}
      </section>
    </>
  )
}
