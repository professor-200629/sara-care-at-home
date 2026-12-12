// Home is the person's day from top to bottom: what is to do now, then what comes. It shows only what the person told Sara
// (docs/DECISIONS.md, "Sara is for everyone"): whoever takes no medicine never sees a medicine here.
import { useEffect, useState, type ReactNode } from 'react'
import { useT } from '../core/i18n'
import { go, takesMedicines } from '../core/nav'
import { nextTime, upcomingReminders } from '../core/reminders'
import { addWater, dosesFor, getState, markDose, undoDose, useStore, withFoodText, type DoseSlot } from '../core/store'
import { atTime, dateKey, partOfDay, spokenTime, whenTitle } from '../core/time'
import type { Route } from '../core/types'
import { Icon, type IconName } from '../ui/icons'
import { Page, toast, TopBar } from '../ui/kit'
import { NetState, TalkKey, useOnline } from './parts'

const idOf = (x: DoseSlot) => `${x.med.id} ${x.time}`
/** Sun, low sun or moon for an hour of the day. Also the light a thing at that hour stands in (.at-… in styles.css). */
export const skyAt = (hour: number): 'sun' | 'dusk' | 'moon' => (hour >= 20 || hour < 5 ? 'moon' : hour >= 17 ? 'dusk' : 'sun')

export function Home() {
  const { t, tx, lang } = useT()
  const s = useStore(x => x)
  const online = useOnline()
  const [, setTick] = useState(0)
  useEffect(() => { const i = setInterval(() => setTick(n => n + 1), 30000); return () => clearInterval(i) }, [])
  const now = new Date()
  const today = dateKey(now)
  const slots = dosesFor(s, today, now)
  // A dose just taken stays on its card for a moment, with a way back, before it goes.
  const [just, setJust] = useState('')
  useEffect(() => { if (!just) return; const i = setTimeout(() => setJust(''), 5000); return () => clearTimeout(i) }, [just])
  const due = slots.filter(x => x.status === 'due' || x.status === 'late' || (x.status === 'taken' && idOf(x) === just))
  const later = slots.filter(x => x.status === 'upcoming')
  const water = s.water[today] ?? 0
  const glasses = tx(`${water} of ${s.settings.waterGoal} glasses`, `${s.settings.waterGoal} లో ${water} గ్లాసులు`)
  const waterNow = !due.length && water < s.settings.waterGoal

  const coming: { at: Date; text: string; to: Route }[] = [
    ...[...new Set(later.map(x => x.time))].map(time => ({ at: atTime(today, time), to: 'meds' as const, text: later.filter(x => x.time === time).map(x => [x.med.name, x.med.strength].filter(Boolean).join(' ')).join(', ') })),
    ...upcomingReminders(s.reminders, now).map(r => ({ at: new Date(nextTime(r, now)!), to: 'appointments' as const, text: r.text ? r.text.charAt(0).toUpperCase() + r.text.slice(1) : tx('Alarm', 'అలారం') })),
    ...s.appointments.filter(a => new Date(a.at) > now).map(a => ({ at: new Date(a.at), to: 'appointments' as const, text: a.doctor })),
  ].sort((a, b) => +a.at - +b.at)

  const drink = () => {
    addWater(1)
    const all = (getState().water[today] ?? 0) === s.settings.waterGoal
    toast(all ? tx('That was your last glass for today.', 'ఈరోజు నీళ్లు పూర్తయ్యాయి.') : tx('One glass added', 'ఒక గ్లాసు చేర్చాను'), { label: t('undo'), run: () => addWater(-1) })
  }

  const pod = partOfDay(now)
  const more: [Route, IconName, string][] = [
    ['checkin', 'feel', t('checkin')], ['nutrition', 'food', t('nutrition')],
    takesMedicines() ? ['appointments', 'visits', t('appointments')] : ['meds', 'pill', t('medicines')],
    ['plan', 'plan', t('treatment')], ['records', 'report', t('records')], ['night', 'moon', t('night_guide')],
  ]

  return (
    <Page>
      <TopBar tab title={`${t(`greet_${pod}`)}${s.profile.name ? `, ${s.profile.name}` : ''}`} />
      {!online && <NetState />}
      {slots.length > 0 && !due.length && !later.length && <p className="state ok"><Icon n="check" size={22} />{t('all_done')}</p>}

      <TalkKey />

      <h2 className="over">{t('now')}</h2>
      {due.map(x => <Dose key={idOf(x)} x={x} others={slots.filter(o => o !== x && o.med.id === x.med.id)} taken={x.status === 'taken'} onTake={() => setJust(idOf(x))} />)}
      {/* "How are you today?" is no card: Sara asks it the first time the voice screen opens each day (Balu, 12 Dec). */}
      {due.length ? null : waterNow ? (
        <section className="card">
          <h2>{tx('Water', 'నీళ్లు')}</h2>
          <p>{glasses}</p>
          <div className="two"><button className="btn primary tall block" onClick={drink}><Icon n="plus" />{t('add_glass')}</button></div>
        </section>
      ) : (
        <section className="card">
          <h2>{tx('Nothing to do right now', 'ఇప్పుడు చేయాల్సింది ఏమీ లేదు')}</h2>
          <p>{tx('Sara is here when you need her.', 'అవసరమైనప్పుడు సారా ఇక్కడే ఉంది.')}</p>
        </section>
      )}

      <h2 className="over">{tx('Coming up', 'రాబోయేవి')}</h2>
      <section className="card list">
        {!waterNow && (
          <div className="list-row">
            <button className="grow row" style={{ gap: 14 }} onClick={() => go('nutrition')}>
              <span className="ico"><Icon n="water" size={24} /></span>
              <span className="grow"><span className="title">{tx('Water', 'నీళ్లు')}</span><span className="muted">{glasses}</span></span>
            </button>
            <button className="icon-btn" onClick={drink} aria-label={t('add_glass')}><Icon n="plus" /></button>
          </div>
        )}
        {/* The next five things; a medicine of today is never left out. */}
        {coming.filter((c, i) => i < 5 || c.to === 'meds').map((c, i) => {
          const same = dateKey(c.at) === today, sky = skyAt(c.at.getHours())
          return <Part key={i} icon={same ? sky : 'visits'} title={whenTitle(c.at, lang, now)} onClick={() => go(c.to)}>{c.text}</Part>
        })}
        {waterNow && !coming.length && <p className="list-row muted">{tx('Nothing more planned for today.', 'ఈరోజు ఇంకేమీ లేదు.')}</p>}
      </section>

      <h2 className="over">{tx('More', 'మరిన్ని')}</h2>
      <section className="card more">
        {more.map(([to, icon, label]) => <button key={to} onClick={() => go(to)}><span className="ico"><Icon n={icon} size={26} /></span>{label}</button>)}
      </section>
    </Page>
  )
}

