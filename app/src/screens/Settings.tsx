import { useEffect, useState, type ReactNode } from 'react'
import { useT } from '../core/i18n'
import { replace } from '../core/nav'
import { isExampleNumber } from '../core/missed'
import { emergencyContacts, loadDemo, resetAll, setState, useStore } from '../core/store'
import type { Settings as SettingsT } from '../core/types'
import * as native from '../native/bridge'
import { Icon, type IconName } from '../ui/icons'
import { Page, Sheet, Switch, toast, TopBar } from '../ui/kit'
import { say, stop } from '../voice/conversation'
import { MissedLink } from './Missed'
import { newCode, RESPONDER_PAGE, showCode } from '../emergency/responder'

export function Settings() {
  const { t, tx, lang } = useT()
  const st = useStore(s => s.settings)
  const examples = useStore(s => emergencyContacts(s).filter(c => isExampleNumber(c.phone)).map(c => c.name).join(', ')) // a string: the same value never re-renders
  const set = (p: Partial<SettingsT>) => setState(s => ({ ...s, settings: { ...s.settings, ...p } }))
  const [confirm, setConfirm] = useState<null | 'real' | 'reset' | 'demo' | 'memoryOff'>(null)
  const [perms, setPerms] = useState(native.permissions())
  const voices = native.ttsLanguages()

  useEffect(() => native.onNative(e => { if (e.type === 'permissions') setPerms(native.permissions()) }), [])

  const permLabel: Record<string, string> = {
    mic: tx('Microphone', 'మైక్'), notifications: tx('Notifications', 'నోటిఫికేషన్లు'), calls: tx('Phone calls', 'ఫోన్ కాల్స్'), sms: tx('Text messages', 'మెసేజ్‌లు'),
    location: tx('Location', 'లొకేషన్'), callLog: tx('Call status', 'కాల్ స్థితి'), camera: tx('Camera', 'కెమెరా'), exactAlarm: tx('Exact reminders', 'సరైన సమయ రిమైండర్లు'), battery: tx('Run in background', 'బ్యాక్‌గ్రౌండ్‌లో పని'),
  }

  return (
    <Page>
      <TopBar title={t('settings')} />

      <h2 className="over">{tx('Language and voice', 'భాష, గొంతు')}</h2>
      <section className="card group">
        <Row icon="globe" title={tx('Language', 'భాష')}>
          <div className="seg">
            <button className={lang === 'en' ? 'on' : ''} aria-pressed={lang === 'en'} onClick={() => setState(s => ({ ...s, profile: { ...s.profile, language: 'en' } }))}>English</button>
            <button className={lang === 'te' ? 'on' : ''} aria-pressed={lang === 'te'} lang="te" onClick={() => setState(s => ({ ...s, profile: { ...s.profile, language: 'te' } }))}>తెలుగు</button>
          </div>
          {lang === 'te' && !voices.te && <p className="warn">ఈ ఫోన్‌లో తెలుగు వాయిస్ లేదు. Google Text-to-Speech లో తెలుగు వాయిస్ డౌన్‌లోడ్ చేయండి.</p>}
        </Row>
        <Row icon="letters" title={tx('Text size', 'అక్షరాల పరిమాణం')}>
          <div className="seg">
            {([1, 1.15, 1.3] as const).map((v, i) => <button key={v} className={st.textScale === v ? 'on' : ''} aria-pressed={st.textScale === v} onClick={() => set({ textScale: v })}>{[tx('Normal', 'సాధారణం'), tx('Large', 'పెద్ద'), tx('Largest', 'ఇంకా పెద్ద')][i]}</button>)}
          </div>
        </Row>
        <Row icon="sound" title={tx('How fast Sara speaks', 'సారా మాట వేగం')}>
          <div className="seg">
            {([[0.8, tx('Slow', 'నెమ్మది')], [0.95, tx('Normal', 'సాధారణం')], [1.1, tx('Fast', 'వేగం')]] as const).map(([v, l]) => (
              <button key={v} className={st.speechRate === v ? 'on' : ''} aria-pressed={st.speechRate === v} onClick={() => { set({ speechRate: v }); void say(tx('This is how I sound.', 'నేను ఇలా మాట్లాడతాను.')) }}>{l}</button>
            ))}
          </div>
        </Row>
        <Toggle icon="mic" title={tx('Hands-free: “Hey Sara”', 'చేతులు వాడకుండా: “హే సారా”')}
          sub={tx('While Sara is open she listens for her name. She keeps nothing she hears before it. In a talk she always listens again after she answers, until you say “bye”.',
            'సారా తెరిచి ఉన్నప్పుడు తన పేరు కోసం వింటుంది. తన పేరు వినే ముందు విన్నది ఏదీ దాచుకోదు. మాట్లాడేటప్పుడు జవాబు చెప్పాక ఎప్పుడూ మళ్ళీ వింటుంది, మీరు “బై” అనే వరకు.')}
          on={st.handsFree} set={v => { set({ handsFree: v }); stop() }} />
        {native.isNative && st.handsFree && <Toggle icon="mic" title={tx('Also when Sara is closed', 'సారా మూసి ఉన్నా కూడా')}
          sub={tx('Say “Hey Sara” from any app or with the screen off. While she listens, a notification stays and Android shows the microphone dot. She keeps nothing she hears. Uses more battery. Android asks you once to let Sara open over other apps.',
            'ఏ యాప్‌లో ఉన్నా, స్క్రీన్ ఆఫ్‌లో ఉన్నా “హే సారా” అనండి. ఆమె వింటున్నంత సేపు ఒక నోటిఫికేషన్ ఉంటుంది, ఆండ్రాయిడ్ మైక్ గుర్తు చూపిస్తుంది. విన్నది ఏదీ దాచుకోదు. బ్యాటరీ ఎక్కువ ఖర్చవుతుంది. ఇతర యాప్‌ల మీద సారా తెరుచుకోవడానికి ఆండ్రాయిడ్ ఒకసారి అనుమతి అడుగుతుంది.')}
          on={!!st.wakeClosed} set={v => { set({ wakeClosed: v }); if (v) native.wakeWhenClosed(true, true) }} />}
      </section>

      <h2 className="over">{tx('Safety', 'భద్రత')}</h2>
      <section className={`card group${st.emergencyMode === 'real' ? ' at-red' : ''}`}>
        <Row icon="shield" title={tx('Emergency calls and texts', 'అత్యవసర కాల్స్, మెసేజ్‌లు')}>
          <p className="muted">{st.emergencyMode === 'real'
            ? tx('Real: Sara opens 112 and really calls and texts your people.', 'నిజం: సారా 112 తెరిచి, మీవాళ్ళకు నిజంగా కాల్, మెసేజ్ చేస్తుంది.')
            : tx('Simulation: in an emergency Sara shows every step but calls and texts no one.', 'సిమ్యులేషన్: అత్యవసరంలో సారా అన్ని దశలు చూపిస్తుంది కానీ ఎవరికీ కాల్, మెసేజ్ చేయదు.')}</p>
          <div className="seg">
            <button className={st.emergencyMode === 'simulation' ? 'on' : ''} aria-pressed={st.emergencyMode === 'simulation'} onClick={() => set({ emergencyMode: 'simulation' })}>{tx('Simulation', 'సిమ్యులేషన్')}</button>
            <button className={st.emergencyMode === 'real' ? 'on danger' : ''} aria-pressed={st.emergencyMode === 'real'} onClick={() => st.emergencyMode !== 'real' && setConfirm('real')}>{tx('Real', 'నిజం')}</button>
          </div>
        </Row>
        <MissedRow />
        <TeamRow />
        <Toggle icon="moon" title={tx('Night Guide at night', 'రాత్రి నైట్ గైడ్')} sub={tx('Opens a calm page between 10 in the evening and 6 in the morning.', 'రాత్రి 10 నుండి ఉదయం 6 వరకు ప్రశాంతమైన పేజీ తెరుస్తుంది.')} on={st.nightGuideAuto} set={v => set({ nightGuideAuto: v })} />
      </section>

      <h2 className="over">{tx('AI and memory', 'AI, మెమరీ')}</h2>
      <section className="card group">
        <Toggle icon="net" title={tx('Use AI when online', 'ఆన్‌లైన్‌లో AI వాడు')} sub={tx('Your question or photo, with your health details, then goes to Claude by Anthropic. Without it Sara still handles medicines, reminders and emergencies.', 'అప్పుడు మీ ప్రశ్న లేదా ఫోటో, మీ ఆరోగ్య వివరాలతో పాటు, Anthropic వారి Claude కి వెళ్తుంది. ఇది లేకపోయినా మందులు, రిమైండర్లు, అత్యవసరం పనిచేస్తాయి.')} on={st.aiEnabled} set={v => set({ aiEnabled: v })} />
        <KeyField icon="key" title={tx('Claude API key', 'Claude API కీ')} hint="sk-ant-…" get={native.getAiKey} save={native.setAiKey}
          sub={tx('Kept only on this phone. Never shown again, never sent anywhere except Anthropic’s Claude.', 'ఈ ఫోన్‌లో మాత్రమే ఉంటుంది. మళ్ళీ చూపించదు, Anthropic వారి Claude కి తప్ప ఎక్కడికీ పంపదు.')} />
        <KeyField icon="pin" title={tx('Google Maps key (optional)', 'Google Maps కీ (అవసరమైతే)')} hint="AIza…" get={native.getMapsKey} save={native.setMapsKey}
          sub={tx('With it Sara tells you the star ratings of hospitals and medical stores near you. Without it she finds the nearest ones, and Google Maps shows the stars. Free from developers.google.com/maps/\u200bdemo-key. Kept only on this phone, sent only to Google.',
            'ఇది ఉంటే దగ్గర్లోని హాస్పిటల్స్, మెడికల్ షాపుల స్టార్ రేటింగ్ సారా చెబుతుంది. లేకపోతే దగ్గరివి చెబుతుంది, స్టార్లు గూగుల్ మ్యాప్స్ చూపిస్తుంది. ఉచితం: developers.google.com/maps/\u200bdemo-key. ఈ ఫోన్‌లో మాత్రమే ఉంటుంది, Google కి మాత్రమే పంపుతుంది.')} />
        <Toggle icon="keep" title={tx('Let Sara remember', 'సారా గుర్తుంచుకోవచ్చు')} sub={tx('Conversations and things you tell her. You can delete them any time.', 'సంభాషణలు, మీరు చెప్పినవి. ఎప్పుడైనా తొలగించవచ్చు.')} on={st.memoryConsent} set={v => (v ? set({ memoryConsent: true }) : setConfirm('memoryOff'))} />
      </section>

      <h2 className="over">{tx('Every day', 'ప్రతిరోజూ')}</h2>
      <section className="card group">
        <div className="set-row">
          <span className="ico"><Icon n="water" size={24} /></span>
          <div className="grow"><h3>{tx('Water each day', 'రోజూ నీళ్లు')}</h3><p className="muted">{st.waterGoal} {t('glasses')}</p></div>
          <div className="row" style={{ gap: 8, alignSelf: 'center' }}>
            <button className="icon-btn" onClick={() => set({ waterGoal: Math.max(1, st.waterGoal - 1) })} aria-label={tx('One glass less', 'ఒక గ్లాసు తక్కువ')}><Icon n="minus" /></button>
            <button className="icon-btn" onClick={() => set({ waterGoal: Math.min(16, st.waterGoal + 1) })} aria-label={tx('One glass more', 'ఒక గ్లాసు ఎక్కువ')}><Icon n="plus" /></button>
          </div>
        </div>
      </section>

      {perms && (
        <>
          <h2 className="over">{tx('What the phone allows', 'ఫోన్ అనుమతులు')}</h2>
          <section className="card list">
            {(Object.keys(perms) as (keyof typeof perms)[]).map(k => (
              <div key={k} className="list-row fit">
                <span className="grow">{permLabel[k] ?? k}</span>
                {perms[k] ? <span className="state ok"><Icon n="check" size={22} />{tx('Allowed', 'అనుమతి ఉంది')}</span> : (
                  <button className="btn secondary small" aria-label={`${tx('Allow', 'అనుమతించు')}: ${permLabel[k] ?? k}`} onClick={() => (k === 'exactAlarm' ? native.openSettings('exact_alarm') : k === 'battery' ? native.openSettings('battery') : native.requestPermissions([k]))}>{tx('Allow', 'అనుమతించు')}</button>
                )}
              </div>
            ))}
          </section>
        </>
      )}

      <h2 className="over">{tx('Your data', 'మీ డేటా')}</h2>
      <section className="card col leaves" style={{ gap: 14 }}>
        <p>{tx('Your medicines, people, reports and history are saved only on this phone. Sara has no account and no server of her own.', 'మీ మందులు, మీవాళ్ళ వివరాలు, రిపోర్టులు, చరిత్ర ఈ ఫోన్‌లోనే సేవ్ అవుతాయి. సారాకు అకౌంట్ లేదు, సొంత సర్వర్ లేదు.')}</p>
        <h3>{tx('What leaves the phone', 'ఫోన్ బయటకు వెళ్ళేవి')}</h3>
        <ul>
          <li><b>{tx('AI answers', 'AI జవాబులు')}</b> {tx('Only while “Use AI when online” is on: your question or photo goes to Claude, made by Anthropic. Your name, age, illnesses, medicines, visits, check-ins, the names of your people and what Sara remembers go with it, so the answer fits you. Saved phone numbers and your saved address do not.',
            '“ఆన్‌లైన్‌లో AI వాడు” ఆన్‌లో ఉన్నప్పుడు మాత్రమే: మీ ప్రశ్న లేదా ఫోటో Anthropic వారి Claude కి వెళ్తుంది. జవాబు మీకు సరిపోయేలా మీ పేరు, వయసు, వ్యాధులు, మందులు, అపాయింట్‌మెంట్లు, చెక్-ఇన్‌లు, మీవాళ్ళ పేర్లు, సారా గుర్తుంచుకున్నవి కూడా వెళ్తాయి. సేవ్ చేసిన ఫోన్ నంబర్లు, చిరునామా వెళ్ళవు.')}</li>
          <li><b>{tx('Your voice', 'మీ గొంతు')}</b> {tx('The phone’s own speech service (usually Google) turns it into text, and may use the internet for it. This also runs while Sara waits for “Hey Sara”.',
            'ఫోన్‌లోని స్పీచ్ సర్వీస్ (సాధారణంగా Google) దాన్ని అక్షరాలుగా మారుస్తుంది, దానికి ఇంటర్నెట్ వాడవచ్చు. సారా “హే సారా” కోసం వింటున్నప్పుడు కూడా ఇది జరుగుతుంది.')}</li>
          <li><b>{tx('Your location', 'మీ లొకేషన్')}</b> {tx('Only when you ask where you are or what is near you: it goes to a map service (Google or OpenStreetMap’s Photon).',
            'మీరు ఎక్కడ ఉన్నారో, దగ్గర్లో ఏమున్నాయో అడిగినప్పుడు మాత్రమే: మ్యాప్ సర్వీస్‌కి (Google లేదా OpenStreetMap వారి Photon) వెళ్తుంది.')}</li>
          <li><b>{tx('Your people', 'మీవాళ్ళు')}</b> {tx('In an emergency, only when “Emergency calls and texts” is set to Real: a text with your location. When you do not confirm a medicine, only if you switched that on in Family: one text to one person, with your name and the medicine.',
            'అత్యవసరంలో, “అత్యవసర కాల్స్, మెసేజ్‌లు” “నిజం”లో ఉంటేనే: మీ లొకేషన్‌తో మెసేజ్. మందు వేసుకున్నట్టు మీరు చెప్పనప్పుడు, కుటుంబం పేజీలో మీరు ఆన్ చేసి ఉంటేనే: మీ పేరు, మందు పేరుతో ఒకరికి ఒక మెసేజ్.')}</li>
        </ul>
        <button className="btn secondary block" onClick={() => setConfirm('demo')}>{tx('Load the example family', 'ఉదాహరణ కుటుంబం లోడ్ చేయి')}</button>
        <button className="btn ghost bad block" onClick={() => setConfirm('reset')}>{tx('Delete all my data', 'నా డేటా అంతా తొలగించు')}</button>
      </section>

      <p className="muted">{tx('Sara is not a doctor. In an emergency, call 112. This is version 0.1.', 'సారా డాక్టర్ కాదు. అత్యవసరంలో 112 కి కాల్ చేయండి. ఇది వెర్షన్ 0.1.')}</p>

      <Sheet open={confirm !== null} onClose={() => setConfirm(null)} title={
        confirm === 'real' ? tx('Switch to real calls?', 'నిజమైన కాల్స్‌కి మార్చాలా?') : confirm === 'reset' ? tx('Delete everything?', 'అంతా తొలగించాలా?') : confirm === 'demo' ? tx('Load the example family?', 'ఉదాహరణ కుటుంబం లోడ్ చేయాలా?') : tx('Turn memory off?', 'మెమరీ ఆఫ్ చేయాలా?')}>
        <div className="col" style={{ gap: 14 }}>
          {confirm === 'real' && <>
            <p>{tx('In an emergency Sara will open the 112 dialer for you, then really call your neighbour and family, and text each of them your location.', 'అత్యవసరంలో సారా 112 డయలర్ తెరుస్తుంది, తర్వాత మీ పొరుగువారికి, కుటుంబానికి నిజంగా కాల్ చేసి, ప్రతి ఒక్కరికీ మీ లొకేషన్‌తో మెసేజ్ పంపుతుంది.')}</p>
            <p className="warn">{tx('Check every phone number in Family first. Android only lets you press Call for 112.', 'ముందు కుటుంబం పేజీలో నంబర్లు సరిచూడండి. 112 కి కాల్ బటన్ మీరే నొక్కాలి.')}</p>
            {examples.length > 0 && <p className="warn">{tx(`Example numbers, not real people: ${examples}. Sara will not call or text them until you change them in Family.`, `ఉదాహరణ నంబర్లు, నిజమైన వ్యక్తులు కాదు: ${examples}. కుటుంబం పేజీలో మార్చేవరకు సారా వాళ్ళకి కాల్ చేయదు, మెసేజ్ పంపదు.`)}</p>}
            <button className="btn danger tall block" onClick={() => { set({ emergencyMode: 'real' }); native.requestPermissions(['calls', 'sms', 'location', 'callLog']); setConfirm(null) }}>{tx('Yes, use real calls', 'అవును, నిజమైన కాల్స్')}</button>
          </>}
          {confirm === 'reset' && <>
            <p>{tx('Your medicines, plans, contacts, reports and history will be deleted from this phone. This cannot be undone.', 'మీ మందులు, ప్లాన్లు, కాంటాక్టులు, రిపోర్టులు అన్నీ తొలగిపోతాయి. తిరిగి రావు.')}</p>
            <button className="btn danger tall block" onClick={() => { resetAll(); setConfirm(null); replace('onboarding') }}>{tx('Delete everything', 'అంతా తొలగించు')}</button>
          </>}
          {confirm === 'demo' && <>
            <p>{tx('This replaces your data with a made-up family (Lakshmi, 68, Tirupati) to try Sara. Emergency stays in simulation.', 'ఇది మీ డేటాను ఒక కల్పిత కుటుంబంతో మారుస్తుంది. అత్యవసరం సిమ్యులేషన్‌లోనే ఉంటుంది.')}</p>
            <button className="btn primary tall block" onClick={() => { loadDemo(); setConfirm(null); replace('home') }}>{tx('Load the example family', 'ఉదాహరణ కుటుంబం లోడ్ చేయి')}</button>
          </>}
          {confirm === 'memoryOff' && <>
            <p>{tx('Sara will forget your conversations and what she remembered about you.', 'సారా మీ సంభాషణలు, గుర్తుంచుకున్నవి మర్చిపోతుంది.')}</p>
            <button className="btn primary tall block" onClick={() => { setState(s => ({ ...s, memory: [], chat: [], settings: { ...s.settings, memoryConsent: false } })); setConfirm(null); toast(tx('Memory is off', 'మెమరీ ఆఫ్')) }}>{tx('Turn off and forget', 'ఆఫ్ చేసి మర్చిపో')}</button>
          </>}
          <button className="btn ghost block" onClick={() => setConfirm(null)}>{t('cancel')}</button>
        </div>
      </Sheet>
    </Page>
  )
}

