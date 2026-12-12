// When a dose is due, late or missed: one rule for the screens, the reminders and Sara's brain. Pure: no store, no window.
import type { AppState, DoseLog, Medicine } from './types'
import { atTime, dateKey, minutesOf } from './time'

export type DoseStatusView = 'taken' | 'skipped' | 'missed' | 'due' | 'late' | 'upcoming'
export interface DoseSlot {
  med: Medicine
  time: string
  date: string
  status: DoseStatusView
  log?: DoseLog
}

/** A stopped medicine still counts on the days before today, so its history stays. */
export function medActiveOn(m: Medicine, date: string, today = dateKey()) {
  return (m.active || date < today) && m.startDate <= date && (!m.endDate || m.endDate >= date)
}

/** "Metformin 500mg tab" and "metformin" are one medicine. shortcut: a brand and its generic name (Glycomet, Metformin) look like two, until there is a drug list. */
const medKey = (name: string) => name.toLowerCase().replace(/\b\d+(\.\d+)?\s*(mg|mcg|ml|g|iu)?\b|\b(tab(let)?s?|cap(sule)?s?|syrup|inj(ection)?|sr|er|xr)\b/g, '').replace(/[^\p{L}\p{M}\p{N}]/gu, '')
/** The same medicine already in the list and still running: saved twice, it would be reminded of twice. */
export function alreadyTaking(s: AppState, name: string, date = dateKey()): Medicine | undefined {
  const key = medKey(name)
  return key ? s.medicines.find(m => medActiveOn(m, date, date) && medKey(m.name) === key) : undefined
}

export function dosesFor(s: AppState, date = dateKey(), now = new Date()): DoseSlot[] {
  const today = dateKey(now)
  const nowMin = now.getHours() * 60 + now.getMinutes()
  const slots: DoseSlot[] = []
  for (const med of s.medicines) {
    if (!medActiveOn(med, date, today)) continue
    for (const time of med.times) {
      const log = s.doseLog.find(l => l.medId === med.id && l.date === date && l.time === time)
      // Saved at noon: this morning's tablet is not late. The doctor may have given it, or the old plan did.
      if (!log && med.addedAt && atTime(date, time).getTime() < med.addedAt) continue
      let status: DoseStatusView
      if (log) status = log.status
      else if (date < today) status = 'missed'
      else if (date > today) status = 'upcoming'
      else {
        const t = minutesOf(time)
        status = nowMin < t - 30 ? 'upcoming' : nowMin <= t + 120 ? 'due' : 'late'
      }
      slots.push({ med, time, date, status, log })
    }
  }
  return slots.sort((a, b) => minutesOf(a.time) - minutesOf(b.time))
}