function Part({ icon, title, onClick, children }: { icon: IconName; title: string; onClick: () => void; children: ReactNode }) {
  return (
    <button className="list-row" onClick={onClick}>
      <span className="ico"><Icon n={icon} size={24} /></span>
      <span className="grow"><span className="title">{title}</span><span className="muted">{children}</span></span>
      <Icon n="next" size={22} />
    </button>
  )
}

/** One medicine to take now. "I took it" is a lid: it swings up and shows what Sara wrote down, with a way back. */
function Dose({ x, others, taken, onTake }: { x: DoseSlot; others: DoseSlot[]; taken: boolean; onTake: () => void }) {
  const { t, tx, lang } = useT()
  // The same medicine a second time today: say which dose this is, and whether one was taken already, so nobody takes two together.
  const open = others.some(o => o.status === 'late' || o.status === 'due')
  const last = Math.max(0, ...others.map(o => (o.status === 'taken' && o.log ? o.log.at : 0)))
  const at = last ? spokenTime(new Date(last).toTimeString().slice(0, 5), lang) : ''
  const undo = () => undoDose(x.med.id, x.time)
  return (
    <section className="card">
      <h2>{x.med.name}</h2>
      <p>{[x.med.strength, x.med.dose, x.med.withFood !== 'any' && withFoodText(x.med.withFood, lang)].filter(Boolean).join(', ')}</p>
      {x.status === 'due' && others.length > 0 && <p>{tx(`This one is for ${spokenTime(x.time, lang)}`, `ఇది ${spokenTime(x.time, lang)} వేసుకోవాల్సింది`)}</p>}
      {x.status === 'late' && <p className="bad">{tx(`Late: it was for ${spokenTime(x.time, lang)}`, `ఆలస్యమైంది: ${spokenTime(x.time, lang)} వేసుకోవాల్సింది`)}</p>}
      {!taken && at && <p className="warn">{tx(`You already took one at ${at}`, `ఒకటి ఇప్పటికే ${at} వేసుకున్నారు`)}</p>}
      {!taken && open && <p className="warn">{tx('Two doses are open. Do not take both together. If you are not sure, ask your doctor or pharmacist.', 'రెండు డోసులు మిగిలి ఉన్నాయి. రెండూ కలిపి వేసుకోకండి. సందేహం ఉంటే డాక్టర్‌ని లేదా ఫార్మసిస్ట్‌ని అడగండి.')}</p>}
      <div className="two">
        <div className={`lid${taken ? ' open' : ''}`}>
          <div className="lid-in" role="status"><span className="state ok"><Icon n="check" />{t('taken')}</span><button onClick={undo}>{t('undo')}</button></div>
          <button className="btn primary tall lid-top" disabled={taken} onClick={() => { markDose(x.med.id, x.time, 'taken'); onTake() }}>{t('took_it')}</button>
        </div>
        {!taken && <button className="btn outline tall" onClick={() => { markDose(x.med.id, x.time, 'skipped'); toast(tx('Marked as skipped', 'వదిలేసినట్టు గుర్తించాను'), { label: t('undo'), run: undo }) }}>{t('skip')}</button>}
      </div>
    </section>
  )
}