/** One row of a group: a small coloured drawing, its name, and what can be chosen below it. */
function Row({ icon, title, children }: { icon: IconName; title: string; children: ReactNode }) {
  return (
    <div className="set-row">
      <span className="ico"><Icon n={icon} size={24} /></span>
      <div className="grow"><h3>{title}</h3></div>
      <div className="set-more">{children}</div>
    </div>
  )
}

function Toggle({ icon, title, sub, on, set }: { icon: IconName; title: string; sub: string; on: boolean; set: (v: boolean) => void }) {
  return (
    <div className="set-row">
      <span className="ico"><Icon n={icon} size={24} /></span>
      <div className="grow"><h3>{title}</h3><p className="muted">{sub}</p></div>
      <Switch on={on} onChange={set} label={title} />
    </div>
  )
}

/** Sara Responder, pilot (12 Dec 2026): pairs an ambulance team's screen. Works in Simulation only (emergency/responder.ts). */
function TeamRow() {
  const { tx } = useT()
  const code = useStore(s => s.settings.responderCode)
  const put = (c?: string) => setState(s => ({ ...s, settings: { ...s.settings, responderCode: c } }))
  return (
    <div className="set-row">
      <span className="ico"><Icon n="send" size={24} /></span>
      <div className="grow">
        <h3>{tx('Ambulance team (pilot)', 'అంబులెన్స్ టీమ్ (పైలట్)')}</h3>
        <p className="muted">{tx(`In Simulation, an emergency also goes to the team’s screen, and Sara tells you only after they accept. Open ${RESPONDER_PAGE} on that screen and type this code. The details travel locked through the free service ntfy.sh; only that screen can open them.`,
          `సిమ్యులేషన్‌లో, అత్యవసరం టీమ్ స్క్రీన్‌కి కూడా వెళ్తుంది; వాళ్ళు అంగీకరించాకే సారా మీకు చెబుతుంది. ఆ స్క్రీన్‌లో ${RESPONDER_PAGE} తెరిచి ఈ కోడ్ టైప్ చేయండి. వివరాలు ఉచిత సేవ ntfy.sh ద్వారా లాక్ చేసి వెళ్తాయి; ఆ స్క్రీన్ మాత్రమే తెరవగలదు.`)}</p>
        {code && <p className="title tnum" style={{ fontSize: '1.6rem', letterSpacing: '.12em' }}>{showCode(code)}</p>}
        <div className="row">
          <button className="btn secondary small" onClick={() => put(newCode())}>{code ? tx('New code', 'కొత్త కోడ్') : tx('Make a code', 'కోడ్ తయారు చేయి')}</button>
          {code && <button className="btn ghost bad small" onClick={() => put(undefined)}>{tx('Remove', 'తీసేయి')}</button>}
        </div>
      </div>
    </div>
  )
}

