import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { useT } from '../core/i18n'
import { back, replace, setBackGuard } from '../core/nav'
import { loadDemo, setState, upsertContact, useStore } from '../core/store'
import { uid } from '../core/time'
import type { ContactRole, Lang } from '../core/types'
import { Icon, Logo } from '../ui/icons'
import { say } from '../voice/conversation'

export function Onboarding() {
  const { t, tx } = useT()
  const [step, setStep] = useState(0)
  // The wrong language tapped: the arrow and the phone's Back key both go one step back.
  useEffect(() => {
    setBackGuard(step ? () => { setStep(step - 1); return true } : null)
    return () => setBackGuard(null)
  }, [step])
  const [name, setName] = useState('')
  const [age, setAge] = useState('')
  const [people, setPeople] = useState<{ name: string; phone: string; role: ContactRole }[]>([
    { name: '', phone: '', role: 'neighbour' },
    { name: '', phone: '', role: 'family' },
  ])
  const contactsCount = useStore(s => s.contacts.length)

  const pickLang = (l: Lang) => {
    setState(s => ({ ...s, profile: { ...s.profile, language: l } }))
    void say(l === 'te' ? 'నమస్కారం. నేను సారా. మీ ఆరోగ్యం కోసం నేను మీతో ఉంటాను.' : "Hello, I'm Sara. I'll be here for your health, every day.", false, l)
    setStep(1)
  }
  const finish = () => {
    const n = parseInt(age, 10)
    setState(s => ({ ...s, profile: { ...s.profile, name: name.trim(), age: n > 0 && n < 130 ? n : undefined, onboarded: true } }))
    // A number without a name is still somebody to call.
    people.filter(p => p.phone.replace(/\D/g, '').length >= 10)
      .forEach(p => upsertContact({ id: uid(), name: p.name.trim() || (p.role === 'neighbour' ? tx('Neighbour', 'పొరుగువారు') : tx('Family', 'కుటుంబం')), phone: p.phone.trim(), role: p.role, missedDoseAlerts: p.role === 'family', shareUpdates: false }))
    replace('home')
  }
  const demo = () => { loadDemo(); replace('home') }
  const valid = (p: { name: string; phone: string }) => !(p.name.trim() || p.phone.trim()) || p.phone.replace(/\D/g, '').length >= 10
  const NAME = tx('Name', 'పేరు'), PHONE = tx('Phone number', 'ఫోన్ నంబర్')

  return (
    <main className="onboard">
      <AnimatePresence mode="wait">
        <motion.div key={step} className="onboard-step" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.25 }}>
          {step > 0 && <button className="icon-btn" onClick={back} aria-label={t('back')}><Icon n="back" /></button>}
          {step === 0 && (
            <>
              <Logo size={132} />
              <h1 className="name">Sara</h1>
              <p style={{ fontSize: '1.2rem' }}>Healthcare that listens, remembers and cares.</p>
              <p className="muted" lang="te">వినే, గుర్తుంచుకునే, శ్రద్ధ చూపే ఆరోగ్య సహాయి.</p>
              <div className="col push">
                <button className="btn primary tall block" onClick={() => pickLang('en')}>English</button>
                <button className="btn primary tall block" lang="te" onClick={() => pickLang('te')}>తెలుగు</button>
              </div>
            </>
          )}
          {step === 1 && (
            <>
              <h1>{tx('What should I call you?', 'మిమ్మల్ని ఏమని పిలవాలి?')}</h1>
              <label className="field"><span>{tx('Your name', 'మీ పేరు')}</span><input autoFocus className="input tall" value={name} onChange={e => setName(e.target.value)} /></label>
              <label className="field"><span>{tx('Age (optional)', 'వయసు (ఐచ్ఛికం)')}</span><input className="input tall tnum" inputMode="numeric" value={age} onChange={e => setAge(e.target.value.replace(/\D/g, '').slice(0, 3))} /></label>
              <button className="btn primary tall block push" disabled={!name.trim()} onClick={() => setStep(2)}>{tx('Next', 'తర్వాత')}</button>
            </>
          )}
          {step === 2 && (
            <>
              <h1>{tx('Who should Sara call in an emergency?', 'అత్యవసరంలో సారా ఎవరికి కాల్ చేయాలి?')}</h1>
              <p className="muted">{tx('112 always comes first. Then your neighbour, then family.', '112 ఎప్పుడూ ముందు. తర్వాత పొరుగువారు, తర్వాత కుటుంబం.')}</p>
              {people.map((p, i) => {
                const who = p.role === 'neighbour' ? tx('Someone who lives near you', 'మీ దగ్గర్లో ఉండేవారు') : tx('Someone from your family', 'మీ కుటుంబంలో ఒకరు')
                return (
                  <section key={i} className="card col">
                    <h2>{who}</h2>
                    <input className="input" value={p.name} placeholder={NAME} aria-label={`${who}: ${NAME}`} onChange={e => setPeople(ps => ps.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                    <input className="input tnum" type="tel" inputMode="tel" value={p.phone} placeholder={PHONE} aria-label={`${who}: ${PHONE}`} onChange={e => setPeople(ps => ps.map((x, j) => (j === i ? { ...x, phone: e.target.value } : x)))} />
                    {!valid(p) && <p className="warn">{tx('Enter a number with 10 digits', '10 అంకెల నంబర్ ఇవ్వండి')}</p>}
                  </section>
                )
              })}
              <div className="col push" style={{ gap: 4 }}>
                <button className="btn primary tall block" disabled={!people.every(valid)} onClick={finish}>{tx('Start with Sara', 'సారాతో మొదలుపెట్టండి')}</button>
                <button className="btn ghost block" onClick={finish}>{tx('Skip for now', 'ఇప్పుడు వద్దు')}</button>
              </div>
            </>
          )}
        </motion.div>
      </AnimatePresence>
      {step < 2 && contactsCount === 0 && (
        <button className="btn ghost" onClick={demo}>{tx('See an example first', 'ముందు ఒక ఉదాహరణ చూడండి')}</button>
      )}
    </main>
  )
}
