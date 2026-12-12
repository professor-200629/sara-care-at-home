import { useState } from 'react'
import { useT } from '../core/i18n'
import { addWater, performAction, setState, useStore } from '../core/store'
import { dateKey } from '../core/time'
import type { MealKind } from '../core/types'
import { Icon } from '../ui/icons'
import { Page, Sheet, toast, TopBar } from '../ui/kit'

const KINDS: MealKind[] = ['breakfast', 'lunch', 'dinner', 'snack']

export function Nutrition() {
  const { t, tx } = useT()
  const today = dateKey()
  const water = useStore(s => s.water[today] ?? 0)
  const goal = useStore(s => s.settings.waterGoal)
  const meals = useStore(s => s.meals.filter(m => dateKey(new Date(m.at)) === today))
  const advice = useStore(s => s.plans.filter(p => !p.endDate || p.endDate >= today).flatMap(p => p.nutrition))
  const [add, setAdd] = useState<MealKind | null>(null)
  const kindLabel = (k: MealKind) => ({ breakfast: tx('Breakfast', 'అల్పాహారం'), lunch: tx('Lunch', 'మధ్యాహ్న భోజనం'), dinner: tx('Dinner', 'రాత్రి భోజనం'), snack: tx('Snack', 'చిరుతిండి') })[k]

  return (
    <Page>
      <TopBar title={t('nutrition')} />

      <section className="card">
        <div className="row" style={{ gap: 18 }}>
          {/* The day's water in one glass: it fills with every glass, whatever the goal. */}
          <svg className="tumbler" viewBox="0 0 104 128" fill="none" aria-hidden>
            <clipPath id="tumbler"><path d="M11 7h82l-8 103a11 11 0 0 1-11 10H30a11 11 0 0 1-11-10z" /></clipPath>
            <g clipPath="url(#tumbler)"><rect className="fill" width="104" height="128" fill="rgba(255,176,142,.9)" style={{ transform: `scaleY(${Math.min(1, water / goal) * .9})` }} /></g>
            <path d="M11 7h82l-8 103a11 11 0 0 1-11 10H30a11 11 0 0 1-11-10z" stroke="currentColor" strokeWidth="5" strokeLinejoin="round" />
          </svg>
          <div><div className="stat tnum">{water}</div><p className="muted">{tx(`of ${goal} glasses of water today`, `ఈరోజు ${goal} గ్లాసుల్లో`)}</p></div>
        </div>
        <div className="two">
          <button className="btn primary tall grow" onClick={() => { addWater(1); if (water + 1 === goal) toast(tx('That was your last glass for today.', 'ఈరోజు నీళ్లు పూర్తయ్యాయి.')) }}><Icon n="plus" />{t('add_glass')}</button>
          <button className="btn outline tall" aria-label={tx('One glass less', 'ఒక గ్లాసు తీసేయి')} onClick={() => addWater(-1)} disabled={water === 0}><Icon n="minus" /></button>
        </div>
        <p className="muted" style={{ marginTop: 14 }}>{tx('If your doctor told you to drink less, follow the doctor.', 'డాక్టర్ నీళ్లు తగ్గించమంటే, డాక్టర్ మాటే పాటించండి.')}</p>
      </section>

      <h2 className="over">{tx('Meals today', 'ఈరోజు భోజనం')}</h2>
      <section className="card list">
        {KINDS.map(k => {
          const m = meals.filter(x => x.kind === k)
          return (
            <div key={k} className="list-row fit">
              <div className="grow">
                <div className="title">{kindLabel(k)}</div>
                {m.map(x => (
                  <div key={x.id} className="split">
                    <span className="muted">{x.text}</span>
                    <button className="icon-btn bare" aria-label={`${t('delete')}: ${x.text}`} onClick={() => { setState(s => ({ ...s, meals: s.meals.filter(y => y.id !== x.id) })); toast(tx('Removed', 'తీసేశాను'), { label: t('undo'), run: () => setState(s => ({ ...s, meals: [...s.meals, x].sort((p, q) => p.at - q.at) })) }) }}><Icon n="bin" size={24} /></button>
                  </div>
                ))}
              </div>
              <button className="btn secondary small" aria-label={`${t('add')}: ${kindLabel(k)}`} onClick={() => setAdd(k)}><Icon n="plus" size={24} />{t('add')}</button>
            </div>
          )
        })}
      </section>

      {advice.length > 0 && (
        <section className="card">
          <h2>{tx('What your doctor said about food', 'ఆహారం గురించి డాక్టర్ చెప్పింది')}</h2>
          <ul className="bullets">{advice.map((a, i) => <li key={i}>{a}</li>)}</ul>
        </section>
      )}

      <Sheet open={!!add} onClose={() => setAdd(null)} title={add ? kindLabel(add) : ''}>
        {add && <MealForm onSave={text => { performAction({ type: 'meal.add', kind: add, text }); setAdd(null) }} />}
      </Sheet>
    </Page>
  )
}

function MealForm({ onSave }: { onSave: (text: string) => void }) {
  const { t, tx } = useT()
  const [v, setV] = useState('')
  return (
    <form className="col" style={{ gap: 14 }} onSubmit={e => { e.preventDefault(); if (v.trim()) onSave(v.trim()) }}>
      <label className="field"><span>{tx('What did you eat?', 'ఏం తిన్నారు?')}</span><input autoFocus className="input" value={v} onChange={e => setV(e.target.value)} placeholder={tx('Example: 2 idli, sambar', 'ఉదా: 2 ఇడ్లీ, సాంబార్')} /></label>
      <button className="btn primary block" disabled={!v.trim()}>{t('save')}</button>
    </form>
  )
}