/** The missed-medicine text, as a row of the Safety group (only when it concerns the person: MissedLink says so). */
function MissedRow() {
  const link = MissedLink()
  return link && <div className="set-row"><span className="ico"><Icon n="text" size={24} /></span><div className="grow">{link}</div></div>
}

/** A key the person pastes in. It is never shown again after saving. */
function KeyField({ icon, title, sub, hint, get, save }: { icon: IconName; title: string; sub: string; hint: string; get(): string | null; save(key: string): boolean }) {
  const { t, tx } = useT()
  const [has, setHas] = useState(!!get())
  const [key, setKey] = useState('')
  const put = () => {
    const k = key.trim()
    if (k.length < 20) { toast(tx('That key looks too short.', 'ఆ కీ చాలా చిన్నగా ఉంది.')); return }
    if (save(k)) { setHas(true); setKey(''); toast(tx('Key saved on this phone only', 'కీ ఈ ఫోన్‌లో మాత్రమే సేవ్ అయింది')) }
    else toast(tx('Could not save the key', 'కీ సేవ్ కాలేదు'))
  }
  return (
    <div className="set-row">
      <span className="ico"><Icon n={icon} size={24} /></span>
      <div className="grow">
        <h3>{title}</h3>
        {has && <span className="state ok"><Icon n="check" size={22} />{tx('Saved', 'సేవ్ అయింది')}</span>}
        <div className="row">
          <input className="input grow" type="password" autoComplete="off" aria-label={title} value={key} onChange={e => setKey(e.target.value)} placeholder={has ? tx('A new key', 'కొత్త కీ') : hint} />
          <button className="btn secondary small" disabled={!key.trim()} onClick={put}>{t('save')}</button>
        </div>
        <p className="muted">{sub}</p>
        {has && <button className="btn ghost bad small" style={{ alignSelf: 'flex-start', marginLeft: -18 }} onClick={() => { save(''); setHas(false) }}>{tx('Remove key', 'కీ తీసేయి')}</button>}
      </div>
    </div>
  )
}
