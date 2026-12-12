import { useState } from 'react'
import { alreadyReminded, medicinesMeant, whenText } from '../brain/reminders'
import { useT } from '../core/i18n'
import { isTab } from '../core/nav'
import { isAlarm, upcomingReminders } from '../core/reminders'
import { performAction, setState, useStore } from '../core/store'
import { addDays, dateKey, hhmm, shortTime } from '../core/time'
import type { Appointment, Reminder } from '../core/types'
import { Icon } from '../ui/icons'
import { Empty, Page, Sheet, Switch, toast, TopBar } from '../ui/kit'

export function Appointments() {
  const { t, tx, lang } = useT()
  const all = useStore(s => s.appointments)
  const reminders = useStore(s => s.reminders)
  const [edit, setEdit] = useState<Appointment | 'new' | null>(null)
  const [own, setOwn] = useState<Reminder | 'new' | null>(null)
  const now = new Date()
  const ringing = upcomingReminders(reminders, now)
  const sorted = [...all].sort((a, b) => a.at.localeCompare(b.at))
  const upcoming = sorted.filter(a => new Date(a.at) >= now)
  const past = sorted.filter(a => new Date(a.at) < now).reverse().slice(0, 10)
  const tab = isTab('appointments')

  const visits = (list: Appointment[]) => (
    <section className="card list">
      {list.map(a => {
        const at = new Date(a.at), local = lang === 'te' ? 'te-IN' : 'en-IN'
        return (
          <button key={a.id} className="list-row" onClick={() => setEdit(a)}>
            <span className="date"><b className="tnum">{at.getDate()}</b>{at.toLocaleDateString(local, { month: 'short' })}</span>
            <span className="grow">
              <span className="title">{a.doctor}</span>
              <span className="muted">{[a.specialty, `${at.toLocaleDateString(local, { weekday: 'long' })}, ${shortTime(hhmm(at), lang)}`, a.place, a.notes].filter(Boolean).map((x, i) => <span key={i} style={{ display: 'block' }}>{x}</span>)}</span>
            </span>
            <Icon n="next" size={24} />
          </button>
        )
      })}
    </section>
  )

  return (
    <Page>
      <TopBar tab={tab} title={tab ? t('reminders') : t('appointments')} />

      <Head title={tx('Your reminders', 'మీ రిమైండర్లు')} label={tx('Add a reminder', 'రిమైండర్ జోడించు')} onAdd={() => setOwn('new')} />
      {ringing.length === 0
        ? <Empty icon="bell" title={tx('No reminders yet', 'రిమైండర్లు ఇంకా లేవు')} hint={tx('Add one here, or tell Sara: “Remind me to drink water at 5.”', 'ఇక్కడ జోడించండి, లేదా సారాకు చెప్పండి: “5 గంటలకు నీళ్ళు తాగమని గుర్తు చెయ్యి.”')} />
        : <section className="card list">
            {ringing.map(r => (
              <button key={r.id} className="list-row" onClick={() => setOwn(r)}>
                <Icon n={isAlarm(r) ? 'bell' : 'clock'} size={30} />
                <span className="grow"><span className="title">{cap(r.text) || tx('Alarm', 'అలారం')}</span><span className="muted">{cap(whenText(r, now, lang))}{isAlarm(r) && tx(', rings until you tap Done', ', ఆపే వరకు మోగుతుంది')}</span></span>
                <Icon n="next" size={24} />
              </button>
            ))}
          </section>}

      <Head title={tx('Doctor visits', 'డాక్టర్ విజిట్లు')} label={tx('Add a doctor visit', 'డాక్టర్ విజిట్ జోడించు')} onAdd={() => setEdit('new')} />
      {upcoming.length === 0
        ? <Empty icon="visits" title={t('no_appt')} hint={tx('Add one here, or tell Sara: “I have a doctor visit on Monday at 10.”', 'ఇక్కడ జోడించండి, లేదా సారాకు చెప్పండి: “సోమవారం 10 గంటలకు డాక్టర్ దగ్గరకి వెళ్ళాలి.”')} />
        : <>{visits(upcoming)}<p className="muted">{tx('Sara reminds you a day before and two hours before.', 'సారా ఒక రోజు ముందు, రెండు గంటల ముందు గుర్తు చేస్తుంది.')}</p></>}

      {past.length > 0 && <><h2 className="over">{tx('Past visits', 'గత విజిట్లు')}</h2>{visits(past)}</>}

      <Sheet open={edit !== null} onClose={() => setEdit(null)} title={edit === 'new' ? tx('New visit', 'కొత్త విజిట్') : tx('Doctor visit', 'డాక్టర్ విజిట్')}>
        {edit !== null && <ApptForm a={edit === 'new' ? null : edit} done={() => setEdit(null)} />}
      </Sheet>
      <Sheet open={own !== null} onClose={() => setOwn(null)} title={own === 'new' ? tx('New reminder', 'కొత్త రిమైండర్') : tx('Reminder', 'రిమైండర్')}>
        {own !== null && <ReminderForm r={own === 'new' ? null : own} done={() => setOwn(null)} />}
      </Sheet>
    </Page>
  )
}

