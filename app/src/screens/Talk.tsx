import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { SAY } from '../brain/examples'
import { useT } from '../core/i18n'
import { back, depth, setBackGuard, takesMedicines } from '../core/nav'
import { useStore } from '../core/store'
import { getEmergency } from '../emergency/flow'
import { Answer } from '../ui/Answer'
import { Icon } from '../ui/icons'
import { Sheet } from '../ui/kit'
import { Light } from '../voice/Light'
import { finishNotes, freshView, handleUtterance, leave, level, listen, micState, moveOn, showPhoto, stop, toggle, useConversation } from '../voice/conversation'
import { ModeSign, NetState, useOnline } from './parts'

// The voice screen is dark. Sara's light rises from its lower edge and answers the voice (voice/Light.tsx); in the middle stands one
// turn at a time: the person's words as they speak them, then Sara's answer in the same place. Not a chat: no bubbles, no list.
const FADE = { initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0 }, transition: { duration: 0.16 } }
const RISE = { initial: { opacity: 0, y: 28 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0 }, transition: { type: 'spring', stiffness: 260, damping: 30 } } as const

/** Few words stand large, more words smaller. */
const big = (text: string) => `v-big${text.length > 70 ? ' mid' : ''}`
/** Words come in one after the other, grey first, then white. With `every` 0 each shows the moment it is heard. */
const Words = ({ text, every = 0 }: { text: string; every?: number }) => <span>{text.split(' ').map((w, i) => <span key={i} className="w" style={{ animationDelay: `${Math.min(i * every, 900)}ms` }}>{w} </span>)}</span>

