import { useEffect, useRef, useState } from 'react'
import { cannotLook, needsNewPhoto, photoTrouble, planFromText, readPlanPhoto } from '../brain'
import { adviceText } from '../brain/doctor'
import { onlyHours } from '../brain/drafts'
import { clearDraftPlan, correctedMed, emptyDraft, getDraftPlan, setDraftPlan, unsettled } from '../core/draft'
import { useT } from '../core/i18n'
import { preparePhoto } from '../core/images'
import { back, go, replace } from '../core/nav'
import { alreadyTaking, getState, savePlan, setState, useStore, withFoodText } from '../core/store'
import { addDays, daysBetween, dateKey, friendlyDate, shortTime, spokenTime } from '../core/time'
import type { DraftPlan, TreatmentPlan, Unsure, WithFood } from '../core/types'
import { getEmergency } from '../emergency/flow'
import * as native from '../native/bridge'
import { Icon } from '../ui/icons'
import { Empty, Page, Sheet, Skeleton, toast, TopBar } from '../ui/kit'
import { say, stop, useConversation } from '../voice/conversation'
import { useOnline } from './parts'

type DraftMed = DraftPlan['medicines'][number]

// ---------------- list ----------------

export function Plan() {
  const { t, tx, lang } = useT()
  const plans = useStore(s => s.plans)
  const meds = useStore(s => s.medicines)
  const talking = useConversation()
  const today = dateKey()
  useEffect(() => () => { if (!getEmergency().active) stop() }, []) // she does not go on reading on another screen
  return (
    <Page>
      <TopBar title={t('treatment')} right={<button className="btn secondary small" onClick={() => go('plan-add')}><Icon n="plus" size={24} />{t('add')}</button>} />
      {plans.length === 0 && (
        <Empty icon="plan" title={tx('No treatment plan yet', 'ఇంకా చికిత్స ప్లాన్ లేదు')} hint={t('add_plan_hint')}>
          <button className="btn primary block" onClick={() => go('plan-add')}>{tx('Add a plan', 'ప్లాన్ జోడించండి')}</button>
        </Empty>
      )}
      {[...plans].reverse().map(p => {
        const total = p.endDate ? daysBetween(p.startDate, p.endDate) + 1 : null
        const day = Math.min(total ?? Infinity, daysBetween(p.startDate, today) + 1)
        const ended = !!p.endDate && p.endDate < today
        const pm = meds.filter(m => m.planId === p.id)
        const read = ended ? '' : adviceText(getState(), new Date(), lang, undefined, p)
        const reading = !!read && talking.mode === 'speaking' && talking.reply === read
        return (
          <section key={p.id} className="card col" style={{ gap: 16 }}>
            <div>
              <h2>{p.title}</h2>
              {p.doctor && <p className="muted">{p.doctor}</p>}
              <p className="muted tnum">{ended ? tx('Finished', 'పూర్తయింది') : total ? tx(`Day ${day} of ${total}`, `${total} రోజుల్లో ${day}వ రోజు`) : tx('Goes on until your doctor ends it', 'డాక్టర్ ఆపమనే వరకు కొనసాగుతుంది')}</p>
              {total && !ended && <div className="progress" style={{ marginTop: 10 }}><div style={{ width: `${Math.round((day / total) * 100)}%` }} /></div>}
            </div>
            {pm.length > 0 && <Block title={t('medicines')} items={pm.map(m => `${[m.name, m.strength].filter(Boolean).join(' ')}: ${[m.dose, ...m.times.map(x => shortTime(x, lang)), paperTime(m) && `“${paperTime(m)}”`, m.withFood !== 'any' && withFoodText(m.withFood, lang)].filter(Boolean).join(', ')}`)} />}
            <Block title={tx('Precautions', 'జాగ్రత్తలు')} items={p.precautions} />
            <Block title={tx('Food', 'ఆహారం')} items={p.nutrition} />
            <Block title={tx('Daily routine', 'రోజువారీ పనులు')} items={p.routines} />
            <Block title={tx('Follow-up', 'ఫాలో-అప్')} items={p.followUps} />
            <Words text={p.notes} />
            {read && (
              <button className="btn secondary block" onClick={() => (reading ? stop() : void say(read, false, lang))}>
                {reading ? <><Icon n="stop" size={24} />{t('stop')}</> : <><Icon n="sound" size={26} />{tx('Read it to me', 'నాకు చదివి వినిపించు')}</>}
              </button>
            )}
            {!ended && (
              <button className="btn ghost block" onClick={() => endPlan(p, tx('Plan ended', 'ప్లాన్ ముగిసింది'))}>
                {tx('My doctor ended this plan', 'డాక్టర్ ఈ ప్లాన్ ముగించారు')}
              </button>
            )}
          </section>
        )
      })}
    </Page>
  )
}

