import { useState } from 'react'
import { detectEmergency } from '../brain'
import { useT } from '../core/i18n'
import { back, go } from '../core/nav'
import { adherence, getState, performAction, useStore } from '../core/store'
import type { AppState, CheckIn as CheckInT } from '../core/types'
import { startEmergency } from '../emergency/flow'
import * as native from '../native/bridge'
import { Icon, type IconName } from '../ui/icons'
import { Page, Sheet, toast, TopBar } from '../ui/kit'
import { callContact } from './parts'

/** The best first, as on Home. The number is what gets saved (1 very bad to 5 great). */
const FACES: [CheckInT['feeling'], IconName, string, string][] = [
  [5, 'great', 'Great', 'చాలా బాగున్నాను'], [4, 'good', 'Good', 'బాగున్నాను'], [3, 'okay', 'Okay', 'పర్వాలేదు'], [2, 'bad', 'Unwell', 'బాగోలేదు'], [1, 'awful', 'Very bad', 'అస్సలు బాగోలేదు'],
]
const SYMPTOMS: [string, string][] = [
  ['Tired', 'అలసట'], ['Headache', 'తలనొప్పి'], ['Dizzy', 'తల తిరుగుతోంది'], ['Short of breath', 'ఆయాసం'],
  ['Chest pain', 'ఛాతీ నొప్పి'], ['Fever', 'జ్వరం'], ['Cough', 'దగ్గు'], ['Body pain', 'ఒళ్ళు నొప్పులు'],
  ['Nausea', 'వికారం'], ['Poor sleep', 'నిద్ర లేదు'], ['Swelling in legs', 'కాళ్ళ వాపు'], ['Low mood', 'మనసు బాగోలేదు'],
]

/** `feeling`: already told with one of the three faces on Home. */
export function CheckIn({ feeling: told }: { feeling?: string }) {
  const { t, tx, lang } = useT()
  const history = useStore(s => s.checkIns)
  const doctor = useStore(s => s.contacts.find(c => c.role === 'doctor'))
  const [feeling, setFeeling] = useState<CheckInT['feeling'] | null>(told ? (Number(told) as CheckInT['feeling']) : null)
  const [symptoms, setSymptoms] = useState<string[]>([])
  const [note, setNote] = useState('')
  const [amber, setAmber] = useState<string | null>(null)
  const [summary, setSummary] = useState<string | null>(null)

  const save = () => {
    // Urgent symptoms skip every question, even the face: "Chest pain" alone goes straight to help (review of 12 Dec).
    const check = detectEmergency([...symptoms, note].filter(Boolean).join(', '))
    if (!feeling && check.level === 'none') return toast(tx('Tap how you feel first.', 'ముందు మీరు ఎలా ఉన్నారో నొక్కండి.'))
    if (feeling) performAction({ type: 'checkin.add', feeling, symptoms, note: note.trim() || undefined })
    if (check.level === 'red') { startEmergency(check.reason || symptoms.join(', ')); go('emergency'); return }
    if (check.level === 'amber') { setAmber(check.reason || symptoms.join(', ')); return }
    toast(tx('Thank you. Sara wrote it down.', 'ధన్యవాదాలు. సారా రాసుకుంది.'))
    back()
  }

  const last = history.slice(-10)

  return (
    <Page>
      <TopBar title={t('checkin')} />
      <section className="card">
        <h2 style={{ marginBottom: 14 }}>{tx('How do you feel today?', 'ఈరోజు ఎలా ఉన్నారు?')}</h2>
        <div className="faces" role="radiogroup">
          {FACES.map(([value, icon, en, te]) => (
            <button key={value} role="radio" aria-checked={feeling === value} className={`face${feeling === value ? ' on' : ''}`} onClick={() => setFeeling(value)}>
              <Icon n={icon} size={36} />{tx(en, te)}
            </button>
          ))}
        </div>
      </section>

      <section className="card col" style={{ gap: 14 }}>
        <h2>{tx('What is bothering you?', 'ఏ ఇబ్బంది ఉంది?')}</h2>
        <div className="row wrap" style={{ gap: 8 }}>
          {SYMPTOMS.map(([en, te]) => (
            <button key={en} className={`chip${symptoms.includes(en) ? ' on' : ''}`} aria-pressed={symptoms.includes(en)}
              onClick={() => setSymptoms(s => (s.includes(en) ? s.filter(x => x !== en) : [...s, en]))}>{lang === 'te' ? te : en}</button>
          ))}
        </div>
        <label className="field"><span>{tx('Anything else? (optional)', 'ఇంకా ఏమైనా? (ఐచ్ఛికం)')}</span><input className="input" value={note} onChange={e => setNote(e.target.value)} /></label>
      </section>

      {amber ? (
        <section className="card at-gold col" role="alert">
          <h2 className="when"><Icon n="warn" size={30} />{tx('Please talk to a doctor today', 'దయచేసి ఈరోజే డాక్టర్‌తో మాట్లాడండి')}</h2>
          <p>{tx(`You mentioned: ${amber}. Sara is not a doctor. If it gets worse, call 112.`, `మీరు చెప్పింది: ${amber}. సారా డాక్టర్ కాదు. ఎక్కువైతే 112 కి కాల్ చేయండి.`)}</p>
          {doctor && <button className="btn primary block" onClick={() => callContact(doctor)}><Icon n="phone" size={26} />{tx(`Call ${doctor.name}`, `${doctor.name} కి కాల్`)}</button>}
          <button className="btn danger block" onClick={() => { startEmergency(amber, true); go('emergency') }}>{tx('Get help now', 'ఇప్పుడే సహాయం')}</button>
          <button className="btn ghost block" onClick={() => back()}>{t('close')}</button>
        </section>
      ) : (
        <button className="btn primary tall block" disabled={!feeling && !symptoms.length && !note.trim()} onClick={save}>{t('save')}</button>
      )}

      {last.length > 1 && (
        <section className="card">
          <h2>{tx('The last days', 'గత రోజులు')}</h2>
          <div className="bars">
            {last.map(c => <div key={c.id}><i><span style={{ height: `${c.feeling * 20}%` }} /></i><span className="muted tnum">{new Date(c.at).getDate()}</span></div>)}
          </div>
          <button className="btn secondary block" style={{ marginTop: 14 }} onClick={() => setSummary(doctorSummary(getState(), lang))}><Icon n="share" size={24} />{tx('Summary for my doctor', 'డాక్టర్ కోసం సారాంశం')}</button>
        </section>
      )}

      <Sheet open={!!summary} onClose={() => setSummary(null)} title={tx('Summary for your doctor', 'డాక్టర్ కోసం సారాంశం')}>
        <pre className="summary">{summary}</pre>
        <button className="btn primary block" style={{ marginTop: 14 }} onClick={() => { native.share(summary!); setSummary(null) }}><Icon n="share" size={24} />{tx('Share', 'షేర్ చేయండి')}</button>
      </Sheet>
    </Page>
  )
}