const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1)

function Head({ title, label, onAdd }: { title: string; label: string; onAdd: () => void }) {
  const { t } = useT()
  return <div className="split"><h2 className="over">{title}</h2><button className="btn secondary small" onClick={onAdd} aria-label={label}><Icon n="plus" size={24} />{t('add')}</button></div>
}

function ReminderForm({ r, done }: { r: Reminder | null; done: () => void }) {
  const { t, tx, lang } = useT()
  const s = useStore(x => x)
  const [text, setText] = useState(r?.text ?? '')
  const [every, setEvery] = useState<Reminder['every']>(r?.every)
  const [date, setDate] = useState(r && !r.every ? r.at.slice(0, 10) : r?.every === 'week' ? r.at.slice(0, 10) : dateKey())
  const [time, setTime] = useState(r?.at.slice(11, 16) ?? hhmm(new Date(Date.now() + 3600000)))
  const [alarm, setAlarm] = useState(r?.alarm)
  const now = new Date()
  const hours = typeof every === 'number'
  const at = hours ? `${dateKey(now)}T${hhmm(now)}` : `${every === 'day' ? dateKey(now) : date}T${time}`
  const valid = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(at)
  const passed = valid && !every && at <= `${dateKey(now)}T${hhmm(now)}`
  // The same rule as by voice: no second reminder for taking a medicine that is in the list.
  const meds = medicinesMeant(text, s, now)
  const ok = valid && !passed && !meds && (text.trim() || (r && !r.text))
  const save = () => {
    const v = { text: text.trim(), at, every, alarm: isAlarm({ text: text.trim(), alarm }) }
    if (r) performAction({ type: 'reminder.update', id: r.id, changes: v })
    else performAction({ type: 'reminder.add', reminder: v })
    toast(tx('Reminder saved', 'రిమైండర్ సేవ్ అయింది'))
    done()
  }
  const RINGS = tx('Ring until I tap Done', 'నేను ఆపే వరకు మోగాలి')
  const REPEAT: [string, Reminder['every'], boolean][] = [
    [tx('Once', 'ఒకసారి'), undefined, every === undefined], [tx('Every day', 'రోజూ'), 'day', every === 'day'],
    [tx('Every week', 'ప్రతి వారం'), 'week', every === 'week'], [tx('Every few hours', 'కొన్ని గంటలకు'), 2, hours],
  ]
  return (
    <div className="col" style={{ gap: 14 }}>
      <label className="field"><span>{tx('Remind me to', 'ఏమి గుర్తు చేయాలి')}</span><input className="input" value={text} maxLength={120} onChange={e => setText(e.target.value)} placeholder={r && !r.text ? tx('Alarm', 'అలారం') : tx('Example: drink water', 'ఉదా: నీళ్ళు తాగాలి')} /></label>
      <div className="field"><span>{tx('How often', 'ఎన్నిసార్లు')}</span>
        <div className="seg wrap">{REPEAT.map(([name, value, on]) => <button key={name} className={on ? 'on' : ''} aria-pressed={on} onClick={() => setEvery(value)}>{name}</button>)}</div>
      </div>
      {hours ? (
        <div className="field"><span>{tx('Every how many hours, from 8 in the morning to 9 at night', 'ఎన్ని గంటలకు ఒకసారి, ఉదయం 8 నుంచి రాత్రి 9 వరకు')}</span>
          <div className="seg">{[...new Set([1, 2, 3, 4, every])].map(n => <button key={n} className={n === every ? 'on' : ''} aria-pressed={n === every} onClick={() => setEvery(n)}>{n}</button>)}</div>
        </div>
      ) : (
        <div className="row wrap" style={{ gap: 10 }}>
          {every !== 'day' && <label className="field grow" style={{ flexBasis: '9.5em' }}><span>{tx('Date', 'తేదీ')}</span><input className="input tnum" type="date" min={dateKey(now)} value={date} onChange={e => setDate(e.target.value)} /></label>}
          <label className="field grow" style={{ flexBasis: '6.5em' }}><span>{tx('Time', 'సమయం')}</span><input className="input tnum" type="time" value={time} onChange={e => setTime(e.target.value)} /></label>
        </div>
      )}
      <div className="split">
        <div className="grow"><div className="title">{RINGS}</div><div className="muted">{tx('For waking up. When it is off, it rings once and Sara says it.', 'నిద్ర లేవడానికి. ఆఫ్ చేస్తే ఒక్కసారి మోగి సారా చెబుతుంది.')}</div></div>
        <Switch on={isAlarm({ text: text.trim() || (r ? '' : '-'), alarm })} onChange={setAlarm} label={RINGS} />
      </div>
      {(meds || passed) && <p className="warn" role="alert">{meds ? alreadyReminded(meds, lang) : tx('That time has already passed.', 'ఆ సమయం ఇప్పటికే అయిపోయింది.')}</p>}
      <button className="btn primary block" disabled={!ok} onClick={save}>{t('save')}</button>
      {r && (
        <button className="btn ghost bad block" onClick={() => { performAction({ type: 'reminder.cancel', id: r.id }); toast(tx('Reminder removed', 'రిమైండర్ తీసేశాను'), { label: t('undo'), run: () => setState(x => ({ ...x, reminders: [...x.reminders, r] })) }); done() }}>
          <Icon n="bin" size={24} />{tx('Remove reminder', 'రిమైండర్ తీసేయి')}
        </button>
      )}
    </div>
  )
}