function endPlan(p: TreatmentPlan, msg: string) {
  const today = dateKey()
  setState(s => ({
    ...s,
    plans: s.plans.map(x => (x.id === p.id ? { ...x, endDate: addDays(today, -1) } : x)), // yesterday, so the card shows "Finished" now
    medicines: s.medicines.map(m => (m.planId === p.id ? { ...m, active: false, endDate: today } : m)),
  }))
  toast(msg)
}

function Block({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null
  return (
    <div>
      <h3>{title}</h3>
      <ul className="bullets">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>
    </div>
  )
}

/** The doctor's words exactly as Sara heard them, to check a line against. */
function Words({ text }: { text?: string }) {
  const { tx } = useT()
  if (!text) return null
  return (
    <details className="words">
      <summary>{tx('What Sara heard, word for word', 'సారా విన్నది, ఉన్నది ఉన్నట్టు')}</summary>
      <p>{text}</p>
    </details>
  )
}

// ---------------- add ----------------

export function PlanAdd() {
  const { tx, lang } = useT()
  const aiOn = useStore(s => s.settings.aiEnabled)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState<null | 'photo' | 'text'>(null)
  const file = useRef<HTMLInputElement>(null)
  // Why it was not read, and a second try: a refused key or a lost connection needs no new photo.
  const [failed, setFailed] = useState<{ of: 'photo' | 'text'; text: string; again?: () => void } | null>(null)
  const key = native.getAiKey()
  const no = cannotLook(useOnline(), key, { ...getState(), settings: { ...getState().settings, aiEnabled: aiOn } })
  const canRead = !no
  const noAi = (of: 'photo' | 'text') => setFailed({ of, text: photoTrouble(no, of === 'photo' ? 'prescription' : 'text', lang) })

  const onPhoto = async (f: File | undefined) => {
    if (!f) return
    if (!canRead) { noAi('photo'); return }
    setBusy('photo'); setFailed(null)
    try {
      const { blob, base64, mime } = await preparePhoto(f)
      const draft = await readPlanPhoto(base64, mime, key!, lang)
      setDraftPlan(draft, 'photo', blob)
      replace('plan-confirm')
    } catch (e) {
      setFailed({ of: 'photo', text: photoTrouble(e, 'prescription', lang), ...(needsNewPhoto(e) ? {} : { again: () => void onPhoto(f) }) })
    } finally { setBusy(null) }
  }

  const onText = async () => {
    const v = text.trim()
    if (!v) return
    if (!canRead) { noAi('text'); return }
    setBusy('text'); setFailed(null)
    try {
      const draft = await planFromText(v, key!, lang)
      setDraftPlan(draft, 'typed')
      replace('plan-confirm')
    } catch (e) {
      setFailed({ of: 'text', text: photoTrouble(e, 'text', lang) }) // "Read my plan" stands right there for a second try
    } finally { setBusy(null) }
  }

  const manual = () => { setDraftPlan({ ...emptyDraft(), title: tx('My medicines', 'నా మందులు') }, 'typed'); replace('plan-confirm') }

  // Without a key or the internet this is the way that works: it stands first.
  const byHand = <button className={`btn ${canRead ? 'secondary' : 'primary tall'} block`} onClick={manual}><Icon n="pen" size={24} />{tx('Add medicines myself', 'నేనే మందులు జోడిస్తాను')}</button>

  const why = failed && (
    <section className="card at-gold col" role="alert" style={{ gap: 12 }}>
      <p>{failed.text} {tx('You can also add the medicines yourself.', 'మందులు మీరే కూడా జోడించవచ్చు.')}</p>
      {failed.again && <button className="btn primary block" onClick={failed.again}>{tx('Try again with this photo', 'ఇదే ఫోటోతో మళ్ళీ ప్రయత్నించు')}</button>}
    </section>
  )

  return (
    <Page>
      <TopBar title={tx('Add a treatment plan', 'చికిత్స ప్లాన్ జోడించండి')} />
      <p className="muted">{tx('Sara reads it, shows you everything, and saves nothing until you say it is right.', 'సారా చదివి మీకు చూపిస్తుంది. మీరు సరే అనే వరకు ఏదీ సేవ్ చేయదు.')}</p>

      {!canRead && byHand}
      <button className="card row" disabled={!!busy} onClick={() => (canRead ? file.current?.click() : noAi('photo'))}>
        <span className="ico"><Icon n="camera" size={24} /></span>
        <span className="grow">
          <span className="title">{busy === 'photo' ? tx('Reading the prescription', 'ప్రిస్క్రిప్షన్ చదువుతున్నాను') : tx('Take a photo of the prescription', 'ప్రిస్క్రిప్షన్ ఫోటో తీయండి')}</span>
          <span className="muted">{canRead ? tx('Printed or handwritten', 'ప్రింట్ లేదా చేతిరాత') : tx('This needs the internet and an AI key in Settings.', 'దీనికి ఇంటర్నెట్, సెట్టింగ్స్‌లో AI కీ కావాలి.')}</span>
        </span>
      </button>
      <input ref={file} type="file" accept="image/*" capture="environment" hidden onChange={e => { void onPhoto(e.target.files?.[0]); e.target.value = '' }} />
      {busy === 'photo' && <Skeleton />}
      {failed?.of === 'photo' && why}

      <section className="card col" style={{ gap: 14 }}>
        <h2>{tx('Write what the doctor said', 'డాక్టర్ చెప్పింది రాయండి')}</h2>
        <textarea className="input" rows={5} value={text} onChange={e => setText(e.target.value)} aria-label={tx('What the doctor said', 'డాక్టర్ చెప్పింది')}
          placeholder={tx('Example: Metformin 500 mg, one tablet after breakfast and dinner, for 3 months. Walk every day. Come back in 4 weeks.', 'ఉదా: మెట్‌ఫార్మిన్ 500 mg, ఉదయం రాత్రి భోజనం తర్వాత ఒక మాత్ర, 3 నెలలు.')} />
        <p className="muted">{tx('You can also speak: tap the microphone on your keyboard.', 'మాట్లాడవచ్చు కూడా: కీబోర్డ్‌లో మైక్ నొక్కండి.')}</p>
        <button className="btn primary block" disabled={!text.trim() || !!busy} onClick={() => void onText()}>
          {busy === 'text' ? tx('Reading', 'చదువుతున్నాను') : tx('Read my plan', 'నా ప్లాన్ చదువు')}
        </button>
      </section>
      {busy === 'text' && <Skeleton />}
      {failed?.of === 'text' && why}

      {canRead && byHand}
    </Page>
  )
}

// ---------------- confirm ----------------

const isBlank = (d: DraftPlan) => !d.medicines.length && !d.precautions.length && !d.nutrition.length && !d.routines.length && !d.followUps.length

export function PlanConfirm() {
  const { t, tx, lang } = useT()
  const pending = getDraftPlan()
  const [d, setD] = useState<DraftPlan | null>(pending?.draft ?? null)
  const [editing, setEditing] = useState<number | 'new' | null>(pending && isBlank(pending.draft) && !pending.draft.unclear.length ? 'new' : null)

  const [img, setImg] = useState('')
  useEffect(() => {
    if (!pending?.photo) return
    const url = URL.createObjectURL(pending.photo)
    setImg(url)
    return () => URL.revokeObjectURL(url)
  }, [pending?.photo])

  if (!d || !pending) {
    return <Page><TopBar title={tx('Check your plan', 'మీ ప్లాన్ చూడండి')} /><Empty icon="plan" title={tx('Nothing to check', 'చూడడానికి ఏమీ లేదు')} /></Page>
  }

  const badMeds = d.medicines.filter(m => !m.name.trim() || !m.dose.trim() || !m.times.length)
  const twice = d.medicines.map(m => alreadyTaking(getState(), m.name))
  const undecided = d.medicines.some((m, i) => twice[i] && m.replaces === undefined)
  const empty = isBlank(d)
  const open = unsettled(d)
  const save = () => {
    savePlan({ ...d, title: d.title.trim() || tx('Treatment plan', 'చికిత్స ప్లాన్') }, pending.source)
    clearDraftPlan()
    toast(tx('Plan saved. Sara will remind you.', 'ప్లాన్ సేవ్ అయింది. సారా గుర్తు చేస్తుంది.'))
    replace('plan')
  }
  const cancel = () => { clearDraftPlan(); back() || go('home') }
  const settle = (i: number, what: Unsure[]) => setD({ ...d, medicines: d.medicines.map((m, j) => (j === i ? { ...m, unsure: m.unsure?.filter(x => !what.includes(x)) } : m)) })
  /** Not for every day: it stays in the plan to read, and gets no daily reminder. */
  const withoutReminder = (i: number) => {
    const m = d.medicines[i]
    const text = [[m.name, m.strength].filter(Boolean).join(' '), m.dose, m.when, m.instructions].filter(Boolean).join(', ')
    setD({ ...d, medicines: d.medicines.filter((_, j) => j !== i), precautions: [...d.precautions, tx(`${text}. Sara does not remind you of this one.`, `${text}. దీన్ని సారా గుర్తు చేయదు.`)] })
  }
  const setList = (k: 'precautions' | 'nutrition' | 'routines') => (items: string[]) => setD({ ...d, [k]: items })

  return (
    <Page>
      <TopBar title={tx('Check your plan', 'మీ ప్లాన్ చూడండి')} onBack={cancel} />
      <p className="muted">{tx('Check every line. Nothing is saved until you confirm.', 'ప్రతి లైన్ చూడండి. మీరు నిర్ధారించే వరకు ఏదీ సేవ్ కాదు.')}</p>

      {img && <img src={img} alt={tx('The prescription', 'ప్రిస్క్రిప్షన్')} className="record-img" />}

      {d.unclear.length > 0 && (
        <section className="card at-gold">
          <h2 className="when"><Icon n="warn" size={30} />{d.notes ? tx('Sara is not sure about these', 'వీటి గురించి సారాకు ఖచ్చితంగా తెలియదు') : tx('Sara could not read these clearly', 'ఇవి సారాకు స్పష్టంగా అర్థం కాలేదు')}</h2>
          <ul className="bullets">{d.unclear.map((u, i) => <li key={i}>{u}</li>)}</ul>
          <p style={{ marginTop: 8 }}>{tx('Please ask your doctor or pharmacist. Sara will not guess.', 'దయచేసి డాక్టర్ లేదా ఫార్మసిస్ట్‌ని అడగండి. సారా ఊహించదు.')}</p>
          {d.medicines.length > 0 && <button className="btn secondary block" style={{ marginTop: 12 }} onClick={() => setD({ ...d, unclear: [] })}>{tx('I have checked these', 'ఇవి సరిచూశాను')}</button>}
        </section>
      )}

      <section className="card col" style={{ gap: 14 }}>
        <label className="field"><span>{tx('Plan name', 'ప్లాన్ పేరు')}</span><input className="input" value={d.title} onChange={e => setD({ ...d, title: e.target.value })} placeholder={tx('Example: blood pressure', 'ఉదా: బీపీ చికిత్స')} /></label>
        <div className="row" style={{ gap: 10 }}>
          <label className="field grow"><span>{tx('Doctor', 'డాక్టర్')}</span><input className="input" value={d.doctor ?? ''} onChange={e => setD({ ...d, doctor: e.target.value || undefined })} /></label>
          <label className="field" style={{ width: 110 }}><span>{tx('Days', 'రోజులు')}</span><input className="input tnum" inputMode="numeric" value={d.durationDays ?? ''} onChange={e => { const n = parseInt(e.target.value, 10); setD({ ...d, durationDays: n > 0 ? n : undefined }) }} /></label>
        </div>
      </section>

      {d.notes && <section className="card list"><Words text={d.notes} /></section>}

      <div className="split"><h2 className="over">{t('medicines')}</h2><button className="btn secondary small" onClick={() => setEditing('new')}><Icon n="plus" size={24} />{t('add')}</button></div>
      {d.medicines.length === 0 && <p className="muted">{tx('No medicines in this plan.', 'ఈ ప్లాన్‌లో మందులు లేవు.')}</p>}
      {d.medicines.map((m, i) => {
        const bad = badMeds.includes(m)
        const old = twice[i]
        const ask = !!old && m.replaces === undefined
        const choose = (replaces: string) => setD({ ...d, medicines: d.medicines.map((x, j) => (j === i ? { ...x, replaces } : x)) })
        const remove = () => setD({ ...d, medicines: d.medicines.filter((_, j) => j !== i) })
        const daily = !!m.unsure?.includes('daily')
        const doubts = (m.unsure ?? []).filter(x => x !== 'times' && x !== 'daily') // the times are settled together below
        const gone = doubts.filter(x => (x === 'strength' || x === 'days') && !m[x]) // nothing was read: there is nothing to call right
        const oldTimes = old?.times.map(x => spokenTime(x, lang)).join(', ')
        return (
          <section key={i} className={`card row wrap${bad || ask || daily || doubts.length ? ' at-gold' : ''}`} style={{ alignItems: 'flex-start' }}>
            <div className="grow" style={{ flexBasis: 130 }}>
              <h3>{m.name || tx('No name yet', 'పేరు లేదు')} {m.strength}</h3>
              {/* Each thing on its own line: this is the moment to check them one by one. */}
              <p className={m.dose ? undefined : 'warn'}>{m.dose || tx('The dose is missing', 'డోస్ లేదు')}</p>
              <p className={m.times.length ? undefined : 'warn'}>{m.times.length ? m.times.map(x => shortTime(x, lang)).join(', ') : tx('The time is missing', 'సమయం లేదు')}</p>
              {paperTime(m) && <p className="muted">{tx(`The doctor's words: “${paperTime(m)}”`, `డాక్టర్ మాటల్లో: “${paperTime(m)}”`)}</p>}
              {m.withFood !== 'any' && <p className="muted">{cap(withFoodText(m.withFood, lang))}</p>}
              {m.days && <p className="muted">{tx(`For ${m.days} days`, `${m.days} రోజులు`)}</p>}
              {m.instructions && <p className="muted">{m.instructions}</p>}
            </div>
            <button className="icon-btn" aria-label={`${t('edit')}: ${m.name}`} onClick={() => setEditing(i)}><Icon n="pen" size={26} /></button>
            <button className="icon-btn" aria-label={`${t('delete')}: ${m.name}`} onClick={remove}><Icon n="bin" size={26} /></button>
            {doubts.length > 0 && (
              <div className="col" style={{ gap: 8, flexBasis: '100%' }}>
                {doubts.map(x => <p key={x} className="warn">{doubtText(x, m, tx)}</p>)}
                <p>{tx('Compare it with the paper. If you cannot read it either, ask your pharmacist or doctor first.', 'పేపర్‌తో పోల్చి చూడండి. మీకూ చదవడానికి రాకపోతే, ముందు ఫార్మసిస్ట్‌ని లేదా డాక్టర్‌ని అడగండి.')}</p>
                <button className="btn secondary block" onClick={() => setEditing(i)}>{tx('Correct it', 'సరిచేయండి')}</button>
                {gone.map(x => <button key={x} className="btn ghost block" onClick={() => settle(i, [x])}>{x === 'strength' ? tx('Remind me without the strength', 'బలం లేకుండానే గుర్తు చేయి') : tx('Remind me without an end date', 'ముగింపు తేదీ లేకుండానే గుర్తు చేయి')}</button>)}
                {doubts.length > gone.length && m.dose && <button className="btn ghost block" onClick={() => settle(i, doubts.filter(x => !gone.includes(x)))}>{tx('I checked, it is right', 'సరిచూశాను, సరిగ్గా ఉంది')}</button>}
              </div>
            )}
            {daily && (
              <div className="col" style={{ gap: 8, flexBasis: '100%' }}>
                <p className="warn">{tx('This does not look like a medicine for every day.', 'ఇది ప్రతిరోజూ వేసుకునే మందులా లేదు.')}</p>
                <p>{tx('Sara’s medicine reminders ring every day. Taken every day by mistake, it could harm you.', 'సారా మందుల రిమైండర్లు ప్రతిరోజూ మోగుతాయి. పొరపాటున ప్రతిరోజూ వేసుకుంటే హాని కలగవచ్చు.')}</p>
                <button className="btn secondary block" onClick={() => withoutReminder(i)}>{tx('Keep it without a reminder', 'రిమైండర్ లేకుండా ఉంచు')}</button>
                <button className="btn ghost block" onClick={() => settle(i, ['daily'])}>{tx('It is for every day', 'ఇది ప్రతిరోజూ వేసుకోవాలి')}</button>
              </div>
            )}
            {ask && (
              <div className="col" style={{ gap: 8, flexBasis: '100%' }}>
                <p>{tx(`You already take ${[old.name, old.strength].filter(Boolean).join(' ')}: ${old.dose}, ${oldTimes}. Is this the same medicine? Then keep only one, so it is not taken twice. If you are not sure, ask your doctor.`,
                  `మీరు ఇప్పటికే ${[old.name, old.strength].filter(Boolean).join(' ')} వేసుకుంటున్నారు: ${old.dose}, ${oldTimes}. ఇది అదే మందా? అయితే ఒక్కటే ఉంచండి, రెండుసార్లు వేసుకోకుండా. సందేహం ఉంటే డాక్టర్‌ని అడగండి.`)}</p>
                <button className="btn secondary block" onClick={() => choose(old.id)}>{tx('Use this new one', 'ఈ కొత్తది వాడండి')}</button>
                <button className="btn secondary block" onClick={remove}>{tx('Keep the old one', 'పాతది ఉంచండి')}</button>
                <button className="btn ghost block" onClick={() => choose('')}>{tx('My doctor wants both', 'డాక్టర్ రెండూ వేసుకోమన్నారు')}</button>
              </div>
            )}
            {old && m.replaces === old.id && <p className="muted" style={{ flexBasis: '100%' }}>{tx(`The old one (${oldTimes}) stops when you save.`, `సేవ్ చేయగానే పాతది (${oldTimes}) ఆగిపోతుంది.`)}</p>}
          </section>
        )
      })}

      <SuggestedTimes meds={d.medicines} onOk={medicines => setD({ ...d, medicines })} />

      <ListEditor title={tx('Precautions', 'జాగ్రత్తలు')} items={d.precautions} onChange={setList('precautions')} />
      <ListEditor title={tx('Food', 'ఆహారం')} items={d.nutrition} onChange={setList('nutrition')} />
      <ListEditor title={tx('Daily routine', 'రోజువారీ పనులు')} items={d.routines} onChange={setList('routines')} />
      {d.followUps.length > 0 && (
        <section className="card">
          <h3>{tx('Follow-up', 'ఫాలో-అప్')}</h3>
          {d.followUps.map((f, i) => (
            <div key={i} className="split">
              <div><p>{f.text}</p>{f.at && <p className="muted">{tx(`${friendlyDate(f.at, lang)}. Sara adds it to your visits.`, `${friendlyDate(f.at, lang)}. సారా దీన్ని మీ విజిట్లలో చేరుస్తుంది.`)}</p>}</div>
              <button className="icon-btn bare" aria-label={`${t('delete')}: ${f.text}`} onClick={() => setD({ ...d, followUps: d.followUps.filter((_, j) => j !== i) })}><Icon n="x" size={24} /></button>
            </div>
          ))}
        </section>
      )}

      <div className="sticky-actions">
        {badMeds.length > 0 && <p className="warn" style={{ padding: '2px 8px 6px' }}>{tx('Each medicine needs a name, a dose and a time.', 'ప్రతి మందుకు పేరు, డోస్, సమయం కావాలి.')}</p>}
        {undecided && <p className="warn" style={{ padding: '2px 8px 6px' }}>{tx('First choose for the medicine you already take.', 'ముందు మీరు ఇప్పటికే వేసుకుంటున్న మందు గురించి ఎంచుకోండి.')}</p>}
        {open && <p className="warn" style={{ padding: '2px 8px 6px' }}>{tx('First settle the parts in gold.', 'ముందు బంగారు రంగులో ఉన్నవి సరిచూడండి.')}</p>}
        <button className="btn primary tall block" disabled={badMeds.length > 0 || undecided || empty || open} onClick={save}>{tx('All correct, save it', 'అంతా సరిగ్గా ఉంది, సేవ్ చేయి')}</button>
        <button className="btn ghost block" onClick={cancel}>{t('cancel')}</button>
      </div>

      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? tx('Add medicine', 'మందు జోడించండి') : tx('Edit medicine', 'మందు మార్చండి')}>
        {editing !== null && (
          <MedForm
            initial={editing === 'new' ? { name: '', dose: '', times: [], withFood: 'any' } : d.medicines[editing]}
            onSave={m => { setD({ ...d, medicines: editing === 'new' ? [...d.medicines, m] : d.medicines.map((x, j) => (j === editing ? m : x)) }); setEditing(null) }}
          />
        )}
      </Sheet>
    </Page>
  )
}

