import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { useT } from '../core/i18n'
import { go } from '../core/nav'
import { emergencyContacts, getState, useStore } from '../core/store'
import { getEmergency, startEmergency } from '../emergency/flow'
import * as native from '../native/bridge'
import { Answer } from '../ui/Answer'
import { Icon } from '../ui/icons'
import { Sheet, TopBar } from '../ui/kit'
import { Light } from '../voice/Light'
import { level, say, stop, toggle, useConversation } from '../voice/conversation'
import { callContact, ModeSign } from './parts'

const CHECK_EVERY = 5 * 60 // seconds between "are you okay?" checks
const ANSWER_WITHIN = 60 // seconds to answer before Sara starts the emergency steps

export function NightGuide() {
  const { t, tx } = useT()
  const conv = useConversation()
  const name = useStore(s => s.profile.name)
  const people = useStore(s => emergencyContacts(s))
  const simulation = useStore(s => s.settings.emergencyMode !== 'real')
  const [callSheet, setCallSheet] = useState(false)
  const [breathing, setBreathing] = useState(false)
  const [stay, setStay] = useState(false)
  const [nextCheck, setNextCheck] = useState(CHECK_EVERY)
  const [asking, setAsking] = useState<number | null>(null) // seconds left to answer

  useEffect(() => {
    native.keepScreenOn(true)
    void say(tx(
      `I'm here${name ? ', ' + name : ''}. Tell me what you feel, or tap “I need help now” and I will start the emergency steps.`,
      `నేను ఇక్కడే ఉన్నాను${name ? ', ' + name : ''}. మీకు ఎలా ఉందో చెప్పండి, లేదా “ఇప్పుడే సహాయం కావాలి” నొక్కండి, నేను అత్యవసర సహాయ చర్యలు మొదలుపెడతాను.`,
    ), true)
    return () => {
      // Leaving for the emergency screen: keep the screen on and let Sara keep talking.
      if (!getEmergency().active) { native.keepScreenOn(false); stop() }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // "Stay with me": Sara checks in every few minutes; no answer → she starts the emergency flow (which still has a 5 s cancel).
  const askLeft = useRef<number | null>(null)
  const untilCheck = useRef(CHECK_EVERY)
  useEffect(() => {
    if (!stay) return
    const L = (en: string, te: string) => (getState().profile.language === 'te' ? te : en)
    const i = window.setInterval(() => {
      if (askLeft.current !== null) {
        askLeft.current -= 1
        if (askLeft.current <= 0) {
          askLeft.current = null
          setAsking(null)
          startEmergency(L('No answer during Night Guide check', 'నైట్ గైడ్ చెక్‌కి జవాబు లేదు'))
          go('emergency')
        } else setAsking(askLeft.current)
        return
      }
      untilCheck.current -= 1
      if (untilCheck.current <= 0) {
        untilCheck.current = CHECK_EVERY
        askLeft.current = ANSWER_WITHIN
        setAsking(ANSWER_WITHIN)
        native.vibrate(300)
        void say(L("Are you okay? Tap 'I'm okay' so I know.", 'మీరు బాగున్నారా? "బాగున్నాను" నొక్కండి.'))
      }
      setNextCheck(untilCheck.current)
    }, 1000)
    return () => window.clearInterval(i)
  }, [stay])

  const helpNow = () => { startEmergency(tx('Asked for help from Night Guide', 'నైట్ గైడ్ నుండి సహాయం కోరారు'), true); go('emergency') }
  const okay = () => { askLeft.current = null; untilCheck.current = CHECK_EVERY; setAsking(null); setNextCheck(CHECK_EVERY); void say(tx('Good. I am still here.', 'మంచిది. నేను ఇక్కడే ఉన్నాను.')) }
  // Ending the exercise: Sara says so, which also replaces her last breathing word on the screen.
  const breathe = (on: boolean) => { setBreathing(on); if (!on) void say(tx('Well done. I am here with you.', 'బాగా చేశారు. నేను మీతోనే ఉన్నాను.')) }
  const mmss = (n: number) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`

  const long = !conv.partial && conv.reply.length > 130

  return (
    <div className="night">
      <Light mode={conv.mode} level={level} />
      <TopBar title={t('night_guide')} />

      <div className="night-body">
        <AnimatePresence mode="wait">
          {breathing ? (
            <motion.div key="breath" className="col" style={{ alignItems: 'center', gap: 22 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <Breath />
              <button className="btn ghost" onClick={() => breathe(false)}>{t('done')}</button>
            </motion.div>
          ) : (
            <motion.div key="talk" className={`col night-talk${long ? ' long' : ''}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <div className="talk-state"><ModeSign mode={conv.mode} />{conv.mode === 'listening' ? t('listening') : conv.mode === 'thinking' ? t('thinking') : conv.mode === 'speaking' ? t('speaking') : t('tap_to_talk')}</div>
              <div className="night-words" aria-live="polite">
                {stay && !long && <p className="night-note">{tx('Sara will ask if you are okay every 5 minutes. If you don\'t answer within a minute, she starts the emergency steps.', 'ప్రతి 5 నిమిషాలకు సారా అడుగుతుంది. ఒక నిమిషంలో జవాబు లేకపోతే అత్యవసర సహాయ చర్యలు మొదలుపెడుతుంది.')}</p>}
                {long ? <Answer text={conv.reply} /> : <p className="night-reply">{conv.partial || conv.reply}</p>}
              </div>
              <button className={`talk-mic${conv.mode === 'listening' ? ' on' : ''}`} onClick={toggle} >{conv.mode === 'listening' ? <><Icon n="stop" size={36} />{t('stop')}</> : <><Icon n="mic" size={36} />{t('talk')}</>}</button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="night-foot">
        {asking !== null ? (
          <div className="card night-ask" role="alert">
            <h2>{tx('Are you okay?', 'మీరు బాగున్నారా?')}</h2>
            <p className="tnum">{tx(`If you do not answer in ${asking} seconds, Sara starts the emergency steps.`, `${asking} సెకన్లలో జవాబు లేకపోతే సారా అత్యవసర సహాయ చర్యలు మొదలుపెడుతుంది.`)}</p>
            <button className="btn primary tall block" onClick={okay}>{tx("I'm okay", 'బాగున్నాను')}</button>
          </div>
        ) : (
          <>
            {simulation && !long && <p className="night-note">{t('sim_badge')}</p>}
            <button className="btn danger tall block" onClick={helpNow}><Icon n="sos" size={30} />{tx('I need help now', 'ఇప్పుడే సహాయం కావాలి')}</button>
            <div className="night-grid">
              <button className="night-tile" onClick={() => setCallSheet(true)}><Icon n="phone" />{tx('Call family', 'కుటుంబానికి కాల్')}</button>
              <button className={`night-tile${breathing ? ' on' : ''}`} aria-pressed={breathing} onClick={() => breathe(!breathing)}><Icon n="breath" />{tx('Breathe with me', 'నాతో శ్వాస తీసుకోండి')}</button>
              <button className={`night-tile${stay ? ' on' : ''}`} aria-pressed={stay} onClick={() => { setStay(v => !v); askLeft.current = null; untilCheck.current = CHECK_EVERY; setNextCheck(CHECK_EVERY); setAsking(null) }}>
                <Icon n={stay ? 'clock' : 'heart'} />
                {stay ? <span className="tnum">{tx(`Next check ${mmss(nextCheck)}`, `తర్వాతి చెక్ ${mmss(nextCheck)}`)}</span> : tx('Stay with me', 'నాతో ఉండు')}
              </button>
            </div>
          </>
        )}
      </div>

      <Sheet open={callSheet} onClose={() => setCallSheet(false)} title={tx('Who should I call?', 'ఎవరికి కాల్ చేయాలి?')}>
        <div className="list">
          {people.length === 0 && <p className="muted">{tx('No family or neighbours added yet.', 'ఇంకా ఎవరినీ జోడించలేదు.')}</p>}
          {people.map(c => (
            <button key={c.id} className="list-row" onClick={() => { setCallSheet(false); callContact(c) }}>
              <span className="grow"><span className="title">{c.name}</span><span className="muted">{c.relation || (c.role === 'neighbour' ? tx('Neighbour', 'పొరుగువారు') : t('family'))}</span></span>
              <Icon n="phone" />
            </button>
          ))}
        </div>
      </Sheet>
    </div>
  )
}

/** 4 s in, 4 s hold, 6 s out. Sara says each step aloud (Balu, 13 Dec: "sara should speak"); the text carries the rhythm when motion is reduced. */
const BREATH_SECONDS = [4, 4, 6]
function Breath() {
  const { tx } = useT()
  const words = [tx('Breathe in', 'శ్వాస లోపలికి'), tx('Hold', 'ఆపండి'), tx('Breathe out slowly', 'నెమ్మదిగా వదలండి')]
  const [p, setP] = useState(0)
  useEffect(() => {
    void say(words[p], false, undefined, true)
    const t = window.setTimeout(() => setP(x => (x + 1) % 3), BREATH_SECONDS[p] * 1000)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p])
  return (
    <div className="col" style={{ alignItems: 'center', gap: 26 }}>
      <motion.div className="breath" style={{ willChange: 'transform' }} animate={{ scale: p === 2 ? 0.8 : 1.35 }} transition={{ duration: BREATH_SECONDS[p], ease: 'easeInOut' }} />
      <p className="talk-big mid" aria-live="polite">{words[p]}</p>
    </div>
  )
}
