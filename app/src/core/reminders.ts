// When the person's own reminders ring. Pure: no store, no window. The phone, the screens and Sara's brain share this one rule.
import { addDays, atTime, dateKey, daysBetween } from './time'
import type { Reminder } from './types'

/** "Every 2 hours" rings only by day, so it never wakes anyone. */
export const DAY_FROM = 8
export const DAY_TO = 21

/** An alarm rings until it is stopped, a reminder only once. Not told which: a plain alarm and "wake up" are alarms. */
export const isAlarm = (r: Pick<Reminder, 'text' | 'alarm'>): boolean =>
  r.alarm ?? (!r.text || /\bwake\b.*\bup\b|\bnidra\s?le|లేపు|లేపండి|నిద్ర\s?లే/i.test(r.text))

/** The moments a reminder rings, earliest first: yesterday (one may still be on the screen) to `days` ahead. */
export function reminderTimes(r: Reminder, now: Date, days = 14): number[] {
  const start = new Date(r.at).getTime()
  if (!r.every) return [start]
  const out: number[] = []
  for (let d = -1; d < days; d++) {
    const date = addDays(dateKey(now), d)
    if (r.every === 'week' && daysBetween(r.at.slice(0, 10), date) % 7) continue
    const times = [r.at.slice(11, 16)]
    if (typeof r.every === 'number') {
      times.length = 0
      for (let h = DAY_FROM; h <= DAY_TO; h += r.every) times.push(`${h}:00`)
    }
    for (const t of times) {
      const at = atTime(date, t).getTime()
      if (at >= start) out.push(at)
    }
  }
  return out
}

/** When it rings next. Undefined: it is over. */
export function nextTime(r: Reminder, now: Date): number | undefined {
  const start = new Date(r.at).getTime()
  return reminderTimes(r, now).find((x) => x > now.getTime()) ?? (start > now.getTime() ? start : undefined)
}

/** Reminders still to ring, soonest first. */
export const upcomingReminders = (all: Reminder[], now: Date): Reminder[] =>
  all.map((r) => ({ r, at: nextTime(r, now) })).filter((x) => x.at !== undefined).sort((a, b) => a.at! - b.at!).map((x) => x.r)
