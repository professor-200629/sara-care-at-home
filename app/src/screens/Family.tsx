import { useState } from 'react'
import { useT } from '../core/i18n'
import { isExampleNumber } from '../core/missed'
import { emergencyContacts, getState, removeContact, setState, upsertContact, useStore } from '../core/store'
import { uid } from '../core/time'
import type { Contact, ContactRole } from '../core/types'
import { Icon } from '../ui/icons'
import { Page, Sheet, toast, TopBar } from '../ui/kit'
import { MissedCard } from './Missed'
import { callContact } from './parts'

export function Family({ missed = false }: { missed?: boolean }) {
  const { t, tx } = useT()
  const s = useStore(x => x)
  const order = emergencyContacts(s)
  const others = s.contacts.filter(c => c.role === 'doctor' || c.role === 'other')
  const [edit, setEdit] = useState<Contact | 'new' | null>(null)

  // Somebody saved without a name is called after the role: then the number says more than the same word twice.
  const who = (c: Contact) => {
    const role = c.role === 'neighbour' ? tx('Neighbour', 'పొరుగువారు') : c.role === 'doctor' ? tx('Doctor', 'డాక్టర్') : c.role === 'family' ? t('family') : c.phone
    return c.relation || (role === c.name ? c.phone : role)
  }
  const person = (c: Contact, n?: number) => (
    <section key={c.id} className="card slim who">
      {n && <em>{n}</em>}
      <button className="grow" onClick={() => setEdit(c)}><span className="title">{c.name}</span><span className="muted">{who(c)}</span>{isExampleNumber(c.phone) && <span className="warn">{tx('Example number: Sara will not call or text it. Tap to change.', 'ఉదాహరణ నంబర్: సారా కాల్ చేయదు, మెసేజ్ పంపదు. మార్చడానికి నొక్కండి.')}</span>}</button>
      <button className="icon-btn go" aria-label={tx(`Call ${c.name}`, `${c.name} కి కాల్`)} onClick={() => callContact(c)}><Icon n="phone" size={26} /></button>
    </section>
  )

  return (
    <Page>
      <TopBar tab title={t('family')} right={<button className="btn secondary small" onClick={() => setEdit('new')}><Icon n="plus" size={24} />{t('add')}</button>} />
      <p className="lead">{tx('In an emergency Sara calls in this order.', 'అత్యవసరంలో సారా ఈ వరుసలో కాల్ చేస్తుంది.')}</p>

      <div className="col">
        <section className="card slim who at-red">
          <em>1</em>
          <div className="grow"><div className="title">{tx('Emergency services', 'అత్యవసర సేవలు')}</div><div className="muted">{tx('112, always first', '112, ఎప్పుడూ ముందు')}</div></div>
        </section>
        {order.map((c, i) => person(c, i + 2))}
      </div>
      {order.length === 0 && <p>{tx('Add someone near you and someone from your family, so Sara can reach them.', 'మీ దగ్గర్లో ఉండేవారిని, మీ కుటుంబంలో ఒకరిని జోడించండి. అప్పుడు సారా వాళ్ళకు చెప్పగలదు.')}</p>}
      {s.settings.emergencyMode !== 'real' && <p className="state warn" style={{ alignItems: 'flex-start' }}><Icon n="warn" size={24} />{t('sim_badge')}</p>}
      <p className="muted">{tx('First each of them gets a text with what happened and where. Then Sara calls them one by one.', 'ముందు ప్రతి ఒక్కరికీ ఏమి జరిగిందో, ఎక్కడో మెసేజ్ వెళ్తుంది. తర్వాత సారా ఒక్కొక్కరికీ కాల్ చేస్తుంది.')}</p>

      <MissedCard show={missed} addPerson={() => setEdit('new')} />

      {others.length > 0 && <><h2 className="over">{tx('Doctors and others', 'డాక్టర్లు, ఇతరులు')}</h2><div className="col">{others.map(c => person(c))}</div></>}

      <Sheet open={edit !== null} onClose={() => setEdit(null)} title={edit === 'new' ? tx('Add a person', 'వ్యక్తిని జోడించండి') : edit?.name}>
        {edit !== null && <ContactForm c={edit === 'new' ? null : edit} done={() => setEdit(null)} />}
      </Sheet>
    </Page>
  )
}