/** The doctor's word for the time, where it says more than the hours beside it. The joiner keeps "1-0-0" on one line. */
const paperTime = (m: { when?: string; times: string[] }) => (m.when && !onlyHours(m.when, m.times) ? m.when.replace(/-/g, '-\u2060') : '')

function doubtText(x: Exclude<Unsure, 'daily'>, m: DraftMed, tx: (en: string, te: string) => string) {
  const said = x === 'days' ? m.days : x === 'times' ? '' : m[x]
  const [en, te] = { name: ['name', 'పేరు'], strength: ['strength', 'బలం'], dose: ['dose', 'డోస్'], days: ['number of days', 'రోజుల సంఖ్య'], times: ['time', 'సమయం'] }[x]
  return said ? tx(`The ${en} may be wrong. Sara read “${said}”.`, `${te} తప్పు కావచ్చు. సారా “${said}” అని చదివింది.`) : tx(`The ${en} could not be read.`, `${te} చదవలేకపోయాను.`)
}

/** "Morning" or "1-0-1" is the doctor's word; the hour is only Sara's suggestion. The person confirms or changes it once for all medicines. */
function SuggestedTimes({ meds, onOk }: { meds: DraftMed[]; onOk: (m: DraftMed[]) => void }) {
  const { tx, lang } = useT()
  const [moved, setMoved] = useState<Record<string, string>>({})
  const open = meds.filter(m => m.times.length && m.unsure?.includes('times') && !m.unsure.includes('daily'))
  if (!open.length) return null
  const at = (h: string) => moved[h] || h
  const clash = open.some(m => new Set(m.times.map(at)).size < m.times.length) // two doses at one time would lose one of them
  const ok = () => onOk(meds.map(m => (open.includes(m) ? { ...m, times: m.times.map(at).sort(), unsure: m.unsure!.filter(x => x !== 'times') } : m)))
  return (
    <section className="card at-gold col" style={{ gap: 14 }}>
      <h2 className="when"><Icon n="clock" size={30} />{tx('Sara suggests these times', 'సారా సూచించే సమయాలు')}</h2>
      <p>{tx('The paper gives no exact hour that could be read. Keep these times, or change them to when you really take it.', 'ఖచ్చితమైన గంట రాసి లేదు, లేదా చదవలేకపోయాను. ఈ సమయాలు ఉంచండి, లేదా మీరు నిజంగా వేసుకునే సమయానికి మార్చండి.')}</p>
      {[...new Set(open.flatMap(m => m.times))].sort().map(h => (
        <label key={h} className="field">
          <span>{open.filter(m => m.times.includes(h)).map(m => (paperTime(m) ? `${m.name} (“${paperTime(m)}”)` : m.name)).join(', ')}</span>
          <input className="input tnum" type="time" aria-label={`${tx('Time', 'సమయం')}: ${shortTime(h, lang)}`} value={at(h)} onChange={e => setMoved({ ...moved, [h]: e.target.value })} />
        </label>
      ))}
      {clash && <p className="warn">{tx('Two doses would come at the same time. Please choose different times.', 'రెండు డోసులు ఒకే సమయానికి వస్తాయి. వేరే సమయాలు ఎంచుకోండి.')}</p>}
      <button className="btn secondary block" disabled={clash} onClick={ok}>{tx('These times are right for me', 'ఈ సమయాలు నాకు సరే')}</button>
    </section>
  )
}

