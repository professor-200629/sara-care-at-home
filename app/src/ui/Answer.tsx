import { answerParts, holdsNow } from '../brain/answer'
import { Icon } from './icons'

/** A long answer: the warning signs first, on glass, then the rest in short parts. Nothing here is a button. */
export function Answer({ text }: { text: string }) {
  const te = /[ఀ-౿]{3}/.test(text) // the headings speak the language of the answer, not of the app
  return (
    <section className={`talk-answer${text.length > 260 ? ' long' : ''}`}>
      {answerParts(text).map((p, i) => (p.kind === 'urgent' || p.kind === 'doctor' ? (
        <div key={i} className={`talk-when${p.kind === 'urgent' ? ' at-red' : ''}`}>
          <h3>
            <Icon n={p.kind === 'urgent' ? 'warn' : 'doctor'} size={24} />
            {holdsNow(p) ? (te ? 'ఆలస్యం చేయకండి' : 'Please do not wait') : p.kind === 'urgent' ? (te ? 'అత్యవసరమైతే' : 'When it is urgent') : te ? 'డాక్టర్‌ని ఎప్పుడు కలవాలి' : 'When to see a doctor'}
          </h3>
          {p.lines.map(l => <p key={l}>{l}</p>)}
        </div>
      ) : <p key={i}>{p.lines.join(' ')}</p>))}
    </section>
  )
}
