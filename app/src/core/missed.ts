// A medicine nobody confirms: when it rings again, who in the family gets the one text, and its words.
// The phone does the ringing and sends the text, also with Sara closed: FamilyText.java, Reminders.java.
// This has nothing to do with emergencies: it is its own choice of the person (settings.missedTextTo), off until they make it.
import { addDays, atTime, dateKey, hhmm, shortTime } from './time'
import type { AppState, Contact, Lang, Medicine, MissedNote } from './types'

/** Minutes after the medicine's time: the second ring, then the text. The only place these times stand. */
export const MISSED = { againMin: 10, textMin: 45 }

/** The example family's made-up numbers (+91 90000 0000x) belong to strangers: nothing real may ever call or text them. */
export const isExampleNumber = (phone: string) => /^(91|0)?900000000\d$/.test(phone.replace(/\D/g, ''))
/** Who can be chosen: family and neighbours with a real phone number (an example number belongs to a stranger). */
export const canBeTold = (s: AppState): Contact[] => s.contacts.filter(c => (c.role === 'family' || c.role === 'neighbour') && !!c.phone.trim())
/** Who gets the text. Undefined: switched off, or the person was taken out of the list. */
export const textGoesTo = (s: AppState): Contact | undefined => canBeTold(s).find(c => c.id === s.settings.missedTextTo)

/** "Metformin 500 mg (8 AM)" */
const named = (m: Medicine, time: string, lang: Lang) => `${[m.name, m.strength].filter(Boolean).join(' ')} (${shortTime(time, lang)})`

/** The exact words. {what} stands for the medicines: the phone puts all of one time into one text. */
export function words(s: AppState): { text: string; back: string } {
  const name = s.profile.name.trim()
  if (s.profile.language === 'te') {
    const who = name ? `${name} గారు` : 'మీ కుటుంబ సభ్యులు'
    return {
      text: `సారా (హెల్త్ యాప్): ${who} {what} వేసుకున్నట్టు ఇంకా గుర్తు పెట్టలేదు. నేను రెండుసార్లు గుర్తు చేశాను. వేసుకుని గుర్తు పెట్టడం మర్చిపోయి ఉండవచ్చు. దయచేసి ఫోన్ చేసి అడగండి.`,
      back: `సారా (హెల్త్ యాప్): మంచి వార్త, ${who} {what} వేసుకున్నట్టు ఇప్పుడు గుర్తు పెట్టారు.`,
    }
  }
  const who = name || 'your family member'
  return {
    text: `Sara (health app): ${who} has not confirmed {what} yet. I reminded twice. It may be taken but not marked. Please call and ask.`,
    back: `Sara (health app): Good news, ${who} has now confirmed {what}.`,
  }
}

/** What the phone needs for one medicine at one time. Undefined while nobody is to be told. */
export function escalation(s: AppState, m: Medicine, time: string) {
  const to = textGoesTo(s)
  // An example number belongs to a stranger (review of 12 Dec): the page still shows the person, but no text goes out.
  return to && !isExampleNumber(to.phone) ? { name: to.name, phone: to.phone, ...words(s), what: named(m, time, s.profile.language) } : undefined
}

/** An example from the person's own list: the medicines of one time, as they would stand in the text. */
export function example(s: AppState): string {
  const meds = s.medicines.filter(m => m.active && m.times.length)
  const time = meds.flatMap(m => m.times).sort()[0]
  const what = meds.filter(m => m.times.includes(time)).map(m => named(m, time, s.profile.language)).join(', ')
  return words(s).text.replace('{what}', what)
}

/** Doses marked as taken after a text went out, so that the family hears that too. Only for a day: "8 AM" is read as today's. */
export function takenAfterText(s: AppState, now: Date) {
  return s.missed.flatMap(n => {
    const log = s.doseLog.find(l => l.medId === n.medId && l.date === n.date && l.time === n.time)
    const med = s.medicines.find(m => m.id === n.medId)
    if (!med || log?.status !== 'taken' || !n.text || n.text.state === 'failed' || n.back) return []
    if (now.getTime() - atTime(n.date, n.time).getTime() > 86400000) return []
    const tell = escalation(s, med, n.time)
    return tell ? [{ note: n, at: log.at, tell }] : []
  })
}

const REASON: Record<string, [string, string]> = {
  no_permission: ['Sara is not allowed to send texts', 'సారాకు మెసేజ్ పంపే అనుమతి లేదు'],
  no_service: ['the phone has no signal', 'ఫోన్‌కి సిగ్నల్ లేదు'],
  radio_off: ['the phone has no signal', 'ఫోన్‌కి సిగ్నల్ లేదు'],
  bad_input: ['the phone number is not right', 'ఫోన్ నంబర్ సరిగ్గా లేదు'],
}
/** What was rung and what became of the text: only what is known. That it arrived or was read, the phone never learns. */
export function noteLine(n: MissedNote, lang: Lang): string {
  const te = lang === 'te'
  const clock = (at: number) => shortTime(hhmm(new Date(at)), lang)
  const why = (r = '') => (REASON[r] ?? ['the network did not take it, please check the balance of the SIM', 'నెట్‌వర్క్ మెసేజ్ తీసుకోలేదు, సిమ్‌లో బ్యాలెన్స్ చూడండి'])[te ? 1 : 0]
  const rang = te ? `${n.rang.map(clock).join(', ')} కి మోగింది.` : `Rang at ${n.rang.map(clock).join(' and ')}.`
  const { text, back } = n
  if (!text) return `${rang} ${te ? 'ఎవరికీ మెసేజ్ పంపలేదు.' : 'No text was sent.'}`
  const told = {
    handed: te ? `${clock(text.at)} కి ${n.to} కోసం మెసేజ్ ఫోన్‌కి ఇచ్చాను. అది వెళ్ళిందో లేదో ఇంకా తెలియదు.` : `At ${clock(text.at)} I gave a text for ${n.to} to the phone. I do not know yet if it went out.`,
    sent: te ? `${n.to} కి మెసేజ్ ${clock(text.at)} కి పంపాను.` : `Text to ${n.to} sent at ${clock(text.at)}.`,
    failed: te ? `${n.to} కి మెసేజ్ వెళ్ళలేదు: ${why(text.reason)}.` : `The text to ${n.to} did not go out: ${why(text.reason)}.`,
    test: te ? `టెస్ట్: ${n.to} కి మెసేజ్ పంపలేదు.` : `Test: no text was sent to ${n.to}.`,
  }[text.state]
  const then = !back ? '' : back.state === 'sent'
    ? te ? ` ఇప్పుడు వేసుకున్నట్టు గుర్తు పెట్టారని ${clock(back.at)} కి మెసేజ్ పంపాను.` : ` Text that it is confirmed now sent at ${clock(back.at)}.`
    : back.state === 'failed'
      ? te ? ` ఇప్పుడు గుర్తు పెట్టారని చెప్పే మెసేజ్ వెళ్ళలేదు: ${why(back.reason)}.` : ` Text that it is confirmed now did not go out: ${why(back.reason)}.`
      : ''
  return `${rang} ${told}${then}`
}

export const noteFor = (s: AppState, medId: string, date: string, time: string) => s.missed.find(n => n.medId === medId && n.date === date && n.time === time)
/** Rang with no answer, newest first, for the history. */
export const missedLately = (s: AppState, now = new Date()) => s.missed.filter(n => n.date >= addDays(dateKey(now), -30)).reverse()