/** Plain summary of the last 30 days to show or send to a doctor. Facts only, no advice. */
export function doctorSummary(s: AppState, lang: 'en' | 'te'): string {
  const since = Date.now() - 30 * 86400000
  const cs = s.checkIns.filter(c => c.at >= since)
  const avg = cs.length ? (cs.reduce((a, c) => a + c.feeling, 0) / cs.length).toFixed(1) : ''
  const counts = new Map<string, number>()
  cs.forEach(c => c.symptoms.forEach(x => counts.set(x, (counts.get(x) ?? 0) + 1)))
  const sym = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} (${n}×)`).join(', ') || (lang === 'te' ? 'ఏవీ లేవు' : 'none')
  const ad = adherence(s, 30)
  const meds = s.medicines.filter(m => m.active).map(m => `- ${m.name} ${m.strength ?? ''} ${m.dose}, ${m.times.join(', ')}`.replace(/\s+/g, ' ')).join('\n')
  const p = s.profile
  return [
    `Health summary from Sara: ${p.name || 'Patient'}${p.age ? ', ' + p.age : ''}`,
    `Last 30 days (${new Date().toLocaleDateString('en-IN')})`,
    p.conditions.length ? `Conditions: ${p.conditions.join(', ')}` : '',
    p.allergies.length ? `Allergies: ${p.allergies.join(', ')}` : '',
    `Check-ins: ${cs.length}${avg && `, average feeling ${avg} of 5`}`,
    `Symptoms reported: ${sym}`,
    ad.due ? `Medicines taken: ${ad.taken} of ${ad.due} doses` : '',
    meds ? `Current medicines:\n${meds}` : '',
    'Shared by the patient from the Sara app. Not a medical record.',
  ].filter(Boolean).join('\n')
}
