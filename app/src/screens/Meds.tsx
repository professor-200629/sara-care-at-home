import { useState } from 'react'
import { useT } from '../core/i18n'
import { go, isTab } from '../core/nav'
import { adherence, dosesFor, markDose, setState, undoDose, useStore, withFoodText, type DoseSlot } from '../core/store'
import { noteFor, noteLine } from '../core/missed'
import { addDays, atTime, dateKey, minutesOf, shortTime, spokenTime } from '../core/time'
import type { Medicine } from '../core/types'
import { Icon } from '../ui/icons'
import { Empty, Page, Sheet, toast, TopBar } from '../ui/kit'
import { skyAt } from './Home'
import { MissedHistory } from './Missed'

type Tab = 'today' | 'all' | 'history'

export function Meds() {
  const { t, tx, lang } = useT()
  const s = useStore(x => x)
  const [tab, setTab] = useState<Tab>('today')
  const [open, setOpen] = useState<Medicine | null>(null)
  const now = new Date()
  const today = dosesFor(s, dateKey(now), now)
  const active = s.medicines.filter(m => m.active)
  const stopped = s.medicines.filter(m => !m.active)
  const week = adherence(s, 7, now)
  const month = adherence(s, 30, now)

  const take = (slot: DoseSlot) => {
    markDose(slot.med.id, slot.time, 'taken')
    toast(tx(`${slot.med.name} marked as taken`, `${slot.med.name} వేసుకున్నట్టు గుర్తించాను`), { label: t('undo'), run: () => undoDose(slot.med.id, slot.time) })
  }
  const row = (slot: DoseSlot) => {
    const { med, status } = slot
    const done = status === 'taken' || status === 'skipped'
    const note = noteFor(s, med.id, slot.date, slot.time)
    return (
      <div key={med.id} className="list-row" style={{ display: 'block' }}>
        <div className="split">
          <div className="grow">
            <div className="title">{med.name}</div>
            <div className="muted">{[med.strength, med.dose, med.withFood !== 'any' && withFoodText(med.withFood, lang)].filter(Boolean).join(', ')}</div>
            {done ? <span className={`state ${status === 'taken' ? 'ok' : 'muted'}`}>{status === 'taken' && <Icon n="check" size={22} />}{t(status)}</span>
              : status !== 'upcoming' && <span className={status === 'due' ? 'warn' : 'bad'}>{t(status === 'due' ? 'due_now' : status)}</span>}
          </div>
          {done && <button className="btn ghost small" style={{ marginRight: -14 }} onClick={() => undoDose(med.id, slot.time)}>{t('undo')}</button>}
        </div>
        {note && <p className="muted">{noteLine(note, lang)}</p>}
        {!done && (
          <div className="two">
            <button className={`btn grow ${status === 'upcoming' ? 'secondary' : 'primary'}`} onClick={() => take(slot)}>{t('took_it')}</button>
            <button className="btn outline" onClick={() => markDose(med.id, slot.time, 'skipped')}>{t('skip')}</button>
          </div>
        )}
      </div>
    )
  }
  const medRow = (m: Medicine) => (
    <button key={m.id} className="list-row" onClick={() => setOpen(m)}>
      <span className="grow">
        <span className="title">{m.name} {m.strength}</span>
        <span className="muted">{[m.dose, m.times.map(x => shortTime(x, lang)).join(', '), m.withFood !== 'any' && withFoodText(m.withFood, lang)].filter(Boolean).join(', ')}</span>
      </span>
      <Icon n="next" size={24} />
    </button>
  )

  return (
    <Page>
      <TopBar tab={isTab('meds')} title={t('medicines')} right={<button className="btn secondary small" onClick={() => go('plan-add')}><Icon n="plus" size={24} />{t('add')}</button>} />

      {s.medicines.length === 0 ? (
        <Empty icon="pill" title={t('no_meds')} hint={t('add_plan_hint')}>
          <button className="btn primary block" onClick={() => go('plan-add')}>{tx('Add a medicine', 'మందు జోడించండి')}</button>
        </Empty>
      ) : (
        <div className="seg" role="tablist">
          {(['today', 'all', 'history'] as Tab[]).map(k => (
            <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
              {k === 'today' ? tx('Today', 'ఈరోజు') : k === 'all' ? tx('All', 'అన్నీ') : tx('History', 'చరిత్ర')}
            </button>
          ))}
        </div>
      )}

      {tab === 'today' && s.medicines.length > 0 && today.length === 0 && <p className="muted">{tx('No medicine to take today.', 'ఈరోజు వేసుకోవాల్సిన మందులు లేవు.')}</p>}
      {/* Each time of the day stands in its own light: gold, coral or blue. */}
      {tab === 'today' && [...new Set(today.map(x => x.time))].map(time => {
        const sky = skyAt(Math.floor(minutesOf(time) / 60))
        return (
          <section key={time} className={`card at-${sky}`}>
            <h2 className="when"><Icon n={sky} size={30} />{shortTime(time, lang)}</h2>
            {today.filter(x => x.time === time).map(row)}
          </section>
        )
      })}

      {tab === 'all' && (
        <>
          {active.length > 0 && <section className="card list">{active.map(medRow)}</section>}
          {stopped.length > 0 && (
            <>
              <h2 className="over">{tx('Stopped', 'ఆపేసినవి')}</h2>
              <section className="card list">{stopped.map(medRow)}</section>
            </>
          )}
          {s.medicines.length > 0 && <p className="muted">{tx('Sara never changes a dose. Change medicines only when your doctor tells you.', 'సారా ఎప్పుడూ డోస్ మార్చదు. డాక్టర్ చెప్పినప్పుడు మాత్రమే మార్చండి.')}</p>}
        </>
      )}

      {tab === 'history' && (
        <>
          <section className="card">
            <h2>{tx('Medicines taken', 'వేసుకున్న మందులు')}</h2>
            <div className="kv"><span>{tx('Last 7 days', 'గత 7 రోజులు')}</span><span>{week.due ? tx(`${week.taken} of ${week.due}`, `${week.due} లో ${week.taken}`) : tx('none yet', 'ఇంకా లేవు')}</span></div>
            <div className="kv"><span>{tx('Last 30 days', 'గత 30 రోజులు')}</span><span>{month.due ? tx(`${month.taken} of ${month.due}`, `${month.due} లో ${month.taken}`) : tx('none yet', 'ఇంకా లేవు')}</span></div>
            <div className="bars">
              {Array.from({ length: 7 }, (_, i) => addDays(dateKey(now), i - 6)).map(d => {
                const slots = dosesFor(s, d, now).filter(x => x.status !== 'upcoming')
                const taken = slots.filter(x => x.status === 'taken').length
                return (
                  <div key={d}>
                    <i><span style={{ height: `${slots.length ? Math.round((taken / slots.length) * 100) : 0}%` }} /></i>
                    <b className="tnum">{slots.length ? `${taken}/${slots.length}` : '0'}</b>
                    <span className="muted">{atTime(d, '12:00').toLocaleDateString(lang === 'te' ? 'te-IN' : 'en-IN', { weekday: 'narrow' })}</span>
                  </div>
                )
              })}
            </div>
          </section>
          <MissedHistory />
          {s.doseLog.length > 0 && (
            <section className="card list">
              {[...s.doseLog].sort((a, b) => b.at - a.at).slice(0, 20).map(l => (
                <div key={l.id} className="list-row">
                  <div className="grow">
                    <div className="title">{s.medicines.find(x => x.id === l.medId)?.name ?? tx('A medicine', 'ఒక మందు')}</div>
                    <div className="muted">{atTime(l.date, l.time).toLocaleDateString(lang === 'te' ? 'te-IN' : 'en-IN', { day: 'numeric', month: 'long' })}, {shortTime(l.time, lang)}</div>
                  </div>
                  <span className={l.status === 'taken' ? 'ok' : l.status === 'missed' ? 'bad' : 'muted'}>{t(l.status)}</span>
                </div>
              ))}
            </section>
          )}
        </>
      )}

      <Sheet open={!!open} onClose={() => setOpen(null)} title={open?.name}>
        {open && <MedDetail m={open} close={() => setOpen(null)} />}
      </Sheet>
    </Page>
  )
}

