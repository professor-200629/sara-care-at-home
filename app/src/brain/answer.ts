// A long answer on the screen: short parts instead of one block, the warning signs first. What Sara says aloud stays as it is.
// Every sentence is kept once and word for word; this only sorts them.

export interface AnswerPart { kind: 'urgent' | 'doctor' | 'plain' | 'ask'; lines: string[] }

/** Go now: 112, a hospital, or a doctor at once. "112 over 70" and "free at government hospitals" are no warnings. */
const URGENT = new RegExp([
  String.raw`\b(call|dial|ring|phone)\b[^.;]{0,30}\b112\b(?!\s*(/|over\b))`,
  String.raw`\b(go|rush|taken?)\b[^.;]*\bhospital\b`, String.raw`\bneeds? a hospital\b`, String.raw`\bgo at once\b`,
  String.raw`\b(go|get|taken?|see|needs?)\b[^.;]*\b(doctor|help)\b[^.;]*\b(at once|right away|immediately|right now)\b`,
  String.raw`112\s*(కి|కు|నంబర్)`, String.raw`ఆసుపత్రికి\s*(వెళ్|తీసుకె|రండి|బయలుదేర)`, String.raw`వెంటనే\s+వెళ్`, String.raw`(వెంటనే|తక్షణం)[^.;]*(ఆసుపత్రి|హాస్పిటల్|సహాయం)`, String.raw`(ఆసుపత్రి|హాస్పిటల్)[^.;]*వెంటనే`,
  String.raw`వెంటనే\s+(మీ\s+)?డాక్ట\S*\s+(చూపించ|కలవ|దగ్గర)`,
].join('|'), 'i')
const DOCTOR = /\b(see|visit|consult|meet|shown? to)\s+(a|an|your|the)\b[^.;]{0,20}\b(doctor|dentist)\b|\bneeds? a doctor\b|డాక్ట[^.;]{0,30}(చూపించ|కలవ|కలిసి|సంప్రదించ|దగ్గర[^.;]{0,6}వెళ్)/i
/** The warning says itself when it counts: "if …", "for …", "signs …: go", "…ఉంటే", "…వచ్చినా". */
const REASON = /\b(if|for|when|with|after|needs?|means?|unless)\b|[:;]|(తే|టే|నా|ప్పుడు)[\s,]/i
const LOOKS_BACK = /^(if (so|yes|that|this|any of these|you (see|have|notice) any of these)|th(is|at|ese|ose|en)|any of these|otherwise|in that case)\b|^(ఇది|ఇవి|ఇలా|అలా|వీటిలో|అప్పుడు|లేదంటే)/i

/** A warning that holds now, not "if …": its heading must not sound like "maybe". */
export const holdsNow = (part: AnswerPart): boolean => part.kind === 'urgent' && part.lines.some((l) => /^Please (go to a hospital now|talk to a doctor today|do not wait|call now)|^(దయచేసి ఇప్పుడే ఆసుపత్రికి|ఆగకండి)/.test(l))

/** "Dr. Rao" and "8 a.m. today" stay in one piece. */
function wholeSentences(text: string): string[] {
  const out: string[] = []
  for (const s of text.trim().split(/(?<=[.!?।]["”’)]?)\s+/)) {
    const last = out.length - 1
    if (last >= 0 && (/(^|\s)(Dr|Mr|Mrs|Ms|St|డా)\.$/i.test(out[last]) || /^[a-z]/.test(s))) out[last] += ` ${s}`
    else out.push(s)
  }
  return out.filter(Boolean)
}

export function answerParts(text: string): AnswerPart[] {
  const all = wholeSentences(text)
  const kinds = all.map((s, i): AnswerPart['kind'] => (URGENT.test(s) ? 'urgent' : s.endsWith('?') ? (i === all.length - 1 ? 'ask' : 'plain') : DOCTOR.test(s) ? 'doctor' : 'plain'))
  // "Call 112 now." on its own says nothing: the sentence before it, which says why, comes along.
  const urgent = kinds.map((k, i) => k === 'urgent' || (kinds[i + 1] === 'urgent' && (!REASON.test(all[i + 1]) || LOOKS_BACK.test(all[i + 1]))))
  const parts: AnswerPart[] = []
  all.forEach((s, i) => {
    if (urgent[i]) return
    const last = parts[parts.length - 1]
    const joins = last?.kind === kinds[i] && (kinds[i] !== 'plain' || (last.lines.length === 1 && last.lines[0].length + s.length < 170))
    if (joins) last.lines.push(s)
    else parts.push({ kind: kinds[i], lines: [s] })
  })
  const now = all.filter((_, i) => urgent[i])
  return now.length ? [{ kind: 'urgent', lines: now }, ...parts] : parts
}