function ApptForm({ a, done }: { a: Appointment | null; done: () => void }) {
  const { t, tx } = useT()
  const [doctor, setDoctor] = useState(a?.doctor ?? '')
  const [specialty, setSpecialty] = useState(a?.specialty ?? '')
  const [place, setPlace] = useState(a?.place ?? '')
  const [date, setDate] = useState(a?.at.slice(0, 10) ?? addDays(dateKey(), 1))
  const [time, setTime] = useState(a?.at.slice(11, 16) ?? '10:00')
  const [notes, setNotes] = useState(a?.notes ?? '')
  const ok = doctor.trim() && /^\d{4}-\d{2}-\d{2}$/.test(date) && /^\d{2}:\d{2}$/.test(time)
  const save = () => {
    const v = { doctor: doctor.trim(), specialty: specialty.trim() || undefined, place: place.trim() || undefined, at: `${date}T${time}`, notes: notes.trim() || undefined }
    if (a) performAction({ type: 'appointment.update', id: a.id, changes: v })
    else performAction({ type: 'appointment.add', appointment: v })
    toast(tx('Visit saved', 'విజిట్ సేవ్ అయింది'))
    done()
  }
  return (
    <div className="col" style={{ gap: 14 }}>
      <label className="field"><span>{tx('Doctor', 'డాక్టర్')}</span><input className="input" value={doctor} onChange={e => setDoctor(e.target.value)} /></label>
      <label className="field"><span>{tx('For (optional)', 'దేనికి (ఐచ్ఛికం)')}</span><input className="input" value={specialty} onChange={e => setSpecialty(e.target.value)} placeholder={tx('Example: eye check-up', 'ఉదా: కంటి పరీక్ష')} /></label>
      <label className="field"><span>{tx('Place', 'స్థలం')}</span><input className="input" value={place} onChange={e => setPlace(e.target.value)} /></label>
      <div className="row wrap" style={{ gap: 10 }}>
        <label className="field grow" style={{ flexBasis: '9.5em' }}><span>{tx('Date', 'తేదీ')}</span><input className="input tnum" type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
        <label className="field grow" style={{ flexBasis: '6.5em' }}><span>{tx('Time', 'సమయం')}</span><input className="input tnum" type="time" value={time} onChange={e => setTime(e.target.value)} /></label>
      </div>
      <label className="field"><span>{tx('Notes', 'గమనికలు')}</span><input className="input" value={notes} onChange={e => setNotes(e.target.value)} placeholder={tx('Example: bring reports', 'ఉదా: రిపోర్టులు తీసుకెళ్ళాలి')} /></label>
      <button className="btn primary block" disabled={!ok} onClick={save}>{t('save')}</button>
      {a && (
        <button className="btn ghost bad block" onClick={() => { performAction({ type: 'appointment.cancel', id: a.id }); toast(tx('Visit removed', 'విజిట్ తీసేశాను'), { label: t('undo'), run: () => setState(s => ({ ...s, appointments: [...s.appointments, a] })) }); done() }}>
          <Icon n="bin" size={24} />{tx('Remove visit', 'విజిట్ తీసేయి')}
        </button>
      )}
    </div>
  )
}