function MedDetail({ m, close }: { m: Medicine; close: () => void }) {
  const { tx, t, lang } = useT()
  const plan = useStore(s => s.plans.find(p => p.id === m.planId))
  const setActive = (active: boolean) => {
    // The end date keeps the days before the stop in the history.
    setState(s => ({ ...s, medicines: s.medicines.map(x => (x.id === m.id ? { ...x, active, endDate: active ? undefined : dateKey() } : x)) }))
    close()
    toast(active ? tx('Medicine restarted', 'మందు మళ్ళీ మొదలైంది') : tx('Medicine stopped', 'మందు ఆపేశాను'))
  }
  const day = (d: string) => atTime(d, '12:00').toLocaleDateString(lang === 'te' ? 'te-IN' : 'en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
  const row = (k: string, v?: string) => v ? <div className="kv"><span>{k}</span><span>{v}</span></div> : null
  return (
    <div className="col" style={{ gap: 14 }}>
      <div>
        {row(tx('Strength', 'బలం'), m.strength)}
        {row(tx('Dose', 'డోస్'), m.dose)}
        {row(tx('Times', 'సమయాలు'), m.times.map(x => spokenTime(x, lang)).join(', '))}
        {row(tx('Food', 'ఆహారం'), m.withFood !== 'any' ? withFoodText(m.withFood, lang) : tx('Any time', 'ఎప్పుడైనా'))}
        {row(tx('Instructions', 'సూచనలు'), m.instructions)}
        {row(tx('From', 'నుండి'), day(m.startDate))}
        {row(tx('Until', 'వరకు'), m.endDate && day(m.endDate))}
        {row(tx('Plan', 'ప్లాన్'), plan?.title)}
      </div>
      <p className="muted">{tx('This is what you saved. Sara never changes it. Something is written wrong? Stop it here and add it again.', 'ఇది మీరు సేవ్ చేసింది. సారా దీన్ని ఎప్పుడూ మార్చదు. ఏదైనా తప్పుగా ఉందా? ఇక్కడ ఆపి, మళ్ళీ జోడించండి.')}</p>
      {m.active && <p className="muted">{tx('Stop taking a medicine only when your doctor says so.', 'డాక్టర్ చెప్పినప్పుడే మందు వేసుకోవడం ఆపండి.')}</p>}
      {m.active
        ? <button className="btn secondary block" onClick={() => setActive(false)}>{tx('Stop this medicine in Sara', 'సారాలో ఈ మందు ఆపు')}</button>
        : <button className="btn primary block" onClick={() => setActive(true)}>{tx('Start again', 'మళ్ళీ మొదలు పెట్టు')}</button>}
      <button className="btn ghost block" onClick={close}>{t('close')}</button>
    </div>
  )
}
