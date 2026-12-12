// The person's own data as Sara speaks it: today's doses, coming appointments, contacts.
// Shared by the offline rules and the AI context. Pure functions of (state, now): no store, no window.
import type { AppState, Appointment, Contact, Lang, Medicine, TreatmentPlan } from '../core/types'
import { dosesFor, type DoseSlot } from '../core/doses'
import { dateKey } from '../core/time'
import { hm, isLocalIso, spokenTime, ymd } from './datetime'
import { mentions, pick } from './text'

export type Dose = DoseSlot
export const isOpen = (d: Dose) => d.status === 'due' || d.status === 'late' || d.status === 'upcoming'

/** Today's doses, earliest first: the same rule as the Medicines screen. */
export const todayDoses = (s: AppState, now: Date): Dose[] => dosesFor(s, dateKey(now), now)

/** "Metformin 500 mg" */
export const medLabel = (m: Medicine) => [m.name, m.strength].filter(Boolean).join(' ')

export function foodText(w: Medicine['withFood'], lang: Lang): string {
  if (w === 'any') return ''
  if (lang === 'te') return w === 'before' ? 'భోజనానికి ముందు' : w === 'after' ? 'భోజనం తర్వాత' : 'భోజనంతో పాటు'
  return `${w} food`
}

/** "A, B and C" / "A, B మరియు C" */
export function listJoin(items: string[], lang: Lang): string {
  if (items.length <= 1) return items.join('')
  return `${items.slice(0, -1).join(', ')} ${pick(lang, 'and', 'మరియు')} ${items[items.length - 1]}`
}

/** "Metformin 500 mg, 1 tablet, at 8:30 in the morning, after food" — the dose exactly as the doctor wrote it. */
export function doseLine(d: Dose, lang: Lang): string {
  const food = foodText(d.med.withFood, lang)
  if (lang === 'te') return [`${spokenTime(d.time, lang)} ${medLabel(d.med)}`, d.med.dose, food].filter(Boolean).join(', ')
  return [medLabel(d.med), d.med.dose, `at ${spokenTime(d.time, lang)}`, food].filter(Boolean).join(', ')
}

/** Appointments from now on, soonest first. */
export function upcomingAppointments(s: AppState, now: Date): Appointment[] {
  const nowIso = `${ymd(now)}T${hm(now)}`
  return s.appointments.filter((a) => isLocalIso(a.at) && a.at >= nowIso).sort((a, b) => a.at.localeCompare(b.at))
}

/** Running plans in which the doctor gave advice beyond medicines, oldest first. */
export const plansWithAdvice = (s: AppState, now: Date): TreatmentPlan[] =>
  s.plans.filter((p) => (!p.endDate || p.endDate >= ymd(now)) && p.precautions.length + p.nutrition.length + p.routines.length + p.followUps.length > 0)

// ---------------------------------------------------------------- contacts

// What the person says → what the contact's relation says. Daughter is checked before mother ("ammayi" contains "amma").
const RELATIONS: { said: RegExp; rel: RegExp; role?: Contact['role'] }[] = [
  { said: /\b(daughter|daughter-in-law)\b|అమ్మాయి|కూతుర|కుమార్తె|కోడలు|\b(ammayi|ammai|kuthuru|koothuru|kooturu|kodalu)/, rel: /daughter|అమ్మాయి|కూతుర|కుమార్తె|కోడలు/i },
  { said: /\b(son|son-in-law)\b|అబ్బాయి|కొడుకు|కుమారుడు|అల్లుడు|\b(abbayi|abbai|koduku|kodukuki|alludu)/, rel: /\bson\b|అబ్బాయి|కొడుకు|కుమారుడు|అల్లుడు/i },
  { said: /\bneighbou?rs?\b|పక్కింటి|పక్కింట్లో|\b(pakkinti|pakkintlo|pakkintollu)/, rel: /neighbou?r|పక్కింటి/i, role: 'neighbour' },
  { said: /\b(doctor|dr)\b|డాక్టర్|వైద్యుడు|\bdaktar/, rel: /doctor|dr\b|డాక్టర్/i, role: 'doctor' },
  { said: /\bwife\b|భార్య|\b(bharya|aavida|avida)\b/, rel: /wife|భార్య/i },
  { said: /\bhusband\b|భర్త|ఆయన|\b(bharta|bhartha|aayana|ayana)\b/, rel: /husband|భర్త/i },
  { said: /\b(mother|mom|mum)\b|అమ్మ(?!ాయి)|\bamma(ki|ku|garu|gariki)?\b/, rel: /mother|\bmom\b|అమ్మ(?!ాయి)/i },
  { said: /\b(father|dad)\b|నాన్న|\bnanna(ki|ku|garu|gariki)?\b/, rel: /father|\bdad\b|నాన్న/i },
  { said: /\bbrother\b|అన్న(?![ంా])|తమ్ముడు|\b(anna|annaya|tammudu|thammudu)(ki|ku)?\b/, rel: /brother|అన్న|తమ్ముడు/i },
  { said: /\bsister\b|అక్క|చెల్లి|\b(akka|chelli|chellelu)(ki|ku)?\b/, rel: /sister|అక్క|చెల్లి/i },
]

/** Contacts the person named, by name ("call Ravi") or by relation ("call my daughter", "అమ్మాయికి ఫోన్ చెయ్యి"). */
export function contactsNamed(s: AppState, utterance: string, t: string): Contact[] {
  const byName = s.contacts.filter((c) => mentions(utterance, c.name.replace(/^(dr\.?|doctor)\s+/i, '')))
  if (byName.length) return byName
  for (const r of RELATIONS) {
    if (!r.said.test(t)) continue
    const hits = s.contacts.filter((c) => (r.role && c.role === r.role) || (c.relation && r.rel.test(c.relation)))
    if (hits.length) return hits
  }
  return []
}

/** Who to offer to call when something needs a doctor today: the person's doctor, else the first helper in the emergency order. */
export function helperToOffer(s: AppState): Contact | undefined {
  const withPhone = (c?: Contact) => (c && c.phone ? c : undefined)
  return withPhone(s.contacts.find((c) => c.role === 'doctor'))
    ?? s.emergencyOrder.map((id) => s.contacts.find((c) => c.id === id)).find((c) => withPhone(c))
}
