import { motion } from 'motion/react'
import { useEffect, type ReactNode } from 'react'
import { useT } from '../core/i18n'
import { back, go } from '../core/nav'
import { useStore } from '../core/store'
import { hhmm, shortTime } from '../core/time'
import { cancelEmergency, finishEmergency, oldPlace, outcome, skipWait, useEmergency, type Step } from '../emergency/flow'
import { useResponder, watchResponder } from '../emergency/responder'
import * as native from '../native/bridge'
import { Icon } from '../ui/icons'

export function Emergency() {
  const { t, tx, lang } = useT()
  const em = useEmergency()
  const profile = useStore(s => s.profile)
  const meds = useStore(s => s.medicines.filter(m => m.active))
  const team = useResponder()

  useEffect(() => { if (em.active) watchResponder() }, [em.active, em.startedAt]) // the ambulance team pilot (Simulation only)

  useEffect(() => {
    native.setBarColors('#3A0F0E', '#14090A', true)
    return () => native.setBarColors(native.PAGE, native.PAGE, true)
  }, [])

  if (!em.active && em.phase !== 'done') {
    const told = !em.simulation && em.steps.some(s => s.text && s.text !== 'failed')
    return (
      <div className="emergency">
        <div className="em-inner center" style={{ justifyContent: 'center', alignItems: 'center' }}>
          <Icon n="shield" size={76} />
          <h1 className="em-title">{tx('Emergency stopped', 'అత్యవసరం ఆపేశాను')}</h1>
          <p>{told
            ? tx('Nobody more will be called or texted. A text cannot be taken back, so the people who got one were told that you pressed I’m OK.', 'ఇంకెవరికీ కాల్, మెసేజ్ వెళ్ళదు. పంపిన మెసేజ్ వెనక్కి రాదు, అందుకే అది అందినవాళ్ళకి మీరు "నేను బాగున్నాను" నొక్కారని చెప్పాను.')
            : tx('Nobody was called and no text was sent.', 'ఎవరికీ కాల్ చేయలేదు, మెసేజ్ పంపలేదు.')}</p>
          {team.ended === em.startedAt && <p>{tx('The ambulance team was told that you are OK.', 'మీరు బాగున్నారని అంబులెన్స్ టీమ్‌కి చెప్పాను.')}</p>}
          <p>{tx('If you need help, call 112. Sara is still here.', 'సహాయం కావాలంటే 112 కి కాల్ చేయండి. సారా ఇక్కడే ఉంది.')}</p>
        </div>
        <div className="em-foot"><button className="btn white tall block" onClick={() => (back() || go('home'))}>{t('close')}</button></div>
      </div>
    )
  }

  const end = em.phase === 'done' ? outcome(em.steps, em.simulation, lang) : null
  const step = em.steps[em.current]
  return (
    <div className="emergency">
      <div className="em-inner">
        {em.simulation && <p className="em-sim">{t('sim_badge')}</p>}

        {em.phase === 'countdown' ? (
          <div className="col center" style={{ alignItems: 'center', gap: 16, flex: 1, justifyContent: 'center' }}>
            <h1 className="em-title">{em.simulation ? tx('The steps start in', 'దశలు మొదలవడానికి మిగిలిన సెకన్లు') : tx('I will open the 112 call in', '112 కాల్ తెరవడానికి మిగిలిన సెకన్లు')}</h1>
            <motion.div key={em.countdown} className="em-count tnum" initial={{ scale: 1.25, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>{em.countdown}</motion.div>
            <p>{em.reason}</p>
            <ol className="em-order">
              <li><b>1</b>{tx('112, emergency services', '112, అత్యవసర సేవలు')}</li>
              <li><b>2</b>{tx('Your neighbour', 'మీ పొరుగువారు')}</li>
              <li><b>3</b>{tx('Your family', 'మీ కుటుంబం')}</li>
            </ol>
          </div>
        ) : (
          <>
            <div className="col" style={{ gap: 8 }}>
              <h1 className="em-title">{end ? end.title : em.simulation ? tx('Simulation: showing the steps', 'సిమ్యులేషన్: దశలు చూపిస్తున్నాను') : tx('Asking for help now', 'ఇప్పుడు సహాయం కోరుతున్నాను')}</h1>
              {end && <p>{end.text}</p>}
              <p>{em.reason}</p>
            </div>
            {em.simulation && team.for === em.startedAt && team.status !== 'off' && (
              <section className="em-card" aria-live="polite">
                <h2>{tx('Ambulance team (pilot)', 'అంబులెన్స్ టీమ్ (పైలట్)')}</h2>
                <p>{{
                  off: '',
                  sending: tx('Sending your request to the ambulance team.', 'మీ అభ్యర్థనను అంబులెన్స్ టీమ్‌కి పంపుతున్నాను.'),
                  waiting: tx('Request sent. Waiting for the team to accept.', 'అభ్యర్థన పంపాను. టీమ్ అంగీకరించాలి.'),
                  accepted: tx(`${team.by || 'The team'} accepted at ${shortTime(hhmm(new Date(team.at)), 'en')}.`, `${team.by || 'టీమ్'} ${shortTime(hhmm(new Date(team.at)), 'te')} కి అంగీకరించారు.`),
                  declined: tx(`${team.by || 'The team'} cannot come.`, `${team.by || 'టీమ్'} రాలేరు.`),
                  failed: tx('Could not reach the ambulance team. Check the internet.', 'అంబులెన్స్ టీమ్‌ని చేరలేకపోయాను. ఇంటర్నెట్ చూడండి.'),
                }[team.status]}</p>
              </section>
            )}
            <ol className="em-steps">
              {em.steps.map((s, i) => <StepRow key={s.id} step={s} n={i + 1} simulation={em.simulation} active={i === em.current} />)}
            </ol>
            {!em.simulation && step?.status === 'dialer' && (
              <button className="btn white tall block" onClick={skipWait}>{tx('I finished the 112 call, go on', '112 కాల్ అయిపోయింది, కొనసాగించు')}</button>
            )}
            <section className="em-card">
              <h2>{tx('For the people who help', 'సహాయం చేసేవారికి')}</h2>
              <p className="title">{[profile.name, profile.age, profile.bloodGroup].filter(Boolean).join(', ')}</p>
              {profile.conditions.length > 0 && <p>{tx('Conditions', 'వ్యాధులు')}: {profile.conditions.join(', ')}</p>}
              {profile.allergies.length > 0 && <p className="title">{tx('Allergies', 'అలర్జీలు')}: {profile.allergies.join(', ')}</p>}
              {meds.length > 0 && <p>{tx('Medicines', 'మందులు')}: {meds.map(m => `${m.name} ${m.strength ?? ''}`.trim()).join(', ')}</p>}
              {profile.address && <p>{profile.address}</p>}
              {em.location && <p className="tnum">GPS {em.location.lat.toFixed(5)}, {em.location.lon.toFixed(5)} (±{Math.round(em.location.accuracy)} m){oldPlace(em) && tx(`, from ${shortTime(hhmm(new Date(em.location.at)), 'en')}, may be old`, `, ${shortTime(hhmm(new Date(em.location.at)), 'te')} నాటిది, పాతది కావచ్చు`)}</p>}
            </section>
            <details className="em-log">
              <summary>{tx('What happened', 'ఏమి జరిగింది')}</summary>
              {em.log.map((l, i) => <p key={i} className="tnum">{shortTime(hhmm(new Date(l.at)), lang)}: {l.text}</p>)}
            </details>
          </>
        )}
      </div>

      <div className="em-foot">
        {em.phase === 'done' ? (
          <button className="btn white tall block" onClick={() => { finishEmergency(); go('home') }}><Icon n="check" size={26} />{tx("I'm safe now", 'నేను ఇప్పుడు బాగున్నాను')}</button>
        ) : (
          <button className="btn tall block em-cancel" onClick={() => { cancelEmergency() }}><Icon n="x" size={26} />{tx("I'm OK, stop", 'నేను బాగున్నాను, ఆపు')}</button>
        )}
      </div>
    </div>
  )
}

function StepRow({ step, n, simulation, active }: { step: Step; n: number; simulation: boolean; active: boolean }) {
  const { tx } = useT()
  const ems = step.kind === 'ems'
  const title = ems ? tx('112, emergency services', '112, అత్యవసర సేవలు') : step.contact!.name
  const who = ems ? '' : step.contact!.relation || (step.contact!.role === 'neighbour' ? tx('Neighbour', 'పొరుగువారు') : tx('Family', 'కుటుంబం'))
  const wait = <span className="talk-spin" style={{ display: 'block', width: 24, height: 24 }} />
  const status: Record<Step['status'], [string, ReactNode]> = {
    waiting: [tx('Waiting', 'వేచి ఉంది'), null],
    calling: [simulation ? tx('Simulated call', 'సిమ్యులేషన్ కాల్') : ems ? tx('Opening the 112 call', '112 కాల్ తెరుస్తున్నాను') : tx('Calling', 'కాల్ చేస్తున్నాను'), wait],
    answered: [simulation ? tx('Simulation: answered', 'సిమ్యులేషన్: ఎత్తారు') : ems ? tx('The call was answered', 'ఫోన్ ఎత్తారు') : tx('The call connected', 'కాల్ కలిసింది'), <Icon n="answered" />],
    missed: [simulation ? tx('Simulation: no answer', 'సిమ్యులేషన్: ఎత్తలేదు') : tx('No answer', 'ఎత్తలేదు'), <Icon n="missed" />],
    dialer: [tx('The phone shows 112. Press Call', 'ఫోన్‌లో 112 కనిపిస్తోంది. కాల్ నొక్కండి'), <Icon n="phone" />],
    failed: [ems ? tx('Could not open the 112 call', '112 కాల్ తెరవలేకపోయాను') : tx('Could not reach', 'చేరలేకపోయాను'), <Icon n="x" />],
    skipped: [tx('Skipped', 'వదిలేశాను'), null],
  }
  const text = step.text && {
    sending: simulation ? tx('Simulated text', 'సిమ్యులేషన్ మెసేజ్') : tx('Sending a text', 'మెసేజ్ పంపుతున్నాను'),
    sent: simulation ? tx('Simulation: text, nothing really sent', 'సిమ్యులేషన్: మెసేజ్, నిజంగా ఏదీ పంపలేదు') : tx('Text sent', 'మెసేజ్ పంపాను'),
    delivered: tx('Text reached the phone', 'మెసేజ్ ఫోన్‌కి చేరింది'),
    failed: tx('The text could not be sent', 'మెసేజ్ వెళ్ళలేదు'),
  }[step.text]
  const [label, icon] = status[step.status]
  return (
    <li className={`em-step${active ? ' active' : ''}`}>
      <b>{n}</b>
      <div className="grow">
        <div className="title">{[title, who].filter(Boolean).join(', ')}</div>
        <div>{label}</div>
        {text && <div>{text}</div>}
        {step.note && <div>{step.note}</div>}
      </div>
      {icon}
    </li>
  )
}