const ROLES: ContactRole[] = ['neighbour', 'family', 'doctor', 'other']

function ContactForm({ c, done }: { c: Contact | null; done: () => void }) {
  const { t, tx } = useT()
  const [v, setV] = useState<Contact>(c ?? { id: uid(), name: '', phone: '', role: 'family', missedDoseAlerts: false, shareUpdates: false })
  const phoneOk = v.phone.replace(/[^\d]/g, '').length >= 10
  const roleLabel = (r: ContactRole) => ({ neighbour: tx('Neighbour', 'పొరుగువారు'), family: tx('Family', 'కుటుంబం'), doctor: tx('Doctor', 'డాక్టర్'), other: tx('Other', 'ఇతర') })[r]
  const remove = () => {
    const { contacts, emergencyOrder } = getState() // Undo puts the person back in the same place in the emergency order
    removeContact(c!.id)
    toast(tx('Removed', 'తీసేశాను'), { label: t('undo'), run: () => setState(s => ({ ...s, contacts, emergencyOrder })) })
    done()
  }
  const save = () => { upsertContact({ ...v, name: v.name.trim(), phone: v.phone.trim(), relation: v.relation?.trim() || undefined }); toast(tx('Saved', 'సేవ్ అయింది')); done() }

  // Earlier or later among people of the same role only: the founder's order (neighbour before family) never changes.
  const order = useStore(s => emergencyContacts(s)).filter(x => x.role === c?.role).map(x => x.id)
  const at = c ? order.indexOf(c.id) : -1
  const move = (dir: -1 | 1) => setState(st => {
    const list = [...st.emergencyOrder], i = list.indexOf(order[at]), j = list.indexOf(order[at + dir])
    if (i < 0 || j < 0) return st
    ;[list[i], list[j]] = [list[j], list[i]]
    return { ...st, emergencyOrder: list }
  })
  return (
    <div className="col" style={{ gap: 14 }}>
      <label className="field"><span>{tx('Name', 'పేరు')}</span><input className="input" value={v.name} onChange={e => setV({ ...v, name: e.target.value })} /></label>
      <label className="field"><span>{tx('Phone number', 'ఫోన్ నంబర్')}</span><input className="input tnum" type="tel" inputMode="tel" value={v.phone} onChange={e => setV({ ...v, phone: e.target.value })} /></label>
      <div className="field"><span>{tx('Who is this?', 'ఎవరు?')}</span>
        <div className="seg wrap">{ROLES.map(r => <button key={r} className={v.role === r ? 'on' : ''} aria-pressed={v.role === r} onClick={() => setV({ ...v, role: r })}>{roleLabel(r)}</button>)}</div>
      </div>
      <label className="field"><span>{tx('Relation (optional)', 'సంబంధం (ఐచ్ఛికం)')}</span><input className="input" value={v.relation ?? ''} onChange={e => setV({ ...v, relation: e.target.value })} placeholder={tx('Example: son, room-mate', 'ఉదా: కొడుకు, రూమ్‌మేట్')} /></label>
      {at >= 0 && order.length > 1 && v.role === c!.role && (
        <div className="split">
          <span>{tx(`Sara calls this person as number ${at + 1} of ${order.length} in this group`, `ఈ గుంపులో ${order.length} మందిలో ${at + 1}వ కాల్`)}</span>
          <div className="row" style={{ gap: 8 }}>
            <button className="icon-btn" aria-label={tx('Call earlier', 'ముందు కాల్')} disabled={at === 0} onClick={() => move(-1)}><Icon n="up" /></button>
            <button className="icon-btn" aria-label={tx('Call later', 'తర్వాత కాల్')} disabled={at === order.length - 1} onClick={() => move(1)}><Icon n="down" /></button>
          </div>
        </div>
      )}
      <button className="btn primary block" disabled={!v.name.trim() || !phoneOk} onClick={save}>{t('save')}</button>
      {c && <button className="btn ghost bad block" onClick={remove}><Icon n="bin" size={24} />{t('delete')}</button>}
    </div>
  )
}
