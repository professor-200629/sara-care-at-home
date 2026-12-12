import { useState } from 'react'
import { useT } from '../core/i18n'
import { go } from '../core/nav'
import { adherence, setState, useStore } from '../core/store'
import type { Profile as ProfileT } from '../core/types'
import { Icon } from '../ui/icons'
import { Page, Sheet, toast, TopBar } from '../ui/kit'

export function Profile() {
  const { t, tx } = useT()
  const s = useStore(x => x)
  const p = s.profile
  const [edit, setEdit] = useState(false)
  const ad = adherence(s, 30)
  const last = s.checkIns.slice(-7)
  const unwell = last.filter(c => c.feeling < 3).length
  const row = (k: string, v: string) => <div className="kv"><span>{k}</span><span>{v}</span></div>
  const none = tx('Not added', 'జోడించలేదు')

  return (
    <Page>
      <TopBar tab title={p.name || t('profile')} right={<button className="btn secondary small" onClick={() => setEdit(true)}><Icon n="pen" size={24} />{t('edit')}</button>} />

      <section className="card">
        <h2>{tx('My details', 'నా వివరాలు')}</h2>
        {row(tx('Age', 'వయసు'), p.age ? String(p.age) : none)}
        {row(tx('Blood group', 'బ్లడ్ గ్రూప్'), p.bloodGroup || none)}
        {row(tx('Conditions', 'వ్యాధులు'), p.conditions.join(', ') || none)}
        {row(tx('Allergies', 'అలర్జీలు'), p.allergies.join(', ') || none)}
        {row(tx('Address', 'చిరునామా'), p.address || none)}
        <p className="muted" style={{ marginTop: 8 }}>{tx('In an emergency Sara shows this to the people who help you.', 'అత్యవసరంలో సహాయం చేసేవారికి సారా ఇవి చూపిస్తుంది.')}</p>
      </section>

      {(ad.due > 0 || last.length > 0) && (
        <section className="card">
          <h2>{tx('Lately', 'ఇటీవల')}</h2>
          {ad.due > 0 && row(tx('Medicines taken in 30 days', '30 రోజుల్లో వేసుకున్న మందులు'), tx(`${ad.taken} of ${ad.due}`, `${ad.due} లో ${ad.taken}`))}
          {last.length > 0 && row(tx('Days you felt unwell', 'బాగోలేని రోజులు'), tx(`${unwell} of the last ${last.length}`, `గత ${last.length} లో ${unwell}`))}
        </section>
      )}

      <section className="card">
        <h2>{tx('What Sara remembers', 'సారా గుర్తుంచుకున్నవి')}</h2>
        {s.memory.map(m => (
          <div key={m.id} className="split">
            <span>{m.text}</span>
            <button className="icon-btn bare" aria-label={t('delete')} onClick={() => { setState(st => ({ ...st, memory: st.memory.filter(x => x.id !== m.id) })); toast(tx('Sara forgot it', 'సారా మర్చిపోయింది'), { label: t('undo'), run: () => setState(st => ({ ...st, memory: [...st.memory, m].sort((a, b) => a.at - b.at) })) }) }}><Icon n="bin" size={26} /></button>
          </div>
        ))}
        <p className="muted" style={{ marginTop: 4 }}>{!s.settings.memoryConsent ? tx('Memory is off. You can turn it on in Settings.', 'మెమరీ ఆఫ్‌లో ఉంది. సెట్టింగ్స్‌లో ఆన్ చేయవచ్చు.') : s.memory.length ? tx('You can delete each of these.', 'వీటిలో దేన్నైనా తొలగించవచ్చు.') : tx('Nothing yet. Tell her: “Remember that I do not eat eggs.”', 'ఇంకా ఏమీ లేదు. “నేను గుడ్లు తినను, గుర్తుపెట్టుకో” అని చెప్పండి.')}</p>
      </section>

      <button className="card slim" onClick={() => go('settings')}>
        <span className="ico"><Icon n="sliders" size={24} /></span>
        <span className="grow"><span className="title">{t('settings')}</span><span className="muted">{tx('Language, text size, voice, safety', 'భాష, అక్షరాలు, గొంతు, భద్రత')}</span></span>
        <Icon n="next" size={24} />
      </button>

      <Sheet open={edit} onClose={() => setEdit(false)} title={tx('My details', 'నా వివరాలు')}>
        {edit && <ProfileForm p={p} done={() => setEdit(false)} />}
      </Sheet>
    </Page>
  )
}

function ProfileForm({ p, done }: { p: ProfileT; done: () => void }) {
  const { t, tx } = useT()
  const [v, setV] = useState(p)
  const save = () => { setState(s => ({ ...s, profile: { ...v, name: v.name.trim() } })); toast(tx('Saved', 'సేవ్ అయింది')); done() }
  return (
    <div className="col" style={{ gap: 14 }}>
      <label className="field"><span>{tx('Name', 'పేరు')}</span><input className="input" value={v.name} onChange={e => setV({ ...v, name: e.target.value })} /></label>
      <div className="row" style={{ gap: 10 }}>
        <label className="field grow"><span>{tx('Age', 'వయసు')}</span><input className="input tnum" inputMode="numeric" value={v.age ?? ''} onChange={e => { const n = parseInt(e.target.value, 10); setV({ ...v, age: n > 0 && n < 130 ? n : undefined }) }} /></label>
        <label className="field grow"><span>{tx('Blood group', 'బ్లడ్ గ్రూప్')}</span><input className="input" value={v.bloodGroup ?? ''} onChange={e => setV({ ...v, bloodGroup: e.target.value || undefined })} placeholder={tx('Example: B+', 'ఉదా: B+')} /></label>
      </div>
      <TagInput label={tx('Conditions', 'వ్యాధులు')} items={v.conditions} onChange={x => setV({ ...v, conditions: x })} placeholder={tx('Add one, for example asthma', 'జోడించండి, ఉదా: ఆస్తమా')} />
      <TagInput label={tx('Allergies', 'అలర్జీలు')} items={v.allergies} onChange={x => setV({ ...v, allergies: x })} placeholder={tx('Add one, for example peanuts', 'జోడించండి, ఉదా: వేరుశనగ')} />
      <label className="field"><span>{tx('Address, for the people who help you', 'సహాయం చేసేవారి కోసం చిరునామా')}</span><textarea className="input" rows={2} value={v.address ?? ''} onChange={e => setV({ ...v, address: e.target.value || undefined })} /></label>
      <button className="btn primary block" onClick={save}>{t('save')}</button>
    </div>
  )
}

function TagInput({ label, items, onChange, placeholder }: { label: string; items: string[]; onChange: (v: string[]) => void; placeholder?: string }) {
  const { t } = useT()
  const [v, setV] = useState('')
  const add = () => { const x = v.trim(); if (x && !items.includes(x)) onChange([...items, x]); setV('') }
  return (
    <div className="field">
      <span>{label}</span>
      {items.length > 0 && <div className="row wrap" style={{ gap: 8 }}>{items.map(x => <button key={x} className="chip" aria-label={`${t('delete')}: ${x}`} onClick={() => onChange(items.filter(y => y !== x))}>{x}<Icon n="x" size={20} /></button>)}</div>}
      <form onSubmit={e => { e.preventDefault(); add() }}><input className="input" aria-label={label} value={v} onChange={e => setV(e.target.value)} onBlur={add} placeholder={placeholder} /></form>
    </div>
  )
}
