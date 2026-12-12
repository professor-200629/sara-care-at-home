import { useEffect, useRef, useState } from 'react'
import { cannotLook, explainReport, needsNewPhoto, photoTrouble } from '../brain'
import { clearDraftReport, dropDraftPhoto, getDraftReport, setDraftReport } from '../core/draft'
import { useT } from '../core/i18n'
import { deleteImage, getImage, preparePhoto, putImage } from '../core/images'
import { back, go, replace } from '../core/nav'
import { getState, setState, useStore } from '../core/store'
import { uid } from '../core/time'
import type { HealthRecord } from '../core/types'
import * as native from '../native/bridge'
import { Icon } from '../ui/icons'
import { Empty, Page, Skeleton, toast, TopBar } from '../ui/kit'
import { useOnline } from './parts'

const NO_SPACE: [string, string] = ['Could not save. Free some space on the phone and try again.', 'సేవ్ కాలేదు. ఫోన్‌లో కొంత స్థలం ఖాళీ చేసి మళ్ళీ ప్రయత్నించండి.']
/** Only a photo is there: what stands on it nobody has read. */
const unread = (r: HealthRecord) => !!r.imageKey && !r.summary && !r.items?.length

/** Reads the photo of a paper and opens what was read. `failed` keeps the same photo: a refused key needs no new picture. */
function useReading() {
  const { lang } = useT()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState<{ photo: Blob; text: string; newPhoto: boolean } | null>(null)
  const read = async (photo: Blob, replaces?: string) => {
    setBusy(true); setFailed(null)
    try {
      const { blob, base64, mime } = await preparePhoto(photo)
      setDraftReport(await explainReport(base64, mime, native.getAiKey() ?? '', lang, getState().profile), blob, replaces)
      go('record-view', { draft: '1' })
    } catch (e) {
      const text = photoTrouble(e, replaces ? 'saved' : 'report', lang)
      setFailed({ photo, text, newPhoto: needsNewPhoto(e) })
    } finally { setBusy(false) }
  }
  return { busy, setBusy, failed, setFailed, read }
}