/** `type`: opened with "Type to Sara". Whoever types may not be able to speak aloud or be overheard, so Sara answers without sound. */
export function Talk({ type = false }: { type?: boolean }) {
  const { t, tx, lang } = useT()
  const conv = useConversation()
  const s = useStore(x => x)
  const online = useOnline()
  const [typing, setTyping] = useState(type)
  const [text, setText] = useState('')
  const [hist, setHist] = useState(false)
  const photo = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (type) stop()
    freshView()
    const mine = depth()
    if (conv.notes) listen() // she was still writing when another screen came in between
    return () => { if (depth() > mine) moveOn(); else if (!getEmergency().active) leave() }
  }, [])

  // While she writes down the doctor's words, Back (and the X) means "that's all": nothing that was said gets lost.
  const notes = conv.notes
  const lines = notes?.length ?? 0
  const paper = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!lines) return
    paper.current?.scrollTo({ top: paper.current.scrollHeight })
    setBackGuard(() => { finishNotes(); return true })
    return () => setBackGuard(null)
  }, [lines])

  useEffect(() => { if (hist) document.querySelector('.sheet')?.scrollTo(0, 1e6) }, [hist]) // the newest line first

  const mode = conv.mode
  const mic = micState(conv)
  const noMic = mic === 'no_permission' || mic === 'no_service'
  // While it is the person's turn the last question and answer step aside. Only when Sara listens again right after
  // her answer does it stay: three hospitals are hard to choose from once they are gone.
  const heard = mode === 'listening' ? conv.partial : conv.heard
  const answer = mode === 'speaking' || (!notes && (mode === 'idle' || (mode === 'listening' && conv.keep))) ? conv.reply : ''
  const writing = !!notes && !answer
  const note = !conv.error
    ? (conv.deaf && mode === 'listening' ? tx('Without internet Sara understands English only.', 'ఇంటర్నెట్ లేకపోతే సారాకు ఇంగ్లీష్ మాత్రమే అర్థమవుతుంది.')
      : mic === 'muted' ? tx('Another app may be using the microphone, or it is covered.', 'వేరే యాప్ మైక్ వాడుతూ ఉండవచ్చు, లేదా మైక్ మూసి ఉండవచ్చు.') : '')
    : conv.error === 'no_permission' ? tx('Sara needs the microphone. Allow it in Settings, or type.', 'సారాకు మైక్ అనుమతి కావాలి. సెట్టింగ్స్‌లో ఇవ్వండి, లేదా టైప్ చేయండి.') : conv.error === 'language_unavailable' ? tx('Sara needs the internet to hear you. Turn it on, or type.', 'తెలుగులో మాట్లాడితే వినడానికి ఇంటర్నెట్ కావాలి. ఇంటర్నెట్ ఆన్ చేయండి, లేదా టైప్ చేయండి.')
      : tx('Sara cannot hear right now. You can type.', 'సారాకు ఇప్పుడు వినిపించడం లేదు. టైప్ చేయండి.')
  const ask = (v: string) => void handleUtterance(v, false, typing)
  const send = () => {
    const v = text.trim()
    if (!v) return
    setText('')
    ;(document.activeElement as HTMLElement | null)?.blur() // the keyboard makes room for the answer
    ask(v)
  }
  const look = () => photo.current?.click()

  // What is going on, in words, with a sign that moves only while it is true: the red dot only while the microphone is really open.
  const [sign, said]: [ReactNode, string] =
    mode === 'listening' ? (mic === 'open' ? [<ModeSign mode="listening" />, notes ? tx('Writing it down', 'రాసుకుంటున్నాను') : t('listening')]
      : mic === 'muted' ? [<Icon n="micoff" size={22} />, tx('The microphone hears nothing', 'మైక్‌కు ఏమీ వినిపించడం లేదు')]
      : [null, tx('Opening the microphone', 'మైక్ తెరుస్తున్నాను')])
    : mode === 'thinking' ? [<>{conv.mic && mic === 'open' && <ModeSign mode="listening" />}<ModeSign mode="thinking" /></>, conv.photo ? tx('Looking at the photo', 'ఫోటో చూస్తున్నాను') : t('thinking')]
    : mode === 'speaking' ? [<ModeSign mode="speaking" />, t('speaking')]
    : mic === 'no_permission' ? [<Icon n="micoff" size={22} />, tx('Microphone not allowed', 'మైక్‌కు అనుమతి లేదు')]
    : mic === 'no_service' ? [<Icon n="micoff" size={22} />, tx('Sara cannot hear right now', 'సారాకు ఇప్పుడు వినిపించడం లేదు')]
    : [null, typing ? tx('Sara answers without sound', 'సారా శబ్దం లేకుండా జవాబిస్తుంది') : conv.waiting ? t('hey_sara') : tx('Tap the microphone and speak', 'మైక్ నొక్కి మాట్లాడండి')]

  return (
    <div className={`talk${writing || answer.length > 130 ? ' reading' : ''}`}>
      {/* The light listens only while the microphone really is open. It fills the same part of a short screen as of a tall one,
          so the words in the middle keep their contrast (measured: work/look/NOTES.md). */}
      <Light mode={mode === 'listening' && mic !== 'open' ? 'idle' : mode} level={level} tall={Math.min(1.3, .62 * innerHeight / innerWidth)} aurora />
      <header className="v-top">
        {typing
          ? <button className="v-round" disabled={mode === 'thinking'} onClick={look} aria-label={tx('Show Sara a photo', 'సారాకు ఫోటో చూపించండి')}><Icon n="camera" /></button>
          : <button className="v-round" onClick={() => setHist(true)} aria-label={t('earlier')}><Icon n="past" /></button>}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={`${mode}${typing}${mic}${!!conv.photo}`} className="talk-state" role="status" {...FADE}>{sign}{said}</motion.div>
        </AnimatePresence>
        {typing
          ? <button className="v-round" onClick={back} aria-label={tx('End the talk', 'మాట్లాడటం ముగించు')}><Icon n="x" /></button>
          : <button className="v-round" onClick={() => { stop(); setTyping(true) }} aria-label={tx('Type to Sara', 'సారాకు టైప్ చేయండి')}><Icon n="keys" /></button>}
      </header>
      {/* Show Sara a rash, a swelling, a wound: she answers like any other question. */}
      <input ref={photo} type="file" accept="image/*" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void showPhoto(f, typing) }} />
      {(!online || !s.settings.aiEnabled) && <div className="talk-net"><NetState /></div>}

      <div className="v-words" ref={paper} aria-live="polite">
        {note && <p className="talk-note">{note}</p>}
        <AnimatePresence mode="wait" initial={false}>
          {answer ? (
            <motion.div key={answer} className={answer.length > 130 ? 'v-long' : undefined} {...(answer.length > 130 ? RISE : FADE)}>
              {conv.photo && <img className="v-photo small" src={conv.photo} alt={tx('Your photo', 'మీ ఫోటో')} />}
              {answer.length > 130
                ? <Answer text={answer} />
                : <p className={big(answer)}><Words text={answer} every={60} /></p>}
            </motion.div>
          ) : writing ? (
            // The doctor's words as they come in, so the person can see that nothing is missed.
            <motion.div key="notes" className="v-long" {...RISE}>
              <h2 className="v-big mid">{tx('What the doctor said', 'డాక్టర్ చెప్పింది')}</h2>
              <section className="talk-answer long">{notes.map((n, i) => <p key={i}>{n}</p>)}</section>
              {heard && <p className="talk-asked">{heard}</p>}
              {typing ? <button className="btn secondary block" onClick={() => ask(tx("that's all", 'అంతే'))}><Icon n="check" />{t('done')}</button>
                : <p className="muted">{tx('Say “that’s all” when it is finished.', 'పూర్తయ్యాక “అంతే” అనండి.')}</p>}
            </motion.div>
          ) : heard ? (
            // Like ChatGPT voice (Balu, 12 Dec): what the person says is heard, not written down. Only a photo they showed stays.
            <motion.div key="heard" {...FADE}>
              {conv.photo && <img className="v-photo" src={conv.photo} alt={tx('Your photo', 'మీ ఫోటో')} />}
            </motion.div>
          ) : (
            <motion.div key="start" {...FADE}>
              <p className="v-big">{tx('What can I do for you?', 'నేను మీకు ఏం చేయాలి?')}</p>
              {!notes && mode !== 'thinking' && (
                <div className="v-say">
                  {SAY[lang].filter((_, i) => i !== (takesMedicines() ? 1 : 0)).map(x => <button key={x} onClick={() => { if (mode === 'listening') stop(); ask(x) }}>{x}</button>)}
                  {typing && s.chat.length > 0 && <button onClick={() => setHist(true)}>{t('earlier')}</button>}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <footer className="v-foot">
        {typing ? (
          <form className="talk-input" onSubmit={e => { e.preventDefault(); send() }}>
            <button className="v-round" type="button" onClick={() => { setTyping(false); listen() }} aria-label={t('talk_to_sara')}><Icon n="mic" size={28} /></button>
            <input autoFocus value={text} onChange={e => setText(e.target.value)} placeholder={tx('Type to Sara', 'సారాకు టైప్ చేయండి')} aria-label={tx('Type to Sara', 'సారాకు టైప్ చేయండి')} enterKeyHint="send" />
            <button className="v-round go" type="submit" aria-label={t('send')}><Icon n="send" size={28} /></button>
          </form>
        ) : (
          <div className="v-keys">
            {/* While the wide Done key stands beside it, the photo key is its drawing only. */}
            {mode === 'listening' && notes
              ? <button className="v-round" onClick={look} aria-label={tx('Show a photo', 'ఫోటో చూపండి')}><Icon n="camera" size={26} /></button>
              : <button className="v-pill" disabled={mode === 'thinking'} onClick={look}><Icon n="camera" size={26} />{tx('Show a photo', 'ఫోటో చూపండి')}</button>}
            {mode === 'listening' && notes
              ? <button className="v-mic wide" onClick={toggle}><Icon n="check" size={30} />{t('done')}</button>
              : <button className={`v-mic${mode === 'listening' && mic === 'open' ? ' open' : ''}${noMic && mode === 'idle' ? ' off' : ''}`} onClick={mode === 'speaking' ? stop : toggle}
                  aria-label={mode === 'listening' ? tx('Stop listening', 'వినడం ఆపు') : mode === 'speaking' ? t('stop') : t('talk')}>
                  <Icon n={mode === 'listening' || mode === 'speaking' ? 'stop' : noMic ? 'micoff' : 'mic'} size={30} />
                </button>}
            <button className="v-x" onClick={back} aria-label={tx('End the talk', 'మాట్లాడటం ముగించు')}><Icon n="x" size={30} /></button>
          </div>
        )}
      </footer>

      <Sheet open={hist} onClose={() => setHist(false)} title={tx('Earlier', 'ఇంతకుముందు')}>
        <div className="col" style={{ gap: 10 }}>
          {s.chat.length === 0 && <p className="muted">{tx('Nothing yet. What you and Sara say is kept here.', 'ఇంకా ఏమీ లేదు. మీరు, సారా మాట్లాడినవి ఇక్కడ ఉంటాయి.')}</p>}
          {s.chat.slice(-30).map(m => (
            <div key={m.id} className={`bubble ${m.role}`}>{m.text}</div>
          ))}
          <button className="btn ghost block" onClick={() => setHist(false)}>{t('close')}</button>
        </div>
      </Sheet>
    </div>
  )
}