function ListEditor({ title, items, onChange }: { title: string; items: string[]; onChange: (v: string[]) => void }) {
  const { t } = useT()
  const [v, setV] = useState('')
  const add = () => { const x = v.trim(); if (x) { onChange([...items, x]); setV('') } }
  return (
    <section className="card">
      <h3>{title}</h3>
      {items.map((x, i) => (
        <div key={i} className="split">
          <span>{x}</span>
          <button className="icon-btn bare" aria-label={`${t('delete')}: ${x}`} onClick={() => onChange(items.filter((_, j) => j !== i))}><Icon n="x" size={24} /></button>
        </div>
      ))}
      <form style={{ marginTop: 10 }} onSubmit={e => { e.preventDefault(); add() }}>
        <input className="input" aria-label={title} value={v} onChange={e => setV(e.target.value)} onBlur={add} placeholder={t('add')} />
      </form>
    </section>
  )
}

const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1)
const FOOD: WithFood[] = ['before', 'after', 'with', 'any']

function MedForm({ initial, onSave }: { initial: DraftMed; onSave: (m: DraftMed) => void }) {
  const { t, tx, lang } = useT()
  const [m, setM] = useState<DraftMed>(initial)
  const [time, setTime] = useState('08:00')
  const [touched, setTouched] = useState(false) // a time was chosen and not added yet
  const good = /^\d{2}:\d{2}$/.test(time) && !m.times.includes(time)
  const addTime = () => { setTouched(false); if (good) setM({ ...m, times: [...m.times, time].sort() }) }
  // The time showing in the picker counts even if they never tapped "Add time".
  // Not for a medicine from the paper without a time: nobody wrote or chose 08:00 there.
  const times = good && (touched || (!m.times.length && !initial.name)) ? [...m.times, time].sort() : m.times
  const ok = m.name.trim() && m.dose.trim() && times.length
  return (
    <div className="col" style={{ gap: 14 }}>
      <label className="field"><span>{tx('Medicine name', 'మందు పేరు')}</span><input className="input" value={m.name} onChange={e => setM({ ...m, name: e.target.value })} /></label>
      <div className="row" style={{ gap: 10 }}>
        <label className="field grow"><span>{tx('Strength', 'బలం')}</span><input className="input" value={m.strength ?? ''} onChange={e => setM({ ...m, strength: e.target.value || undefined })} placeholder={tx('As written', 'రాసినట్టు')} /></label>
        <label className="field grow"><span>{tx('Dose', 'డోస్')}</span><input className="input" value={m.dose} onChange={e => setM({ ...m, dose: e.target.value })} placeholder={tx('As written', 'రాసినట్టు')} /></label>
      </div>
      <div className="field">
        <span>{tx('Times', 'సమయాలు')}</span>
        {m.times.length > 0 && <div className="row wrap" style={{ gap: 8 }}>
          {m.times.map(x => <button key={x} className="chip on" aria-label={`${t('delete')}: ${shortTime(x, lang)}`} onClick={() => setM({ ...m, times: m.times.filter(y => y !== x) })}>{shortTime(x, lang)}<Icon n="x" size={20} /></button>)}
        </div>}
        <div className="row wrap">
          <input className="input tnum grow" style={{ flexBasis: 130 }} type="time" aria-label={tx('Time', 'సమయం')} value={time} onChange={e => { setTime(e.target.value); setTouched(true) }} />
          <button className="btn secondary small" onClick={addTime}><Icon n="plus" size={24} />{tx('Add time', 'సమయం జోడించు')}</button>
        </div>
      </div>
      <div className="field">
        <span>{tx('With food', 'ఆహారంతో')}</span>
        <div className="seg wrap">{FOOD.map(f => <button key={f} className={m.withFood === f ? 'on' : ''} aria-pressed={m.withFood === f} onClick={() => setM({ ...m, withFood: f })}>{f === 'any' ? tx('Any time', 'ఎప్పుడైనా') : cap(withFoodText(f, lang))}</button>)}</div>
      </div>
      <div className="row" style={{ gap: 10 }}>
        <label className="field grow"><span>{tx('Other instructions', 'ఇతర సూచనలు')}</span><input className="input" value={m.instructions ?? ''} onChange={e => setM({ ...m, instructions: e.target.value || undefined })} /></label>
        <label className="field" style={{ width: 110 }}><span>{tx('Days', 'రోజులు')}</span><input className="input tnum" inputMode="numeric" value={m.days ?? ''} onChange={e => { const n = parseInt(e.target.value, 10); setM({ ...m, days: n > 0 ? n : undefined }) }} /></label>
      </div>
      {!ok && <p className="muted">{tx('Each medicine needs a name, a dose and a time.', 'ప్రతి మందుకు పేరు, డోస్, సమయం కావాలి.')}</p>}
      <button className="btn primary block" disabled={!ok} onClick={() => onSave(correctedMed(initial, { ...m, times, name: m.name.trim(), dose: m.dose.trim() }))}>{t('done')}</button>
    </div>
  )
}