export function Records() {
  const { t, tx, lang } = useT()
  const records = useStore(s => s.records)
  const { busy, setBusy, failed, setFailed, read } = useReading()
  const file = useRef<HTMLInputElement>(null)

  const onPhoto = (f: File | undefined) => {
    if (!f) return
    if (cannotLook(navigator.onLine, native.getAiKey(), getState())) void keepUnread(f)
    else void read(f)
  }
  /** The photo is kept so that it is not lost; its page says plainly that nobody has read it, and Sara can read it later. */
  const keepUnread = async (photo: Blob) => {
    setBusy(true); setFailed(null)
    const blob = await preparePhoto(photo).then(p => p.blob, () => null)
    setBusy(false)
    if (!blob) return setFailed({ photo, text: photoTrouble('picture', 'report', lang), newPhoto: true })
    const imageKey = uid()
    try { await putImage(imageKey, blob) } catch { return toast(tx(...NO_SPACE)) }
    const rec: HealthRecord = { id: uid(), at: Date.now(), kind: 'other', title: tx('Report photo', 'రిపోర్ట్ ఫోటో'), imageKey }
    setState(s => ({ ...s, records: [...s.records, rec] }))
    toast(tx('Photo saved. Sara has not read it.', 'ఫోటో సేవ్ అయింది. సారా దాన్ని చదవలేదు.'))
    go('record-view', { id: rec.id })
  }

  return (
    <Page>
      <TopBar title={t('records')} />
      <button className="card row" disabled={busy} onClick={() => file.current?.click()}>
        <span className="ico"><Icon n="camera" size={24} /></span>
        <span className="grow">
          <span className="title">{busy ? tx('Reading your report', 'రిపోర్ట్ చదువుతున్నాను') : tx('Take a photo of a report', 'రిపోర్ట్ ఫోటో తీయండి')}</span>
          <span className="muted">{tx('Blood test, scan or discharge paper. Sara explains it in simple words.', 'రక్త పరీక్ష, స్కాన్ లేదా డిశ్చార్జ్ పేపర్. సారా సులభంగా వివరిస్తుంది.')}</span>
        </span>
      </button>
      <input ref={file} type="file" accept="image/*" capture="environment" hidden onChange={e => { onPhoto(e.target.files?.[0]); e.target.value = '' }} />
      {busy && <Skeleton />}
      {failed && (
        <section className="card at-gold col" role="alert" style={{ gap: 12 }}>
          <h2 className="when"><Icon n="warn" size={30} />{tx('Your report was not read', 'మీ రిపోర్ట్ చదవలేదు')}</h2>
          <p>{failed.text}</p>
          {failed.newPhoto
            ? <button className="btn primary block" onClick={() => file.current?.click()}>{tx('Take another photo', 'మరో ఫోటో తీయండి')}</button>
            : <>
              <button className="btn primary block" onClick={() => void read(failed.photo)}>{tx('Try again with this photo', 'ఇదే ఫోటోతో మళ్ళీ ప్రయత్నించు')}</button>
              <button className="btn ghost block" onClick={() => void keepUnread(failed.photo)}>{tx('Keep the photo, read it later', 'ఫోటో ఉంచు, తర్వాత చదువుదాం')}</button>
            </>}
        </section>
      )}

      {records.length === 0 ? (
        <p className="muted">{tx('No reports yet. Those you save are kept here, with questions for your doctor.', 'ఇంకా రిపోర్టులు లేవు. సేవ్ చేసినవి ఇక్కడ ఉంటాయి, డాక్టర్‌ని అడగాల్సిన ప్రశ్నలతో సహా.')}</p>
      ) : (
        <section className="card list">
          {[...records].reverse().map(r => (
            <button key={r.id} className="list-row" onClick={() => go('record-view', { id: r.id })}>
              <Icon n="report" size={32} />
              <span className="grow">
                <span className="title">{r.title}</span>
                <span className="muted">{new Date(r.at).toLocaleDateString(lang === 'te' ? 'te-IN' : 'en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                {unread(r) && <span className="warn">{tx('Not read yet', 'ఇంకా చదవలేదు')}</span>}
                {r.items?.some(i => i.flag === 'high' || i.flag === 'low') && <span className="warn">{tx('Some values are outside the range', 'కొన్ని విలువలు పరిధి బయట ఉన్నాయి')}</span>}
              </span>
              <Icon n="next" size={24} />
            </button>
          ))}
        </section>
      )}
    </Page>
  )
}

export function RecordView({ id, draft }: { id?: string; draft?: boolean }) {
  const { t, tx } = useT()
  const aiOn = useStore(s => s.settings.aiEnabled)
  const online = useOnline()
  const { busy, failed, read } = useReading()
  const saved = useStore(s => s.records.find(r => r.id === id))
  const pending = draft ? getDraftReport() : null
  const rec: HealthRecord | null = saved ?? (pending ? { id: '', at: Date.now(), ...pending.reading } : null)
  const [img, setImg] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let url: string | null = null
    const show = (b?: Blob) => { if (b) { url = URL.createObjectURL(b); setImg(url) } }
    if (pending?.photo) show(pending.photo)
    else if (rec?.imageKey) void getImage(rec.imageKey).then(show)
    return () => { if (url) URL.revokeObjectURL(url) }
  }, [rec?.imageKey, pending?.photo])

  if (!rec) return <Page><TopBar title={t('records')} /><Empty icon="report" title={tx('Report not found', 'రిపోర్ట్ దొరకలేదు')} /></Page>

  const save = async () => {
    setSaving(true)
    const old = getState().records.find(r => r.id === pending?.replaces) // the photo was saved before, unread: it gets its reading
    if (old) {
      if (!pending!.photo && old.imageKey) void deleteImage(old.imageKey)
      setState(s => ({ ...s, records: s.records.map(r => (r.id === old.id ? { ...rec, id: old.id, at: old.at, imageKey: pending!.photo && old.imageKey } : r)) }))
      clearDraftReport()
      toast(tx('Saved to your reports', 'మీ రిపోర్టుల్లో సేవ్ అయింది'))
      back()
      return
    }
    const imageKey = pending?.photo ? uid() : undefined
    try {
      if (imageKey) await putImage(imageKey, pending!.photo!) // photo first, so a saved report never points at a missing photo
    } catch {
      setSaving(false)
      return toast(tx(...NO_SPACE))
    }
    const r: HealthRecord = { ...rec, id: uid(), at: Date.now(), imageKey }
    setState(s => ({ ...s, records: [...s.records, r] }))
    clearDraftReport()
    toast(tx('Saved to your reports', 'మీ రిపోర్టుల్లో సేవ్ అయింది'))
    replace('record-view', { id: r.id })
  }
  const discard = () => { clearDraftReport(); back() || go('records') }
  const remove = () => {
    const key = rec.imageKey
    // The photo leaves storage now but stays in memory, so Undo can put it back.
    const photo = key ? getImage(key).then(b => { void deleteImage(key); return b }) : null
    setState(s => ({ ...s, records: s.records.filter(r => r.id !== rec.id) }))
    toast(tx('Report deleted', 'రిపోర్ట్ తొలగించాను'), {
      label: t('undo'),
      run: () => {
        void photo?.then(b => b && putImage(key!, b))
        setState(s => ({ ...s, records: [...s.records, rec].sort((a, b) => a.at - b.at) }))
      },
    })
    back() || go('records')
  }

  const no = cannotLook(online, native.getAiKey(), { ...getState(), settings: { ...getState().settings, aiEnabled: aiOn } })
  const outside = rec.items?.filter(i => i.flag === 'high' || i.flag === 'low') ?? []
  const line = (it: NonNullable<HealthRecord['items']>[number], i: number) => (
    <div key={i} className="list-row fit" style={{ alignItems: 'flex-start' }}>
      <div className="grow">
        <div className="title">{it.name}</div>
        {it.range && <div className="muted tnum">{tx(`Range: ${it.range}`, `పరిధి: ${it.range}`)}</div>}
        {it.note && <div className="muted">{it.note}</div>}
      </div>
      <div style={{ textAlign: 'right' }}>
        <div className="title tnum">{it.value}</div>
        {/* Without a range on the paper there is nothing to compare with: that is not "unclear". */}
        {(it.flag === 'high' || it.flag === 'low' || (it.flag === 'unknown' && it.range)) && <span className={it.flag === 'unknown' ? 'muted' : 'warn'}>{it.flag === 'high' ? tx('High', 'ఎక్కువ') : it.flag === 'low' ? tx('Low', 'తక్కువ') : tx('Unclear', 'అస్పష్టం')}</span>}
      </div>
    </div>
  )

  return (
    <Page>
      <TopBar title={rec.title} onBack={draft ? discard : undefined} />
      {draft && <p className="muted">{tx('Here is what Sara read. Save it if it looks right.', 'సారా చదివింది ఇది. సరిగ్గా ఉంటే సేవ్ చేయండి.')}</p>}
      {img && <img src={img} alt={rec.title} className="record-img" />}
      {draft && (pending?.photo
        ? <button className="btn ghost block" onClick={() => { dropDraftPhoto(); setImg(null) }}>{tx("Don't keep the photo", 'ఫోటో ఉంచవద్దు')}</button>
        : <p className="muted">{getState().records.some(r => r.id === pending?.replaces) // saved before, unread: it is still there until they save
          ? tx('When you save, the photo is deleted from this phone. Only what Sara read stays.', 'మీరు సేవ్ చేయగానే ఫోటో ఈ ఫోన్ నుంచి తొలగిపోతుంది. సారా చదివింది మాత్రమే ఉంటుంది.')
          : tx('The photo will not be saved, only what Sara read.', 'ఫోటో సేవ్ కాదు, సారా చదివింది మాత్రమే సేవ్ అవుతుంది.')}</p>)}
      {unread(rec) && (
        <section className="card at-gold col" style={{ gap: 12 }}>
          <h2 className="when"><Icon n="warn" size={30} />{tx('Sara has not read this photo', 'ఈ ఫోటోను సారా చదవలేదు')}</h2>
          <p>{failed?.text ?? `${tx('Only the photo is saved. Nobody has checked what it says.', 'ఫోటో మాత్రమే సేవ్ అయింది. అందులో ఏముందో ఎవరూ చూడలేదు.')} ${
            no === 'offline' ? tx('Reading it needs the internet.', 'చదవడానికి ఇంటర్నెట్ కావాలి.')
            : no === 'ai_off' ? tx('Reading it needs the AI helper, which is switched off in Settings.', 'చదవడానికి AI సహాయం కావాలి, అది సెట్టింగ్స్‌లో ఆపేసి ఉంది.')
            : no === 'no_key' ? tx('Reading it needs an AI key in Settings.', 'చదవడానికి సెట్టింగ్స్‌లో AI కీ కావాలి.') : ''}`}</p>
          <p>{tx('Do not wait for Sara: show the paper to your doctor.', 'సారా కోసం ఆగకండి: పేపర్‌ను డాక్టర్‌కి చూపించండి.')}</p>
          {!no && img && !failed?.newPhoto && <button className="btn primary block" disabled={busy} onClick={() => void getImage(rec.imageKey!).then(b => b && read(b, rec.id))}>{busy ? tx('Reading your report', 'రిపోర్ట్ చదువుతున్నాను') : failed ? tx('Try again', 'మళ్ళీ ప్రయత్నించు') : tx('Read it now', 'ఇప్పుడు చదువు')}</button>}
          {(no === 'ai_off' || no === 'no_key') && <button className="btn secondary block" onClick={() => go('settings')}>{tx('Open Settings', 'సెట్టింగ్స్ తెరువు')}</button>}
        </section>
      )}
      {busy && <Skeleton />}
      {rec.missing && (
        <section className="card at-gold">
          <h2 className="when"><Icon n="warn" size={30} />{tx('Not everything is here', 'అన్నీ ఇక్కడ లేవు')}</h2>
          <p style={{ marginTop: 8 }}>{rec.missing}</p>
        </section>
      )}
      {outside.length > 0 && (
        <section className="card list at-gold">
          <h2 className="when" style={{ padding: '8px 0' }}><Icon n="warn" size={30} />{tx(`Outside the range on the paper: ${outside.length}`, `పేపర్‌లోని పరిధి బయట: ${outside.length}`)}</h2>
          {outside.map(line)}
        </section>
      )}
      {rec.summary && (
        <section className="card">
          <h2>{tx('In simple words', 'సులభంగా చెప్పాలంటే')}</h2>
          <p style={{ marginTop: 8 }}>{rec.summary}</p>
        </section>
      )}
      {rec.items && rec.items.length > 0 && (
        <section className="card list">
          <h2 style={{ padding: '8px 0' }}>{tx(`Lines Sara read: ${rec.items.length}`, `సారా చదివిన లైన్లు: ${rec.items.length}`)}</h2>
          {rec.items.map(line)}
        </section>
      )}
      {rec.questions && rec.questions.length > 0 && (
        <section className="card">
          <h2>{tx('Ask your doctor', 'డాక్టర్‌ని అడగండి')}</h2>
          <ul className="bullets">{rec.questions.map((q, i) => <li key={i}>{q}</li>)}</ul>
        </section>
      )}
      <p className="muted">{tx('Sara is not a doctor. This helps you talk to your doctor. It is not a diagnosis.', 'సారా డాక్టర్ కాదు. ఈ వివరణ డాక్టర్‌తో మాట్లాడటానికి సహాయం మాత్రమే. ఇది నిర్ధారణ కాదు.')}</p>
      {draft ? (
        <div className="sticky-actions">
          <button className="btn primary tall block" disabled={saving} onClick={save}>{tx('Save to my reports', 'నా రిపోర్టుల్లో సేవ్ చేయి')}</button>
          <button className="btn ghost block" onClick={discard}>{tx('Discard', 'వద్దు')}</button>
        </div>
      ) : (
        <button className="btn ghost bad block" onClick={remove}><Icon n="bin" size={24} />{t('delete')}</button>
      )}
    </Page>
  )
}
